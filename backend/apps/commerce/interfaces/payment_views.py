"""Pagos recibidos e intentos de pago: solo consulta, para Administrador y Pedidos."""
from io import BytesIO

from django.db.models import Count, Q, Sum
from django.http import HttpResponse
from django.utils import timezone
from django.utils.dateparse import parse_date
from openpyxl import Workbook
from openpyxl.styles import Font
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.commerce.infrastructure.models import Payment
from apps.identity.interfaces.permissions import IsOrders

PAGE_SIZE = 20
MAX_EXPORT = 5000
STATUS = {'PENDING': 'Pendiente', 'APPROVED': 'Aprobado', 'DECLINED': 'Rechazado', 'ERROR': 'Con error',
          'VOIDED': 'Anulado', 'EXPIRED': 'Vencido'}
REJECTED = ['DECLINED', 'ERROR', 'VOIDED', 'EXPIRED']
PROVIDERS = {'WOMPI': 'Wompi', 'MANUAL': 'Registrado a mano'}


def row(payment: Payment) -> dict:
    order = payment.order
    customer = order.customer
    return {
        'id': str(payment.pk), 'order': str(order.pk), 'order_number': order.number or str(order.pk)[:8],
        'customer': customer.user.get_full_name() or customer.user.email,
        'provider': PROVIDERS.get(payment.provider, payment.provider), 'amount': payment.amount_in_cents / 100,
        'status': payment.status, 'status_label': STATUS.get(payment.status, payment.status),
        'reference': payment.reference, 'method': payment.payment_method,
        'transaction_id': payment.provider_transaction_id, 'registered_by': payment.registered_by,
        'date': payment.created_at.isoformat(),
    }


class PaymentListView(APIView):
    permission_classes = [IsOrders]

    def get(self, request):
        params = request.query_params
        queryset = Payment.objects.select_related('order__customer__user').order_by('-created_at')
        for word in params.get('q', '').split()[:5]:
            queryset = queryset.filter(
                Q(reference__icontains=word) | Q(order__number__icontains=word)
                | Q(order__customer__user__first_name__icontains=word) | Q(order__customer__user__last_name__icontains=word))
        for key, lookup in (('from', 'created_at__date__gte'), ('to', 'created_at__date__lte')):
            try:
                day = parse_date(params.get(key, ''))
            except ValueError:
                day = None
            if day:
                queryset = queryset.filter(**{lookup: day})

        # Las tarjetas suman todo lo filtrado (menos por estado), no solo la página que se ve.
        totals = queryset.aggregate(
            approved=Count('id', filter=Q(status='APPROVED')), pending=Count('id', filter=Q(status='PENDING')),
            rejected=Count('id', filter=Q(status__in=REJECTED)),
            amount=Sum('amount_in_cents', filter=Q(status='APPROVED')))
        totals['amount'] = (totals['amount'] or 0) / 100

        wanted = params.get('status', '')
        if wanted:
            queryset = queryset.filter(status__in=REJECTED if wanted == 'REJECTED' else [wanted])

        if params.get('export') == 'xlsx':
            return self.excel([row(p) for p in queryset[:MAX_EXPORT]])
        if params.get('all') == '1':
            return Response({'rows': [row(p) for p in queryset[:MAX_EXPORT]]})
        count = queryset.count()
        pages = max(1, -(-count // PAGE_SIZE))
        number = params.get('page', '1')
        page = min(max(int(number), 1), pages) if number.isdigit() else 1
        start = (page - 1) * PAGE_SIZE
        return Response({'rows': [row(p) for p in queryset[start:start + PAGE_SIZE]],
                         'count': count, 'page': page, 'pages': pages, 'totals': totals})

    def excel(self, rows):
        columns = [('order_number', 'Pedido'), ('customer', 'Cliente'), ('provider', 'Proveedor'), ('method', 'Medio'),
                   ('amount', 'Monto'), ('status_label', 'Estado'), ('reference', 'Referencia'), ('date', 'Fecha y hora')]
        book = Workbook()
        sheet = book.active
        sheet.title = 'Pagos'
        sheet.append([title for _, title in columns])
        for item in rows:
            item['date'] = timezone.localtime(timezone.datetime.fromisoformat(item['date'])).strftime('%d/%m/%Y %H:%M')
            # El apóstrofo evita que Excel ejecute como fórmula lo que alguien haya escrito.
            sheet.append([f"'{v}" if isinstance(v, str) and v.startswith(('=', '+', '-', '@')) else v
                          for v in (item[key] for key, _ in columns)])
        for cell in sheet[1]:
            cell.font = Font(bold=True)
        for column in sheet.columns:
            sheet.column_dimensions[column[0].column_letter].width = min(40, max(len(str(c.value or '')) for c in column) + 3)
        for cell in sheet['E'][1:]:
            cell.number_format = '"$"#,##0'
        sheet.freeze_panes = 'A2'
        output = BytesIO()
        book.save(output)
        response = HttpResponse(output.getvalue(), content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        response['Content-Disposition'] = 'attachment; filename="pagos.xlsx"'
        return response
