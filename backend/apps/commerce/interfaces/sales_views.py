"""Descuentos, promociones, transportadoras, pagos, guías y vendedor del pedido."""
from decimal import Decimal, InvalidOperation

from django.db import transaction
from django.http import Http404
from django.utils import timezone
from rest_framework import serializers, status, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.commerce.application.discounts import find_code
from apps.commerce.application.payments import mark_paid, register_event, valid_checksum, wompi_ready
from apps.commerce.application.promotions import sync_promotions
from apps.commerce.application.use_cases.orders import ChangeOrderStatusUseCase
from apps.commerce.domain.value_objects import OrderStatus
from apps.commerce.infrastructure import models
from apps.commerce.infrastructure.serializers import OrderSerializer
from apps.hr.models import Employee
from apps.identity.interfaces.permissions import IsAdmin, IsOrderStaff, IsOrders


def _dates(serializer, attrs):
    start = attrs.get('starts_at', getattr(serializer.instance, 'starts_at', None))
    end = attrs.get('ends_at', getattr(serializer.instance, 'ends_at', None))
    if start and end and end < start:
        raise serializers.ValidationError({'ends_at': 'La fecha final no puede ser anterior a la inicial.'})
    kind = attrs.get('discount_type', getattr(serializer.instance, 'discount_type', ''))
    value = attrs.get('discount_value', getattr(serializer.instance, 'discount_value', 0))
    if value <= 0 or (kind == 'percent' and value > 90):
        raise serializers.ValidationError({'discount_value': 'El descuento debe ser mayor que cero y máximo 90 %.'})
    return attrs


class DiscountCodeSerializer(serializers.ModelSerializer):
    class Meta:
        model = models.DiscountCode
        fields = ['id', 'code', 'name', 'seller', 'discount_type', 'discount_value', 'min_order_amount', 'starts_at',
                  'ends_at', 'max_uses', 'uses_count', 'is_active']
        read_only_fields = ['uses_count']

    def validate_code(self, value):
        value = value.strip().upper()
        others = models.DiscountCode.objects.exclude(pk=getattr(self.instance, 'pk', None))
        if not value or others.filter(code__iexact=value).exists():
            raise serializers.ValidationError('Ese código ya existe.')
        return value

    def validate(self, attrs):
        return _dates(self, attrs)

    def to_representation(self, instance):
        output = super().to_representation(instance)
        output['seller_name'] = instance.seller.full_name if instance.seller else ''
        sales = models.Order.objects.filter(discount_code=instance.code).exclude(status__in=['CANCELADO', 'DEVUELTO'])
        output['sales_count'] = len(sales)
        output['sales_total'] = sum(o.total for o in sales)
        return output


class PromotionSerializer(serializers.ModelSerializer):
    class Meta:
        model = models.Promotion
        fields = ['id', 'name', 'description', 'discount_type', 'discount_value', 'scope', 'target', 'starts_at',
                  'ends_at', 'is_active', 'priority', 'applied']
        read_only_fields = ['applied']

    def validate(self, attrs):
        return _dates(self, attrs)


class CarrierSerializer(serializers.ModelSerializer):
    class Meta:
        model = models.Carrier
        fields = ['id', 'code', 'name', 'website', 'tracking_url_template', 'is_active']


class AdminViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdmin]
    pagination_class = None

    def perform_destroy(self, instance):
        instance.soft_delete()


class DiscountCodeViewSet(AdminViewSet):
    serializer_class = DiscountCodeSerializer

    def get_queryset(self):
        return models.DiscountCode.objects.select_related('seller').order_by('-created_at')


class PromotionViewSet(AdminViewSet):
    serializer_class = PromotionSerializer

    def get_queryset(self):
        sync_promotions()
        return models.Promotion.objects.order_by('-starts_at')

    def perform_create(self, serializer):
        serializer.save()
        sync_promotions()

    def perform_update(self, serializer):
        serializer.save()
        # Se retira y se vuelve a aplicar con los valores nuevos.
        instance = serializer.instance
        instance.is_active, keep = False, instance.is_active
        instance.save(update_fields=['is_active'])
        sync_promotions()
        models.Promotion.objects.filter(pk=instance.pk).update(is_active=keep)
        sync_promotions()

    def perform_destroy(self, instance):
        instance.soft_delete()
        sync_promotions()


class CarrierViewSet(AdminViewSet):
    serializer_class = CarrierSerializer

    def get_permissions(self):
        return [IsOrderStaff()] if self.action in ('list', 'retrieve') else [IsOrders()]

    def get_queryset(self):
        return models.Carrier.objects.order_by('name')


class WholesaleView(APIView):
    permission_classes = [IsAdmin]

    class Serializer(serializers.ModelSerializer):
        class Meta:
            model = models.WholesaleSettings
            fields = ['minimum_purchase', 'discount_percentage', 'is_active']
            extra_kwargs = {'minimum_purchase': {'min_value': 0},
                            'discount_percentage': {'min_value': 0, 'max_value': 90}}

    def get(self, request):
        return Response(self.Serializer(models.WholesaleSettings.load()).data)

    def patch(self, request):
        serializer = self.Serializer(models.WholesaleSettings.load(), data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class CheckCodeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        try:
            subtotal = Decimal(request.query_params.get('subtotal', '0'))
            if not subtotal.is_finite():
                raise InvalidOperation
        except InvalidOperation:
            raise ValidationError({'subtotal': 'Valor no válido.'})
        code, amount = find_code(request.query_params.get('code', ''), subtotal)
        return Response({'code': code.code, 'amount': amount})


class WompiWebhookView(APIView):
    """Wompi avisa aquí. Solo se cree lo que venga firmado con el secreto de eventos."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        if not wompi_ready() or not isinstance(request.data, dict) or not valid_checksum(request.data):
            return Response({'detail': 'Firma no válida.'}, status=status.HTTP_401_UNAUTHORIZED)
        register_event(request.data)
        return Response({'ok': True})


def _order(pk):
    order = models.Order.objects.filter(pk=pk).first()
    if not order:
        raise Http404
    return order


def _answer(order):
    return Response(OrderSerializer(models.Order.objects.get(pk=order.pk)).data)


class OrderPaymentView(APIView):
    """El administrador registra un pago recibido por fuera, o fija el envío cotizado."""

    permission_classes = [IsAdmin]

    @transaction.atomic
    def post(self, request, pk):
        order = _order(pk)
        if request.data.get('shipping_cost') not in (None, ''):
            try:
                cost = Decimal(str(request.data['shipping_cost']))
                if not cost.is_finite() or cost < 0:
                    raise InvalidOperation
            except InvalidOperation:
                raise ValidationError({'shipping_cost': 'Valor no válido.'})
            if order.payment_status == 'PAGADO':
                raise ValidationError({'detail': 'El pedido ya está pagado.'})
            order.total += cost - order.shipping_cost
            order.shipping_cost, order.shipping_quote_pending = cost, False
            order.delivery_estimate = 'Envío cotizado'
            order.save()
            return _answer(order)
        if order.payment_status == 'PAGADO' or order.status in ('CANCELADO', 'DEVUELTO'):
            raise ValidationError({'detail': 'Ese pedido no admite registrar un pago.'})
        reference = str(request.data.get('reference') or '').strip()[:60] or f'MANUAL-{order.number or order.id}'
        if models.Payment.all_objects.filter(reference=reference).exists():
            raise ValidationError({'reference': 'Esa referencia ya está registrada.'})
        models.Payment.objects.create(order=order, reference=reference, amount_in_cents=int(order.total * 100),
                                      status='APPROVED', payment_method=order.payment_method,
                                      registered_by=request.user.get_full_name() or request.user.email)
        mark_paid(order, request.user)
        return _answer(order)


class OrderShipmentView(APIView):
    """Guía del pedido y sus movimientos."""

    permission_classes = [IsOrders]
    FINAL = ('ENTREGADO', 'DEVUELTO', 'CANCELADO')
    ORDER_STATUS = {'RECOGIDO': 'ENVIADO', 'EN_TRANSITO': 'EN_TRANSITO', 'ENTREGADO': 'ENTREGADO', 'DEVUELTO': 'DEVUELTO'}

    class Serializer(serializers.ModelSerializer):
        class Meta:
            model = models.Shipment
            fields = ['carrier', 'tracking_number', 'postal_code', 'cost', 'estimated_at']

    @transaction.atomic
    def post(self, request, pk):
        order = _order(pk)
        if order.status in ('PENDIENTE', 'CANCELADO'):
            raise ValidationError({'detail': 'Confirma el pedido antes de despacharlo.'})
        shipment, _ = models.Shipment.objects.get_or_create(order=order)
        if shipment.status in self.FINAL:
            raise ValidationError({'detail': f'El envío ya está {shipment.get_status_display().lower()} y no admite cambios.'})
        serializer = self.Serializer(shipment, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        carrier = serializer.validated_data.get('carrier', shipment.carrier)
        guide = serializer.validated_data.get('tracking_number', shipment.tracking_number)
        if guide and carrier and models.Shipment.objects.filter(carrier=carrier, tracking_number__iexact=guide).exclude(pk=shipment.pk).exists():
            raise ValidationError({'tracking_number': f'Esa guía de {carrier.name} ya está en otro pedido.'})
        shipment = serializer.save()
        event = request.data.get('status')
        if not event and shipment.status == 'PENDIENTE' and shipment.tracking_number:
            event = 'GUIA_GENERADA'
        if event:
            if event not in dict(models.SHIPMENT_STATUS):
                raise ValidationError({'status': 'Estado no válido.'})
            shipment.status = event
            today = timezone.localdate()
            if event in ('RECOGIDO', 'EN_TRANSITO') and not shipment.dispatched_at:
                shipment.dispatched_at = today
            if event == 'ENTREGADO':
                shipment.delivered_at = today
            shipment.save()
            models.TrackingEvent.objects.create(
                shipment=shipment, status=event, description=str(request.data.get('description') or '')[:300],
                location=str(request.data.get('location') or '')[:120],
                by_name=request.user.get_full_name() or request.user.email)
            target = self.ORDER_STATUS.get(event)
            if target and OrderStatus.can_transition(order.status, target):
                ChangeOrderStatusUseCase().execute(str(order.id), target, changed_by=request.user, note='Guía actualizada')
        return _answer(order)


class OrderSellerView(APIView):
    permission_classes = [IsAdmin]

    def post(self, request, pk):
        order = _order(pk)
        seller = None
        if request.data.get('seller'):
            try:
                seller = Employee.objects.filter(pk=request.data['seller']).first()
            except (ValueError, TypeError, ValidationError):
                seller = None
            if not seller:
                raise ValidationError({'seller': 'Ese empleado no existe.'})
        channel = request.data.get('channel', order.channel)
        if channel not in ('ONLINE', 'TIENDA'):
            raise ValidationError({'channel': 'Canal no válido.'})
        order.seller, order.seller_name, order.channel = seller, seller.full_name if seller else '', channel
        order.save()
        return _answer(order)
