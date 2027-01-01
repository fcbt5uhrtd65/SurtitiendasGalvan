"""Importación del huellero: archivo de texto o CSV con «código, fecha y hora» por línea."""
import re
from datetime import datetime, timedelta

from django.db import transaction
from django.utils import timezone

from apps.hr import models

LINE = re.compile(r'^\s*"?(\w+)"?[\s,;]+"?(\d{4}[-/]\d{2}[-/]\d{2}|\d{2}[-/]\d{2}[-/]\d{4})[\sT,;]+(\d{1,2}:\d{2}(?::\d{2})?)')
DUPLICATE_WINDOW = timedelta(minutes=5)


def parse(line: str):
    found = LINE.match(line)
    if not found:
        return None
    code, day, hour = found.groups()
    day = day.replace('/', '-')
    pattern = '%Y-%m-%d' if day[4] == '-' else '%d-%m-%Y'
    try:
        moment = datetime.strptime(f'{day} {hour[:5] if hour.count(":") == 1 else hour}',
                                   f'{pattern} %H:%M' + (':%S' if hour.count(':') == 2 else ''))
    except ValueError:
        return None
    return code, timezone.make_aware(moment)


def build_day(employee, day) -> None:
    """Arma la asistencia del día con sus marcaciones. Lo corregido a mano no se toca."""
    moments = [timezone.localtime(p.punched_at).time().replace(second=0) for p in
               employee.punches.filter(deleted_at__isnull=True, is_duplicate=False,
                                       punched_at__date=day).order_by('punched_at')]
    if not moments:
        return
    row = models.Attendance.objects.filter(employee=employee, date=day).first()
    if row and row.source != models.Attendance.Source.BIOMETRICO:
        return
    row = row or models.Attendance(employee=employee, date=day, source=models.Attendance.Source.BIOMETRICO)
    row.check_in = moments[0]
    row.check_out = moments[-1] if len(moments) > 1 else None
    row.break_start, row.break_end = (moments[1], moments[2]) if len(moments) >= 4 else (None, None)
    row.save()


@transaction.atomic
def import_punches(text: str, device: str) -> dict:
    codes = {str((e.data or {}).get('biometric_code') or '').strip(): e for e in models.Employee.objects.all()}
    codes.pop('', None)
    totals = {'total': 0, 'matched': 0, 'unmatched': 0, 'duplicated': 0, 'ignored': 0}
    touched, unknown = set(), set()
    parsed = []
    for line in text.splitlines():
        if not line.strip():
            continue
        item = parse(line)
        if item is None:
            totals['ignored'] += 1
        else:
            parsed.append((*item, line.strip()[:300]))
    last: dict[str, datetime] = {}
    for code, moment, line in sorted(parsed, key=lambda p: (p[0], p[1])):
        totals['total'] += 1
        if models.Punch.objects.filter(biometric_code=code, punched_at=moment).exists():
            totals['duplicated'] += 1
            continue
        duplicate = code in last and moment - last[code] < DUPLICATE_WINDOW
        if not duplicate:
            last[code] = moment
        employee = codes.get(code)
        models.Punch.objects.create(biometric_code=code, punched_at=moment, device=device[:80], employee=employee,
                                    is_duplicate=duplicate, raw_line=line)
        if duplicate:
            totals['duplicated'] += 1
        elif employee:
            totals['matched'] += 1
            touched.add((employee, timezone.localtime(moment).date()))
        else:
            totals['unmatched'] += 1
            unknown.add(code)
    for employee, day in touched:
        build_day(employee, day)
    return {**totals, 'unknown_codes': sorted(unknown)[:30], 'days': len(touched)}
