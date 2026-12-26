from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path('django-admin/', admin.site.urls),
    path('api/v1/auth/', include('apps.identity.interfaces.urls')),
    path('api/v1/catalog/', include('apps.catalog.interfaces.urls')),
    path('api/v1/customers/', include('apps.customers.interfaces.urls')),
    path('api/v1/', include('apps.commerce.interfaces.urls')),
    path('api/v1/inventory/', include('apps.inventory.interfaces.urls')),
    path('api/v1/accounting/', include('apps.accounting.interfaces.urls')),
    path('api/v1/hr/', include('apps.hr.urls')),
]

# En producción las fotos subidas las sirve nginx.
if settings.DEBUG:
    urlpatterns += static('/media/', document_root=settings.MEDIA_ROOT)
