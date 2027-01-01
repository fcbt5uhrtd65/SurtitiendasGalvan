from django.utils import timezone
from rest_framework import serializers

from apps.accounting.infrastructure.crypto import decrypt_secret, encrypt_secret
from apps.hr import models
from apps.hr.constants import COMPLETION_FIELDS, DATA_FIELDS, REQUIRED_DOCUMENTS, SECRET_FIELDS

MAX_UPLOAD = 8 * 1024 * 1024
SIGNATURES = (b'%PDF-', b'\x89PNG\r\n\x1a\n', b'\xff\xd8\xff')


def validate_upload(upload):
    """Solo PDF, PNG o JPG reales (se revisa el contenido, no la extensión)."""
    if upload is None:
        raise serializers.ValidationError({'file': 'Adjunta un archivo.'})
    if upload.size > MAX_UPLOAD:
        raise serializers.ValidationError({'file': 'El archivo supera los 8 MB.'})
    head = upload.read(8)
    upload.seek(0)
    if not head.startswith(SIGNATURES):
        raise serializers.ValidationError({'file': 'Solo se aceptan archivos PDF, PNG o JPG.'})
    return upload


def read_data(employee) -> dict:
    data = dict(employee.data or {})
    for key in SECRET_FIELDS:
        if data.get(key):
            try:
                data[key] = decrypt_secret(data[key])
            except Exception:  # la SECRET_KEY cambió
                data[key] = ''
    return data


class SedeSerializer(serializers.ModelSerializer):
    class Meta:
        model = models.Sede
        fields = ['id', 'name', 'address', 'city', 'phone', 'code', 'legal_name', 'nit', 'department', 'country',
                  'latitude', 'longitude', 'email', 'responsible', 'is_active']


class OptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = models.Option
        fields = ['id', 'kind', 'name', 'detail', 'parent', 'is_active']


class EmployeeDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = models.EmployeeDocument
        fields = ['id', 'kind', 'name', 'expires_at', 'created_at']


class EmployeeSerializer(serializers.ModelSerializer):
    code = serializers.CharField(required=False, allow_blank=True, max_length=20)
    data = serializers.DictField(required=False)
    sede = serializers.PrimaryKeyRelatedField(queryset=models.Sede.objects.all(), required=False, allow_null=True)
    bosses = serializers.PrimaryKeyRelatedField(queryset=models.Employee.objects.all(), many=True, required=False)

    class Meta:
        model = models.Employee
        fields = ['id', 'code', 'first_name', 'last_name', 'doc_number', 'email', 'status', 'area', 'position',
                  'sede', 'bosses', 'linkage', 'contract_type', 'hire_date', 'end_date', 'birth_date', 'salary', 'data']

    def validate_data(self, value):
        unknown = set(value) - DATA_FIELDS
        if unknown:
            raise serializers.ValidationError(f'Campos desconocidos: {", ".join(sorted(unknown))}')
        return {key: str(item or '').strip()[:300] for key, item in value.items()}

    def validate(self, attrs):
        others = models.Employee.objects.exclude(pk=getattr(self.instance, 'pk', None))
        document = attrs.get('doc_number')
        if document and others.filter(doc_number=document).exists():
            raise serializers.ValidationError({'doc_number': 'Ya hay un empleado con este documento.'})
        code = attrs.get('code')
        if code and models.Employee.all_objects.exclude(pk=getattr(self.instance, 'pk', None)).filter(code=code).exists():
            raise serializers.ValidationError({'code': 'Este código ya está en uso.'})
        if self.instance and self.instance in attrs.get('bosses', []):
            raise serializers.ValidationError({'bosses': 'Una persona no puede ser su propio jefe.'})
        start = attrs.get('hire_date', getattr(self.instance, 'hire_date', None))
        end = attrs.get('end_date', getattr(self.instance, 'end_date', None))
        if start and end and end < start:
            raise serializers.ValidationError({'end_date': 'La terminación no puede ser antes del ingreso.'})
        return attrs

    def _prepare(self, data: dict, current: dict) -> dict:
        merged = dict(current or {})
        for key, value in data.items():
            merged[key] = encrypt_secret(value) if key in SECRET_FIELDS and value else value
        return merged

    def create(self, validated_data):
        validated_data['data'] = self._prepare(validated_data.get('data', {}), {})
        if not validated_data.get('code'):
            number = models.Employee.all_objects.count() + 1
            while models.Employee.all_objects.filter(code=f'EMP-{number:05d}').exists():
                number += 1
            validated_data['code'] = f'EMP-{number:05d}'
        return super().create(validated_data)

    def update(self, instance, validated_data):
        if 'data' in validated_data:
            validated_data['data'] = self._prepare(validated_data['data'], instance.data)
        if not validated_data.get('code'):
            validated_data.pop('code', None)
        return super().update(instance, validated_data)

    def to_representation(self, employee):
        output = super().to_representation(employee)
        output['data'] = read_data(employee)
        output['sede_name'] = employee.sede.name if employee.sede else ''
        output['boss_names'] = [boss.full_name for boss in employee.bosses.all() if boss.deleted_at is None]
        output['has_account'] = employee.user_id is not None
        output['has_photo'], output['has_signature'] = bool(employee.photo), bool(employee.signature)
        documents = [d for d in employee.documents.all() if d.deleted_at is None]
        output['documents'] = EmployeeDocumentSerializer(documents, many=True).data
        today = timezone.localdate()
        expired = {d.kind for d in documents if d.expires_at and d.expires_at < today}
        valid = {d.kind for d in documents} - expired
        output['pending_documents'] = sum(1 for key in REQUIRED_DOCUMENTS if key not in valid)
        output['expired_documents'] = sum(1 for d in documents if d.expires_at and d.expires_at < today)
        values = {**output['data'], **{key: output.get(key) for key in COMPLETION_FIELDS if key in output}}
        filled = sum(1 for key in COMPLETION_FIELDS if values.get(key))
        total = len(COMPLETION_FIELDS) + len(REQUIRED_DOCUMENTS)
        output['completion'] = round(100 * (filled + len(REQUIRED_DOCUMENTS) - output['pending_documents']) / total)
        return output


class RequestSerializer(serializers.ModelSerializer):
    employee = serializers.PrimaryKeyRelatedField(queryset=models.Employee.objects.all(), required=False)
    details = serializers.JSONField(required=False)

    class Meta:
        model = models.Request
        fields = ['id', 'employee', 'type', 'status', 'date_from', 'date_to', 'reason', 'details', 'review_note',
                  'reviewed_by', 'reviewed_at', 'created_at', 'number']
        read_only_fields = ['status', 'review_note', 'reviewed_by', 'reviewed_at', 'number']

    def validate_details(self, value):
        if not isinstance(value, dict) or len(str(value)) > 400_000:
            raise serializers.ValidationError('Los datos de la solicitud no son válidos.')
        signature = value.get('signature')
        if signature and not str(signature).startswith('data:image/png;base64,'):
            raise serializers.ValidationError('La firma no es válida.')
        return value

    def validate(self, attrs):
        kind, details = attrs.get('type'), attrs.get('details') or {}
        start, end = attrs.get('date_from'), attrs.get('date_to')
        if start and end and end < start:
            raise serializers.ValidationError({'date_to': 'La fecha final no puede ser anterior a la inicial.'})
        if kind in ('PERMISO', 'VACACIONES', 'INCAPACIDAD', 'LICENCIA', 'CAMBIO_HORARIO') and not start:
            raise serializers.ValidationError({'date_from': 'Indica la fecha.'})
        if kind == 'HORAS_EXTRAS' and not details.get('shifts'):
            raise serializers.ValidationError({'details': 'Agrega al menos un turno de horas extra.'})
        if kind == 'PRESTAMO':
            try:
                valid = float(details.get('amount') or 0) > 0 and int(details.get('installments') or 0) > 0
            except (TypeError, ValueError):
                valid = False
            if not valid:
                raise serializers.ValidationError({'details': 'Indica el monto y el número de cuotas.'})
            if not details.get('signature'):
                raise serializers.ValidationError({'details': 'El préstamo necesita la firma del solicitante.'})
        return attrs

    def to_representation(self, instance):
        output = super().to_representation(instance)
        output['employee_name'] = instance.employee.full_name
        output['employee_code'] = instance.employee.code
        output['has_attachment'] = bool(instance.attachment)
        output['attachments'] = [{'id': str(a.id), 'name': a.name} for a in instance.attachments.all()
                                 if a.deleted_at is None]
        output['events'] = [{'action': e.action, 'status': e.status, 'comment': e.comment, 'by': e.by_name,
                             'date': e.created_at.isoformat()}
                            for e in sorted(instance.events.all(), key=lambda e: e.created_at)]
        return output


class PolicySerializer(serializers.ModelSerializer):
    class Meta:
        model = models.Policy
        fields = ['id', 'category', 'title', 'description', 'sedes']

    def to_representation(self, policy):
        output = super().to_representation(policy)
        output['versions'] = [
            {'id': str(v.id), 'number': v.number, 'name': v.name, 'created_at': v.created_at.isoformat(),
             'visible_from': v.visible_from, 'visible_until': v.visible_until}
            for v in sorted(policy.versions.all(), key=lambda v: -v.number) if v.deleted_at is None
        ]
        return output


class PayslipSerializer(serializers.ModelSerializer):
    class Meta:
        model = models.Payslip
        fields = ['id', 'employee', 'title', 'period_from', 'period_to', 'paid_on', 'status', 'notes',
                  'uploaded_by', 'seen_at', 'created_at']
        read_only_fields = ['uploaded_by', 'seen_at']

    def validate(self, attrs):
        start = attrs.get('period_from', getattr(self.instance, 'period_from', None))
        end = attrs.get('period_to', getattr(self.instance, 'period_to', None))
        if start and end and end < start:
            raise serializers.ValidationError({'period_to': 'El periodo termina antes de empezar.'})
        return attrs

    def to_representation(self, instance):
        output = super().to_representation(instance)
        output['employee_name'] = instance.employee.full_name
        output['employee_code'] = instance.employee.code
        return output
