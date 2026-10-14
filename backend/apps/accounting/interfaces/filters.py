import django_filters
from django.db.models import Q

from apps.accounting.infrastructure.models import PaymentAccount


class PaymentAccountFilter(django_filters.FilterSet):
    id_number = django_filters.NumberFilter(field_name='consecutive')
    name = django_filters.CharFilter(method='filter_name')
    date_from = django_filters.DateFilter(field_name='issue_date', lookup_expr='gte')
    date_to = django_filters.DateFilter(field_name='issue_date', lookup_expr='lte')

    class Meta:
        model = PaymentAccount
        fields = ['id_number', 'name', 'date_from', 'date_to']

    def filter_name(self, queryset, name, value):
        return queryset.filter(Q(contractor_name__icontains=value) | Q(client_name__icontains=value))
