from .base import *  # noqa: F401,F403

DEBUG = False

if SECRET_KEY == 'insecure-development-key':  # noqa: F405
    raise RuntimeError('Define DJANGO_SECRET_KEY antes de arrancar en producción.')

REST_FRAMEWORK['NUM_PROXIES'] = 1  # noqa: F405

# Poner DJANGO_SECURE_SSL=False mientras se sirva por HTTP (entorno de prueba).
SECURE_SSL = env.bool('DJANGO_SECURE_SSL', default=True)
SECURE_SSL_REDIRECT = SECURE_SSL
SESSION_COOKIE_SECURE = SECURE_SSL
CSRF_COOKIE_SECURE = SECURE_SSL
SECURE_HSTS_SECONDS = 31536000 if SECURE_SSL else 0
SECURE_HSTS_INCLUDE_SUBDOMAINS = SECURE_SSL
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
CSRF_TRUSTED_ORIGINS = env.list('DJANGO_CSRF_TRUSTED_ORIGINS', default=[])

EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
EMAIL_HOST = env('EMAIL_HOST', default='')
EMAIL_PORT = env.int('EMAIL_PORT', default=587)
EMAIL_HOST_USER = env('EMAIL_HOST_USER', default='')
EMAIL_HOST_PASSWORD = env('EMAIL_HOST_PASSWORD', default='')
EMAIL_USE_TLS = env.bool('EMAIL_USE_TLS', default=True)
