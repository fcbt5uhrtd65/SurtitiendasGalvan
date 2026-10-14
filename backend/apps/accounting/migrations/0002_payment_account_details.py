from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('accounting', '0001_initial'),
    ]

    operations = [
        migrations.RemoveField(model_name='paymentaccount', name='payment_info'),
        migrations.AddField(model_name='paymentaccount', name='service_title', field=models.CharField(blank=True, max_length=200)),
        migrations.AddField(model_name='paymentaccount', name='contractor_document_city', field=models.CharField(blank=True, max_length=100)),
        migrations.AddField(model_name='paymentaccount', name='contractor_address', field=models.CharField(blank=True, max_length=200)),
        migrations.AddField(model_name='paymentaccount', name='contractor_city', field=models.CharField(blank=True, max_length=100)),
        migrations.AddField(model_name='paymentaccount', name='contractor_email', field=models.EmailField(blank=True, max_length=254)),
        migrations.AddField(model_name='paymentaccount', name='client_name', field=models.CharField(blank=True, max_length=200)),
        migrations.AddField(model_name='paymentaccount', name='client_branch', field=models.CharField(blank=True, max_length=200)),
        migrations.AddField(model_name='paymentaccount', name='client_document', field=models.CharField(blank=True, max_length=30)),
        migrations.AddField(model_name='paymentaccount', name='client_address', field=models.CharField(blank=True, max_length=200)),
        migrations.AddField(model_name='paymentaccount', name='client_city', field=models.CharField(blank=True, max_length=100)),
        migrations.AddField(model_name='paymentaccount', name='client_legal_rep', field=models.CharField(blank=True, max_length=200)),
        migrations.AddField(model_name='paymentaccount', name='client_legal_rep_document', field=models.CharField(blank=True, max_length=60)),
        migrations.AddField(model_name='paymentaccount', name='contract_reference', field=models.CharField(blank=True, max_length=100)),
        migrations.AddField(model_name='paymentaccount', name='period_start', field=models.DateField(blank=True, null=True)),
        migrations.AddField(model_name='paymentaccount', name='period_end', field=models.DateField(blank=True, null=True)),
        migrations.AddField(model_name='paymentaccount', name='supervisor', field=models.CharField(blank=True, max_length=200)),
        migrations.AddField(model_name='paymentaccount', name='requisition_number', field=models.CharField(blank=True, max_length=50)),
        migrations.AddField(model_name='paymentaccount', name='requisition_date', field=models.DateField(blank=True, null=True)),
        migrations.AddField(model_name='paymentaccount', name='vat_note', field=models.CharField(blank=True, default='No aplica', max_length=100)),
        migrations.AddField(model_name='paymentaccount', name='bank_name', field=models.CharField(blank=True, max_length=100)),
        migrations.AddField(model_name='paymentaccount', name='account_type', field=models.CharField(blank=True, max_length=50)),
        migrations.AddField(model_name='paymentaccount', name='account_number', field=models.CharField(blank=True, max_length=40)),
        migrations.AddField(model_name='paymentaccount', name='account_holder', field=models.CharField(blank=True, max_length=200)),
        migrations.AddField(model_name='paymentaccount', name='account_holder_document', field=models.CharField(blank=True, max_length=60)),
        migrations.AddField(model_name='paymentaccount', name='signature', field=models.TextField(blank=True)),
    ]
