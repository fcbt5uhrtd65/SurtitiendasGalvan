from io import BytesIO

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.test import APIClient

pytestmark = pytest.mark.django_db

URL = '/api/v1/catalog/promotions/'


@pytest.fixture
def admin_client(admin_user):
    client = APIClient()
    client.force_authenticate(admin_user)
    return client


def _state(variant):
    variant.refresh_from_db()
    return variant.active_price.amount, variant.original_price


def test_promotion_replaces_and_restores_price(admin_client, product_variant):
    target = str(product_variant.product_id)
    before = product_variant.active_price.amount

    response = admin_client.post(URL, {'scope': 'product', 'target': target, 'kind': 'percent', 'value': 20}, format='json')
    assert response.status_code == 200, response.data
    assert _state(product_variant) == (round(before * 80 / 100), before)

    # Una segunda promoción parte del precio normal, no del rebajado.
    admin_client.post(URL, {'scope': 'product', 'target': target, 'kind': 'amount', 'value': 500}, format='json')
    assert _state(product_variant) == (before - 500, before)

    admin_client.post(URL, {'scope': 'product', 'target': target, 'action': 'remove'}, format='json')
    assert _state(product_variant) == (before, None)


def test_category_promotion_reaches_every_product(admin_client, product_variant):
    response = admin_client.post(
        URL, {'scope': 'category', 'target': 'papeleria', 'kind': 'percent', 'value': 10}, format='json',
    )
    assert response.status_code == 200, response.data
    assert response.data['updated'] > 1
    product_variant.refresh_from_db()
    assert product_variant.is_on_sale


def test_invalid_promotions_are_rejected(admin_client, product_variant, customer_user):
    target = str(product_variant.product_id)
    for body in (
        {'kind': 'percent', 'value': 95},
        {'kind': 'amount', 'value': 999999},
        {'kind': 'price', 'value': 999999},
    ):
        response = admin_client.post(URL, {'scope': 'product', 'target': target, **body}, format='json')
        assert response.status_code == 400, body

    client = APIClient()
    client.force_authenticate(customer_user)
    assert client.post(URL, {'scope': 'category', 'target': 'papeleria', 'kind': 'percent', 'value': 10}, format='json').status_code == 403


def test_image_upload(admin_client, settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    buffer = BytesIO()
    Image.new('RGB', (300, 100), 'red').save(buffer, 'PNG')
    response = admin_client.post('/api/v1/catalog/images/', {'file': SimpleUploadedFile('a.png', buffer.getvalue())}, format='multipart')
    assert response.status_code == 201, response.data
    with Image.open(tmp_path / response.data['url'].removeprefix('/media/')) as saved:
        assert saved.size == (1000, 1250)

    bad = SimpleUploadedFile('a.png', b'no es una imagen')
    assert admin_client.post('/api/v1/catalog/images/', {'file': bad}, format='multipart').status_code == 400


def test_inactive_products_are_hidden_from_public_but_not_from_staff(admin_client, product_variant):
    product_id = str(product_variant.product_id)
    url = f'/api/v1/catalog/products/{product_id}/'
    assert admin_client.patch(url, {'is_active': False}, format='json').status_code == 200

    public = APIClient()
    assert public.get(url).status_code == 404
    total = admin_client.get('/api/v1/catalog/products/').data['count']
    assert public.get('/api/v1/catalog/products/').data['count'] == total - 1
    assert admin_client.get(url).data['is_active'] is False

    assert admin_client.patch(url, {'is_active': True}, format='json').status_code == 200
    assert public.get(url).status_code == 200
