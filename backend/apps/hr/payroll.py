"""Liquidación de nómina (mes de 30 días). Recargos según los valores del año."""
from datetime import date, datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal

from apps.hr import models
from apps.hr.holidays import holidays

NIGHT_STARTS, NIGHT_ENDS = 19, 6


def pesos(value) -> int:
    return int(Decimal(value).quantize(Decimal('1'), rounding=ROUND_HALF_UP))


def parameters(year: int) -> models.LegalParameter:
    row = (models.LegalParameter.objects.filter(year=year).first()
           or models.LegalParameter.objects.filter(year__lt=year).order_by('-year').first())
    if row is None:
        raise ValueError(f'Faltan los valores de ley para {year}.')
    return row


def days_360(start: date, end: date) -> int:
    """Días del periodo con meses de 30: una quincena siempre son 15, aun en febrero."""
    first = min(start.day, 30)
    last = 30 if (end + timedelta(days=1)).month != end.month else min(end.day, 30)
    return max(0, (end.year - start.year) * 360 + (end.month - start.month) * 30 + last - first + 1)


def split_hours(day: date, start: str, end: str) -> dict[str, Decimal]:
    """Reparte un turno en horas diurnas y nocturnas, ordinarias o de domingo/festivo."""
    begin = datetime.combine(day, datetime.strptime(start, '%H:%M').time())
    finish = datetime.combine(day, datetime.strptime(end, '%H:%M').time())
    if finish <= begin:
        finish += timedelta(days=1)
    result: dict[str, Decimal] = {}
    step = timedelta(minutes=15)
    while begin < finish:
        night = begin.hour >= NIGHT_STARTS or begin.hour < NIGHT_ENDS
        festive = begin.weekday() == 6 or begin.date() in holidays(begin.year)
        key = ('NOCTURNA' if night else 'DIURNA') + ('_FESTIVA' if festive else '')
        result[key] = result.get(key, Decimal(0)) + Decimal('0.25')
        begin += step
    return result


def _item(kind, code, concept, amount, source='SISTEMA'):
    return {'type': kind, 'code': code, 'concept': concept, 'amount': pesos(amount), 'source': source}


def liquidate(employee: models.Employee, period: models.PayrollPeriod, manual: list | None = None) -> dict | None:
    """Devuelve los valores de la nómina, o None si la persona no entra en este periodo."""
    start = max(period.period_from, employee.hire_date or period.period_from)
    end = min(period.period_to, employee.end_date or period.period_to)
    if not employee.salary or start > end or employee.linkage in ('Contratista', 'Prestación de servicios'):
        return None
    law = parameters(period.period_to.year)
    data = employee.data or {}
    salary = Decimal(employee.salary)
    apprentice = 'aprendiz' in employee.linkage.lower() or 'aprendizaje' in employee.contract_type.lower()
    integral = data.get('salary_type') == 'Integral'

    unpaid = set()
    for request in employee.requests.filter(type='LICENCIA', status='APROBADA', deleted_at__isnull=True,
                                            date_from__lte=end, date_to__gte=start):
        if request.details.get('subtype') == 'No remunerada':
            day = max(request.date_from, start)
            while day <= min(request.date_to, end):
                unpaid.add(day)
                day += timedelta(days=1)
    days = max(0, days_360(start, end) - len(unpaid))

    basic = salary * days / 30
    items = [_item('DEVENGO', 'SUELDO', f'Sueldo ({days} días)', basic)]

    transport = Decimal(0)
    if (data.get('transport_allowance') != 'No' and not integral and not apprentice
            and salary <= law.minimum_wage * law.transport_cap_factor):
        transport = law.transport_allowance * days / 30
        items.append(_item('DEVENGO', 'TRANSPORTE', 'Auxilio de transporte', transport))

    hour = salary / law.monthly_hours
    totals: dict[str, Decimal] = {}
    # Se pagan los turnos aprobados cuya fecha cae dentro del periodo.
    for request in employee.requests.filter(type='HORAS_EXTRAS', status='APROBADA', deleted_at__isnull=True):
        for shift in request.details.get('shifts') or []:
            try:
                day = date.fromisoformat(shift['date'])
                if period.period_from <= day <= period.period_to:
                    for key, hours in split_hours(day, shift['from'], shift['to']).items():
                        totals[key] = totals.get(key, Decimal(0)) + hours
            except (KeyError, TypeError, ValueError):
                continue
    names = {'DIURNA': 'Horas extra diurnas', 'NOCTURNA': 'Horas extra nocturnas',
             'DIURNA_FESTIVA': 'Horas extra diurnas en domingo o festivo',
             'NOCTURNA_FESTIVA': 'Horas extra nocturnas en domingo o festivo'}
    overtime = Decimal(0)
    for key, hours in sorted(totals.items()):
        surcharge = law.night_extra_pct if key.startswith('NOCTURNA') else law.day_extra_pct
        if key.endswith('FESTIVA'):
            surcharge += law.sunday_pct
        overtime += hours
        items.append(_item('DEVENGO', f'HE_{key}', f'{names[key]} ({hours.normalize():f} h)',
                           hour * hours * (1 + surcharge / 100), 'SOLICITUD'))

    manual = [i for i in (manual or []) if i.get('source') == 'MANUAL']
    items += [i for i in manual if i['type'] == 'DEVENGO']

    gross = sum(i['amount'] for i in items if i['type'] == 'DEVENGO')
    base = Decimal(gross) - pesos(transport)
    if integral:
        base = base * Decimal('0.70')
    if not apprentice:
        items.append(_item('DEDUCCION', 'SALUD', f'Salud ({law.health_pct.normalize():f}%)', base * law.health_pct / 100))
        items.append(_item('DEDUCCION', 'PENSION', f'Pensión ({law.pension_pct.normalize():f}%)', base * law.pension_pct / 100))
        if salary >= law.minimum_wage * 4:
            items.append(_item('DEDUCCION', 'SOLIDARIDAD', 'Fondo de solidaridad pensional (1%)', base / 100))

    for loan in employee.requests.filter(type='PRESTAMO', status='APROBADA', deleted_at__isnull=True):
        for number, (due, amount) in enumerate(installments(loan), 1):
            if period.period_from <= due <= period.period_to:
                items.append(_item('DEDUCCION', 'PRESTAMO', f'Préstamo {loan.number or ""} cuota {number}', amount, 'PRESTAMO'))

    items += [i for i in manual if i['type'] == 'DEDUCCION']
    deductions = sum(i['amount'] for i in items if i['type'] == 'DEDUCCION')
    return {'base_salary': salary, 'worked_days': days, 'overtime_hours': overtime, 'items': items,
            'gross': gross, 'deductions': deductions, 'net': gross - deductions}


def installments(loan: models.Request) -> list[tuple[date, int]]:
    """Cuotas quincenales del préstamo, con el monto aprobado."""
    details = loan.details or {}
    try:
        total = int(float(details.get('approved_amount') or details['amount']))
        count = min(int(details['installments']), 60)
        first = date.fromisoformat(details['first_cut'])
    except (KeyError, TypeError, ValueError):
        return []
    if count <= 0:
        return []
    share = total // count
    result = []
    for index in range(count):
        due = first + timedelta(days=15 * index)
        result.append((due, total - share * (count - 1) if index == count - 1 else share))
    return result
