from django.db import migrations


def create_default(apps, schema_editor):
    # Misma tarifa que tenía la tienda: $9.000 y gratis desde $80.000.
    Zone = apps.get_model('commerce', 'ShippingZone')
    if not Zone.objects.filter(department='', city='').exists():
        Zone.objects.create(department='', city='', cost=9000, free_from=80000, min_days=2, max_days=5)


class Migration(migrations.Migration):
    dependencies = [('commerce', '0006_shipping')]
    operations = [migrations.RunPython(create_default, migrations.RunPython.noop)]
