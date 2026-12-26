import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework.test import APIClient

from apps.identity.infrastructure.models import Role, User

pytestmark = pytest.mark.django_db
BASE = '/api/v1/hr'
PDF = b'%PDF-1.4 prueba'


@pytest.fixture(autouse=True)
def private_dir(settings, tmp_path):
    settings.PRIVATE_MEDIA_ROOT = str(tmp_path)


def client_for(user):
    client = APIClient()
    client.force_authenticate(user)
    return client


def make_user(email, role):
    role_obj, _ = Role.objects.get_or_create(name=role)
    return User.objects.create_user(email, 'ClaveSegura123', role=role_obj)


@pytest.fixture
def admin():
    return client_for(make_user('admin@x.co', 'ADMIN'))


def new_employee(admin, document, email='', **extra):
    body = {'first_name': 'Ana', 'last_name': 'Prueba', 'doc_number': document, 'email': email, **extra}
    response = admin.post(f'{BASE}/employees/', body, format='json')
    assert response.status_code == 201, response.data
    return response.data


def portal_client(admin, employee):
    response = admin.post(f'{BASE}/employees/{employee["id"]}/credentials/')
    assert response.status_code == 200, response.data
    return client_for(User.objects.get(email=response.data['email']))


def test_only_admin_manages_employees(admin):
    seller = client_for(make_user('v@x.co', 'VENDEDOR'))
    assert seller.get(f'{BASE}/employees/').status_code == 403
    assert APIClient().get(f'{BASE}/employees/').status_code == 401
    first = new_employee(admin, '1')
    assert first['code'] == 'EMP-00001'
    assert first['pending_documents'] == 9
    assert admin.post(f'{BASE}/employees/', {'first_name': 'B', 'last_name': 'C', 'doc_number': '1'},
                      format='json').status_code == 400


def test_bank_number_is_encrypted(admin):
    from apps.hr.models import Employee
    created = new_employee(admin, '2', data={'account_number': '123456789'})
    assert created['data']['account_number'] == '123456789'
    assert Employee.objects.get(pk=created['id']).data['account_number'] != '123456789'


def test_credentials_never_take_over_existing_accounts(admin):
    employee = new_employee(admin, '3', email='admin@x.co')
    assert admin.post(f'{BASE}/employees/{employee["id"]}/credentials/').status_code == 400
    assert User.objects.get(email='admin@x.co').check_password('ClaveSegura123')


def test_employee_only_sees_own_files_and_requests(admin):
    ana = new_employee(admin, '4', email='ana@x.co')
    beto = new_employee(admin, '5', email='beto@x.co')
    upload = SimpleUploadedFile('v.pdf', PDF)
    slip = admin.post(f'{BASE}/payslips/', {'employee': ana['id'], 'title': 'Quincena', 'period_from': '2026-12-01',
                                           'period_to': '2026-12-15', 'file': upload}, format='multipart')
    assert slip.status_code == 201, slip.data
    ana_client, beto_client = portal_client(admin, ana), portal_client(admin, beto)
    url = f'{BASE}/files/payslip/{slip.data["id"]}/'
    assert beto_client.get(url).status_code == 404
    assert beto_client.get(f'{BASE}/payslips/').data['count'] == 0
    assert ana_client.get(url).status_code == 200
    assert ana_client.get(f'{BASE}/payslips/').data['results'][0]['seen_at']
    assert ana_client.get(f'{BASE}/employees/').status_code == 403

    created = ana_client.post(f'{BASE}/requests/', {'type': 'VACACIONES', 'date_from': '2027-01-04',
                                                   'employee': beto['id']}, format='json')
    assert created.status_code == 201, created.data
    assert str(created.data['employee']) == ana['id']  # no puede pedir a nombre de otro
    review = f'{BASE}/requests/{created.data["id"]}/review/'
    assert ana_client.post(review, {'status': 'APROBADA'}).status_code == 403
    assert beto_client.get(f'{BASE}/requests/').data['count'] == 0
    assert admin.post(review, {'status': 'APROBADA'}).data['status'] == 'APROBADA'


def test_rejects_fake_files_and_loan_without_signature(admin):
    ana = new_employee(admin, '6')
    fake = SimpleUploadedFile('x.pdf', b'<html>no soy pdf</html>')
    response = admin.post(f'{BASE}/employees/{ana["id"]}/documents/', {'kind': 'cedula', 'file': fake}, format='multipart')
    assert response.status_code == 400
    loan = admin.post(f'{BASE}/requests/', {'type': 'PRESTAMO', 'employee': ana['id'],
                                           'details': {'amount': 100000, 'installments': 4}}, format='json')
    assert loan.status_code == 400
