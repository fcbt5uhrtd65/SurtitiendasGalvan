"""Contactos de emergencia (SST): solo consulta, sin documentos, salarios ni cuentas."""
import unicodedata
from io import BytesIO

from django.http import HttpResponse
from openpyxl import Workbook
from openpyxl.styles import Font
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.hr.models import Employee
from apps.identity.interfaces.permissions import IsSafety

# Quienes siguen vinculados: trabajando, de vacaciones, incapacitados o en licencia.
WORKING = ['ACTIVO', 'VACACIONES', 'INCAPACIDAD', 'LICENCIA']

COLUMNS = [
    ('name', 'Empleado'), ('phone', 'Celular del empleado'), ('position', 'Cargo'), ('area', 'Área'), ('sede', 'Sede'),
    ('eps', 'EPS'), ('arl', 'ARL'), ('contact_name', 'Contacto de emergencia'), ('contact_relationship', 'Parentesco'),
    ('contact_phone', 'Celular'), ('contact_phone_alt', 'Otro teléfono'), ('contact_address', 'Dirección'),
]


def plain(value) -> str:
    text = unicodedata.normalize('NFD', str(value or ''))
    return ''.join(c for c in text if not unicodedata.combining(c)).lower()


def row(employee: Employee) -> dict:
    data = employee.data or {}
    get = lambda key: str(data.get(key) or '').strip()
    result = {
        'id': str(employee.pk), 'name': employee.full_name, 'status': employee.get_status_display(),
        'phone': get('phone') or get('mobile'), 'position': employee.position, 'area': employee.area,
        'sede': employee.sede.name if employee.sede else '', 'eps': get('eps'), 'arl': get('arl'),
        'contact_name': get('emergency_name'), 'contact_relationship': get('emergency_relationship'),
        'contact_phone': get('emergency_phone'), 'contact_phone_alt': get('emergency_phone_alt'),
        'contact_address': get('emergency_address'),
    }
    result['missing'] = not result['contact_name'] or not (result['contact_phone'] or result['contact_phone_alt'])
    return result


class EmergencyContactsView(APIView):
    permission_classes = [IsSafety]

    def get(self, request):
        employees = Employee.objects.filter(status__in=WORKING).select_related('sede').order_by('first_name', 'last_name')
        everyone = [row(employee) for employee in employees]
        params = request.query_params
        words = plain(params.get('q')).split()
        rows = [
            r for r in everyone
            if (not params.get('sede') or r['sede'] == params['sede'])
            and (not params.get('area') or r['area'] == params['area'])
            and (params.get('missing') != '1' or r['missing'])
            and all(w in plain(' '.join(str(v) for v in r.values())) for w in words)
        ]
        if params.get('export') == 'xlsx':
            return self.excel(rows)
        return Response({
            'rows': rows,
            'total': len(everyone),
            'missing': sum(r['missing'] for r in everyone),
            'sedes': sorted({r['sede'] for r in everyone if r['sede']}),
            'areas': sorted({r['area'] for r in everyone if r['area']}),
        })

    def excel(self, rows):
        book = Workbook()
        sheet = book.active
        sheet.title = 'Contactos de emergencia'
        sheet.append([title for _, title in COLUMNS])
        for item in rows:
            # El apóstrofo evita que Excel ejecute como fórmula lo que alguien haya escrito.
            sheet.append([f"'{v}" if v.startswith(('=', '+', '-', '@')) else v for v in (item[key] for key, _ in COLUMNS)])
        for cell in sheet[1]:
            cell.font = Font(bold=True)
        for column in sheet.columns:
            sheet.column_dimensions[column[0].column_letter].width = min(40, max(len(str(c.value or '')) for c in column) + 3)
        sheet.freeze_panes = 'B2'
        output = BytesIO()
        book.save(output)
        response = HttpResponse(output.getvalue(), content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        response['Content-Disposition'] = 'attachment; filename="contactos-de-emergencia.xlsx"'
        return response
