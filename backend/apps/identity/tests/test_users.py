import pytest
from rest_framework.test import APIClient

from apps.identity.infrastructure.models import Role, User

pytestmark = pytest.mark.django_db
URL = '/api/v1/auth/users/'
PASSWORD = 'ClaveSegura2026*'


def client_for(role, email=None):
    user = User.objects.create_user(email or f'{role.lower()}@users.test', PASSWORD, first_name=role,
                                    role=Role.objects.get_or_create(name=role)[0])
    client = APIClient()
    client.force_authenticate(user)
    client.user = user
    return client


def test_admin_manages_staff_accounts():
    admin = client_for('ADMIN')
    data = {'email': 'Ana@users.test', 'first_name': 'Ana', 'role': 'VENDEDOR', 'password': PASSWORD}
    created = admin.post(URL, data, format='json')
    assert created.status_code == 201, created.data
    assert 'password' not in created.data and created.data['email'] == 'ana@users.test'
    assert admin.post(URL, data, format='json').status_code == 400  # correo repetido
    assert APIClient().post('/api/v1/auth/login/', {'email': 'ana@users.test', 'password': PASSWORD}, format='json').status_code == 200

    detail = f'{URL}{created.data["id"]}/'
    assert admin.patch(detail, {'role': 'CONTABILIDAD', 'is_active': False}, format='json').status_code == 200
    assert APIClient().post('/api/v1/auth/login/', {'email': 'ana@users.test', 'password': PASSWORD}, format='json').status_code == 401
    assert admin.patch(detail, {'password': '123'}, format='json').status_code == 400

    assert admin.delete(detail).status_code == 204
    assert admin.get(detail).status_code == 404
    again = admin.post(URL, data, format='json')  # se puede volver a crear
    assert again.status_code == 201 and again.data['is_active'] and again.data['role'] == 'VENDEDOR'


def test_guards():
    admin = client_for('ADMIN')
    mine = f'{URL}{admin.user.id}/'
    assert admin.delete(mine).status_code == 400
    assert admin.patch(mine, {'is_active': False}, format='json').status_code == 400
    assert admin.patch(mine, {'role': 'VENDEDOR'}, format='json').status_code == 400
    assert admin.post(URL, {'email': 'x@users.test', 'first_name': 'X', 'role': 'CLIENTE', 'password': PASSWORD}, format='json').status_code == 400
    employee = client_for('EMPLEADO')
    assert admin.patch(f'{URL}{employee.user.id}/', {'role': 'ADMIN'}, format='json').status_code == 400


def test_only_admin():
    for role in ('VENDEDOR', 'CONTABILIDAD', 'CLIENTE'):
        assert client_for(role).get(URL).status_code == 403
    assert APIClient().get(URL).status_code == 401
