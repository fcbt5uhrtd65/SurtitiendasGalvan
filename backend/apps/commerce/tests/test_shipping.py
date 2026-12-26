from decimal import Decimal

import pytest
from django.urls import reverse
from rest_framework.test import APIClient

from apps.commerce.application.use_cases.shipping import find_zone
from apps.commerce.infrastructure.models import ShippingZone
from apps.identity.infrastructure.models import Role, User

pytestmark = pytest.mark.django_db


def client_for(role):
    role_obj, _ = Role.objects.get_or_create(name=role)
    user = User.objects.create_user(email=f'{role.lower()}@envios.test', password='Clave-larga-123', role=role_obj)
    client = APIClient()
    client.force_authenticate(user)
    return client


def test_most_specific_zone_wins():
    ShippingZone.objects.create(department='Atlántico', cost=7000)
    ShippingZone.objects.create(department='Atlántico', city='Barranquilla', cost=4000, free_from=50000)

    assert find_zone('atlantico', 'BARRANQUILLA').cost == Decimal('4000')
    assert find_zone('Atlántico', 'Soledad').cost == Decimal('7000')
    assert find_zone('Antioquia', 'Medellín').cost == Decimal('9000')


def test_quote_applies_free_shipping_and_blocked_places():
    ShippingZone.objects.create(department='Amazonas', is_active=False)
    url = reverse('shipping-quote')

    paid = APIClient().get(url, {'department': 'Antioquia', 'subtotal': 10000}).data
    free = APIClient().get(url, {'department': 'Antioquia', 'subtotal': 80000}).data
    blocked = APIClient().get(url, {'department': 'Amazonas', 'subtotal': 10000}).data

    assert (paid['cost'], free['cost']) == (Decimal('9000'), Decimal('0'))
    assert blocked == {'available': False}
    assert APIClient().get(url, {'subtotal': 'NaN'}).status_code == 400


def test_only_admin_manages_zones_and_default_cannot_be_deleted():
    url = reverse('shipping-zone-list')
    assert client_for(Role.Name.VENDEDOR).post(url, {'department': 'Cesar', 'cost': 1}).status_code == 403

    admin = client_for(Role.Name.ADMIN)
    created = admin.post(url, {'department': 'Cesar', 'cost': 12000, 'free_from': None}, format='json')
    assert created.status_code == 201
    assert admin.post(url, {'department': 'cesar', 'cost': 1}).status_code == 400

    default = ShippingZone.objects.get(department='')
    assert admin.delete(reverse('shipping-zone-detail', args=[default.id])).status_code == 400
    assert admin.delete(reverse('shipping-zone-detail', args=[created.data['id']])).status_code == 204
