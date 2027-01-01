from django.urls import path
from rest_framework.routers import DefaultRouter, SimpleRouter

from apps.customers.interfaces import crm
from apps.customers.interfaces.views import CustomerAddressViewSet, CustomerViewSet

address_list = CustomerAddressViewSet.as_view({'get': 'list', 'post': 'create'})
address_detail = CustomerAddressViewSet.as_view({'get': 'retrieve', 'patch': 'partial_update', 'put': 'update', 'delete': 'destroy'})

router = DefaultRouter()
router.register('', CustomerViewSet, basename='customer')

extra = SimpleRouter()
extra.register('segments', crm.SegmentViewSet, basename='segment')
extra.register('contacts', crm.ContactViewSet, basename='contact')
extra.register('referrals', crm.ReferralViewSet, basename='referral')

urlpatterns = [
    path('my-referral/', crm.MyReferralView.as_view(), name='my-referral'),
    *extra.urls,
    path('addresses/', address_list, name='customer-address-list'),
    path('addresses/<uuid:pk>/', address_detail, name='customer-address-detail'),
    *router.urls,
]
