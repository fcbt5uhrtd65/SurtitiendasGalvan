import pytest
from rest_framework.test import APIClient

pytestmark = pytest.mark.django_db


@pytest.fixture
def admin_client(admin_user):
    client = APIClient()
    client.force_authenticate(admin_user)
    return client


def _create_employee(client, **overrides):
    payload = {'email': 'contabilidad@surtitiendasgalvan.com', 'first_name': 'Contabilidad', 'password': 'Clave12345x'}
    payload.update(overrides)
    return client.post('/api/v1/accounting/employees/', payload)


def test_admin_crea_empleado_de_contabilidad_y_ve_su_clave(admin_client):
    response = _create_employee(admin_client)
    assert response.status_code == 201
    assert response.data['role'] == 'CONTABILIDAD'
    assert response.data['current_password'] == 'Clave12345x'

    login = APIClient().post('/api/v1/auth/login/', {
        'email': 'contabilidad@surtitiendasgalvan.com', 'password': 'Clave12345x',
    })
    assert login.status_code == 200
    assert login.data['user']['role'] == 'CONTABILIDAD'


def test_clave_se_genera_si_no_se_envia(admin_client):
    response = _create_employee(admin_client, password='')
    assert response.status_code == 201
    assert len(response.data['current_password']) >= 10


def test_cambiar_clave_actualiza_login_y_clave_visible(admin_client):
    employee_id = _create_employee(admin_client).data['id']
    response = admin_client.post(f'/api/v1/accounting/employees/{employee_id}/set-password/', {'password': 'NuevaClave789'})
    assert response.status_code == 200
    assert response.data['current_password'] == 'NuevaClave789'

    login = APIClient().post('/api/v1/auth/login/', {
        'email': 'contabilidad@surtitiendasgalvan.com', 'password': 'NuevaClave789',
    })
    assert login.status_code == 200


def test_eliminar_empleado_revoca_acceso(admin_client):
    employee_id = _create_employee(admin_client).data['id']
    assert admin_client.delete(f'/api/v1/accounting/employees/{employee_id}/').status_code == 204

    login = APIClient().post('/api/v1/auth/login/', {
        'email': 'contabilidad@surtitiendasgalvan.com', 'password': 'Clave12345x',
    })
    assert login.status_code == 401


def test_correo_duplicado_se_rechaza(admin_client):
    _create_employee(admin_client)
    assert _create_employee(admin_client).status_code == 400


def test_contabilidad_no_puede_gestionar_empleados(admin_client):
    _create_employee(admin_client)
    login = APIClient().post('/api/v1/auth/login/', {
        'email': 'contabilidad@surtitiendasgalvan.com', 'password': 'Clave12345x',
    })
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")
    assert client.get('/api/v1/accounting/employees/').status_code == 403


def test_contabilidad_crea_cuentas_de_cobro_con_consecutivo(admin_client):
    _create_employee(admin_client)
    login = APIClient().post('/api/v1/auth/login/', {
        'email': 'contabilidad@surtitiendasgalvan.com', 'password': 'Clave12345x',
    })
    client = APIClient()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")

    payload = {
        'contractor_name': 'Juan Pérez', 'contractor_document': '1.020.304.050', 'issue_date': '2026-10-14',
        'description': 'Instalación de estanterías', 'amount': '350000', 'no_withholding_letter': True,
    }
    first = client.post('/api/v1/accounting/payment-accounts/', payload)
    second = client.post('/api/v1/accounting/payment-accounts/', payload)
    assert first.status_code == 201
    assert (first.data['consecutive'], second.data['consecutive']) == (1, 2)
    assert first.data['no_withholding_letter'] is True


def test_cliente_no_accede_a_cuentas_de_cobro(customer_user):
    client = APIClient()
    client.force_authenticate(customer_user)
    assert client.get('/api/v1/accounting/payment-accounts/').status_code == 403


def test_monto_invalido_se_rechaza(admin_client):
    response = admin_client.post('/api/v1/accounting/payment-accounts/', {
        'contractor_name': 'Juan', 'contractor_document': '123456789', 'issue_date': '2026-10-14',
        'description': 'Trabajo', 'amount': '0',
    })
    assert response.status_code == 400


def test_historial_se_filtra_por_nombre_id_y_fechas(admin_client):
    base = {'contractor_document': '123456789', 'description': 'Trabajo', 'amount': '100000'}
    admin_client.post('/api/v1/accounting/payment-accounts/', {**base, 'contractor_name': 'Ana Gómez', 'issue_date': '2026-08-10'})
    admin_client.post('/api/v1/accounting/payment-accounts/', {**base, 'contractor_name': 'Luis Pérez', 'issue_date': '2026-09-15'})
    url = '/api/v1/accounting/payment-accounts/'

    assert admin_client.get(url, {'name': 'gómez'}).data['count'] == 1
    assert admin_client.get(url, {'id_number': 2}).data['results'][0]['contractor_name'] == 'Luis Pérez'
    assert admin_client.get(url, {'date_from': '2026-09-01'}).data['count'] == 1
    assert admin_client.get(url, {'date_to': '2026-08-31'}).data['count'] == 1
    assert admin_client.get(url, {'page_size': 1}).data['total_pages'] == 2
