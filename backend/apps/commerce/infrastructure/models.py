from django.conf import settings
from django.db import models

from apps.catalog.infrastructure.models import ProductVariant
from apps.commerce.domain.value_objects import OrderStatus
from apps.customers.infrastructure.models import Customer
from shared.infrastructure.models import BaseModel


class Cart(BaseModel):
    customer = models.OneToOneField(Customer, on_delete=models.CASCADE, related_name='cart')

    class Meta(BaseModel.Meta):
        db_table = 'commerce_cart'

    def __str__(self) -> str:
        return f'Carrito de {self.customer}'

    @property
    def total(self):
        return sum((item.subtotal for item in self.items.all()), 0)


class CartItem(BaseModel):
    cart = models.ForeignKey(Cart, on_delete=models.CASCADE, related_name='items')
    variant = models.ForeignKey(ProductVariant, on_delete=models.CASCADE, related_name='cart_items')
    quantity = models.PositiveIntegerField(default=1)

    class Meta(BaseModel.Meta):
        db_table = 'commerce_cart_item'
        constraints = [models.UniqueConstraint(fields=['cart', 'variant'], name='unique_cart_variant')]

    @property
    def subtotal(self):
        price = self.variant.active_price
        return (price.amount * self.quantity) if price else 0


class ShippingZone(BaseModel):
    """Tarifa de envío. Sin departamento = resto del país; sin ciudad = todo el departamento."""

    department = models.CharField(max_length=80, blank=True)
    city = models.CharField(max_length=80, blank=True)
    cost = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    free_from = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    min_days = models.PositiveSmallIntegerField(default=2)
    max_days = models.PositiveSmallIntegerField(default=5)
    cash_on_delivery = models.BooleanField(default=True)
    requires_quote = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)

    class Meta(BaseModel.Meta):
        db_table = 'commerce_shipping_zone'
        ordering = ['department', 'city']


class ShippingSettings(BaseModel):
    pickup_enabled = models.BooleanField(default=True)
    pickup_note = models.CharField(max_length=120, default='Listo en 2 horas hábiles')

    class Meta(BaseModel.Meta):
        db_table = 'commerce_shipping_settings'

    @classmethod
    def load(cls):
        return cls.objects.first() or cls.objects.create()


class Order(BaseModel):
    customer = models.ForeignKey(Customer, on_delete=models.PROTECT, related_name='orders')
    status = models.CharField(max_length=20, choices=OrderStatus.CHOICES, default=OrderStatus.PENDIENTE)
    shipping_city = models.CharField(max_length=100)
    shipping_address = models.CharField(max_length=255)
    payment_method = models.CharField(max_length=50, default='CONTRAENTREGA')
    delivery_method = models.CharField(max_length=50, default='DOMICILIO')
    subtotal = models.DecimalField(max_digits=12, decimal_places=2)
    total = models.DecimalField(max_digits=12, decimal_places=2)
    shipping_cost = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    discount_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    discount_reason = models.CharField(max_length=255, blank=True)
    delivery_estimate = models.CharField(max_length=120, blank=True)
    number = models.CharField(max_length=20, blank=True)
    channel = models.CharField(max_length=10, default='ONLINE', choices=[('ONLINE', 'En línea'), ('TIENDA', 'En tienda')])
    seller = models.ForeignKey('hr.Employee', null=True, blank=True, on_delete=models.SET_NULL, related_name='sales')
    seller_name = models.CharField(max_length=160, blank=True)
    discount_code = models.CharField(max_length=20, blank=True)
    shipping_quote_pending = models.BooleanField(default=False)
    payment_status = models.CharField(max_length=12, default='PENDIENTE', choices=[
        ('PENDIENTE', 'Pendiente'), ('PAGADO', 'Pagado'), ('RECHAZADO', 'Rechazado'), ('REEMBOLSADO', 'Reembolsado')])

    class Meta(BaseModel.Meta):
        db_table = 'commerce_order'

    def __str__(self) -> str:
        return f'Pedido {self.id} — {self.status}'


class OrderLine(BaseModel):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='lines')
    variant = models.ForeignKey(ProductVariant, on_delete=models.PROTECT, related_name='order_lines')
    product_name = models.CharField(max_length=200)
    sku = models.CharField(max_length=60, blank=True)
    presentation = models.CharField(max_length=120, blank=True)
    quantity = models.PositiveIntegerField()
    unit_price = models.DecimalField(max_digits=12, decimal_places=2)

    class Meta(BaseModel.Meta):
        db_table = 'commerce_order_line'

    @property
    def subtotal(self):
        return self.unit_price * self.quantity


class OrderStatusHistory(BaseModel):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='status_history')
    from_status = models.CharField(max_length=20, blank=True)
    to_status = models.CharField(max_length=20)
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='+',
    )
    note = models.CharField(max_length=255, blank=True)

    class Meta(BaseModel.Meta):
        db_table = 'commerce_order_status_history'
        verbose_name_plural = 'order status histories'


class Payment(BaseModel):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name='payments')
    provider = models.CharField(max_length=10, default='MANUAL')  # MANUAL o WOMPI
    reference = models.CharField(max_length=60, unique=True)
    amount_in_cents = models.BigIntegerField()
    currency = models.CharField(max_length=3, default='COP')
    status = models.CharField(max_length=10, default='PENDING')
    payment_method = models.CharField(max_length=50, blank=True)
    provider_transaction_id = models.CharField(max_length=80, blank=True)
    registered_by = models.CharField(max_length=160, blank=True)


class PaymentEvent(BaseModel):
    """Avisos recibidos de la pasarela."""

    event_type = models.CharField(max_length=60)
    checksum = models.CharField(max_length=64, unique=True)
    environment = models.CharField(max_length=10, blank=True)
    event_timestamp = models.BigIntegerField()
    transaction_id = models.CharField(max_length=80, blank=True)
    reference = models.CharField(max_length=60, blank=True)
    transaction_status = models.CharField(max_length=20, blank=True)
    processed = models.BooleanField(default=False)
    processing_error = models.CharField(max_length=200, blank=True)


class DiscountCode(BaseModel):
    code = models.CharField(max_length=20)
    name = models.CharField(max_length=120)
    seller = models.ForeignKey('hr.Employee', null=True, blank=True, on_delete=models.SET_NULL, related_name='discount_codes')
    discount_type = models.CharField(max_length=10, choices=[('percent', 'Porcentaje'), ('amount', 'Valor fijo')])
    discount_value = models.DecimalField(max_digits=12, decimal_places=2)
    min_order_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    starts_at = models.DateField(null=True, blank=True)
    ends_at = models.DateField(null=True, blank=True)
    max_uses = models.PositiveIntegerField(null=True, blank=True)
    uses_count = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)


class WholesaleSettings(BaseModel):
    minimum_purchase = models.DecimalField(max_digits=12, decimal_places=2, default=300000)
    discount_percentage = models.DecimalField(max_digits=5, decimal_places=2, default=10)
    is_active = models.BooleanField(default=True)

    @classmethod
    def load(cls):
        return cls.objects.first() or cls.objects.create()


class Promotion(BaseModel):
    """Promoción con fechas: se aplica y se retira sola."""

    name = models.CharField(max_length=120)
    description = models.CharField(max_length=300, blank=True)
    discount_type = models.CharField(max_length=10, choices=[('percent', 'Porcentaje'), ('amount', 'Valor fijo')])
    discount_value = models.DecimalField(max_digits=12, decimal_places=2)
    scope = models.CharField(max_length=10, choices=[('product', 'Producto'), ('category', 'Categoría')])
    target = models.CharField(max_length=80)  # id del producto o slug de la categoría
    starts_at = models.DateField()
    ends_at = models.DateField()
    is_active = models.BooleanField(default=True)
    priority = models.PositiveSmallIntegerField(default=1)
    applied = models.BooleanField(default=False)


class Carrier(BaseModel):
    code = models.CharField(max_length=20)
    name = models.CharField(max_length=80)
    website = models.URLField(blank=True)
    tracking_url_template = models.CharField(max_length=300, blank=True)  # usa {guia}
    is_active = models.BooleanField(default=True)


SHIPMENT_STATUS = [
    ('PENDIENTE', 'Pendiente'), ('GENERANDO_GUIA', 'Generando guía'), ('GUIA_GENERADA', 'Guía generada'), ('RECOGIDA_PROGRAMADA', 'Recogida programada'),
    ('RECOGIDO', 'Recogido'), ('EN_TRANSITO', 'En tránsito'), ('EN_REPARTO', 'En reparto'), ('ENTREGADO', 'Entregado'),
    ('NOVEDAD', 'Con novedad'), ('DEVUELTO', 'Devuelto'), ('CANCELADO', 'Cancelado'),
]


class Shipment(BaseModel):
    order = models.OneToOneField(Order, on_delete=models.CASCADE, related_name='shipment')
    carrier = models.ForeignKey(Carrier, null=True, blank=True, on_delete=models.SET_NULL, related_name='shipments')
    tracking_number = models.CharField(max_length=60, blank=True)
    status = models.CharField(max_length=20, choices=SHIPMENT_STATUS, default='PENDIENTE')
    postal_code = models.CharField(max_length=12, blank=True)
    cost = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    dispatched_at = models.DateField(null=True, blank=True)
    estimated_at = models.DateField(null=True, blank=True)
    delivered_at = models.DateField(null=True, blank=True)


class TrackingEvent(BaseModel):
    shipment = models.ForeignKey(Shipment, on_delete=models.CASCADE, related_name='events')
    status = models.CharField(max_length=20, choices=SHIPMENT_STATUS)
    description = models.CharField(max_length=300, blank=True)
    location = models.CharField(max_length=120, blank=True)
    by_name = models.CharField(max_length=160, blank=True)
