from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.commerce.application.use_cases.cart import (
    AddCartItemInput,
    AddItemToCartUseCase,
    ClearCartUseCase,
    RemoveCartItemUseCase,
    UpdateCartItemQuantityUseCase,
)
from apps.commerce.application.use_cases.orders import CheckoutInput, CheckoutUseCase, ChangeOrderStatusUseCase
from apps.commerce.infrastructure.models import Cart, Order
from apps.commerce.infrastructure.serializers import (
    CartAddSerializer,
    CartQuantitySerializer,
    CartSerializer,
    CheckoutRequestSerializer,
    OrderSerializer,
    UpdateOrderStatusSerializer,
)
from apps.customers.application.use_cases import create_customer_profile_for_user
from apps.identity.interfaces.permissions import IsOrderStaff


def customer_of(request):
    """Perfil de cliente del usuario; se crea si la cuenta (p. ej. de un admin) no lo tiene."""
    return create_customer_profile_for_user(request.user)


class CartView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        cart, _ = Cart.objects.get_or_create(customer=customer_of(request))
        return Response(CartSerializer(cart).data)

    def post(self, request):
        payload = CartAddSerializer(data=request.data)
        payload.is_valid(raise_exception=True)
        data = AddCartItemInput(
            variant_id=str(payload.validated_data['variant_id']),
            quantity=payload.validated_data['quantity'],
        )
        cart = AddItemToCartUseCase().execute(customer_of(request), data)
        return Response(CartSerializer(cart).data, status=status.HTTP_201_CREATED)

    def delete(self, request):
        cart = ClearCartUseCase().execute(customer_of(request))
        return Response(CartSerializer(cart).data)


class CartItemView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, variant_id):
        payload = CartQuantitySerializer(data=request.data)
        payload.is_valid(raise_exception=True)
        cart = UpdateCartItemQuantityUseCase().execute(
            customer_of(request), variant_id, payload.validated_data['quantity'],
        )
        return Response(CartSerializer(cart).data)

    def delete(self, request, variant_id):
        cart = RemoveCartItemUseCase().execute(customer_of(request), variant_id)
        return Response(CartSerializer(cart).data)


class CheckoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = CheckoutRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = CheckoutUseCase().execute(customer_of(request), CheckoutInput(**serializer.validated_data))
        return Response(OrderSerializer(order).data, status=status.HTTP_201_CREATED)


class OrderViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = OrderSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = Order.objects.select_related('customer__user').prefetch_related('lines', 'status_history')
        user = self.request.user
        if user.is_admin_role or user.is_vendedor_role or user.role.name == 'PEDIDOS':
            return queryset
        return queryset.filter(customer=customer_of(self.request))

    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        order = self.get_object()
        if order.customer.user_id != request.user.id:
            raise ValidationError({'detail': 'Solo puedes cancelar tus propios pedidos.'})
        if order.status != 'PENDIENTE':
            raise ValidationError({'detail': 'El pedido ya está en proceso. Escríbenos para cancelarlo.'})
        order = ChangeOrderStatusUseCase().execute(
            str(order.id), 'CANCELADO', changed_by=request.user, note='Cancelado por el cliente',
        )
        return Response(OrderSerializer(order).data)

    @action(detail=True, methods=['post'], permission_classes=[IsOrderStaff])
    def change_status(self, request, pk=None):
        serializer = UpdateOrderStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = ChangeOrderStatusUseCase().execute(
            pk,
            serializer.validated_data['status'],
            changed_by=request.user,
            note=serializer.validated_data.get('note', ''),
        )
        return Response(OrderSerializer(order).data)
