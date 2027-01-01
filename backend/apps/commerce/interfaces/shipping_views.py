from decimal import Decimal, InvalidOperation

from rest_framework import viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.commerce.application.use_cases.shipping import cost_for, estimate_for, find_zone
from apps.commerce.infrastructure.models import ShippingSettings, ShippingZone
from apps.commerce.infrastructure.serializers import ShippingSettingsSerializer, ShippingZoneSerializer
from apps.identity.interfaces.permissions import IsOrders


class ShippingInfoView(APIView):
    """Tarifas visibles para la tienda; solo el administrador cambia los ajustes."""

    def get_permissions(self):
        return [AllowAny()] if self.request.method == 'GET' else [IsOrders()]

    def get(self, request):
        return Response({
            **ShippingSettingsSerializer(ShippingSettings.load()).data,
            'zones': ShippingZoneSerializer(ShippingZone.objects.all(), many=True).data,
        })

    def patch(self, request):
        serializer = ShippingSettingsSerializer(ShippingSettings.load(), data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class ShippingQuoteView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        try:
            subtotal = Decimal(request.query_params.get('subtotal', '0'))
            if not subtotal.is_finite() or subtotal < 0:
                raise InvalidOperation
        except InvalidOperation as exc:
            raise ValidationError({'subtotal': 'Valor no válido.'}) from exc

        zone = find_zone(request.query_params.get('department', ''), request.query_params.get('city', ''))
        if zone is None or not zone.is_active:
            return Response({'available': False})
        return Response({
            'available': True,
            'cost': 0 if zone.requires_quote else cost_for(zone, subtotal),
            'requires_quote': zone.requires_quote,
            'free_from': zone.free_from,
            'estimate': estimate_for(zone),
            'cash_on_delivery': zone.cash_on_delivery,
        })


class ShippingZoneViewSet(viewsets.ModelViewSet):
    queryset = ShippingZone.objects.all()
    serializer_class = ShippingZoneSerializer
    permission_classes = [IsOrders]
    pagination_class = None

    def perform_destroy(self, instance):
        if not instance.department:
            raise ValidationError({'detail': 'La tarifa del resto del país no se elimina: puedes desactivarla.'})
        instance.delete()
