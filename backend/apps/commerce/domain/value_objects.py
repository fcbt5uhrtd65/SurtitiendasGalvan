class OrderStatus:
    PENDIENTE = 'PENDIENTE'
    CONFIRMADO = 'CONFIRMADO'
    EMPACADO = 'EMPACADO'
    ENVIADO = 'ENVIADO'
    ENTREGADO = 'ENTREGADO'
    CANCELADO = 'CANCELADO'
    EN_TRANSITO = 'EN_TRANSITO'
    DEVUELTO = 'DEVUELTO'

    CHOICES = [
        (PENDIENTE, 'Pendiente'),
        (CONFIRMADO, 'Confirmado'),
        (EMPACADO, 'Empacado'),
        (ENVIADO, 'Enviado'),
        (ENTREGADO, 'Entregado'),
        (CANCELADO, 'Cancelado'),
        (EN_TRANSITO, 'En tránsito'),
        (DEVUELTO, 'Devuelto'),
    ]

    TRANSITIONS: dict[str, set[str]] = {
        PENDIENTE: {CONFIRMADO, CANCELADO},
        CONFIRMADO: {EMPACADO, CANCELADO},
        EMPACADO: {ENVIADO, CANCELADO},
        ENVIADO: {EN_TRANSITO, ENTREGADO, DEVUELTO},
        EN_TRANSITO: {ENTREGADO, DEVUELTO},
        ENTREGADO: {DEVUELTO},
        DEVUELTO: set(),
        CANCELADO: set(),
    }

    @classmethod
    def can_transition(cls, current: str, target: str) -> bool:
        return target in cls.TRANSITIONS.get(current, set())
