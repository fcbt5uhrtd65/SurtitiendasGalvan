import json
import secrets
from pathlib import Path

from django.db import transaction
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
from apps.hr.constants import EMPLOYEE_DOCUMENTS
from apps.identity.infrastructure.models import Role, User
from apps.identity.interfaces.permissions import HasRole, IsAdmin

PARSERS = [JSONParser, MultiPartParser, FormParser]


class IsStaffMember(HasRole):
    allowed_roles = {Role.Name.ADMIN, Role.Name.VENDEDOR, Role.Name.CONTABILIDAD, Role.Name.EMPLEADO}


def is_admin(request) -> bool:
    return request.user.role.name == Role.Name.ADMIN


def my_employee(request):
    return models.Employee.objects.filter(user=request.user).exclude(status='RETIRADO').first()


def display_name(user) -> str:
    return user.get_full_name() or user.email


def log(employee, request, text: str) -> None:
    models.History.objects.create(employee=employee, action=text[:300], by_name=display_name(request.user))


class SoftDeleteViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdmin]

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
        log(serializer.save(), self.request, 'Expediente creado')

    def perform_update(self, serializer):
        before = serializers.EmployeeSerializer(serializer.instance).data
        employee = serializer.save()
        changed = [key for key in serializer.validated_data if key != 'data' and before.get(key) !=
                   serializers.EmployeeSerializer(employee).data.get(key)]
        sent = serializer.validated_data.get('data', {})
        current = serializers.read_data(employee)
        changed += [key for key in sent if before['data'].get(key, '') != current.get(key, '')]
        if changed:
            log(employee, self.request, f'Datos actualizados: {", ".join(changed)}')
        if employee.status == 'RETIRADO':
            self._close_account(employee)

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
        rows = self.get_object().history.order_by('-created_at')[:100]
        return Response([{'action': h.action, 'by': h.by_name, 'date': h.created_at.isoformat()} for h in rows])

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
    permission_classes = [IsAdmin]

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
        rows = models.Request.objects.select_related('employee').order_by('-created_at')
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
        instance = serializer.save(**extra)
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
        if decision not in ('APROBADA', 'RECHAZADA'):
            raise ValidationError({'status': 'Indica APROBADA o RECHAZADA.'})
        if instance.status != 'PENDIENTE':
            raise ValidationError({'detail': 'Esta solicitud ya fue revisada.'})
        instance.status = decision
        instance.review_note = str(request.data.get('note') or '')[:300]
        instance.reviewed_by = display_name(request.user)
        instance.reviewed_at = timezone.now()
        instance.save()
        log(instance.employee, request, f'{instance.get_type_display()}: {instance.get_status_display().lower()}')
        return Response(self.get_serializer(instance).data)


class PolicyViewSet(SoftDeleteViewSet):
    serializer_class = serializers.PolicySerializer
    parser_classes = PARSERS

    def get_permissions(self):
        return [IsStaffMember()] if self.action in ('list', 'retrieve') else [IsAdmin()]

    def get_queryset(self):
        return models.Policy.objects.prefetch_related('versions').order_by('category', 'created_at')

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        upload = serializers.validate_upload(request.FILES.get('file'))
        policy = serializer.save()
        models.PolicyVersion.objects.create(policy=policy, number=1, file=upload, name=upload.name[:200])
        return Response(self.get_serializer(policy).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def versions(self, request, pk=None):
        policy = self.get_object()
        upload = serializers.validate_upload(request.FILES.get('file'))
        number = models.PolicyVersion.all_objects.filter(policy=policy).count() + 1
        models.PolicyVersion.objects.create(policy=policy, number=number, file=upload, name=upload.name[:200])
        return Response(self.get_serializer(self.get_object()).data, status=status.HTTP_201_CREATED)


class PayslipViewSet(SoftDeleteViewSet):
    serializer_class = serializers.PayslipSerializer
    parser_classes = PARSERS

    def get_permissions(self):
        return [IsStaffMember()] if self.action in ('list', 'retrieve') else [IsAdmin()]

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
