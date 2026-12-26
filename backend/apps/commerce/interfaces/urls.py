from django.urls import include, path
from rest_framework.routers import SimpleRouter

from apps.commerce.interfaces.shipping_views import ShippingInfoView, ShippingQuoteView, ShippingZoneViewSet
from apps.commerce.interfaces.views import CartItemView, CartView, CheckoutView

router = SimpleRouter()
router.register('shipping/zones', ShippingZoneViewSet, basename='shipping-zone')

urlpatterns = [
    path('cart/', CartView.as_view(), name='cart'),
    path('cart/items/<uuid:variant_id>/', CartItemView.as_view(), name='cart-item'),
    path('checkout/', CheckoutView.as_view(), name='checkout'),
    path('shipping/', ShippingInfoView.as_view(), name='shipping'),
    path('shipping/quote/', ShippingQuoteView.as_view(), name='shipping-quote'),
    path('', include(router.urls)),
    path('', include('apps.commerce.interfaces.order_urls')),
]
