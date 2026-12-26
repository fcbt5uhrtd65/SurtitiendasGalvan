from decimal import Decimal

from django.core.validators import URLValidator
from django.utils.text import slugify
from rest_framework import serializers

from apps.catalog.infrastructure.models import Category, Price, Product, ProductImage, ProductVariant


def validate_image_url(value: str) -> None:
    """Acepta direcciones web o fotos propias de la tienda (/productos/archivo.webp)."""
    if value and not value.startswith('/'):
        URLValidator(schemes=['http', 'https'])(value)
    elif value.startswith('//'):
        raise serializers.ValidationError('Dirección de imagen no válida.')


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'name', 'slug', 'color', 'parent']
        extra_kwargs = {'slug': {'required': False, 'validators': []}}

    def validate_name(self, value):
        others = Category.objects.exclude(pk=getattr(self.instance, 'pk', None))
        # En Python: la base no iguala mayúsculas con tilde (Ú/ú).
        if value.strip().casefold() in {name.casefold() for name in others.values_list('name', flat=True)}:
            raise serializers.ValidationError('Ya existe una categoría con este nombre.')
        return value.strip()

    def create(self, validated_data):
        base = slugify(validated_data.get('slug') or validated_data['name'])[:40] or 'categoria'
        slug, number = base, 2
        # 'ofertas' es la dirección de la página de promociones.
        while slug == 'ofertas' or Category.all_objects.filter(slug=slug).exists():
            slug, number = f'{base}-{number}', number + 1
        validated_data['slug'] = slug
        return super().create(validated_data)

    def update(self, instance, validated_data):
        validated_data.pop('slug', None)  # cambiarlo rompería los enlaces de la tienda
        return super().update(instance, validated_data)


class PriceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Price
        fields = ['id', 'amount', 'currency', 'is_active', 'created_at']


class ProductVariantSerializer(serializers.ModelSerializer):
    price = serializers.SerializerMethodField()

    class Meta:
        model = ProductVariant
        fields = ['id', 'sku', 'presentation', 'stock', 'price', 'original_price', 'is_on_sale', 'discount_percent']

    def get_price(self, obj: ProductVariant):
        price = obj.active_price
        return PriceSerializer(price).data if price else None


class ProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ['id', 'url', 'order', 'is_primary']


class ProductListSerializer(serializers.ModelSerializer):
    category = CategorySerializer(read_only=True)
    price_from = serializers.SerializerMethodField()
    primary_image = serializers.SerializerMethodField()
    in_stock = serializers.SerializerMethodField()
    stock = serializers.SerializerMethodField()
    primary_variant_id = serializers.SerializerMethodField()
    original_price = serializers.SerializerMethodField()
    is_on_sale = serializers.SerializerMethodField()
    discount_percent = serializers.SerializerMethodField()
    sku = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            'id', 'name', 'brand', 'category', 'price_from', 'primary_image',
            'in_stock', 'stock', 'primary_variant_id', 'is_new', 'is_best_seller',
            'original_price', 'is_on_sale', 'discount_percent', 'is_active', 'sku',
        ]

    def _primary_variant(self, obj: Product):
        return obj.variants.first()

    def get_sku(self, obj: Product) -> str:
        variant = self._primary_variant(obj)
        return variant.sku if variant else ''

    def get_price_from(self, obj: Product):
        prices = [variant.active_price.amount for variant in obj.variants.all() if variant.active_price]
        return min(prices) if prices else None

    def get_primary_image(self, obj: Product):
        image = obj.images.filter(is_primary=True).first() or obj.images.first()
        return image.url if image else None

    def get_in_stock(self, obj: Product) -> bool:
        return any(variant.stock > 0 for variant in obj.variants.all())

    def get_stock(self, obj: Product) -> int:
        return sum(variant.stock for variant in obj.variants.all())

    def get_primary_variant_id(self, obj: Product):
        variant = self._primary_variant(obj)
        return str(variant.id) if variant else None

    def get_original_price(self, obj: Product):
        variant = self._primary_variant(obj)
        return variant.original_price if variant and variant.is_on_sale else None

    def get_is_on_sale(self, obj: Product) -> bool:
        variant = self._primary_variant(obj)
        return bool(variant and variant.is_on_sale)

    def get_discount_percent(self, obj: Product) -> int:
        variant = self._primary_variant(obj)
        return variant.discount_percent if variant else 0


class ProductDetailSerializer(ProductListSerializer):
    variants = ProductVariantSerializer(many=True, read_only=True)
    images = ProductImageSerializer(many=True, read_only=True)

    class Meta(ProductListSerializer.Meta):
        fields = ProductListSerializer.Meta.fields + ['description', 'features', 'variants', 'images']


class ProductCreateSerializer(serializers.Serializer):
    """Payload plano de un solo variante/precio por producto — así es como lo
    envía el panel admin. Crear variantes adicionales no está soportado desde
    esta API todavía."""

    name = serializers.CharField(max_length=200)
    brand = serializers.CharField(max_length=100, required=False, allow_blank=True, default='')
    description = serializers.CharField(required=False, allow_blank=True, default='')
    category = serializers.PrimaryKeyRelatedField(queryset=Category.objects.all())
    features = serializers.ListField(child=serializers.CharField(allow_blank=True), required=False, default=list)
    is_new = serializers.BooleanField(required=False, default=False)
    is_best_seller = serializers.BooleanField(required=False, default=False)
    price = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal('0'))
    original_price = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal('0'), required=False, allow_null=True)
    stock = serializers.IntegerField(min_value=0, default=0)
    is_active = serializers.BooleanField(required=False, default=True)
    image = serializers.CharField(required=False, allow_blank=True, default='', max_length=500, validators=[validate_image_url])

    def validate(self, attrs):
        original_price = attrs.get('original_price')
        if original_price is not None and original_price <= attrs['price']:
            raise serializers.ValidationError({'original_price': 'El precio original debe ser mayor al precio de venta.'})
        return attrs


class ProductUpdateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=200, required=False)
    brand = serializers.CharField(max_length=100, required=False, allow_blank=True)
    description = serializers.CharField(required=False, allow_blank=True)
    category = serializers.PrimaryKeyRelatedField(queryset=Category.objects.all(), required=False)
    features = serializers.ListField(child=serializers.CharField(allow_blank=True), required=False)
    is_new = serializers.BooleanField(required=False)
    is_best_seller = serializers.BooleanField(required=False)
    is_active = serializers.BooleanField(required=False)
    price = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal('0'), required=False)
    original_price = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal('0'), required=False, allow_null=True)
    stock = serializers.IntegerField(min_value=0, required=False)
    image = serializers.CharField(required=False, allow_blank=True, max_length=500, validators=[validate_image_url])

    def validate(self, attrs):
        original_price = attrs.get('original_price')
        price = attrs.get('price')
        if original_price is not None and price is not None and original_price <= price:
            raise serializers.ValidationError({'original_price': 'El precio original debe ser mayor al precio de venta.'})
        return attrs
