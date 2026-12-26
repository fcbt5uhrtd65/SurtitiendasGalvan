"""Herramientas del panel: promociones y subida de fotos."""
import uuid
from io import BytesIO

from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from PIL import Image, ImageOps, UnidentifiedImageError
from rest_framework import serializers, status
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.catalog.application.promotions import apply_promotion, remove_promotion
from apps.catalog.infrastructure.models import ProductVariant
from apps.identity.interfaces.permissions import IsAdminOrVendedor

MAX_UPLOAD_BYTES = 8 * 1024 * 1024
MAX_PIXELS = 40_000_000


class PromotionSerializer(serializers.Serializer):
    scope = serializers.ChoiceField(choices=['product', 'category'])
    target = serializers.CharField(max_length=60)
    action = serializers.ChoiceField(choices=['apply', 'remove'], default='apply')
    kind = serializers.ChoiceField(choices=['percent', 'amount', 'price'], required=False)
    value = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=1, required=False)

    def validate(self, data):
        if data['action'] == 'apply':
            if 'kind' not in data or 'value' not in data:
                raise serializers.ValidationError('Indica el tipo de promoción y el valor.')
            if data['kind'] == 'percent' and data['value'] > 90:
                raise serializers.ValidationError('El descuento máximo es 90 %.')
            if data['kind'] == 'price' and data['scope'] == 'category':
                raise serializers.ValidationError('El precio especial solo se puede fijar producto por producto.')
        if data['scope'] == 'product':
            try:
                uuid.UUID(data['target'])
            except ValueError as exc:
                raise serializers.ValidationError('Producto no válido.') from exc
        return data


class PromotionView(APIView):
    permission_classes = [IsAdminOrVendedor]

    def post(self, request):
        payload = PromotionSerializer(data=request.data)
        payload.is_valid(raise_exception=True)
        data = payload.validated_data

        lookup = 'product_id' if data['scope'] == 'product' else 'product__category__slug'
        variants = list(ProductVariant.objects.filter(
            product__is_active=True, product__deleted_at__isnull=True, **{lookup: data['target']},
        ))
        if not variants:
            return Response({'detail': 'No hay productos para esta promoción.'}, status=status.HTTP_404_NOT_FOUND)

        if data['action'] == 'remove':
            updated, skipped = remove_promotion(variants)
        else:
            updated, skipped = apply_promotion(variants, data['kind'], data['value'])
            if not updated:
                return Response(
                    {'detail': 'El descuento es igual o mayor que el precio: no se cambió ningún producto.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        return Response({'updated': updated, 'skipped': skipped})


class ImageUploadView(APIView):
    """Recibe una foto, la centra en un lienzo blanco 4:5 y la guarda como WebP."""

    permission_classes = [IsAdminOrVendedor]
    parser_classes = [MultiPartParser]

    def post(self, request):
        file = request.FILES.get('file')
        if not file:
            return Response({'detail': 'Selecciona una imagen.'}, status=status.HTTP_400_BAD_REQUEST)
        if file.size > MAX_UPLOAD_BYTES:
            return Response({'detail': 'La imagen no puede pesar más de 8 MB.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            source = Image.open(file)
            if source.format not in ('JPEG', 'PNG', 'WEBP') or source.width * source.height > MAX_PIXELS:
                raise UnidentifiedImageError
            image = ImageOps.exif_transpose(source).convert('RGBA')
        except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
            return Response({'detail': 'Usa una imagen JPG, PNG o WebP válida.'}, status=status.HTTP_400_BAD_REQUEST)

        image.thumbnail((920, 920), Image.LANCZOS)
        canvas = Image.new('RGBA', (1000, 1250), (255, 255, 255, 255))
        canvas.alpha_composite(image, ((1000 - image.width) // 2, (1250 - image.height) // 2))
        output = BytesIO()
        canvas.convert('RGB').save(output, 'WEBP', quality=88)
        name = default_storage.save(f'products/{uuid.uuid4().hex}.webp', ContentFile(output.getvalue()))
        return Response({'url': f'/media/{name}'}, status=status.HTTP_201_CREATED)
