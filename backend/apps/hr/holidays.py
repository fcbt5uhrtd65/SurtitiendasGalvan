"""Festivos de Colombia calculados (Ley Emiliani y Semana Santa): no hay que cargarlos cada año."""
from datetime import date, timedelta


def easter(year: int) -> date:
    a, b, c = year % 19, year // 100, year % 100
    d, e = b // 4, b % 4
    g = (8 * b + 13) // 25
    h = (19 * a + b - d - g + 15) % 30
    i, k = c // 4, c % 4
    l = (32 + 2 * e + 2 * i - h - k) % 7
    m = (a + 11 * h + 19 * l) // 433
    n = (h + l - 7 * m + 90) // 25
    return date(year, n, (h + l - 7 * m + 33 * n + 19) % 32)


def _monday(day: date) -> date:
    return day + timedelta(days=(7 - day.weekday()) % 7)


def holidays(year: int) -> dict[date, str]:
    fixed = [(1, 1, 'Año Nuevo'), (5, 1, 'Día del Trabajo'), (7, 20, 'Independencia'), (8, 7, 'Batalla de Boyacá'),
             (12, 8, 'Inmaculada Concepción'), (12, 25, 'Navidad')]
    moved = [(1, 6, 'Reyes Magos'), (3, 19, 'San José'), (6, 29, 'San Pedro y San Pablo'), (8, 15, 'Asunción'),
             (10, 12, 'Día de la Raza'), (11, 1, 'Todos los Santos'), (11, 11, 'Independencia de Cartagena')]
    result = {date(year, m, d): name for m, d, name in fixed}
    result.update({_monday(date(year, m, d)): name for m, d, name in moved})
    sunday = easter(year)
    result[sunday - timedelta(days=3)] = 'Jueves Santo'
    result[sunday - timedelta(days=2)] = 'Viernes Santo'
    result[_monday(sunday + timedelta(days=39))] = 'Ascensión'
    result[_monday(sunday + timedelta(days=60))] = 'Corpus Christi'
    result[_monday(sunday + timedelta(days=68))] = 'Sagrado Corazón'
    return dict(sorted(result.items()))
