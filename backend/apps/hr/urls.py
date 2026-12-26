from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.hr import views

router = DefaultRouter()
router.register('sedes', views.SedeViewSet, basename='hr-sede')
router.register('options', views.OptionViewSet, basename='hr-option')
router.register('employees', views.EmployeeViewSet, basename='hr-employee')
router.register('requests', views.RequestViewSet, basename='hr-request')
router.register('policies', views.PolicyViewSet, basename='hr-policy')
router.register('payslips', views.PayslipViewSet, basename='hr-payslip')

urlpatterns = [
    path('me/', views.MeView.as_view(), name='hr-me'),
    path('documents/<uuid:pk>/', views.EmployeeDocumentDeleteView.as_view(), name='hr-document'),
    path('files/<str:kind>/<uuid:pk>/', views.FileView.as_view(), name='hr-file'),
    path('', include(router.urls)),
]
