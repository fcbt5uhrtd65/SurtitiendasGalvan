import re
import secrets

from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from django.db.models import Max
from rest_framework import serializers

from apps.accounting.infrastructure.crypto import decrypt_secret, encrypt_secret
from apps.accounting.infrastructure.models import Employee, PaymentAccount
from apps.identity.infrastructure.models import Role, User

PASSWORD_ALPHABET = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'


def generate_password(length: int = 12) -> str:
    return ''.join(secrets.choice(PASSWORD_ALPHABET) for _ in range(length))


class EmployeeSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source='user.email')
    first_name = serializers.CharField(source='user.first_name')
    last_name = serializers.CharField(source='user.last_name', required=False, allow_blank=True, default='')
    phone = serializers.CharField(source='user.phone', required=False, allow_blank=True, default='')
    role = serializers.CharField(source='user.role.name', read_only=True)
    password = serializers.CharField(required=False, allow_blank=True, write_only=True)
    current_password = serializers.SerializerMethodField()

    class Meta:
        model = Employee
        fields = ['id', 'email', 'first_name', 'last_name', 'phone', 'role', 'password', 'current_password', 'created_at']
        read_only_fields = ['id', 'created_at']

    def get_current_password(self, obj: Employee) -> str:
        try:
            return decrypt_secret(obj.password_encrypted)
        except Exception:
            return ''

    def validate_email(self, value: str) -> str:
        value = value.strip().lower()
        existing = User.all_objects.filter(email__iexact=value)
        if self.instance:
            existing = existing.exclude(pk=self.instance.user_id)
        if existing.exists():
            raise serializers.ValidationError('Ya existe un usuario con este correo.')
        return value

    def validate_password(self, value: str) -> str:
        if value:
            validate_password(value)
        return value

    @transaction.atomic
    def create(self, validated_data):
        user_data = validated_data['user']
        password = validated_data.get('password') or generate_password()
        role, _ = Role.objects.get_or_create(name=Role.Name.CONTABILIDAD)
        user = User.objects.create_user(
            email=user_data['email'], password=password, role=role,
            first_name=user_data['first_name'], last_name=user_data.get('last_name', ''),
            phone=user_data.get('phone', ''),
        )
        request = self.context.get('request')
        return Employee.objects.create(
            user=user, password_encrypted=encrypt_secret(password),
            created_by=request.user if request else None,
        )

    @transaction.atomic
    def update(self, instance, validated_data):
        for field, value in validated_data.get('user', {}).items():
            setattr(instance.user, field, value)
        instance.user.save()
        return instance


class SetPasswordSerializer(serializers.Serializer):
    password = serializers.CharField(required=False, allow_blank=True)

    def validate_password(self, value: str) -> str:
        if value:
            validate_password(value)
        return value


class PaymentAccountSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaymentAccount
        fields = [
            'id', 'consecutive', 'contractor_name', 'contractor_document', 'contractor_phone', 'issue_date',
            'description', 'amount', 'no_withholding_letter', 'payment_info', 'created_at',
        ]
        read_only_fields = ['id', 'consecutive', 'created_at']

    def validate_contractor_document(self, value: str) -> str:
        if not re.fullmatch(r'[\d.\-\s]{5,30}', value):
            raise serializers.ValidationError('Ingresa un número de cédula o NIT válido.')
        return value.strip()

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError('El monto debe ser mayor a cero.')
        return value

    @transaction.atomic
    def create(self, validated_data):
        # all_objects: el consecutivo no se reutiliza aunque una cuenta se elimine.
        last = PaymentAccount.all_objects.aggregate(last=Max('consecutive'))['last'] or 0
        request = self.context.get('request')
        return PaymentAccount.objects.create(
            consecutive=last + 1, created_by=request.user if request else None, **validated_data,
        )
