from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.hr import emergency, views, views_ext

router = DefaultRouter()
router.register('sedes', views.SedeViewSet, basename='hr-sede')
router.register('options', views.OptionViewSet, basename='hr-option')
router.register('employees', views.EmployeeViewSet, basename='hr-employee')
router.register('requests', views.RequestViewSet, basename='hr-request')
router.register('policies', views.PolicyViewSet, basename='hr-policy')
router.register('payslips', views.PayslipViewSet, basename='hr-payslip')
for prefix, view in [
    ('legal', views_ext.LegalParameterViewSet), ('periods', views_ext.PeriodViewSet),
    ('payrolls', views_ext.PayrollViewSet), ('schedules', views_ext.ScheduleViewSet),
    ('employee-schedules', views_ext.EmployeeScheduleViewSet), ('attendance', views_ext.AttendanceViewSet),
    ('contracts', views_ext.ContractViewSet), ('reviews', views_ext.ReviewViewSet),
    ('field-settings', views_ext.FieldSettingViewSet),
]:
    router.register(prefix, view, basename=f'hr-{prefix}')

urlpatterns = [
    path('emergency-contacts/', emergency.EmergencyContactsView.as_view(), name='hr-emergency'),
    path('holidays/', views_ext.HolidayView.as_view(), name='hr-holidays'),
    path('employees/<uuid:pk>/trajectory/', views_ext.TrajectoryView.as_view(), name='hr-trajectory'),
    path('employees/<uuid:pk>/image/<str:kind>/', views_ext.ImageView.as_view(), name='hr-image'),
    path('me/', views.MeView.as_view(), name='hr-me'),
    path('documents/<uuid:pk>/', views.EmployeeDocumentDeleteView.as_view(), name='hr-document'),
    path('files/<str:kind>/<uuid:pk>/', views.FileView.as_view(), name='hr-file'),
    path('', include(router.urls)),
]
