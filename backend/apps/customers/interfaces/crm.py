"""Segmentos, contactos y referidos."""
import secrets

from rest_framework import serializers, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.customers.application.use_cases import create_customer_profile_for_user
from apps.customers.infrastructure.models import CustomerContact, CustomerSegment, Referral, ReferralCode
from apps.identity.interfaces.permissions import IsAdmin


class SegmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomerSegment
        fields = ['id', 'name', 'description']


class ContactSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomerContact
        fields = ['id', 'customer', 'name', 'relationship', 'email', 'phone', 'is_primary']


class ReferralSerializer(serializers.ModelSerializer):
    class Meta:
        model = Referral
        fields = ['id', 'status', 'notes', 'created_at']

    def to_representation(self, row):
        output = super().to_representation(row)
        output['referrer_name'] = str(row.referrer)
        output['referred_name'] = str(row.referred)
        return output


class AdminViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdmin]
    pagination_class = None

    def perform_destroy(self, instance):
        instance.soft_delete()


class SegmentViewSet(AdminViewSet):
    serializer_class = SegmentSerializer

    def get_queryset(self):
        return CustomerSegment.objects.order_by('name')


class ContactViewSet(AdminViewSet):
    serializer_class = ContactSerializer

    def get_queryset(self):
        rows = CustomerContact.objects.order_by('-is_primary', 'name')
        customer = self.request.query_params.get('customer')
        return rows.filter(customer=customer) if customer else rows

    def perform_create(self, serializer):
        contact = serializer.save()
        if contact.is_primary:
            CustomerContact.objects.filter(customer=contact.customer).exclude(pk=contact.pk).update(is_primary=False)


class ReferralViewSet(AdminViewSet):
    serializer_class = ReferralSerializer
    http_method_names = ['get', 'patch']

    def get_queryset(self):
        return Referral.objects.select_related('referrer__user', 'referred__user').order_by('-created_at')


class MyReferralView(APIView):
    """El código del cliente para invitar, y el canje de uno ajeno antes de su primera compra."""

    permission_classes = [IsAuthenticated]

    def _payload(self, customer):
        row = ReferralCode.objects.filter(customer=customer).first()
        while row is None:
            code = secrets.token_hex(3).upper()
            if not ReferralCode.all_objects.filter(code=code).exists():
                row = ReferralCode.objects.create(customer=customer, code=code)
        return {'code': row.code, 'invited': customer.referrals.count(),
                'redeemed': Referral.objects.filter(referred=customer).exists(),
                'can_redeem': not customer.orders.exists() and not Referral.objects.filter(referred=customer).exists()}

    def get(self, request):
        return Response(self._payload(create_customer_profile_for_user(request.user)))

    def post(self, request):
        customer = create_customer_profile_for_user(request.user)
        row = ReferralCode.objects.filter(code__iexact=str(request.data.get('code') or '').strip()).first()
        if not row or row.customer_id == customer.id:
            raise ValidationError({'code': 'Ese código no es válido.'})
        if not self._payload(customer)['can_redeem']:
            raise ValidationError({'code': 'Solo se puede canjear un código antes de la primera compra.'})
        Referral.objects.create(referrer=row.customer, referred=customer)
        return Response(self._payload(customer))
