"""Para probar en el computador sin Docker: base de datos en un archivo y tareas inmediatas."""
from .development import *  # noqa: F401,F403
from .development import BASE_DIR

DATABASES = {'default': {'ENGINE': 'django.db.backends.sqlite3', 'NAME': BASE_DIR / 'db.sqlite3'}}
CELERY_TASK_ALWAYS_EAGER = True
