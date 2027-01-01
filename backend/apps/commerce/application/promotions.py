"""Aplica y retira las promociones con fecha. Se llama al listar productos y al comprar."""
from django.db import transaction
from django.utils import timezone

from apps.catalog.application.promotions import apply_promotion, remove_promotion
from apps.catalog.infrastructure.models import ProductVariant
from apps.commerce.infrastructure.models import Promotion


def _variants(promotion):
    rows = ProductVariant.objects.filter(product__deleted_at__isnull=True)
    if promotion.scope == 'product':
        return list(rows.filter(product_id=promotion.target))
    return list(rows.filter(product__category__slug=promotion.target))


@transaction.atomic
def sync_promotions() -> None:
    today = timezone.localdate()
    rows = list(Promotion.all_objects.order_by('priority', 'created_at'))

    def live(p):
        return p.deleted_at is None and p.is_active and p.starts_at <= today <= p.ends_at

    ended = [p for p in rows if p.applied and not live(p)]
    for promotion in ended:
        remove_promotion(_variants(promotion))
        promotion.applied = False
        promotion.save(update_fields=['applied', 'updated_at'])
    # Si se retiró alguna, se vuelven a poner las vigentes por si compartían productos.
    for promotion in rows:
        if live(promotion) and (ended or not promotion.applied):
            apply_promotion(_variants(promotion), promotion.discount_type, promotion.discount_value)
            promotion.applied = True
            promotion.save(update_fields=['applied', 'updated_at'])
