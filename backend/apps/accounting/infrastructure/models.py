from django.conf import settings
from django.db import models

from shared.infrastructure.models import BaseModel


class Employee(BaseModel):
    """Empleado interno con acceso al panel. La clave se guarda cifrada para que el administrador pueda consultarla."""

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='employee_profile')
    password_encrypted = models.TextField()
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='+',
    )

    class Meta:
        db_table = 'accounting_employee'
        ordering = ['-created_at']

    def __str__(self) -> str:
        return self.user.email


class PaymentAccount(BaseModel):
    """Cuenta de cobro de un contratista."""

    consecutive = models.PositiveIntegerField(unique=True)
    contractor_name = models.CharField(max_length=200)
    contractor_document = models.CharField(max_length=30)
    contractor_phone = models.CharField(max_length=30, blank=True)
    issue_date = models.DateField()
    description = models.TextField()
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    no_withholding_letter = models.BooleanField(default=False)
    payment_info = models.CharField(max_length=300, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='+',
    )

    class Meta:
        db_table = 'accounting_payment_account'
        ordering = ['-consecutive']

    def __str__(self) -> str:
        return f'Cuenta de cobro {self.consecutive} - {self.contractor_name}'
