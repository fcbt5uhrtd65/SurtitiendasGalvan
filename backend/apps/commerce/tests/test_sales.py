import hashlib
from datetime import timedelta
from decimal import Decimal
from io import BytesIO

import pytest
from django.utils import timezone
from openpyxl import load_workbook
from rest_framework.test import APIClient

from apps.catalog.infrastructure.models import Category, Price, Product, ProductVariant
from apps.commerce.infrastructure.models import Order
from apps.identity.infrastructure.models import Role, User

pytestmark = pytest.mark.django_db
API = '/api/v1'


def client(email, role):
    row, _ = Role.objects.get_or_create(name=role)
    api = APIClient()
    api.force_authenticate(User.objects.create_user(email, 'ClaveSegura123', role=row))
    return api


@pytest.fixture
def shop():
    category = Category.objects.create(name='Útiles', slug='utiles')
    product = Product.objects.create(name='Morral', category=category)
    variant = ProductVariant.objects.create(product=product, sku='MOR-1', presentation='Azul', stock=50)
    Price.objects.create(variant=variant, amount=Decimal('200000'), is_active=True)
    return client('admin@x.co', 'ADMIN'), client('cli@x.co', 'CLIENTE'), variant


def buy(api, variant, quantity=1, **extra):
    api.post(f'{API}/cart/', {'variant_id': str(variant.id), 'quantity': quantity}, format='json')
    body = {'shipping_city': 'Barranquilla', 'shipping_department': 'Atlántico', 'shipping_address': 'Calle 1',
            'payment_method': 'Tarjeta', 'delivery_method': 'Envío a domicilio', **extra}
    return api.post(f'{API}/checkout/', body, format='json')


def test_codes_wholesale_and_referrals(shop):
    admin, cli, variant = shop
    today = timezone.localdate()
    code = admin.post(f'{API}/discounts/codes/', {'code': 'ana5', 'name': 'Ana', 'discount_type': 'percent',
                      'discount_value': 5, 'max_uses': 1}, format='json')
    assert code.status_code == 201, code.data
    assert cli.get(f'{API}/discounts/check/?code=ANA5&subtotal=200000').data['amount'] == 10000
    assert buy(cli, variant, discount_code='NOEXISTE').status_code == 400
    order = buy(cli, variant, discount_code='ANA5')
    assert order.status_code == 201, order.data
    assert order.data['discount_amount'] == '20000.00'  # la compra fallida dejó el carrito con 1 and order.data['number'] == 'PED-000001'
    assert order.data['lines'][0]['sku'] == 'MOR-1'
    assert cli.get(f'{API}/discounts/check/?code=ANA5&subtotal=200000').status_code == 400  # agotado

    profile = cli.get(f'{API}/customers/me/').data
    assert 'notes' not in profile
    changed = admin.patch(f'{API}/customers/{profile["id"]}/', {'purchase_mode': 'MAYORISTA'}, format='json')
    assert changed.data['wholesale_code'].startswith('MAY-')
    assert buy(cli, variant, 2).data['discount_amount'] == '40000.00'

    friend = client('nuevo@x.co', 'CLIENTE')
    mine = cli.get(f'{API}/customers/my-referral/').data['code']
    assert friend.post(f'{API}/customers/my-referral/', {'code': mine}, format='json').status_code == 200
    assert cli.post(f'{API}/customers/my-referral/', {'code': mine}, format='json').status_code == 400


def test_scheduled_promotion_starts_and_ends(shop):
    admin, _, variant = shop
    today = timezone.localdate()
    body = {'name': 'Regreso', 'discount_type': 'percent', 'discount_value': 10, 'scope': 'category',
            'target': 'utiles', 'starts_at': str(today), 'ends_at': str(today + timedelta(days=3))}
    created = admin.post(f'{API}/discounts/promotions/', body, format='json')
    assert created.status_code == 201, created.data
    assert ProductVariant.objects.get(pk=variant.pk).active_price.amount == 180000
    assert admin.delete(f'{API}/discounts/promotions/{created.data["id"]}/').status_code == 204
    assert ProductVariant.objects.get(pk=variant.pk).active_price.amount == 200000


def test_shipment_return_restocks_and_manual_payment(shop):
    admin, cli, variant = shop
    order = buy(cli, variant, 2).data
    url = f'{API}/orders/{order["id"]}'
    assert cli.post(f'{url}/payment/', {}, format='json').status_code == 403
    assert admin.post(f'{url}/shipment/', {'tracking_number': '1'}, format='json').status_code == 400
    paid = admin.post(f'{url}/payment/', {}, format='json').data
    assert paid['payment_status'] == 'PAGADO' and paid['status'] == 'CONFIRMADO'
    admin.post(f'{url}/change_status/', {'status': 'EMPACADO'}, format='json')
    carrier = admin.get(f'{API}/carriers/').data[0]['id']
    sent = admin.post(f'{url}/shipment/', {'carrier': carrier, 'tracking_number': 'G-9'}, format='json').data
    assert sent['shipment']['status'] == 'GUIA_GENERADA'
    assert admin.post(f'{url}/shipment/', {'status': 'RECOGIDO'}, format='json').data['status'] == 'ENVIADO'
    assert admin.post(f'{url}/shipment/', {'status': 'DEVUELTO'}, format='json').data['status'] == 'DEVUELTO'
    assert ProductVariant.objects.get(pk=variant.pk).stock == 50


def test_wompi_only_accepts_signed_events(shop, settings):
    _, cli, variant = shop
    assert buy(cli, variant).data['pay_url'] == ''  # sin llaves no hay botón de pago
    settings.WOMPI_PUBLIC_KEY, settings.WOMPI_INTEGRITY_SECRET, settings.WOMPI_EVENTS_SECRET = 'pub_test_x', 'i', 'e'
    order = buy(cli, variant).data
    assert 'signature%3Aintegrity=' in order['pay_url']
    cents = int(Decimal(order['total']) * 100)
    reference = f'{order["number"]}-{cents}'

    def event(amount, secret):
        text = f't1APPROVED{amount}1700000000{secret}'
        return {'event': 'transaction.updated', 'timestamp': 1700000000,
                'data': {'transaction': {'id': 't1', 'status': 'APPROVED', 'amount_in_cents': amount, 'reference': reference}},
                'signature': {'properties': ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'],
                              'checksum': hashlib.sha256(text.encode()).hexdigest().upper()}}

    hook = APIClient()
    url = f'{API}/payments/wompi/webhook/'
    assert hook.post(url, event(cents, 'otro'), format='json').status_code == 401
    assert hook.post(url, event(100, 'e'), format='json').status_code == 200  # monto distinto: no paga
    assert Order.objects.get(pk=order['id']).payment_status == 'PENDIENTE'
    assert hook.post(url, event(cents, 'e'), format='json').status_code == 200
    assert hook.post(url, event(cents, 'e'), format='json').status_code == 200
    assert Order.objects.get(pk=order['id']).payment_status == 'PAGADO'


def test_orders_role_manages_shipments(shop):
    admin, cli, variant = shop
    orders, seller = client('pedidos@x.co', 'PEDIDOS'), client('vende@x.co', 'VENDEDOR')
    first, second = buy(cli, variant).data, buy(cli, variant).data
    carrier = orders.post(f'{API}/carriers/', {'code': 'PRUEBA', 'name': 'Prueba'}, format='json')
    assert carrier.status_code == 201, carrier.data
    for order in (first, second):
        assert orders.post(f'{API}/orders/{order["id"]}/change_status/', {'status': 'CONFIRMADO'}, format='json').status_code == 200
    guide = {'carrier': carrier.data['id'], 'tracking_number': 'G-1'}
    assert seller.post(f'{API}/orders/{first["id"]}/shipment/', guide, format='json').status_code == 403
    assert orders.post(f'{API}/orders/{first["id"]}/shipment/', guide, format='json').status_code == 200
    assert orders.post(f'{API}/orders/{second["id"]}/shipment/', guide, format='json').status_code == 400  # guía repetida
    assert orders.post(f'{API}/orders/{first["id"]}/shipment/', {'status': 'ENTREGADO'}, format='json').status_code == 200
    assert orders.post(f'{API}/orders/{first["id"]}/shipment/', {'status': 'EN_TRANSITO'}, format='json').status_code == 400
    assert orders.get(f'{API}/customers/').status_code == 403


def test_payments_list_filters_and_permissions(shop):
    admin, cli, variant = shop
    order = buy(cli, variant).data
    assert admin.post(f'{API}/orders/{order["id"]}/payment/', {'reference': '=REF-9'}, format='json').status_code == 200
    for role, code in (('PEDIDOS', 200), ('VENDEDOR', 403), ('RRHH', 403)):
        assert client(f'{role}@p.co'.lower(), role).get(f'{API}/payments/').status_code == code
    assert cli.get(f'{API}/payments/').status_code == 403
    data = admin.get(f'{API}/payments/?q=ref-9').data
    assert (data['count'], data['totals']['approved'], data['totals']['amount']) == (1, 1, float(order['total']))
    assert data['rows'][0]['order_number'] == 'PED-000001'
    assert admin.get(f'{API}/payments/?status=REJECTED&from=2026-02-31&page=x').data['count'] == 0
    book = load_workbook(BytesIO(admin.get(f'{API}/payments/?export=xlsx').content))
    assert book.active['G2'].value == "'=REF-9"
