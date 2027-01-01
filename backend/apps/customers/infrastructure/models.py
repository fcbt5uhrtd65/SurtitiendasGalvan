from django.conf import settings
from django.db import models

from shared.infrastructure.models import BaseModel


class Customer(BaseModel):
    class DocumentType(models.TextChoices):
        CC = 'CC', 'Cédula de ciudadanía'
        CE = 'CE', 'Cédula de extranjería'
        NIT = 'NIT', 'NIT'
        PASSPORT = 'PASSPORT', 'Pasaporte'

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='customer_profile')
    document_type = models.CharField(max_length=10, choices=DocumentType.choices, default=DocumentType.CC)
    document_number = models.CharField(max_length=30, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    is_active = models.BooleanField(default=True)
    purchase_mode = models.CharField(max_length=10, default='DETAL', choices=[('DETAL', 'Al detal'), ('MAYORISTA', 'Mayorista')])
    wholesale_code = models.CharField(max_length=20, blank=True)
    company_name = models.CharField(max_length=160, blank=True)
    company_id_type = models.CharField(max_length=20, blank=True)
    company_id_number = models.CharField(max_length=30, blank=True)
    company_phone = models.CharField(max_length=20, blank=True)
    business_type = models.CharField(max_length=80, blank=True)
    is_international_distributor = models.BooleanField(default=False)
    notes = models.TextField(blank=True)
    segments = models.ManyToManyField('CustomerSegment', blank=True, related_name='customers')

    class Meta(BaseModel.Meta):
        db_table = 'customers_customer'

    def __str__(self) -> str:
        return self.user.get_full_name() or self.user.email


class CustomerAddress(BaseModel):
    customer = models.ForeignKey(Customer, on_delete=models.CASCADE, related_name='addresses')
    label = models.CharField(max_length=50, default='Principal')
    city = models.CharField(max_length=100)
    department = models.CharField(max_length=80, blank=True)
    address_line = models.CharField(max_length=255)
    is_default = models.BooleanField(default=True)
    country = models.CharField(max_length=60, default='Colombia')
    reference = models.CharField(max_length=200, blank=True)

    class Meta(BaseModel.Meta):
        db_table = 'customers_address'

    def __str__(self) -> str:
        return f'{self.label} — {self.city}'


class CustomerSegment(BaseModel):
    name = models.CharField(max_length=60)
    description = models.CharField(max_length=200, blank=True)


class CustomerContact(BaseModel):
    customer = models.ForeignKey(Customer, on_delete=models.CASCADE, related_name='contacts')
    name = models.CharField(max_length=120)
    relationship = models.CharField(max_length=60, blank=True)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=20, blank=True)
    is_primary = models.BooleanField(default=False)


class ReferralCode(BaseModel):
    customer = models.OneToOneField(Customer, on_delete=models.CASCADE, related_name='referral_code')
    code = models.CharField(max_length=12, unique=True)


class Referral(BaseModel):
    class Status(models.TextChoices):
        PENDIENTE = 'PENDIENTE', 'Pendiente'
        VALIDADO = 'VALIDADO', 'Validado'
        RECOMPENSADO = 'RECOMPENSADO', 'Recompensado'
        RECHAZADO = 'RECHAZADO', 'Rechazado'

    referrer = models.ForeignKey(Customer, on_delete=models.CASCADE, related_name='referrals')
    referred = models.OneToOneField(Customer, on_delete=models.CASCADE, related_name='referred_by')
    status = models.CharField(max_length=14, choices=Status.choices, default=Status.PENDIENTE)
    notes = models.CharField(max_length=200, blank=True)
