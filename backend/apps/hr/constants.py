"""Listas fijas del módulo de Recursos Humanos."""

# Documentos del expediente: (clave, nombre, obligatorio).
EMPLOYEE_DOCUMENTS = [
    ('cedula', 'Cédula de ciudadanía', True),
    ('hoja_vida', 'Hoja de vida con soportes', True),
    ('contrato', 'Contrato firmado', True),
    ('cert_bancario', 'Certificado bancario', True),
    ('eps', 'Certificado EPS', True),
    ('pension', 'Certificado de pensión', True),
    ('cesantias', 'Certificado de cesantías', True),
    ('arl', 'Certificado ARL', True),
    ('caja', 'Certificado Caja de Compensación', True),
    ('laborales', 'Certificados laborales', False),
    ('otros', 'Otros documentos', False),
]
REQUIRED_DOCUMENTS = [key for key, _, required in EMPLOYEE_DOCUMENTS if required]

# Datos de texto del expediente que se guardan juntos en Employee.data.
DATA_FIELDS = {
    'document_type', 'expedition_date', 'expedition_place', 'phone', 'address', 'city', 'department',
    'nationality', 'gender', 'marital_status',
    'shirt_size', 'pants_size', 'shoe_size', 'uniform_other',
    'schedule', 'cost_center', 'work_mode',
    'eps', 'pension_fund', 'severance_fund', 'arl', 'arl_risk', 'compensation_fund',
    'bank', 'account_type', 'account_number', 'account_holder', 'account_holder_document',
    'emergency_name', 'emergency_relationship', 'emergency_phone', 'emergency_phone_alt', 'emergency_address',
    'salary_type', 'transport_allowance', 'weekly_hours', 'termination_reason', 'work_observations',
    'biometric_code', 'is_salesperson',
}
# Se guardan cifrados.
SECRET_FIELDS = {'account_number', 'account_holder_document'}

# Datos que cuentan para el porcentaje de perfil completado.
COMPLETION_FIELDS = [
    'doc_number', 'email', 'birth_date', 'hire_date', 'salary', 'position', 'area', 'sede',
    'phone', 'address', 'city', 'gender', 'eps', 'pension_fund', 'arl', 'compensation_fund',
    'bank', 'account_number', 'emergency_name', 'emergency_phone',
]
