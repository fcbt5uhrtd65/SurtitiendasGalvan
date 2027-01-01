from io import BytesIO

import pytest
from openpyxl import load_workbook
from rest_framework.test import APIClient

from apps.hr.models import Employee
from apps.identity.infrastructure.models import Role, User

pytestmark = pytest.mark.django_db
URL = '/api/v1/hr/emergency-contacts/'


def client(role):
    row, _ = Role.objects.get_or_create(name=role)
    api = APIClient()
    api.force_authenticate(User.objects.create_user(f'{role}@x.co'.lower(), 'ClaveSegura123', role=row))
    return api


def test_emergency_contacts_access_filters_and_export():
    Employee.objects.create(code='1', first_name='José', last_name='Peña', doc_number='123', salary=2000000,
                            data={'emergency_name': '=1+1', 'emergency_phone': '3000000000', 'eps': 'Sura'})
    Employee.objects.create(code='2', first_name='Ana', last_name='Ruiz', doc_number='456', data={'emergency_name': 'Luz'})
    Employee.objects.create(code='3', first_name='Retirado', last_name='X', doc_number='789', status='RETIRADO')

    for role in ('CLIENTE', 'VENDEDOR', 'PEDIDOS'):
        assert client(role).get(URL).status_code == 403
    siso = client('SEGURIDAD_SALUD')
    data = siso.get(URL).data
    assert (data['total'], data['missing']) == (2, 1)
    assert not {'salary', 'doc_number'} & set(data['rows'][0])
    assert [r['name'] for r in siso.get(f'{URL}?q=jose pena').data['rows']] == ['José Peña']
    assert [r['name'] for r in siso.get(f'{URL}?missing=1').data['rows']] == ['Ana Ruiz']
    assert siso.post(URL, {}).status_code == 405

    sheet = load_workbook(BytesIO(siso.get(f'{URL}?export=xlsx&q=jose').content)).active
    assert sheet.max_row == 2 and sheet['H2'].value == "'=1+1"


def test_hr_role_runs_human_resources_but_not_accounts():
    hr = client('RRHH')
    assert hr.get(URL).status_code == 200
    created = hr.post('/api/v1/hr/employees/', {'first_name': 'Luz', 'last_name': 'Mar', 'doc_number': '55'}, format='json')
    assert created.status_code == 201, created.data
    assert len(hr.get('/api/v1/hr/employees/').data['results']) == 1
    for path in ('/api/v1/auth/users/', '/api/v1/accounting/employees/', '/api/v1/carriers/'):
        assert hr.get(path).status_code in (403, 404), path
    assert client('PEDIDOS').post('/api/v1/hr/employees/', {}, format='json').status_code == 403
