def tracking_url(shipment) -> str:
    carrier = shipment.carrier
    if not carrier or not shipment.tracking_number:
        return ''
    if carrier.tracking_url_template:
        return carrier.tracking_url_template.replace('{guia}', shipment.tracking_number)
    return carrier.website


def shipment_data(shipment) -> dict:
    return {
        'carrier': str(shipment.carrier_id) if shipment.carrier_id else '',
        'carrier_name': shipment.carrier.name if shipment.carrier else '',
        'tracking_number': shipment.tracking_number, 'tracking_url': tracking_url(shipment),
        'status': shipment.status, 'status_label': shipment.get_status_display(),
        'postal_code': shipment.postal_code, 'cost': shipment.cost, 'dispatched_at': shipment.dispatched_at,
        'estimated_at': shipment.estimated_at, 'delivered_at': shipment.delivered_at,
        'events': [{'status': e.status, 'label': e.get_status_display(), 'description': e.description,
                    'location': e.location, 'date': e.created_at.isoformat()}
                   for e in shipment.events.order_by('-created_at')],
    }
