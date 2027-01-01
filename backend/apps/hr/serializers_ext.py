from datetime import datetime

from rest_framework import serializers

from apps.hr import models

READ_ONLY_PERIOD = ['status', 'approved_by', 'paid_on']


def _range(serializer, attrs, start_name, end_name):
    start = attrs.get(start_name, getattr(serializer.instance, start_name, None))
    end = attrs.get(end_name, getattr(serializer.instance, end_name, None))
    if start and end and end < start:
        raise serializers.ValidationError({end_name: 'La fecha final no puede ser anterior a la inicial.'})
    return attrs


class WithName(serializers.ModelSerializer):
    def to_representation(self, instance):
        output = super().to_representation(instance)
        output['employee_name'] = instance.employee.full_name
        output['employee_code'] = instance.employee.code
        return output


class LegalParameterSerializer(serializers.ModelSerializer):
    class Meta:
        model = models.LegalParameter
        exclude = ['created_at', 'updated_at', 'deleted_at']

    def validate_year(self, value):
        others = models.LegalParameter.objects.exclude(pk=getattr(self.instance, 'pk', None))
        if others.filter(year=value).exists():
            raise serializers.ValidationError('Ese año ya está registrado.')
        return value


class PeriodSerializer(serializers.ModelSerializer):
    class Meta:
        model = models.PayrollPeriod
        fields = ['id', 'label', 'period_from', 'period_to', 'status', 'notes', 'approved_by', 'paid_on']
        read_only_fields = READ_ONLY_PERIOD

    def validate(self, attrs):
        _range(self, attrs, 'period_from', 'period_to')
        start = attrs.get('period_from', getattr(self.instance, 'period_from', None))
        end = attrs.get('period_to', getattr(self.instance, 'period_to', None))
        # Dos periodos cruzados pagarían dos veces y descontarían dos veces las cuotas.
        others = models.PayrollPeriod.objects.exclude(pk=getattr(self.instance, 'pk', None))
        if others.filter(period_from__lte=end, period_to__gte=start).exists():
            raise serializers.ValidationError({'period_from': 'Ya hay un periodo que cruza esas fechas.'})
        return attrs

    def to_representation(self, period):
        output = super().to_representation(period)
        rows = [p for p in period.payrolls.all() if p.deleted_at is None]
        output.update(employees=len(rows), gross=sum(p.gross for p in rows),
                      deductions=sum(p.deductions for p in rows), net=sum(p.net for p in rows))
        return output


class PayrollSerializer(WithName):
    class Meta:
        model = models.Payroll
        fields = ['id', 'period', 'employee', 'number', 'base_salary', 'worked_days', 'overtime_hours', 'items',
                  'gross', 'deductions', 'net', 'payment_reference']

    def to_representation(self, payroll):
        output = super().to_representation(payroll)
        period, employee = payroll.period, payroll.employee
        data = employee.data or {}
        output.update(period_label=period.label, period_from=period.period_from, period_to=period.period_to,
                      status=period.status, paid_on=period.paid_on, doc_number=employee.doc_number,
                      position=employee.position, bank=data.get('bank', ''))
        return output


class ScheduleSerializer(serializers.ModelSerializer):
    class Meta:
        model = models.Schedule
        fields = ['id', 'name', 'description', 'days', 'is_active']

    def validate_days(self, value):
        if not isinstance(value, list) or not value:
            raise serializers.ValidationError('Marca al menos un día de trabajo.')
        result, seen = [], set()
        for day in value:
            try:
                weekday = int(day['weekday'])
                start, end = day['start'], day['end']
                datetime.strptime(start, '%H:%M'), datetime.strptime(end, '%H:%M')
                rest = int(day.get('break_minutes') or 0)
            except (KeyError, TypeError, ValueError):
                raise serializers.ValidationError('Revisa las horas de cada día.')
            if weekday not in range(7) or weekday in seen or not 0 <= rest <= 240:
                raise serializers.ValidationError('Los días del horario no son válidos.')
            seen.add(weekday)
            result.append({'weekday': weekday, 'start': start, 'end': end, 'break_minutes': rest})
        return sorted(result, key=lambda d: d['weekday'])


class EmployeeScheduleSerializer(WithName):
    class Meta:
        model = models.EmployeeSchedule
        fields = ['id', 'employee', 'schedule', 'start_date', 'end_date', 'notes']

    def validate(self, attrs):
        return _range(self, attrs, 'start_date', 'end_date')

    def to_representation(self, instance):
        output = super().to_representation(instance)
        output['schedule_name'] = instance.schedule.name
        output['days'] = instance.schedule.days
        return output


class AttendanceSerializer(WithName):
    class Meta:
        model = models.Attendance
        fields = ['id', 'employee', 'date', 'check_in', 'break_start', 'break_end', 'check_out', 'notes', 'source',
                  'corrected_by', 'correction_reason']
        read_only_fields = ['source', 'corrected_by']
        validators = []

    def validate(self, attrs):
        employee = attrs.get('employee', getattr(self.instance, 'employee', None))
        day = attrs.get('date', getattr(self.instance, 'date', None))
        others = models.Attendance.objects.exclude(pk=getattr(self.instance, 'pk', None))
        if others.filter(employee=employee, date=day).exists():
            raise serializers.ValidationError({'date': 'Ya hay un registro de esa persona en esa fecha.'})
        if self.instance and not attrs.get('correction_reason'):
            raise serializers.ValidationError({'correction_reason': 'Explica por qué se corrige.'})
        return attrs


class ContractSerializer(WithName):
    class Meta:
        model = models.Contract
        fields = ['id', 'employee', 'contract_type', 'start_date', 'end_date', 'base_salary', 'is_active']

    def validate(self, attrs):
        return _range(self, attrs, 'start_date', 'end_date')

    def to_representation(self, instance):
        output = super().to_representation(instance)
        output['has_file'] = bool(instance.file)
        return output


class ReviewSerializer(WithName):
    score = serializers.IntegerField(min_value=1, max_value=5)
    reviewer = serializers.CharField(required=False, allow_blank=True, max_length=160)

    class Meta:
        model = models.Review
        fields = ['id', 'employee', 'reviewer', 'review_date', 'score', 'comments']


class FieldSettingSerializer(serializers.ModelSerializer):
    field_name = serializers.CharField(max_length=60)

    class Meta:
        model = models.FieldSetting
        fields = ['id', 'field_name', 'label', 'help_text', 'is_required', 'is_active']
