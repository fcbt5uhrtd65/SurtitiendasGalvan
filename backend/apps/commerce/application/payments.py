"""Pago en línea con Wompi (Web Checkout) y verificación de sus avisos."""
import hashlib
import hmac
from urllib.parse import urlencode

from django.conf import settings
from django.db import transaction

from apps.commerce.infrastructure.models import Order, Payment, PaymentEvent

CHECKOUT = 'https://checkout.wompi.co/p/'


def wompi_ready() -> bool:
    return bool(settings.WOMPI_PUBLIC_KEY and settings.WOMPI_INTEGRITY_SECRET and settings.WOMPI_EVENTS_SECRET)


def _payable(order: Order) -> bool:
    return (wompi_ready() and order.payment_status != 'PAGADO' and order.status not in ('CANCELADO', 'DEVUELTO')
            and not order.shipping_quote_pending and 'contra entrega' not in order.payment_method.lower())


def checkout_url(order: Order) -> str:
    if not _payable(order):
        return ''
    cents = int(order.total * 100)
    base_reference = f'{order.number or order.id}-{cents}'
    failed = Payment.objects.filter(order=order, provider='WOMPI', reference__startswith=base_reference,
                                    status__in=['DECLINED', 'ERROR', 'VOIDED']).count()
    reference = f'{base_reference}-{failed + 1}' if failed else base_reference
    signature = hashlib.sha256(f'{reference}{cents}COP{settings.WOMPI_INTEGRITY_SECRET}'.encode()).hexdigest()
    Payment.objects.get_or_create(reference=reference, defaults={
        'order': order, 'provider': 'WOMPI', 'amount_in_cents': cents, 'payment_method': order.payment_method})
    base = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173').rstrip('/')
    return f'{CHECKOUT}?' + urlencode({
        'public-key': settings.WOMPI_PUBLIC_KEY, 'currency': 'COP', 'amount-in-cents': cents,
        'reference': reference, 'signature:integrity': signature, 'redirect-url': f'{base}/orders',
    })


def valid_checksum(body: dict) -> bool:
    try:
        values = []
        for path in body['signature']['properties']:
            node = body['data']
            for key in path.split('.'):
                node = node[key]
            values.append(str(node))
        text = ''.join(values) + str(body['timestamp']) + settings.WOMPI_EVENTS_SECRET
        expected = hashlib.sha256(text.encode()).hexdigest()
        return hmac.compare_digest(expected, str(body['signature']['checksum']).lower())
    except (KeyError, TypeError):
        return False


@transaction.atomic
def register_event(body: dict) -> None:
    """Procesa un aviso ya verificado. Repetirlo no cambia nada."""
    info = (body.get('data') or {}).get('transaction') or {}
    event, created = PaymentEvent.objects.get_or_create(checksum=str(body['signature']['checksum']).lower(), defaults={
        'event_type': str(body.get('event', ''))[:60], 'environment': str(body.get('environment', ''))[:10],
        'event_timestamp': int(body['timestamp']), 'transaction_id': str(info.get('id', ''))[:80],
        'reference': str(info.get('reference', ''))[:60], 'transaction_status': str(info.get('status', ''))[:20]})
    if not created:
        return
    payment = Payment.objects.select_for_update().filter(reference=info.get('reference'), provider='WOMPI').first()
    if not payment or payment.amount_in_cents != info.get('amount_in_cents'):
        event.processing_error = 'No coincide con ningún pago registrado.'
    else:
        payment.status = str(info.get('status', ''))[:10]
        payment.provider_transaction_id = str(info.get('id', ''))[:80]
        payment.save()
        order = payment.order
        if payment.status == 'APPROVED':
            mark_paid(order)
        elif payment.status in ('DECLINED', 'ERROR') and order.payment_status == 'PENDIENTE':
            order.payment_status = 'RECHAZADO'
            order.save(update_fields=['payment_status', 'updated_at'])
        elif payment.status == 'VOIDED':
            order.payment_status = 'REEMBOLSADO'
            order.save(update_fields=['payment_status', 'updated_at'])
        event.processed = True
    event.save()


def mark_paid(order: Order, user=None) -> None:
    from apps.commerce.application.use_cases.orders import ChangeOrderStatusUseCase
    order.payment_status = 'PAGADO'
    order.save(update_fields=['payment_status', 'updated_at'])
    if order.status == 'PENDIENTE':
        ChangeOrderStatusUseCase().execute(str(order.id), 'CONFIRMADO', changed_by=user, note='Pago recibido')
