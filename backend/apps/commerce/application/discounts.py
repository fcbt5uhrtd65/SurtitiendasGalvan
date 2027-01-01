"""Un pedido lleva un solo descuento: el que más le convenga al cliente."""
from dataclasses import dataclass
from decimal import Decimal

from django.utils import timezone

from apps.commerce.domain.exceptions import EnvioNoDisponibleError
from apps.commerce.infrastructure.models import DiscountCode, WholesaleSettings


@dataclass
class Best:
    amount: Decimal
    reason: str
    code: DiscountCode | None = None
    used_code: bool = False


def find_code(text: str, subtotal: Decimal) -> tuple[DiscountCode, Decimal]:
    """Devuelve el código y cuánto descuenta, o explica por qué no sirve."""
    today = timezone.localdate()
    code = DiscountCode.objects.filter(code__iexact=text.strip()).first()
    if (not code or not code.is_active or (code.starts_at and code.starts_at > today)
            or (code.ends_at and code.ends_at < today)):
        raise EnvioNoDisponibleError('Ese código no existe o ya venció.')
    if code.max_uses is not None and code.uses_count >= code.max_uses:
        raise EnvioNoDisponibleError('Ese código ya se usó todas las veces permitidas.')
    if subtotal < code.min_order_amount:
        raise EnvioNoDisponibleError(f'Ese código pide una compra mínima de ${code.min_order_amount:,.0f}.'.replace(',', '.'))
    value = subtotal * code.discount_value / 100 if code.discount_type == 'percent' else code.discount_value
    return code, min(value, subtotal).quantize(Decimal('1'))


def best_discount(customer, subtotal: Decimal, code_text: str, amount: Decimal, reason: str) -> Best:
    best = Best(amount, reason)
    wholesale = WholesaleSettings.load()
    if wholesale.is_active and customer.purchase_mode == 'MAYORISTA' and subtotal >= wholesale.minimum_purchase:
        value = (subtotal * wholesale.discount_percentage / 100).quantize(Decimal('1'))
        if value > best.amount:
            best = Best(value, f'Precio mayorista: {wholesale.discount_percentage.normalize():f}% de descuento.')
    if code_text.strip():
        code, value = find_code(code_text, subtotal)
        if value > best.amount:
            return Best(value, f'Código {code.code}', code, True)
        best.code = code  # la venta sigue siendo del vendedor aunque gane otro descuento
    return best
