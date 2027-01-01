from django.urls import include, path
from rest_framework.routers import SimpleRouter

from apps.commerce.interfaces.shipping_views import ShippingInfoView, ShippingQuoteView, ShippingZoneViewSet
from apps.commerce.interfaces.payment_views import PaymentListView
from apps.commerce.interfaces.views import CartItemView, CartView, CheckoutView

router = SimpleRouter()
router.register('shipping/zones', ShippingZoneViewSet, basename='shipping-zone')

from apps.commerce.interfaces import sales_views

for prefix, view in [
    ('discounts/codes', sales_views.DiscountCodeViewSet), ('discounts/promotions', sales_views.PromotionViewSet),
    ('carriers', sales_views.CarrierViewSet),
]:
    router.register(prefix, view, basename=prefix.replace('/', '-'))

urlpatterns = [
    path('discounts/wholesale/', sales_views.WholesaleView.as_view(), name='wholesale'),
    path('discounts/check/', sales_views.CheckCodeView.as_view(), name='discount-check'),
    path('payments/', PaymentListView.as_view(), name='payments'),
    path('payments/wompi/webhook/', sales_views.WompiWebhookView.as_view(), name='wompi-webhook'),
    path('orders/<uuid:pk>/payment/', sales_views.OrderPaymentView.as_view(), name='order-payment'),
    path('orders/<uuid:pk>/shipment/', sales_views.OrderShipmentView.as_view(), name='order-shipment'),
    path('orders/<uuid:pk>/seller/', sales_views.OrderSellerView.as_view(), name='order-seller'),
    path('cart/', CartView.as_view(), name='cart'),
    path('cart/items/<uuid:variant_id>/', CartItemView.as_view(), name='cart-item'),
    path('checkout/', CheckoutView.as_view(), name='checkout'),
    path('shipping/', ShippingInfoView.as_view(), name='shipping'),
    path('shipping/quote/', ShippingQuoteView.as_view(), name='shipping-quote'),
    path('', include(router.urls)),
    path('', include('apps.commerce.interfaces.order_urls')),
]
