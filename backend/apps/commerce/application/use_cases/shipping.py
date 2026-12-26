import unicodedata
from decimal import Decimal

from apps.commerce.infrastructure.models import ShippingZone

PICKUP_METHODS = {'TIENDA', 'Recoger en tienda'}
CASH_ON_DELIVERY = 'contra entrega'


def normalize(value: str) -> str:
    """Compara lugares sin importar tildes, mayúsculas ni puntuación ("Bogotá D.C." == "bogota dc")."""
    text = unicodedata.normalize('NFD', value or '')
    return ''.join(c for c in text.lower() if c.isalnum())


def find_zone(department: str, city: str) -> ShippingZone | None:
    """La tarifa más específica: ciudad, luego departamento, luego resto del país."""
    department, city = normalize(department), normalize(city)
    zones = list(ShippingZone.objects.all())
    for wanted in ((department, city), (department, ''), ('', '')):
        for zone in zones:
            if (normalize(zone.department), normalize(zone.city)) == wanted:
                return zone
    return None


def cost_for(zone: ShippingZone, subtotal: Decimal) -> Decimal:
    if zone.free_from is not None and subtotal >= zone.free_from:
        return Decimal('0')
    return zone.cost


def estimate_for(zone: ShippingZone) -> str:
    if zone.max_days == 0:
        return 'Entrega el mismo día'
    days = str(zone.max_days) if zone.min_days == zone.max_days else f'{zone.min_days} a {zone.max_days}'
    return f'{days} día hábil' if days == '1' else f'{days} días hábiles'
