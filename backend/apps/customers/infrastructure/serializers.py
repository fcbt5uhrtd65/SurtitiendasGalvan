from rest_framework import serializers

from apps.customers.infrastructure.models import Customer, CustomerAddress


class CustomerAddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomerAddress
        fields = ['id', 'label', 'department', 'city', 'address_line', 'is_default', 'country', 'reference']


class CustomerSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source='user.email', read_only=True)
    first_name = serializers.CharField(source='user.first_name', max_length=150, required=False)
    last_name = serializers.CharField(source='user.last_name', max_length=150, required=False, allow_blank=True)
    addresses = CustomerAddressSerializer(many=True, read_only=True)

    class Meta:
        model = Customer
        fields = [
            'id', 'email', 'first_name', 'last_name', 'phone',
            'document_type', 'document_number', 'is_active', 'addresses', 'created_at',
            'purchase_mode', 'wholesale_code', 'company_name', 'company_id_type', 'company_id_number',
            'company_phone', 'business_type', 'is_international_distributor', 'notes', 'segments',
        ]
        read_only_fields = ['id', 'created_at']

    def validate(self, attrs):
        if attrs.get('purchase_mode') == 'MAYORISTA' and not (attrs.get('wholesale_code') or getattr(self.instance, 'wholesale_code', '')):
            attrs['wholesale_code'] = f'MAY-{str(self.instance.id)[:6].upper()}'
        return attrs

    def update(self, instance, validated_data):
        user_data = validated_data.pop('user', {})
        if 'phone' in validated_data:
            user_data['phone'] = validated_data['phone']
        if 'is_active' in validated_data:
            user_data['is_active'] = validated_data['is_active']
        for field, value in user_data.items():
            setattr(instance.user, field, value)
        if user_data:
            instance.user.save()
        return super().update(instance, validated_data)

    def to_representation(self, instance):
        output = super().to_representation(instance)
        output['phone'] = output['phone'] or instance.user.phone
        # Las notas internas y los segmentos son solo del equipo.
        request = self.context.get('request')
        if not request or not (request.user.is_admin_role or request.user.is_vendedor_role):
            output.pop('notes', None)
            output.pop('segments', None)
        return output
