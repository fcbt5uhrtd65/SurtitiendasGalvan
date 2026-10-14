from django.contrib import admin

from apps.accounting.infrastructure.models import Employee, PaymentAccount


@admin.register(Employee)
class EmployeeAdmin(admin.ModelAdmin):
    list_display = ['user', 'created_at']
    exclude = ['password_encrypted']


@admin.register(PaymentAccount)
class PaymentAccountAdmin(admin.ModelAdmin):
    list_display = ['consecutive', 'contractor_name', 'issue_date', 'amount']
    search_fields = ['contractor_name', 'contractor_document']
