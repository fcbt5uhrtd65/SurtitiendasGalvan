from dataclasses import dataclass
from decimal import Decimal

from django.db import transaction
from django.db.models import F

from apps.catalog.infrastructure.models import ProductVariant
from apps.commerce.application.discounts import best_discount
from apps.commerce.application.promotions import sync_promotions
from apps.commerce.application.use_cases.shipping import (
    CASH_ON_DELIVERY, PICKUP_METHODS, cost_for, estimate_for, find_zone,
)
from apps.commerce.domain.exceptions import CarritoVacioError, EnvioNoDisponibleError, StockInsuficienteError, TransicionEstadoInvalidaError
from apps.commerce.domain.value_objects import OrderStatus
from apps.commerce.infrastructure.models import Cart, DiscountCode, Order, OrderLine, OrderStatusHistory, ShippingSettings
from apps.commerce.infrastructure.tasks import send_order_confirmation_email, send_order_status_update_email
from apps.customers.infrastructure.models import Referral
from shared.domain.exceptions import EntityNotFoundError

# Regalo de fidelidad: la compra número 10 (sin contar canceladas) recibe un 10% de descuento único.
LOYALTY_MILESTONE_ORDER_NUMBER = 10
LOYALTY_DISCOUNT_RATE = Decimal('0.10')
LOYALTY_DISCOUNT_REASON = '¡Gracias por tu compra número 10! Regalo de fidelidad: 10% de descuento.'

@dataclass
class CheckoutInput:
    shipping_city: str
    shipping_address: str
    payment_method: str
    delivery_method: str
    shipping_department: str = ''
    discount_code: str = ''


class CheckoutUseCase:
    @transaction.atomic
    def execute(self, customer, data: CheckoutInput) -> Order:
        try:
            cart = Cart.objects.get(customer=customer)
        except Cart.DoesNotExist as exc:
            raise CarritoVacioError() from exc

        items = list(cart.items.select_related('variant__product').select_for_update())
        if not items:
            raise CarritoVacioError()

        for item in items:
            variant = ProductVariant.objects.select_for_update().get(id=item.variant_id)
            product = variant.product
            if variant.deleted_at or product.deleted_at or not product.is_active:
                raise EntityNotFoundError(f'El producto "{product.name}" ya no está disponible.')
            if item.quantity > variant.stock:
                raise StockInsuficienteError(variant.product.name, variant.stock)

        sync_promotions()
        zone = None
        if data.delivery_method in PICKUP_METHODS:
            settings = ShippingSettings.load()
            if not settings.pickup_enabled:
                raise EnvioNoDisponibleError('Por ahora no está disponible recoger en tienda.')
            estimate = settings.pickup_note
        else:
            zone = find_zone(data.shipping_department, data.shipping_city)
            if zone is None or not zone.is_active:
                raise EnvioNoDisponibleError('Todavía no hacemos envíos a ese lugar.')
            if not zone.cash_on_delivery and CASH_ON_DELIVERY in data.payment_method.lower():
                raise EnvioNoDisponibleError('En ese lugar no está disponible el pago contra entrega.')
            estimate = 'Te confirmamos el valor y la fecha del envío' if zone.requires_quote else estimate_for(zone)

        previous_orders = Order.objects.filter(customer=customer).exclude(status=OrderStatus.CANCELADO).count()
        order_number = previous_orders + 1

        order = Order.objects.create(
            customer=customer,
            status=OrderStatus.PENDIENTE,
            shipping_city=data.shipping_city,
            shipping_address=data.shipping_address,
            payment_method=data.payment_method,
            delivery_method=data.delivery_method,
            delivery_estimate=estimate,
            number=f'PED-{Order.all_objects.count() + 1:06d}',
            shipping_quote_pending=bool(zone and zone.requires_quote),
            subtotal=Decimal('0'),
            total=Decimal('0'),
        )

        order_subtotal = Decimal('0')
        for item in items:
            variant = item.variant
            price = variant.active_price
            if price is None:
                raise EntityNotFoundError(f'El producto "{variant.product.name}" no tiene un precio activo.')

            OrderLine.objects.create(
                order=order,
                variant=variant,
                product_name=variant.product.name,
                sku=variant.sku,
                presentation=variant.presentation,
                quantity=item.quantity,
                unit_price=price.amount,
            )
            order_subtotal += price.amount * item.quantity
            ProductVariant.objects.filter(id=variant.id).update(stock=F('stock') - item.quantity)

        discount_amount, discount_reason = Decimal('0'), ''
        if order_number == LOYALTY_MILESTONE_ORDER_NUMBER:
            discount_amount = (order_subtotal * LOYALTY_DISCOUNT_RATE).quantize(Decimal('0.01'))
            discount_reason = LOYALTY_DISCOUNT_REASON
        best = best_discount(customer, order_subtotal, data.discount_code, discount_amount, discount_reason)

        shipping_cost = cost_for(zone, order_subtotal) if zone and not zone.requires_quote else Decimal('0')
        discount_amount, discount_reason = best.amount, best.reason
        if best.code:
            order.discount_code = best.code.code
            order.seller = best.code.seller
            order.seller_name = best.code.seller.full_name if best.code.seller else ''
            if best.used_code:
                DiscountCode.objects.filter(pk=best.code.pk).update(uses_count=F('uses_count') + 1)

        order.subtotal = order_subtotal
        order.shipping_cost = shipping_cost
        order.discount_amount = discount_amount
        order.discount_reason = discount_reason
        order.total = order_subtotal - discount_amount + shipping_cost
        order.save()

        OrderStatusHistory.objects.create(order=order, from_status='', to_status=OrderStatus.PENDIENTE)
        cart.items.all().delete()

        transaction.on_commit(lambda: send_order_confirmation_email.delay(str(order.id)), robust=True)
        return order


class ChangeOrderStatusUseCase:
    @transaction.atomic
    def execute(self, order_id: str, target_status: str, changed_by=None, note: str = '') -> Order:
        try:
            order = Order.objects.select_for_update().get(id=order_id)
        except Order.DoesNotExist as exc:
            raise EntityNotFoundError('El pedido solicitado no existe.') from exc

        if not OrderStatus.can_transition(order.status, target_status):
            raise TransicionEstadoInvalidaError(order.status, target_status)

        if target_status == OrderStatus.CANCELADO and order.discount_code:
            DiscountCode.objects.filter(code=order.discount_code, uses_count__gt=0).update(uses_count=F('uses_count') - 1)
        if target_status in (OrderStatus.CANCELADO, OrderStatus.DEVUELTO):
            for line in order.lines.select_related('variant'):
                ProductVariant.objects.filter(id=line.variant_id).update(stock=F('stock') + line.quantity)

        previous_status = order.status
        order.status = target_status
        order.save(update_fields=['status'])
        OrderStatusHistory.objects.create(
            order=order, from_status=previous_status, to_status=target_status,
            changed_by=changed_by, note=note,
        )
        if target_status == OrderStatus.ENTREGADO:
            Referral.objects.filter(referred=order.customer, status='PENDIENTE').update(status='VALIDADO')
        transaction.on_commit(lambda: send_order_status_update_email.delay(str(order.id)), robust=True)
        return order
