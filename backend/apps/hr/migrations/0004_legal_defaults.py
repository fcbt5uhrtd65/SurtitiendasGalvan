from django.db import migrations

# Valores de 2026 y, provisionalmente, 2027. El contador debe confirmarlos en Nómina → Valores de ley.
BASE = dict(minimum_wage=1750905, transport_allowance=249095, monthly_hours=210)


def forwards(apps, schema_editor):
    model = apps.get_model('hr', 'LegalParameter')
    model.objects.get_or_create(year=2026, defaults={**BASE, 'sunday_pct': 90})
    model.objects.get_or_create(year=2027, defaults={**BASE, 'sunday_pct': 90})


class Migration(migrations.Migration):
    dependencies = [('hr', '0003_hr_complete')]
    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
