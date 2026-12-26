"""Promociones: se guardan como precio rebajado + precio anterior, así carrito y pedidos las respetan."""
from decimal import ROUND_HALF_UP, Decimal

from django.db import transaction

from apps.catalog.application.use_cases import UpdateVariantPriceUseCase
from apps.catalog.infrastructure.models import ProductVariant


def _promo_price(base: Decimal, kind: str, value: Decimal) -> Decimal:
    if kind == 'percent':
        return (base * (100 - value) / 100).quantize(Decimal('1'), rounding=ROUND_HALF_UP)
    if kind == 'amount':
        return base - value
    return value


@transaction.atomic
def apply_promotion(variants: list[ProductVariant], kind: str, value: Decimal) -> tuple[int, int]:
    """Devuelve (rebajadas, omitidas). Una promoción nueva reemplaza a la anterior, no se acumula."""
    updated = skipped = 0
    for variant in variants:
        price = variant.active_price
        if not price:
            skipped += 1
            continue
        base = variant.original_price if variant.is_on_sale else price.amount
        new_price = _promo_price(base, kind, value)
        if not 0 < new_price < base:
            skipped += 1
            continue
        variant.original_price = base
        variant.save(update_fields=['original_price'])
        UpdateVariantPriceUseCase().execute(str(variant.id), new_price)
        updated += 1
    return updated, skipped


@transaction.atomic
def remove_promotion(variants: list[ProductVariant]) -> tuple[int, int]:
    updated = skipped = 0
    for variant in variants:
        if not variant.is_on_sale:
            skipped += 1
            continue
        UpdateVariantPriceUseCase().execute(str(variant.id), variant.original_price)
        variant.original_price = None
        variant.save(update_fields=['original_price'])
        updated += 1
    return updated, skipped
