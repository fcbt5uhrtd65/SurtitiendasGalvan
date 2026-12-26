from django.db import migrations

DEFAULTS = {
    'AREA': ['Administración', 'Ventas', 'Bodega', 'Contabilidad'],
    'CARGO': ['Administrador', 'Vendedor', 'Cajero', 'Auxiliar de bodega', 'Auxiliar de despacho', 'Auxiliar contable'],
    'HORARIO': ['Lunes a sábado, jornada completa', 'Medio tiempo'],
}


def seed(apps, schema_editor):
    Option = apps.get_model('hr', 'Option')
    Role = apps.get_model('identity', 'Role')
    for kind, names in DEFAULTS.items():
        for name in names:
            Option.objects.get_or_create(kind=kind, name=name)
    Role.objects.get_or_create(name='EMPLEADO')


class Migration(migrations.Migration):
    dependencies = [('hr', '0001_initial'), ('identity', '0003_alter_role_name')]
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
