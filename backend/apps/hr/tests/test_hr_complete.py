from datetime import date

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from apps.hr.holidays import holidays
from apps.hr.payroll import days_360, split_hours
from apps.hr.tests.test_hr import BASE, admin, new_employee, portal_client, private_dir  # noqa: F401

pytestmark = pytest.mark.django_db


def test_holidays_and_hour_split():
    days = holidays(2026)
    assert len(days) == 18
    assert days[date(2026, 4, 3)] == 'Viernes Santo'
    assert days[date(2026, 6, 15)] == 'Sagrado Corazón'
    assert split_hours(date(2026, 12, 1), '17:00', '21:00') == {'DIURNA': 2, 'NOCTURNA': 2}
    assert days_360(date(2027, 2, 16), date(2027, 2, 28)) == 15


def test_payroll_with_overtime_loan_and_approval(admin):
    ana = new_employee(admin, '10', email='ana@x.co', salary=2100000, hire_date='2026-01-01')
    client = portal_client(admin, ana)
    extra = client.post(f'{BASE}/requests/', {'type': 'HORAS_EXTRAS', 'details': {
        'shifts': [{'date': '2026-12-02', 'from': '17:00', 'to': '19:00'}]}}, format='json')
    loan = client.post(f'{BASE}/requests/', {'type': 'PRESTAMO', 'details': {
        'amount': 300000, 'installments': 3, 'first_cut': '2026-12-15', 'signature': 'data:image/png;base64,AA'}},
        format='json')
    assert admin.post(f'{BASE}/requests/{extra.data["id"]}/review/', {'status': 'APROBADA'}).status_code == 200
    assert admin.post(f'{BASE}/requests/{loan.data["id"]}/review/',
                      {'status': 'APROBADA', 'approved_amount': 400000}).status_code == 400
    assert admin.post(f'{BASE}/requests/{loan.data["id"]}/review/',
                      {'status': 'APROBADA', 'approved_amount': 200000}).status_code == 200

    body = {'label': 'Q1', 'period_from': '2026-12-01', 'period_to': '2026-12-15'}
    period = admin.post(f'{BASE}/periods/', body, format='json')
    assert period.status_code == 201, period.data
    assert admin.post(f'{BASE}/periods/', body, format='json').status_code == 400  # fechas cruzadas
    url = f'{BASE}/periods/{period.data["id"]}'
    assert admin.post(f'{url}/calculate/').data['employees'] == 1
    row = admin.get(f'{BASE}/payrolls/').data['results'][0]
    amounts = {i['code']: i['amount'] for i in row['items']}
    assert amounts == {'SUELDO': 1050000, 'TRANSPORTE': 124548, 'HE_DIURNA': 25000,
                       'SALUD': 43000, 'PENSION': 43000, 'PRESTAMO': 66666}
    assert client.get(f'{BASE}/payrolls/').data['count'] == 0  # aún no está aprobada

    bonus = admin.post(f'{BASE}/payrolls/{row["id"]}/items/',
                       {'type': 'DEVENGO', 'concept': 'Bono', 'amount': 50000}, format='json')
    assert bonus.status_code == 200, bonus.data
    admin.post(f'{url}/calculate/')  # recalcular conserva el bono
    assert any(i['concept'] == 'Bono' for i in admin.get(f'{BASE}/payrolls/').data['results'][0]['items'])
    assert admin.post(f'{url}/advance/').data['status'] == 'APROBADO'
    assert admin.post(f'{url}/calculate/').status_code == 400
    assert client.get(f'{BASE}/payrolls/').data['count'] == 1


def test_biometric_import_builds_attendance(admin):
    ana = new_employee(admin, '11', data={'biometric_code': '7'})
    text = '7\t2026-12-01 07:58:00\t1\n7\t2026-12-01 07:59:00\n7,2026-12-01,12:00\n7;01/12/2026;13:00\n' \
           '7 2026-12-01 17:05\n99 2026-12-01 08:00\nbasura\n'
    send = lambda: admin.post(f'{BASE}/attendance/import/', {'file': SimpleUploadedFile('h.txt', text.encode())},
                              format='multipart').data
    result = send()
    assert (result['matched'], result['duplicated'], result['unmatched'], result['ignored']) == (4, 1, 1, 1)
    assert send()['duplicated'] == 6  # volver a subir no duplica
    row = admin.get(f'{BASE}/attendance/?employee={ana["id"]}').data['results'][0]
    assert (row['check_in'], row['break_start'], row['break_end'], row['check_out']) == (
        '07:58:00', '12:00:00', '13:00:00', '17:05:00')
    fix = f'{BASE}/attendance/{row["id"]}/'
    assert admin.patch(fix, {'check_out': '18:00'}, format='json').status_code == 400  # falta el motivo
    assert admin.patch(fix, {'check_out': '18:00', 'correction_reason': 'x'}, format='json').data['source'] == 'CORRECCION'


def test_history_contracts_and_private_scope(admin):
    ana = new_employee(admin, '12', email='c@x.co', salary=1000000, position='Cajera')
    beto = new_employee(admin, '13', email='d@x.co')
    admin.patch(f'{BASE}/employees/{ana["id"]}/', {'salary': 1200000, 'data': {'account_number': '999'}}, format='json')
    trail = admin.get(f'{BASE}/employees/{ana["id"]}/trajectory/').data
    assert [s['new'] for s in trail['salaries']] == [1200000, 1000000]
    history = admin.get(f'{BASE}/employees/{ana["id"]}/history/').data
    assert '999' not in str(history)
    for _ in range(2):
        assert admin.post(f'{BASE}/contracts/', {'employee': ana['id'], 'contract_type': 'Término fijo',
                          'start_date': '2026-01-01', 'base_salary': 1000000}, format='json').status_code == 201
    assert [c['is_active'] for c in admin.get(f'{BASE}/contracts/').data['results']].count(True) == 1
    other = portal_client(admin, beto)
    assert other.get(f'{BASE}/contracts/').data['count'] == 0
    assert other.get(f'{BASE}/employees/{ana["id"]}/trajectory/').status_code == 403
    assert other.post(f'{BASE}/schedules/', {}).status_code == 403
