"""Usuarios del equipo (administradores, vendedores, contadores): solo los gestiona un administrador."""
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers, status, viewsets
from rest_framework.response import Response

from apps.identity.infrastructure.models import Role, User
from apps.identity.interfaces.permissions import IsAdmin

# Los empleados se crean desde Recursos Humanos y los clientes se registran solos.
ASSIGNABLE = [Role.Name.ADMIN, Role.Name.VENDEDOR, Role.Name.CONTABILIDAD, Role.Name.PEDIDOS, Role.Name.SEGURIDAD_SALUD, Role.Name.RRHH]


class StaffUserSerializer(serializers.ModelSerializer):
    role = serializers.CharField(source='role.name', required=False)
    password = serializers.CharField(write_only=True, required=False, allow_blank=True)
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)

    class Meta:
        model = User
        fields = ['id', 'email', 'first_name', 'last_name', 'phone', 'role', 'is_active', 'last_login', 'date_joined', 'password']
        read_only_fields = ['id', 'last_login', 'date_joined']
        extra_kwargs = {'email': {'validators': []}}

    def validate_email(self, value):
        value = value.strip().lower()
        if self.instance and value == self.instance.email.lower():
            return value
        existing = User.all_objects.filter(email__iexact=value).first()
        if not existing:
            return value
        # Una cuenta del equipo eliminada se puede volver a crear con el mismo correo.
        if existing.deleted_at and not self.instance and existing.role.name in ASSIGNABLE:
            return value
        raise serializers.ValidationError('Ya existe una cuenta con ese correo.')

    def validate(self, attrs):
        role = attrs.get('role', {}).get('name')
        if self.instance is None:
            if not role:
                raise serializers.ValidationError({'role': 'Elige un rol.'})
            if not attrs.get('password'):
                raise serializers.ValidationError({'password': 'Escribe una contraseña.'})
        current = self.instance.role.name if self.instance else None
        if role and role != current:
            if role not in ASSIGNABLE:
                raise serializers.ValidationError({'role': 'Ese rol no se asigna desde aquí.'})
            if current == Role.Name.EMPLEADO:
                raise serializers.ValidationError({'role': 'El acceso de un empleado se maneja desde Recursos Humanos.'})
        me = self.context['request'].user
        if self.instance and self.instance.pk == me.pk:
            if role and role != current:
                raise serializers.ValidationError({'role': 'No puedes cambiar tu propio rol.'})
            if attrs.get('is_active') is False:
                raise serializers.ValidationError({'is_active': 'No puedes desactivar tu propia cuenta.'})
        if attrs.get('password'):
            user = self.instance or User(email=attrs.get('email', ''), first_name=attrs.get('first_name', ''))
            try:
                validate_password(attrs['password'], user)
            except DjangoValidationError as error:
                raise serializers.ValidationError({'password': error.messages})
        return attrs

    def _apply(self, user, data):
        role = data.pop('role', None)
        password = data.pop('password', None)
        for field, value in data.items():
            setattr(user, field, value)
        if role:
            user.role, _ = Role.objects.get_or_create(name=role['name'])
            if role['name'] != Role.Name.ADMIN:
                user.is_staff = user.is_superuser = False
        if password:
            user.set_password(password)
        user.save()
        if password:
            from apps.accounting.infrastructure.models import Employee

            # La copia cifrada que se mostraba antes deja de ser la clave real.
            Employee.objects.filter(user=user).update(password_encrypted='')
        return user

    @transaction.atomic
    def create(self, data):
        user = User.all_objects.filter(email__iexact=data['email'], deleted_at__isnull=False).first()
        if user:
            user.deleted_at = None
            data.setdefault('is_active', True)
        else:
            user = User()
        return self._apply(user, data)

    @transaction.atomic
    def update(self, instance, data):
        return self._apply(instance, data)


class StaffUserViewSet(viewsets.ModelViewSet):
    serializer_class = StaffUserSerializer
    permission_classes = [IsAdmin]
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def get_queryset(self):
        return (User.objects.filter(deleted_at__isnull=True).exclude(role__name=Role.Name.CLIENTE)
                .select_related('role').order_by('first_name', 'email'))

    def destroy(self, request, *args, **kwargs):
        user = self.get_object()
        if user.pk == request.user.pk:
            return Response({'detail': 'No puedes eliminar tu propia cuenta.'}, status=status.HTTP_400_BAD_REQUEST)
        user.is_active = False
        user.deleted_at = timezone.now()
        user.save(update_fields=['is_active', 'deleted_at'])
        return Response(status=status.HTTP_204_NO_CONTENT)
