"""Recorre crear, leer, editar y borrar de cada recurso de la aplicación."""
import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from apps.catalog.infrastructure.models import Category
from apps.identity.infrastructure.models import Role, User

pytestmark = pytest.mark.django_db
PASSWORD = 'ClaveSegura2026*'


def client_for(role, email=None):
    user = User.objects.create_user(email or f'{role.lower()}@crud.test', PASSWORD, first_name=role, last_name='Crud',
                                    role=Role.objects.get_or_create(name=role)[0])
    client = APIClient()
    client.force_authenticate(user)
    client.user = user
    return client


def pdf(name='a.pdf'):
    return SimpleUploadedFile(name, b'%PDF-1.4 prueba', content_type='application/pdf')


def ok(response, *codes):
    assert response.status_code in (codes or (200, 201, 204)), (response.status_code, getattr(response, 'data', None))
    return response.data if hasattr(response, 'data') else None


def test_categories_and_products():
    admin = client_for('ADMIN')
    url = '/api/v1/catalog/categories/'
    category = ok(admin.post(url, {'name': 'Útiles escolares'}, format='json'))
    assert category['slug'] == 'utiles-escolares'
    ok(admin.post(url, {'name': 'útiles escolares'}, format='json'), 400)
    ok(admin.patch(f'{url}{category["id"]}/', {'name': 'Escolar'}, format='json'))

    product = ok(admin.post('/api/v1/catalog/products/', {'name': 'Regla', 'category': category['id'], 'price': 2000, 'stock': 3}, format='json'))
    detail = f'/api/v1/catalog/products/{product["id"]}/'
    ok(admin.patch(detail, {'name': 'Regla 30 cm', 'price': 2500, 'stock': 8}, format='json'))
    ok(admin.delete(f'{url}{category["id"]}/'), 400)  # todavía tiene un producto
    ok(admin.delete(detail))
    ok(admin.get(detail), 404)
    ok(admin.delete(f'{url}{category["id"]}/'))
    assert not Category.objects.filter(id=category['id']).exists()
    again = ok(admin.post(url, {'name': 'Útiles escolares'}, format='json'))
    assert again['slug'] == 'utiles-escolares'


def test_profile_password_addresses_and_cancel_order():
    admin, buyer = client_for('ADMIN'), client_for('CLIENTE')
    ok(buyer.patch('/api/v1/auth/me/', {'first_name': 'Ana', 'phone': '3001112233'}, format='json'))
    ok(buyer.post('/api/v1/auth/change-password/', {'current_password': 'mala', 'new_password': 'OtraClave2026*'}, format='json'), 400)
    ok(buyer.post('/api/v1/auth/change-password/', {'current_password': PASSWORD, 'new_password': 'OtraClave2026*'}, format='json'))
    buyer.user.refresh_from_db()
    assert buyer.user.check_password('OtraClave2026*')

    url = '/api/v1/customers/addresses/'
    address = ok(buyer.post(url, {'label': 'Casa', 'city': 'Barranquilla', 'address_line': 'Calle 1', 'is_default': True}, format='json'))
    ok(buyer.patch(f'{url}{address["id"]}/', {'address_line': 'Calle 2'}, format='json'))
    ok(buyer.delete(f'{url}{address["id"]}/'))

    category = Category.objects.create(name='Prueba', slug='prueba')
    product = ok(admin.post('/api/v1/catalog/products/', {'name': 'Borrador', 'category': str(category.id), 'price': 1000, 'stock': 5}, format='json'))
    variant = product['variants'][0]['id']
    ok(buyer.post('/api/v1/cart/', {'variant_id': variant, 'quantity': 1}, format='json'))
    ok(buyer.patch(f'/api/v1/cart/items/{variant}/', {'quantity': 2}, format='json'))
    ok(buyer.delete(f'/api/v1/cart/items/{variant}/'))
    ok(buyer.post('/api/v1/cart/', {'variant_id': variant, 'quantity': 2}, format='json'))
    order = ok(buyer.post('/api/v1/checkout/', {'shipping_city': 'B', 'shipping_address': 'C 1', 'payment_method': 'Contra entrega', 'delivery_method': 'Domicilio'}, format='json'))
    other = client_for('CLIENTE', 'otro@crud.test')
    ok(other.post(f'/api/v1/orders/{order["id"]}/cancel/'), 404)
    assert ok(buyer.post(f'/api/v1/orders/{order["id"]}/cancel/'))['status'] == 'CANCELADO'
    ok(buyer.post(f'/api/v1/orders/{order["id"]}/cancel/'), 400)
    assert ok(admin.get(f'/api/v1/catalog/products/{product["id"]}/'))['stock'] == 5  # vuelve al inventario


def test_customers_admin():
    admin, buyer = client_for('ADMIN'), client_for('CLIENTE')
    client_for('EMPLEADO'), client_for('CONTABILIDAD')
    ok(buyer.get('/api/v1/customers/me/'))
    rows = ok(admin.get('/api/v1/customers/'))['results']
    assert [r['email'] for r in rows] == ['cliente@crud.test']
    url = f'/api/v1/customers/{rows[0]["id"]}/'
    ok(admin.post('/api/v1/customers/', {}, format='json'), 405)
    edited = ok(admin.patch(url, {'first_name': 'Nuevo', 'phone': '301'}, format='json'))
    assert (edited['first_name'], edited['phone']) == ('Nuevo', '301')
    ok(admin.patch(url, {'is_active': False}, format='json'))
    buyer.user.refresh_from_db()
    assert not buyer.user.is_active
    ok(admin.patch(url, {'is_active': True}, format='json'))
    buyer.user.refresh_from_db()
    assert buyer.user.is_active


def test_accounting_users_and_payment_accounts():
    admin = client_for('ADMIN')
    url = '/api/v1/accounting/employees/'
    person = ok(admin.post(url, {'email': 'conta2@crud.test', 'first_name': 'Caro'}, format='json'))
    ok(admin.patch(f'{url}{person["id"]}/', {'first_name': 'Carolina', 'phone': '302'}, format='json'))
    ok(admin.post(f'{url}{person["id"]}/set-password/', {'password': 'NuevaClave2026*'}, format='json'))
    worker = APIClient()
    worker.force_authenticate(User.objects.get(email='conta2@crud.test'))
    accounts = '/api/v1/accounting/payment-accounts/'
    body = {'issue_date': '2026-12-01', 'contractor_name': 'Juan', 'contractor_document': '1041771426', 'client_name': 'SG',
            'description': 'Trabajo', 'amount': 100000}
    account = ok(worker.post(accounts, body, format='json'))
    assert ok(worker.patch(f'{accounts}{account["id"]}/', {'amount': 150000}, format='json'))['consecutive'] == account['consecutive']
    worker.get('/api/v1/customers/me/')  # la persona también entró a la tienda
    ok(admin.delete(f'{url}{person["id"]}/'))
    ok(admin.post(url, {'email': 'conta2@crud.test', 'first_name': 'Otra'}, format='json'))
    ok(admin.delete(f'{accounts}{account["id"]}/'))


def test_human_resources(settings, tmp_path):
    settings.PRIVATE_MEDIA_ROOT = tmp_path
    admin = client_for('ADMIN')
    base = '/api/v1/hr/'
    sede = ok(admin.post(f'{base}sedes/', {'name': 'Centro'}, format='json'))
    ok(admin.patch(f'{base}sedes/{sede["id"]}/', {'city': 'Barranquilla'}, format='json'))
    area = ok(admin.post(f'{base}options/', {'kind': 'AREA', 'name': 'Caja'}, format='json'))

    body = {'first_name': 'Luis', 'last_name': 'P', 'doc_number': '900', 'email': 'luis@crud.test', 'area': 'Caja', 'sede': sede['id'], 'code': 'L-1'}
    employee = ok(admin.post(f'{base}employees/', body, format='json'))
    detail = f'{base}employees/{employee["id"]}/'
    ok(admin.patch(f'{base}options/{area["id"]}/', {'name': 'Cajas'}, format='json'))
    assert ok(admin.get(detail))['area'] == 'Cajas'
    ok(admin.delete(f'{base}sedes/{sede["id"]}/'))
    assert ok(admin.get(detail))['sede_name'] == ''
    ok(admin.patch(detail, {'position': 'Cajero'}, format='json'))
    document = ok(admin.post(f'{detail}documents/', {'kind': 'otros', 'file': pdf()}, format='multipart'))
    ok(admin.delete(f'{base}documents/{document["id"]}/'))

    request = ok(admin.post(f'{base}requests/', {'employee': employee['id'], 'type': 'PERMISO', 'date_from': '2026-12-28'}, format='multipart'))
    ok(admin.post(f'{base}requests/{request["id"]}/review/', {'status': 'APROBADA'}, format='json'))
    ok(admin.delete(f'{base}requests/{request["id"]}/'))

    policy = ok(admin.post(f'{base}policies/', {'category': 'REGLAMENTO', 'title': 'Reglamento', 'file': pdf()}, format='multipart'))
    ok(admin.post(f'{base}policies/{policy["id"]}/versions/', {'file': pdf('b.pdf')}, format='multipart'))
    ok(admin.patch(f'{base}policies/{policy["id"]}/', {'title': 'Reglamento interno'}, format='multipart'))
    ok(admin.delete(f'{base}policies/{policy["id"]}/'))

    slip = ok(admin.post(f'{base}payslips/', {'employee': employee['id'], 'title': 'Dic', 'period_from': '2026-12-01', 'period_to': '2026-12-15', 'file': pdf()}, format='multipart'))
    ok(admin.patch(f'{base}payslips/{slip["id"]}/', {'status': 'PUBLICADO'}, format='json'))
    ok(admin.delete(f'{base}payslips/{slip["id"]}/'))

    ok(admin.delete(detail))
    ok(admin.post(f'{base}employees/', {**body, 'code': '', 'sede': None}, format='json'))  # mismo documento, de nuevo
    ok(admin.delete(f'{base}options/{area["id"]}/'))
