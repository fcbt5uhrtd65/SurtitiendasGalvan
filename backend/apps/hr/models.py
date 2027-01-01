from django.conf import settings
from django.core.files.storage import FileSystemStorage
from django.db import models

from shared.infrastructure.models import BaseModel


def private_storage():
    """Carpeta que nginx NO publica: los archivos solo salen por la API con sesión."""
    return FileSystemStorage(location=settings.PRIVATE_MEDIA_ROOT)


def private_file(folder: str, **kwargs):
    return models.FileField(upload_to=f'hr/{folder}/%Y', storage=private_storage, **kwargs)


class Sede(BaseModel):
    name = models.CharField(max_length=120)
    address = models.CharField(max_length=200, blank=True)
    city = models.CharField(max_length=80, blank=True)
    phone = models.CharField(max_length=40, blank=True)
    code = models.CharField(max_length=20, blank=True)
    legal_name = models.CharField(max_length=160, blank=True)
    nit = models.CharField(max_length=30, blank=True)
    department = models.CharField(max_length=80, blank=True)
    country = models.CharField(max_length=60, default='Colombia')
    latitude = models.CharField(max_length=20, blank=True)
    longitude = models.CharField(max_length=20, blank=True)
    email = models.EmailField(blank=True)
    responsible = models.ForeignKey('Employee', null=True, blank=True, on_delete=models.SET_NULL, related_name='+')
    is_active = models.BooleanField(default=True)


class Option(BaseModel):
    """Catálogos editables: áreas, cargos y horarios."""

    class Kind(models.TextChoices):
        AREA = 'AREA', 'Área'
        CARGO = 'CARGO', 'Cargo'
        HORARIO = 'HORARIO', 'Horario'

    kind = models.CharField(max_length=10, choices=Kind.choices)
    name = models.CharField(max_length=120)
    detail = models.CharField(max_length=200, blank=True)
    parent = models.CharField(max_length=120, blank=True)  # en los cargos: el área a la que pertenecen
    is_active = models.BooleanField(default=True)


class Employee(BaseModel):
    class Status(models.TextChoices):
        ACTIVO = 'ACTIVO', 'Activo'
        VACACIONES = 'VACACIONES', 'En vacaciones'
        INCAPACIDAD = 'INCAPACIDAD', 'Incapacitado'
        LICENCIA = 'LICENCIA', 'En licencia'
        SUSPENDIDO = 'SUSPENDIDO', 'Suspendido'
        INACTIVO = 'INACTIVO', 'Inactivo'
        RETIRADO = 'RETIRADO', 'Retirado'

    user = models.OneToOneField(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL,
                                related_name='employee')
    code = models.CharField(max_length=20, unique=True)
    first_name = models.CharField(max_length=80)
    last_name = models.CharField(max_length=80)
    doc_number = models.CharField(max_length=30)
    email = models.EmailField(blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.ACTIVO)
    area = models.CharField(max_length=120, blank=True)
    position = models.CharField(max_length=120, blank=True)
    sede = models.ForeignKey(Sede, null=True, blank=True, on_delete=models.SET_NULL, related_name='employees')
    bosses = models.ManyToManyField('self', symmetrical=False, blank=True, related_name='reports')
    linkage = models.CharField(max_length=40, default='Empleado')
    contract_type = models.CharField(max_length=40, default='Término indefinido')
    hire_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    birth_date = models.DateField(null=True, blank=True)
    salary = models.DecimalField(max_digits=12, decimal_places=0, null=True, blank=True)
    data = models.JSONField(default=dict, blank=True)
    photo = private_file('fotos', blank=True)
    signature = private_file('firmas', blank=True)

    class Meta(BaseModel.Meta):
        ordering = ['first_name', 'last_name']

    @property
    def full_name(self) -> str:
        return f'{self.first_name} {self.last_name}'.strip()


class EmployeeDocument(BaseModel):
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='documents')
    kind = models.CharField(max_length=20)
    file = private_file('expedientes')
    name = models.CharField(max_length=200)
    expires_at = models.DateField(null=True, blank=True)


class History(BaseModel):
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='history')
    action = models.CharField(max_length=300)
    by_name = models.CharField(max_length=160, blank=True)
    field = models.CharField(max_length=60, blank=True)
    old_value = models.CharField(max_length=300, blank=True)
    new_value = models.CharField(max_length=300, blank=True)


class Request(BaseModel):
    class Type(models.TextChoices):
        PERMISO = 'PERMISO', 'Permiso'
        VACACIONES = 'VACACIONES', 'Vacaciones'
        HORAS_EXTRAS = 'HORAS_EXTRAS', 'Horas extras'
        INCAPACIDAD = 'INCAPACIDAD', 'Incapacidad'
        LICENCIA = 'LICENCIA', 'Licencia'
        PRESTAMO = 'PRESTAMO', 'Préstamo'
        CAMBIO_HORARIO = 'CAMBIO_HORARIO', 'Cambio de horario'
        CERTIFICADO = 'CERTIFICADO', 'Certificado laboral'
        OTRO = 'OTRO', 'Otro'

    class Status(models.TextChoices):
        PENDIENTE = 'PENDIENTE', 'Pendiente'
        APROBADA = 'APROBADA', 'Aprobada'
        RECHAZADA = 'RECHAZADA', 'Rechazada'
        EN_REVISION = 'EN_REVISION', 'En revisión'
        CANCELADA = 'CANCELADA', 'Cancelada'

    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='requests')
    type = models.CharField(max_length=20, choices=Type.choices)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PENDIENTE)
    date_from = models.DateField(null=True, blank=True)
    date_to = models.DateField(null=True, blank=True)
    reason = models.TextField(blank=True)
    details = models.JSONField(default=dict, blank=True)
    attachment = private_file('solicitudes', blank=True)
    review_note = models.CharField(max_length=300, blank=True)
    reviewed_by = models.CharField(max_length=160, blank=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    number = models.CharField(max_length=20, blank=True)


class RequestAttachment(BaseModel):
    request = models.ForeignKey(Request, on_delete=models.CASCADE, related_name='attachments')
    file = private_file('solicitudes')
    name = models.CharField(max_length=200)
    uploaded_by = models.CharField(max_length=160, blank=True)


class RequestEvent(BaseModel):
    request = models.ForeignKey(Request, on_delete=models.CASCADE, related_name='events')
    action = models.CharField(max_length=20)
    status = models.CharField(max_length=12)
    comment = models.CharField(max_length=300, blank=True)
    by_name = models.CharField(max_length=160, blank=True)


class Policy(BaseModel):
    class Category(models.TextChoices):
        REGLAMENTO = 'REGLAMENTO', 'Reglamento'
        POLITICA = 'POLITICA', 'Políticas'
        CIRCULAR = 'CIRCULAR', 'Circulares'
        FORMATO = 'FORMATO', 'Formatos'
        MISION = 'MISION', 'Misión y Visión'

    category = models.CharField(max_length=12, choices=Category.choices)
    title = models.CharField(max_length=200)
    description = models.CharField(max_length=300, blank=True)
    sedes = models.ManyToManyField(Sede, blank=True, related_name='+')  # vacío = todas las sedes


class PolicyVersion(BaseModel):
    policy = models.ForeignKey(Policy, on_delete=models.CASCADE, related_name='versions')
    number = models.PositiveIntegerField()
    file = private_file('normativa')
    name = models.CharField(max_length=200)
    visible_from = models.DateField(null=True, blank=True)
    visible_until = models.DateField(null=True, blank=True)


class Payslip(BaseModel):
    class Status(models.TextChoices):
        PUBLICADO = 'PUBLICADO', 'Publicado'
        BORRADOR = 'BORRADOR', 'Borrador'

    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='payslips')
    title = models.CharField(max_length=200)
    period_from = models.DateField()
    period_to = models.DateField()
    paid_on = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PUBLICADO)
    file = private_file('volantes')
    notes = models.CharField(max_length=300, blank=True)
    uploaded_by = models.CharField(max_length=160, blank=True)
    seen_at = models.DateTimeField(null=True, blank=True)


class Contract(BaseModel):
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='contracts')
    contract_type = models.CharField(max_length=40)
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)
    base_salary = models.DecimalField(max_digits=12, decimal_places=0)
    is_active = models.BooleanField(default=True)
    file = private_file('contratos', blank=True)


class SalaryChange(BaseModel):
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='salary_changes')
    previous_salary = models.DecimalField(max_digits=12, decimal_places=0, null=True, blank=True)
    new_salary = models.DecimalField(max_digits=12, decimal_places=0)
    start_date = models.DateField()
    reason = models.CharField(max_length=300, blank=True)
    by_name = models.CharField(max_length=160, blank=True)


class PositionChange(BaseModel):
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='position_changes')
    previous_position = models.CharField(max_length=120, blank=True)
    new_position = models.CharField(max_length=120)
    start_date = models.DateField()
    reason = models.CharField(max_length=300, blank=True)
    by_name = models.CharField(max_length=160, blank=True)


class Review(BaseModel):
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='reviews')
    reviewer = models.CharField(max_length=160)
    review_date = models.DateField()
    score = models.PositiveSmallIntegerField()
    comments = models.TextField(blank=True)


class FieldSetting(BaseModel):
    """Ajustes del formulario del expediente: nombre, ayuda, obligatorio u oculto."""

    field_name = models.CharField(max_length=60, unique=True)
    label = models.CharField(max_length=80, blank=True)
    help_text = models.CharField(max_length=200, blank=True)
    is_required = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)


class Schedule(BaseModel):
    name = models.CharField(max_length=120)
    description = models.CharField(max_length=300, blank=True)
    days = models.JSONField(default=list)  # [{weekday 0-6, start, end, break_minutes}]
    is_active = models.BooleanField(default=True)


class EmployeeSchedule(BaseModel):
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='schedules')
    schedule = models.ForeignKey(Schedule, on_delete=models.CASCADE, related_name='assignments')
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)
    notes = models.CharField(max_length=300, blank=True)


class Punch(BaseModel):
    """Marcación tal como llega del huellero."""

    biometric_code = models.CharField(max_length=30)
    punched_at = models.DateTimeField()
    device = models.CharField(max_length=80, blank=True)
    employee = models.ForeignKey(Employee, null=True, blank=True, on_delete=models.SET_NULL, related_name='punches')
    is_duplicate = models.BooleanField(default=False)
    raw_line = models.CharField(max_length=300, blank=True)


class Attendance(BaseModel):
    class Source(models.TextChoices):
        MANUAL = 'MANUAL', 'Manual'
        BIOMETRICO = 'BIOMETRICO', 'Huellero'
        CORRECCION = 'CORRECCION', 'Corregida'

    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='attendance')
    date = models.DateField()
    check_in = models.TimeField(null=True, blank=True)
    break_start = models.TimeField(null=True, blank=True)
    break_end = models.TimeField(null=True, blank=True)
    check_out = models.TimeField(null=True, blank=True)
    notes = models.CharField(max_length=300, blank=True)
    source = models.CharField(max_length=12, choices=Source.choices, default=Source.MANUAL)
    corrected_by = models.CharField(max_length=160, blank=True)
    correction_reason = models.CharField(max_length=300, blank=True)

    class Meta(BaseModel.Meta):
        ordering = ['-date']
        constraints = [models.UniqueConstraint(fields=['employee', 'date'], condition=models.Q(deleted_at__isnull=True),
                                               name='una_asistencia_por_dia')]


class LegalParameter(BaseModel):
    """Valores de ley de un año. El contador debe confirmarlos."""

    year = models.PositiveIntegerField()
    minimum_wage = models.DecimalField(max_digits=12, decimal_places=0)
    transport_allowance = models.DecimalField(max_digits=12, decimal_places=0)
    transport_cap_factor = models.DecimalField(max_digits=4, decimal_places=2, default=2)
    health_pct = models.DecimalField(max_digits=5, decimal_places=2, default=4)
    pension_pct = models.DecimalField(max_digits=5, decimal_places=2, default=4)
    monthly_hours = models.PositiveIntegerField(default=210)
    night_pct = models.DecimalField(max_digits=5, decimal_places=2, default=35)
    day_extra_pct = models.DecimalField(max_digits=5, decimal_places=2, default=25)
    night_extra_pct = models.DecimalField(max_digits=5, decimal_places=2, default=75)
    sunday_pct = models.DecimalField(max_digits=5, decimal_places=2, default=90)


class PayrollPeriod(BaseModel):
    class Status(models.TextChoices):
        ABIERTO = 'ABIERTO', 'Abierto'
        CALCULADO = 'CALCULADO', 'Calculado'
        APROBADO = 'APROBADO', 'Aprobado'
        PAGADO = 'PAGADO', 'Pagado'
        CERRADO = 'CERRADO', 'Cerrado'

    label = models.CharField(max_length=80)
    period_from = models.DateField()
    period_to = models.DateField()
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.ABIERTO)
    notes = models.CharField(max_length=300, blank=True)
    approved_by = models.CharField(max_length=160, blank=True)
    paid_on = models.DateField(null=True, blank=True)


class Payroll(BaseModel):
    period = models.ForeignKey(PayrollPeriod, on_delete=models.CASCADE, related_name='payrolls')
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='payrolls')
    number = models.CharField(max_length=20)
    base_salary = models.DecimalField(max_digits=12, decimal_places=0)
    worked_days = models.PositiveSmallIntegerField()
    overtime_hours = models.DecimalField(max_digits=6, decimal_places=2, default=0)
    items = models.JSONField(default=list)  # [{type: DEVENGO|DEDUCCION, code, concept, amount, source}]
    gross = models.DecimalField(max_digits=12, decimal_places=0, default=0)
    deductions = models.DecimalField(max_digits=12, decimal_places=0, default=0)
    net = models.DecimalField(max_digits=12, decimal_places=0, default=0)
    payment_reference = models.CharField(max_length=80, blank=True)

    class Meta(BaseModel.Meta):
        ordering = ['employee__first_name', 'employee__last_name']
