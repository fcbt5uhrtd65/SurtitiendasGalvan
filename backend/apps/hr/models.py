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


class Option(BaseModel):
    """Catálogos editables: áreas, cargos y horarios."""

    class Kind(models.TextChoices):
        AREA = 'AREA', 'Área'
        CARGO = 'CARGO', 'Cargo'
        HORARIO = 'HORARIO', 'Horario'

    kind = models.CharField(max_length=10, choices=Kind.choices)
    name = models.CharField(max_length=120)
    detail = models.CharField(max_length=200, blank=True)


class Employee(BaseModel):
    class Status(models.TextChoices):
        ACTIVO = 'ACTIVO', 'Activo'
        VACACIONES = 'VACACIONES', 'En vacaciones'
        INCAPACIDAD = 'INCAPACIDAD', 'Incapacitado'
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

    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='requests')
    type = models.CharField(max_length=20, choices=Type.choices)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDIENTE)
    date_from = models.DateField(null=True, blank=True)
    date_to = models.DateField(null=True, blank=True)
    reason = models.TextField(blank=True)
    details = models.JSONField(default=dict, blank=True)
    attachment = private_file('solicitudes', blank=True)
    review_note = models.CharField(max_length=300, blank=True)
    reviewed_by = models.CharField(max_length=160, blank=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)


class Policy(BaseModel):
    class Category(models.TextChoices):
        REGLAMENTO = 'REGLAMENTO', 'Reglamento'
        POLITICA = 'POLITICA', 'Políticas'
        CIRCULAR = 'CIRCULAR', 'Circulares'
        FORMATO = 'FORMATO', 'Formatos'
        MISION = 'MISION', 'Misión y Visión'

    category = models.CharField(max_length=12, choices=Category.choices)
    title = models.CharField(max_length=200)


class PolicyVersion(BaseModel):
    policy = models.ForeignKey(Policy, on_delete=models.CASCADE, related_name='versions')
    number = models.PositiveIntegerField()
    file = private_file('normativa')
    name = models.CharField(max_length=200)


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
