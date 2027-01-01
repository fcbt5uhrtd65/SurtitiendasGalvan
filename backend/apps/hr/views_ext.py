"""Nómina, horarios, asistencia, contratos y evaluaciones."""
from datetime import timedelta
from pathlib import Path

from django.db import transaction
from django.http import FileResponse, Http404
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.hr import models, serializers, serializers_ext as ext
from apps.hr.attendance import import_punches
from apps.hr.holidays import holidays
from apps.hr.payroll import liquidate
from apps.hr.views import PARSERS, IsStaffMember, SoftDeleteViewSet, display_name, is_admin, log
from apps.identity.interfaces.permissions import IsAdmin

P = models.PayrollPeriod.Status


class Scoped(SoftDeleteViewSet):
    """El administrador hace todo; cada empleado solo consulta lo suyo (?mine=1 para el portal)."""

    def get_permissions(self):
        return [IsStaffMember()] if self.action in ('list', 'retrieve') else [IsAdmin()]

    def scope(self, rows):
        params = self.request.query_params
        if not is_admin(self.request) or params.get('mine'):
            return rows.filter(employee__user=self.request.user)
        return rows.filter(employee=params['employee']) if params.get('employee') else rows


class LegalParameterViewSet(SoftDeleteViewSet):
    serializer_class = ext.LegalParameterSerializer

    def get_queryset(self):
        return models.LegalParameter.objects.order_by('-year')


class PeriodViewSet(SoftDeleteViewSet):
    serializer_class = ext.PeriodSerializer

    def get_queryset(self):
        return models.PayrollPeriod.objects.prefetch_related('payrolls').order_by('-period_from')

    def perform_update(self, serializer):
        self._must_be_editable(serializer.instance)
        serializer.save()

    def perform_destroy(self, instance):
        self._must_be_editable(instance)
        instance.payrolls.all().delete()
        instance.soft_delete()

    @staticmethod
    def _must_be_editable(period):
        if period.status not in (P.ABIERTO, P.CALCULADO):
            raise ValidationError({'detail': 'Un periodo aprobado o pagado ya no se puede cambiar.'})

    @action(detail=True, methods=['post'])
    @transaction.atomic
    def calculate(self, request, pk=None):
        period = self.get_object()
        self._must_be_editable(period)
        previous = {p.employee_id: p for p in period.payrolls.filter(deleted_at__isnull=True)}
        people = models.Employee.objects.exclude(status__in=['INACTIVO', 'SUSPENDIDO']).prefetch_related('requests')
        done, skipped = set(), []
        for employee in people:
            if employee.status == 'RETIRADO' and not employee.end_date:
                continue
            old = previous.get(employee.id)
            try:
                values = liquidate(employee, period, old.items if old else None)
            except ValueError as error:
                raise ValidationError({'detail': str(error)})
            if values is None:
                skipped.append(employee.full_name)
                continue
            row = old or models.Payroll(period=period, employee=employee,
                                        number=f'NOM-{models.Payroll.all_objects.count() + 1:06d}')
            for key, value in values.items():
                setattr(row, key, value)
            row.save()
            done.add(employee.id)
        for employee_id, row in previous.items():
            if employee_id not in done:
                row.delete()
        period.status = P.CALCULADO if done else P.ABIERTO
        period.save(update_fields=['status', 'updated_at'])
        return Response({**self.get_serializer(self.get_object()).data, 'skipped': skipped})

    @action(detail=True, methods=['post'])
    def advance(self, request, pk=None):
        """Calculado → Aprobado → Pagado → Cerrado; con back=1 un aprobado vuelve a calculado."""
        period = self.get_object()
        if request.data.get('back'):
            if period.status != P.APROBADO:
                raise ValidationError({'detail': 'Solo un periodo aprobado y sin pagar se puede reabrir.'})
            period.status, period.approved_by = P.CALCULADO, ''
        elif period.status == P.CALCULADO:
            period.status, period.approved_by = P.APROBADO, display_name(request.user)
        elif period.status == P.APROBADO:
            period.status, period.paid_on = P.PAGADO, timezone.localdate()
        elif period.status == P.PAGADO:
            period.status = P.CERRADO
        else:
            raise ValidationError({'detail': 'Primero calcula la nómina.'})
        period.save()
        return Response(self.get_serializer(period).data)


class PayrollViewSet(Scoped):
    serializer_class = ext.PayrollSerializer
    http_method_names = ['get', 'post']

    def get_queryset(self):
        rows = self.scope(models.Payroll.objects.select_related('employee', 'period'))
        params = self.request.query_params
        if not is_admin(self.request) or params.get('mine'):
            rows = rows.filter(period__status__in=[P.APROBADO, P.PAGADO, P.CERRADO])
        return rows.filter(period=params['period']) if params.get('period') else rows

    def create(self, request, *args, **kwargs):
        raise ValidationError({'detail': 'La nómina se genera al calcular el periodo.'})

    @action(detail=True, methods=['post'])
    def items(self, request, pk=None):
        """Agrega o quita una novedad manual (bono, comisión, descuento) y vuelve a liquidar."""
        row = self.get_object()
        if row.period.status != P.CALCULADO:
            raise ValidationError({'detail': 'La nómina aprobada no se puede modificar.'})
        manual = [i for i in row.items if i.get('source') == 'MANUAL']
        if request.data.get('remove') is not None:
            index = int(request.data['remove'])
            if not 0 <= index < len(row.items) or row.items[index].get('source') != 'MANUAL':
                raise ValidationError({'detail': 'Esa línea no se puede quitar.'})
            manual.remove(row.items[index])
        else:
            concept = str(request.data.get('concept') or '').strip()[:80]
            kind = request.data.get('type')
            try:
                amount = int(request.data.get('amount'))
            except (TypeError, ValueError):
                amount = 0
            if not concept or kind not in ('DEVENGO', 'DEDUCCION') or not 0 < amount < 10 ** 9:
                raise ValidationError({'detail': 'Indica el concepto y un valor mayor que cero.'})
            manual.append({'type': kind, 'code': 'MANUAL', 'concept': concept, 'amount': amount, 'source': 'MANUAL'})
        for key, value in liquidate(row.employee, row.period, manual).items():
            setattr(row, key, value)
        row.save()
        return Response(self.get_serializer(row).data)


class HolidayView(APIView):
    permission_classes = [IsStaffMember]

    def get(self, request):
        try:
            year = int(request.query_params.get('year') or timezone.localdate().year)
            rows = holidays(year)
        except (ValueError, OverflowError):
            raise ValidationError({'year': 'Año no válido.'})
        return Response([{'date': day.isoformat(), 'name': name} for day, name in rows.items()])


class ScheduleViewSet(SoftDeleteViewSet):
    serializer_class = ext.ScheduleSerializer

    def get_queryset(self):
        return models.Schedule.objects.order_by('name')

    def perform_destroy(self, instance):
        instance.assignments.filter(deleted_at__isnull=True).update(deleted_at=timezone.now())
        instance.soft_delete()


class EmployeeScheduleViewSet(Scoped):
    serializer_class = ext.EmployeeScheduleSerializer

    def get_queryset(self):
        return self.scope(models.EmployeeSchedule.objects.select_related('employee', 'schedule')
                          .order_by('-start_date'))

    @transaction.atomic
    def perform_create(self, serializer):
        new = serializer.save()
        # El horario anterior termina el día antes de que empiece el nuevo.
        models.EmployeeSchedule.objects.filter(employee=new.employee, end_date__isnull=True,
                                               start_date__lt=new.start_date).exclude(pk=new.pk) \
            .update(end_date=new.start_date - timedelta(days=1))
        log(new.employee, self.request, f'Horario asignado: {new.schedule.name}')


class AttendanceViewSet(Scoped):
    serializer_class = ext.AttendanceSerializer
    parser_classes = PARSERS

    def get_queryset(self):
        rows = self.scope(models.Attendance.objects.select_related('employee'))
        params = self.request.query_params
        try:
            if params.get('from'):
                rows = rows.filter(date__gte=params['from'])
            if params.get('to'):
                rows = rows.filter(date__lte=params['to'])
        except Exception:
            raise ValidationError({'detail': 'Fecha no válida.'})
        return rows.order_by('-date', 'employee__first_name')

    def perform_update(self, serializer):
        serializer.save(source=models.Attendance.Source.CORRECCION, corrected_by=display_name(self.request.user))

    @action(detail=False, methods=['post'], url_path='import')
    def import_file(self, request):
        upload = request.FILES.get('file')
        if upload is None or upload.size > 4 * 1024 * 1024:
            raise ValidationError({'file': 'Adjunta el archivo del huellero (máximo 4 MB).'})
        text = upload.read().decode('utf-8-sig', errors='replace')
        return Response(import_punches(text, str(request.data.get('device') or '')))


class ContractViewSet(Scoped):
    serializer_class = ext.ContractSerializer
    parser_classes = PARSERS

    def get_queryset(self):
        return self.scope(models.Contract.objects.select_related('employee').order_by('-start_date'))

    @transaction.atomic
    def perform_create(self, serializer):
        upload = self.request.FILES.get('file')
        extra = {'file': serializers.validate_upload(upload)} if upload else {}
        contract = serializer.save(**extra)
        if contract.is_active:  # solo un contrato vigente por persona
            models.Contract.objects.filter(employee=contract.employee).exclude(pk=contract.pk).update(is_active=False)
        log(contract.employee, self.request, f'Contrato registrado: {contract.contract_type}')


class ReviewViewSet(Scoped):
    serializer_class = ext.ReviewSerializer

    def get_queryset(self):
        return self.scope(models.Review.objects.select_related('employee').order_by('-review_date'))

    def perform_create(self, serializer):
        review = serializer.save(reviewer=serializer.validated_data.get('reviewer') or display_name(self.request.user))
        log(review.employee, self.request, f'Evaluación de desempeño: {review.score}/5')


class FieldSettingViewSet(SoftDeleteViewSet):
    serializer_class = ext.FieldSettingSerializer

    def get_queryset(self):
        return models.FieldSetting.objects.order_by('field_name')

    def create(self, request, *args, **kwargs):
        """Crea o actualiza: hay un solo ajuste por campo."""
        row = models.FieldSetting.all_objects.filter(field_name=request.data.get('field_name')).first()
        serializer = self.get_serializer(row, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(deleted_at=None)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class TrajectoryView(APIView):
    """Historial de salarios y cargos de una persona."""

    permission_classes = [IsAdmin]

    def get(self, request, pk):
        employee = models.Employee.objects.filter(pk=pk).first()
        if not employee:
            raise Http404
        return Response({
            'salaries': [{'previous': s.previous_salary, 'new': s.new_salary, 'date': s.start_date,
                          'reason': s.reason, 'by': s.by_name}
                         for s in employee.salary_changes.order_by('-created_at')],
            'positions': [{'previous': p.previous_position, 'new': p.new_position, 'date': p.start_date,
                           'reason': p.reason, 'by': p.by_name}
                          for p in employee.position_changes.order_by('-created_at')],
        })


class ImageView(APIView):
    """Foto y firma del empleado (archivos privados)."""

    permission_classes = [IsStaffMember]
    parser_classes = PARSERS

    def _employee(self, request, pk, kind):
        employee = models.Employee.objects.filter(pk=pk).first()
        if kind not in ('photo', 'signature') or not employee:
            raise Http404
        if not is_admin(request) and employee.user_id != request.user.id:
            raise Http404
        return employee

    def get(self, request, pk, kind):
        field = getattr(self._employee(request, pk, kind), kind)
        if not field:
            raise Http404
        return FileResponse(field.open('rb'), filename=f'{kind}{Path(field.name).suffix}')

    def post(self, request, pk, kind):
        employee = self._employee(request, pk, kind)
        upload = serializers.validate_upload(request.FILES.get('file'))
        if upload.read(5) == b'%PDF-':
            raise ValidationError({'file': 'Debe ser una imagen PNG o JPG.'})
        upload.seek(0)
        setattr(employee, kind, upload)
        employee.save(update_fields=[kind, 'updated_at'])
        log(employee, request, 'Foto actualizada' if kind == 'photo' else 'Firma actualizada')
        return Response(status=status.HTTP_204_NO_CONTENT)
