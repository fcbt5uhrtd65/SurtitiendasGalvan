from django.db import migrations

CARRIERS = [('servientrega', 'Servientrega'), ('coordinadora', 'Coordinadora'), ('inter', 'Interrapidísimo'),
            ('envia', 'Envía'), ('tcc', 'TCC'), ('propia', 'Domiciliario propio')]


def forwards(apps, schema_editor):
    carrier = apps.get_model('commerce', 'Carrier')
    for code, name in CARRIERS:
        carrier.objects.get_or_create(code=code, defaults={'name': name})
    # Los pedidos que ya existían reciben su número.
    order = apps.get_model('commerce', 'Order')
    for index, row in enumerate(order.objects.order_by('created_at'), 1):
        if not row.number:
            row.number = f'PED-{index:06d}'
            row.save(update_fields=['number'])


class Migration(migrations.Migration):
    dependencies = [('commerce', '0008_sales')]
    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
