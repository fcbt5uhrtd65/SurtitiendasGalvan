from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('accounting', '0002_payment_account_details'),
    ]

    operations = [
        migrations.AddField(model_name='paymentaccount', name='contract_object', field=models.CharField(blank=True, max_length=200)),
        migrations.AddField(model_name='paymentaccount', name='monthly_value', field=models.DecimalField(blank=True, decimal_places=2, max_digits=14, null=True)),
    ]
