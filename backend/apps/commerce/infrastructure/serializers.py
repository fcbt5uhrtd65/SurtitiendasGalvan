from rest_framework import serializers

from apps.commerce.application.payments import checkout_url
from apps.commerce.application.shipments import shipment_data
from apps.commerce.application.use_cases.shipping import normalize
from apps.commerce.infrastructure.models import (
    Cart, CartItem, Order, OrderLine, OrderStatusHistory, ShippingSettings, ShippingZone,
)


class CartItemSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='variant.product.name', read_only=True)
    unit_price = serializers.SerializerMethodField()
    subtotal = serializers.SerializerMethodField()

    class Meta:
        model = CartItem
        fields = ['id', 'variant', 'product_name', 'quantity', 'unit_price', 'subtotal']

    def get_unit_price(self, obj: CartItem):
        price = obj.variant.active_price
        return price.amount if price else None

    def get_subtotal(self, obj: CartItem):
        return obj.subtotal


class CartSerializer(serializers.ModelSerializer):
    items = CartItemSerializer(many=True, read_only=True)
    total = serializers.SerializerMethodField()

    class Meta:
        model = Cart
        fields = ['id', 'items', 'total']

    def get_total(self, obj: Cart):
        return obj.total


class OrderLineSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderLine
        fields = ['id', 'variant', 'product_name', 'sku', 'presentation', 'quantity', 'unit_price', 'subtotal']


class OrderStatusHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderStatusHistory
        fields = ['id', 'from_status', 'to_status', 'note', 'created_at']


class OrderSerializer(serializers.ModelSerializer):
    lines = OrderLineSerializer(many=True, read_only=True)
    status_history = OrderStatusHistorySerializer(many=True, read_only=True)
    customer_name = serializers.CharField(source='customer.user.get_full_name', read_only=True)
    customer_email = serializers.CharField(source='customer.user.email', read_only=True)
    customer_phone = serializers.CharField(source='customer.user.phone', read_only=True)

    class Meta:
        model = Order
        fields = [
            'id', 'customer', 'customer_name', 'customer_email', 'customer_phone', 'status',
            'shipping_city', 'shipping_address', 'payment_method', 'delivery_method',
            'subtotal', 'shipping_cost', 'discount_amount', 'discount_reason', 'delivery_estimate', 'total', 'lines', 'status_history', 'created_at',
            'number', 'channel', 'seller', 'seller_name', 'discount_code', 'payment_status', 'shipping_quote_pending',
        ]
        read_only_fields = fields

    def to_representation(self, order):
        output = super().to_representation(order)
        shipment = getattr(order, 'shipment', None)
        output['shipment'] = shipment_data(shipment) if shipment else None
        output['pay_url'] = checkout_url(order)
        return output


class CheckoutRequestSerializer(serializers.Serializer):
    shipping_city = serializers.CharField(max_length=100)
    shipping_address = serializers.CharField(max_length=255)
    payment_method = serializers.CharField(max_length=50)
    delivery_method = serializers.CharField(max_length=50)
    shipping_department = serializers.CharField(max_length=80, required=False, allow_blank=True, default='')
    discount_code = serializers.CharField(max_length=20, required=False, allow_blank=True, default='')


class UpdateOrderStatusSerializer(serializers.Serializer):
    status = serializers.CharField()
    note = serializers.CharField(required=False, allow_blank=True, default='')


class CartAddSerializer(serializers.Serializer):
    variant_id = serializers.UUIDField()
    quantity = serializers.IntegerField(min_value=1, max_value=1000, default=1)


class CartQuantitySerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=0, max_value=1000)


class ShippingZoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShippingZone
        fields = [
            'id', 'department', 'city', 'cost', 'free_from', 'min_days', 'max_days',
            'cash_on_delivery', 'is_active', 'requires_quote',
        ]
        extra_kwargs = {'cost': {'min_value': 0}, 'free_from': {'min_value': 0}}

    def validate(self, attrs):
        def current(field, default=''):
            return attrs.get(field, getattr(self.instance, field, default))

        department, city = current('department').strip(), current('city').strip()
        if city and not department:
            raise serializers.ValidationError({'department': 'Elige el departamento de esa ciudad.'})
        if current('min_days', 2) > current('max_days', 5):
            raise serializers.ValidationError({'max_days': 'El máximo de días no puede ser menor que el mínimo.'})
        is_default = self.instance is not None and not self.instance.department
        if is_default and department:
            raise serializers.ValidationError({'department': 'La tarifa del resto del país no se puede mover.'})
        for zone in ShippingZone.objects.exclude(pk=getattr(self.instance, 'pk', None)):
            if (normalize(zone.department), normalize(zone.city)) == (normalize(department), normalize(city)):
                raise serializers.ValidationError({'city': 'Ya hay una tarifa para ese lugar.'})
        return attrs


class ShippingSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShippingSettings
        fields = ['pickup_enabled', 'pickup_note']
