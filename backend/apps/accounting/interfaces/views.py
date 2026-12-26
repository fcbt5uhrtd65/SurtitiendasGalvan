from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.accounting.infrastructure.crypto import encrypt_secret
from apps.accounting.infrastructure.models import Employee, PaymentAccount
from apps.accounting.infrastructure.serializers import (
    EmployeeSerializer,
    PaymentAccountSerializer,
    SetPasswordSerializer,
    generate_password,
)
from apps.accounting.interfaces.filters import PaymentAccountFilter
from apps.identity.interfaces.permissions import IsAccounting, IsAdmin
from shared.interfaces.viewsets import SoftDeleteModelViewSet


class EmployeeViewSet(viewsets.ModelViewSet):
    queryset = Employee.objects.select_related('user', 'user__role').all()
    serializer_class = EmployeeSerializer
    permission_classes = [IsAdmin]
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']

    def perform_destroy(self, instance):
        # Borrado real: el empleado pierde el acceso y el correo queda libre para reutilizarse.
        instance.user.delete()

    @action(detail=True, methods=['post'], url_path='set-password')
    def set_password(self, request, pk=None):
        employee = self.get_object()
        serializer = SetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        password = serializer.validated_data.get('password') or generate_password()
        employee.user.set_password(password)
        employee.user.save(update_fields=['password'])
        employee.password_encrypted = encrypt_secret(password)
        employee.save(update_fields=['password_encrypted', 'updated_at'])
        return Response(self.get_serializer(employee).data, status=status.HTTP_200_OK)


class PaymentAccountViewSet(SoftDeleteModelViewSet):
    queryset = PaymentAccount.objects.all()
    serializer_class = PaymentAccountSerializer
    filterset_class = PaymentAccountFilter
    permission_classes = [IsAccounting]
    http_method_names = ['get', 'post', 'patch', 'delete', 'head', 'options']
