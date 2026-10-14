from rest_framework.routers import DefaultRouter

from apps.accounting.interfaces.views import EmployeeViewSet, PaymentAccountViewSet

router = DefaultRouter()
router.register('employees', EmployeeViewSet, basename='employee')
router.register('payment-accounts', PaymentAccountViewSet, basename='payment-account')

urlpatterns = router.urls
