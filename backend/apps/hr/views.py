import json
import secrets
from datetime import date
from pathlib import Path

from django.db import transaction
from django.db.models import Q
from django.http import FileResponse, Http404
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.hr import models, serializers
from apps.hr.constants import EMPLOYEE_DOCUMENTS, SECRET_FIELDS
from apps.identity.infrastructure.models import Role, User
from apps.identity.interfaces.permissions import HasRole, IsHR

PARSERS = [JSONParser, MultiPartParser, FormParser]


class IsStaffMember(HasRole):
    allowed_roles = {Role.Name.ADMIN, Role.Name.VENDEDOR, Role.Name.CONTABILIDAD, Role.Name.EMPLEADO,
                     Role.Name.RRHH, Role.Name.PEDIDOS, Role.Name.SEGURIDAD_SALUD}


def is_admin(request) -> bool:
    return request.user.role.name in (Role.Name.ADMIN, Role.Name.RRHH)


def my_employee(request):
    return models.Employee.objects.filter(user=request.user).exclude(status='RETIRADO').first()


def display_name(user) -> str:
    return user.get_full_name() or user.email


def log(employee, request, text: str) -> None:
    models.History.objects.create(employee=employee, action=text[:300], by_name=display_name(request.user))


class SoftDeleteViewSet(viewsets.ModelViewSet):
    permission_classes = [IsHR]

    def perform_destroy(self, instance):
        instance.soft_delete()


class SedeViewSet(SoftDeleteViewSet):
    serializer_class = serializers.SedeSerializer

    def get_queryset(self):
        return models.Sede.objects.order_by('name')

    def perform_destroy(self, instance):
        models.Employee.all_objects.filter(sede=instance).update(sede=None)
        instance.soft_delete()


class OptionViewSet(SoftDeleteViewSet):
    serializer_class = serializers.OptionSerializer

    def get_queryset(self):
        return models.Option.objects.order_by('kind', 'name')

    def perform_update(self, serializer):
        before = serializer.instance.name
        option = serializer.save()
        # Los expedientes guardan el nombre: al renombrar la opción también se actualizan.
        field = {'AREA': 'area', 'CARGO': 'position'}.get(option.kind)
        if field and before != option.name:
            models.Employee.all_objects.filter(**{field: before}).update(**{field: option.name})


class EmployeeViewSet(SoftDeleteViewSet):
    serializer_class = serializers.EmployeeSerializer
    parser_classes = PARSERS

    def get_queryset(self):
        return (models.Employee.objects.select_related('sede')
                .prefetch_related('bosses', 'documents').order_by('first_name', 'last_name'))

    def perform_create(self, serializer):
        employee = serializer.save()
        log(employee, self.request, 'Expediente creado')
        self._track(employee, None, '')

    def perform_update(self, serializer):
        before = serializers.EmployeeSerializer(serializer.instance).data
        salary, position = serializer.instance.salary, serializer.instance.position
        employee = serializer.save()
        self._track(employee, salary, position)
        changed = [key for key in serializer.validated_data if key != 'data' and before.get(key) !=
                   serializers.EmployeeSerializer(employee).data.get(key)]
        sent = serializer.validated_data.get('data', {})
        current = serializers.read_data(employee)
        changed += [key for key in sent if before['data'].get(key, '') != current.get(key, '')]
        after = serializers.EmployeeSerializer(employee).data
        for key in changed:
            # Los datos bancarios nunca quedan escritos en el historial.
            hidden = key in SECRET_FIELDS
            old = before.get(key, before['data'].get(key, ''))
            new = after.get(key, after['data'].get(key, ''))
            models.History.objects.create(
                employee=employee, action=f'Cambio de {key}', by_name=display_name(self.request.user), field=key,
                old_value='••••' if hidden else str(old or '')[:300], new_value='••••' if hidden else str(new or '')[:300])
        if employee.status == 'RETIRADO':
            self._close_account(employee)

    def _track(self, employee, old_salary, old_position) -> None:
        """Guarda cada cambio de salario y de cargo para la trayectoria."""
        today = timezone.localdate()
        first = old_salary is None and not old_position
        start = employee.hire_date if first and employee.hire_date else today
        reason = str(self.request.data.get('change_reason') or ('Ingreso' if first else ''))[:300]
        by = display_name(self.request.user)
        if employee.salary and employee.salary != old_salary:
            models.SalaryChange.objects.create(employee=employee, previous_salary=old_salary, reason=reason,
                                               new_salary=employee.salary, start_date=start, by_name=by)
        if employee.position and employee.position != old_position:
            models.PositionChange.objects.create(employee=employee, previous_position=old_position, reason=reason,
                                                 new_position=employee.position, start_date=start, by_name=by)

    def perform_destroy(self, instance):
        self._close_account(instance)
        instance.soft_delete()

    @staticmethod
    def _close_account(employee) -> None:
        # Solo se desactivan cuentas creadas para el portal, nunca las de administradores o clientes.
        if employee.user and employee.user.role.name == Role.Name.EMPLEADO:
            User.objects.filter(pk=employee.user_id).update(is_active=False)

    @action(detail=True, methods=['post'])
    def credentials(self, request, pk=None):
        """Crea la cuenta del portal (o le pone una clave nueva) y devuelve la clave una sola vez."""
        employee = self.get_object()
        if employee.status == 'RETIRADO':
            raise ValidationError({'detail': 'El empleado está retirado.'})
        if not employee.email:
            raise ValidationError({'detail': 'Registra primero el correo del empleado.'})
        password = secrets.token_urlsafe(9)
        role, _ = Role.objects.get_or_create(name=Role.Name.EMPLEADO)
        with transaction.atomic():
            user = employee.user
            if user is None:
                if User.all_objects.filter(email__iexact=employee.email).exists():
                    raise ValidationError({'detail': 'Ese correo ya tiene una cuenta. Usa otro correo para el portal.'})
                user = User.objects.create_user(
                    employee.email.lower(), password, role=role,
                    first_name=employee.first_name, last_name=employee.last_name,
                )
                employee.user = user
                employee.save(update_fields=['user', 'updated_at'])
            else:
                if user.role.name != Role.Name.EMPLEADO:
                    raise ValidationError({'detail': 'Esta persona entra con otra cuenta; su clave no se cambia aquí.'})
                user.set_password(password)
                user.is_active = True
                user.save()
            log(employee, request, 'Se generó una clave nueva del portal')
        return Response({'email': user.email, 'password': password})

    @action(detail=True, methods=['get'])
    def history(self, request, pk=None):
        rows = self.get_object().history.order_by('-created_at')[:200]
        return Response([{'action': h.action, 'by': h.by_name, 'date': h.created_at.isoformat(), 'field': h.field,
                          'old': h.old_value, 'new': h.new_value} for h in rows])

    @action(detail=True, methods=['post'])
    def documents(self, request, pk=None):
        employee = self.get_object()
        kind = request.data.get('kind')
        labels = {key: label for key, label, _ in EMPLOYEE_DOCUMENTS}
        if kind not in labels:
            raise ValidationError({'kind': 'Tipo de documento desconocido.'})
        upload = serializers.validate_upload(request.FILES.get('file'))
        expires = serializers.EmployeeDocumentSerializer(
            data={'kind': kind, 'name': upload.name[:200], 'expires_at': request.data.get('expires_at') or None})
        expires.is_valid(raise_exception=True)
        if kind not in ('laborales', 'otros'):  # los demás se reemplazan
            for old in employee.documents.filter(kind=kind, deleted_at__isnull=True):
                old.soft_delete()
        expires.save(employee=employee, file=upload)
        log(employee, request, f'Documento cargado: {labels[kind]}')
        return Response(expires.data, status=status.HTTP_201_CREATED)


class EmployeeDocumentDeleteView(APIView):
    permission_classes = [IsHR]

    def delete(self, request, pk):
        document = models.EmployeeDocument.objects.filter(pk=pk).first()
        if not document:
            raise Http404
        document.soft_delete()
        log(document.employee, request, f'Documento eliminado: {document.name}')
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    permission_classes = [IsStaffMember]

    def get(self, request):
        employee = my_employee(request)
        return Response(serializers.EmployeeSerializer(employee).data if employee else None)


class RequestViewSet(SoftDeleteViewSet):
    """El administrador ve y decide todas; cada empleado solo las suyas."""

    serializer_class = serializers.RequestSerializer
    parser_classes = PARSERS
    permission_classes = [IsStaffMember]
    http_method_names = ['get', 'post', 'delete']

    def get_queryset(self):
        rows = (models.Request.objects.select_related('employee').prefetch_related('attachments', 'events')
                .order_by('-created_at'))
        if is_admin(self.request) and not self.request.query_params.get('mine'):
            return rows
        return rows.filter(employee__user=self.request.user)

    def create(self, request, *args, **kwargs):
        data = request.data.dict() if hasattr(request.data, 'dict') else dict(request.data)
        if isinstance(data.get('details'), str):
            try:
                data['details'] = json.loads(data['details'])
            except ValueError:
                raise ValidationError({'details': 'Formato no válido.'})
        upload = request.FILES.get('file')
        data.pop('file', None)
        serializer = self.get_serializer(data={k: v for k, v in data.items() if v != ''})
        serializer.is_valid(raise_exception=True)
        employee = serializer.validated_data.get('employee') if is_admin(request) else None
        employee = employee or my_employee(request)
        if not employee:
            raise ValidationError({'employee': 'Selecciona un empleado.'})
        extra = {'employee': employee}
        if upload:
            extra['attachment'] = serializers.validate_upload(upload)
        year = timezone.localdate().year
        extra['number'] = f'SOL-{year}-{models.Request.all_objects.filter(created_at__year=year).count() + 1:04d}'
        instance = serializer.save(**extra)
        self._event(instance, 'CREADA')
        log(employee, request, f'Solicitud creada: {instance.get_type_display()}')
        return Response(self.get_serializer(instance).data, status=status.HTTP_201_CREATED)

    def perform_destroy(self, instance):
        if not is_admin(self.request) and instance.status != 'PENDIENTE':
            raise PermissionDenied('Solo puedes retirar solicitudes pendientes.')
        instance.soft_delete()

    @action(detail=True, methods=['post'])
    def review(self, request, pk=None):
        if not is_admin(request):
            raise PermissionDenied('Solo un administrador puede aprobar o rechazar.')
        instance = self.get_object()
        decision = request.data.get('status')
        if decision not in ('APROBADA', 'RECHAZADA', 'EN_REVISION'):
            raise ValidationError({'status': 'Indica APROBADA, RECHAZADA o EN_REVISION.'})
        if instance.status not in ('PENDIENTE', 'EN_REVISION'):
            raise ValidationError({'detail': 'Esta solicitud ya fue revisada.'})
        instance.status = decision
        if decision == 'APROBADA':
            self._apply_decision(instance, request.data)
        instance.review_note = str(request.data.get('note') or '')[:300]
        instance.reviewed_by = display_name(request.user)
        instance.reviewed_at = timezone.now()
        instance.save()
        self._event(instance, decision, instance.review_note)
        log(instance.employee, request, f'{instance.get_type_display()}: {instance.get_status_display().lower()}')
        return Response(self.get_serializer(self.get_object()).data)

    @staticmethod
    def _apply_decision(instance, data) -> None:
        details = dict(instance.details or {})
        if instance.type == 'PRESTAMO' and data.get('approved_amount') not in (None, ''):
            try:
                amount = int(data['approved_amount'])
            except (TypeError, ValueError):
                amount = 0
            if not 0 < amount <= float(details.get('amount') or 0):
                raise ValidationError({'approved_amount': 'El monto aprobado no puede superar el solicitado.'})
            details['approved_amount'] = amount
        if instance.type == 'PERMISO' and data.get('remunerated') is not None:
            details['remunerated'] = bool(data['remunerated'])
        instance.details = details

    def _event(self, instance, action_name: str, comment: str = '') -> None:
        models.RequestEvent.objects.create(request=instance, action=action_name, status=instance.status,
                                           comment=comment[:300], by_name=display_name(self.request.user))

    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        instance = self.get_object()
        if instance.status not in ('PENDIENTE', 'EN_REVISION'):
            raise ValidationError({'detail': 'Ya fue revisada; pide a Talento Humano que la corrija.'})
        instance.status = 'CANCELADA'
        instance.save(update_fields=['status', 'updated_at'])
        self._event(instance, 'CANCELADA')
        return Response(self.get_serializer(self.get_object()).data)

    @action(detail=True, methods=['post'])
    def attach(self, request, pk=None):
        instance = self.get_object()
        upload = serializers.validate_upload(request.FILES.get('file'))
        models.RequestAttachment.objects.create(request=instance, file=upload, name=upload.name[:200],
                                                uploaded_by=display_name(request.user))
        self._event(instance, 'ADJUNTO', upload.name)
        return Response(self.get_serializer(self.get_object()).data, status=status.HTTP_201_CREATED)


class PolicyViewSet(SoftDeleteViewSet):
    serializer_class = serializers.PolicySerializer
    parser_classes = PARSERS

    def get_permissions(self):
        return [IsStaffMember()] if self.action in ('list', 'retrieve') else [IsHR()]

    def get_queryset(self):
        rows = models.Policy.objects.prefetch_related('versions', 'sedes').order_by('category', 'created_at')
        if is_admin(self.request) and not self.request.query_params.get('mine'):
            return rows
        # Cada empleado ve lo general y lo de su sede, dentro de las fechas de publicación.
        employee, today = my_employee(self.request), timezone.localdate()
        visible = models.PolicyVersion.objects.filter(
            Q(visible_from__isnull=True) | Q(visible_from__lte=today),
            Q(visible_until__isnull=True) | Q(visible_until__gte=today)).values('policy')
        sede = Q(sedes__isnull=True)
        if employee and employee.sede_id:
            sede |= Q(sedes=employee.sede_id)
        return rows.filter(sede, pk__in=visible).distinct()

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        upload = serializers.validate_upload(request.FILES.get('file'))
        policy = serializer.save()
        models.PolicyVersion.objects.create(policy=policy, number=1, file=upload, name=upload.name[:200], **self._window(request))
        return Response(self.get_serializer(policy).data, status=status.HTTP_201_CREATED)

    @staticmethod
    def _window(request) -> dict:
        try:
            window = {key: date.fromisoformat(request.data[key]) if request.data.get(key) else None
                      for key in ('visible_from', 'visible_until')}
        except ValueError:
            raise ValidationError({'visible_from': 'Fecha no válida.'})
        if all(window.values()) and window['visible_until'] < window['visible_from']:
            raise ValidationError({'visible_until': 'La fecha final no puede ser anterior a la inicial.'})
        return window

    @action(detail=True, methods=['post'])
    def versions(self, request, pk=None):
        policy = self.get_object()
        upload = serializers.validate_upload(request.FILES.get('file'))
        number = models.PolicyVersion.all_objects.filter(policy=policy).count() + 1
        models.PolicyVersion.objects.create(policy=policy, number=number, file=upload, name=upload.name[:200],
                                            **self._window(request))
        return Response(self.get_serializer(self.get_object()).data, status=status.HTTP_201_CREATED)


class PayslipViewSet(SoftDeleteViewSet):
    serializer_class = serializers.PayslipSerializer
    parser_classes = PARSERS

    def get_permissions(self):
        return [IsStaffMember()] if self.action in ('list', 'retrieve') else [IsHR()]

    def get_queryset(self):
        rows = models.Payslip.objects.select_related('employee').order_by('-period_to', '-created_at')
        if is_admin(self.request) and not self.request.query_params.get('mine'):
            return rows
        return rows.filter(employee__user=self.request.user, status='PUBLICADO')

    def perform_create(self, serializer):
        upload = serializers.validate_upload(self.request.FILES.get('file'))
        slip = serializer.save(file=upload, uploaded_by=display_name(self.request.user))
        log(slip.employee, self.request, f'Volante de pago cargado: {slip.title}')


class FileView(APIView):
    """Descarga protegida de los archivos privados."""

    permission_classes = [IsAuthenticated, IsStaffMember]

    def get(self, request, kind, pk):
        admin = is_admin(request)
        owner = None
        if kind == 'document':
            row = models.EmployeeDocument.objects.filter(pk=pk).first()
            field, name = (row.file, row.name) if row else (None, '')
            owner = row.employee if row else None
        elif kind == 'request':
            row = models.Request.objects.filter(pk=pk).first()
            field = row.attachment if row else None
            name = f'soporte{Path(field.name).suffix}' if field else ''
            owner = row.employee if row else None
        elif kind == 'payslip':
            row = models.Payslip.objects.filter(pk=pk).first()
            if row and not admin and row.status != 'PUBLICADO':
                row = None
            field, name = (row.file, f'{row.title}{Path(row.file.name).suffix}') if row else (None, '')
            owner = row.employee if row else None
        elif kind == 'policy':
            row = models.PolicyVersion.objects.filter(pk=pk, policy__deleted_at__isnull=True).first()
            field, name = (row.file, row.name) if row else (None, '')
        elif kind == 'attachment':
            row = models.RequestAttachment.objects.filter(pk=pk).first()
            field, name = (row.file, row.name) if row else (None, '')
            owner = row.request.employee if row else None
        elif kind == 'contract':
            row = models.Contract.objects.filter(pk=pk).first()
            field = row.file if row else None
            name = f'contrato{Path(field.name).suffix}' if field else ''
            owner = row.employee if row else None
        else:
            row, field, name = None, None, ''
        if row is None or not field:
            raise Http404
        mine = owner is not None and owner.user_id == request.user.id
        if kind != 'policy' and not admin and not mine:
            raise Http404
        if kind == 'payslip' and mine and row.seen_at is None:
            row.seen_at = timezone.now()
            row.save(update_fields=['seen_at', 'updated_at'])
        return FileResponse(field.open('rb'), as_attachment=False, filename=name)
