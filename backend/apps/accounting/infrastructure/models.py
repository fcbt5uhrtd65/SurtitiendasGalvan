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
    """Cuenta de cobro de un contratista (prestador) a un cliente."""

    consecutive = models.PositiveIntegerField(unique=True)
    issue_date = models.DateField()
    service_title = models.CharField(max_length=200, blank=True)

    # Prestador
    contractor_name = models.CharField(max_length=200)
    contractor_document = models.CharField(max_length=30)
    contractor_document_city = models.CharField(max_length=100, blank=True)
    contractor_address = models.CharField(max_length=200, blank=True)
    contractor_city = models.CharField(max_length=100, blank=True)
    contractor_email = models.EmailField(blank=True)
    contractor_phone = models.CharField(max_length=30, blank=True)

    # Cliente
    client_name = models.CharField(max_length=200, blank=True)
    client_branch = models.CharField(max_length=200, blank=True)
    client_document = models.CharField(max_length=30, blank=True)
    client_address = models.CharField(max_length=200, blank=True)
    client_city = models.CharField(max_length=100, blank=True)
    client_legal_rep = models.CharField(max_length=200, blank=True)
    client_legal_rep_document = models.CharField(max_length=60, blank=True)

    # Concepto
    description = models.TextField()
    contract_reference = models.CharField(max_length=100, blank=True)
    period_start = models.DateField(null=True, blank=True)
    period_end = models.DateField(null=True, blank=True)
    supervisor = models.CharField(max_length=200, blank=True)
    requisition_number = models.CharField(max_length=50, blank=True)
    requisition_date = models.DateField(null=True, blank=True)

    # Valor
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    vat_note = models.CharField(max_length=100, blank=True, default='No aplica')
    no_withholding_letter = models.BooleanField(default=False)
    contract_object = models.CharField(max_length=200, blank=True)  # objeto del contrato (carta de retención)
    monthly_value = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)

    # Pago
    bank_name = models.CharField(max_length=100, blank=True)
    account_type = models.CharField(max_length=50, blank=True)
    account_number = models.CharField(max_length=40, blank=True)
    account_holder = models.CharField(max_length=200, blank=True)
    account_holder_document = models.CharField(max_length=60, blank=True)

    signature = models.TextField(blank=True)  # imagen de la firma (data URL)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name='+',
    )

    class Meta:
        db_table = 'accounting_payment_account'
        ordering = ['-consecutive']

    def __str__(self) -> str:
        return f'Cuenta de cobro {self.consecutive} - {self.contractor_name}'
