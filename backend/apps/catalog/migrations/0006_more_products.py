from decimal import Decimal

from django.db import migrations

# Los precios son de EJEMPLO y el stock queda en 0 para que nadie compre con un precio
# sin confirmar. Ambos se ajustan desde el panel de administración.
PRODUCTS = [
    {'sku': 'ACUA-12', 'name': 'Acuarelas x12 colores con pincel', 'brand': '', 'category': 'pinturas', 'price': 8000, 'image': '/productos/acuarelas-12.webp', 'is_new': True, 'description': 'Estuche de 12 acuarelas con pincel y tapa que sirve de paleta.', 'features': ['12 colores', 'Incluye pincel']},
    {'sku': 'GA800-01B9', 'name': 'Bolígrafo semi-gel 0.5 mm Negro x24', 'brand': 'Beifa', 'category': 'papeleria', 'price': 22000, 'image': '/productos/beifa-ga800-negro.webp', 'is_best_seller': True, 'description': 'Caja de 24 bolígrafos semi-gel de tinta negra y punta fina de 0.5 mm.', 'features': ['24 unidades', 'Punta 0.5 mm', 'Tinta negra', 'Ref. GA800-01B9']},
    {'sku': 'GA800-03B9', 'name': 'Bolígrafo semi-gel 0.5 mm Rojo x24', 'brand': 'Beifa', 'category': 'papeleria', 'price': 22000, 'image': '/productos/beifa-ga800-rojo.webp', 'description': 'Caja de 24 bolígrafos semi-gel de tinta roja y punta fina de 0.5 mm.', 'features': ['24 unidades', 'Punta 0.5 mm', 'Tinta roja', 'Ref. GA800-03B9']},
    {'sku': 'TA600-N', 'name': 'Bolígrafo semi-gel TA600 0.7 mm Negro x12', 'brand': 'Beifa', 'category': 'papeleria', 'price': 11000, 'image': '/productos/beifa-ta600-negro.webp', 'description': 'Caja de 12 bolígrafos semi-gel de tinta negra y punta de 0.7 mm.', 'features': ['12 unidades', 'Punta 0.7 mm', 'Tinta negra', 'Ref. TA600']},
    {'sku': 'TA600-A', 'name': 'Bolígrafo semi-gel TA600 0.7 mm Azul x12', 'brand': 'Beifa', 'category': 'papeleria', 'price': 11000, 'image': '/productos/beifa-ta600-azul.webp', 'description': 'Caja de 12 bolígrafos semi-gel de tinta azul y punta de 0.7 mm.', 'features': ['12 unidades', 'Punta 0.7 mm', 'Tinta azul', 'Ref. TA600']},
    {'sku': 'TA600-R', 'name': 'Bolígrafo semi-gel TA600 0.7 mm Rojo x12', 'brand': 'Beifa', 'category': 'papeleria', 'price': 11000, 'image': '/productos/beifa-ta600-rojo.webp', 'description': 'Caja de 12 bolígrafos semi-gel de tinta roja y punta de 0.7 mm.', 'features': ['12 unidades', 'Punta 0.7 mm', 'Tinta roja', 'Ref. TA600']},
    {'sku': 'TA603A-N', 'name': 'Bolígrafo retráctil TA603A 0.5 mm Negro x12', 'brand': 'Beifa', 'category': 'papeleria', 'price': 18000, 'image': '/productos/beifa-ta603a-negro.webp', 'is_new': True, 'description': 'Caja de 12 bolígrafos semi-gel retráctiles con agarre antideslizante.', 'features': ['12 unidades', 'Retráctil', 'Punta 0.5 mm', 'Ref. TA603A']},
    {'sku': 'EMB-200', 'name': 'Cinta de embalaje 200 yardas', 'brand': 'Beifa', 'category': 'papeleria', 'price': 8500, 'image': '/productos/beifa-embalaje-200.webp', 'description': 'Cinta de embalaje transparente de alta adhesión para uso general.', 'features': ['200 yardas', 'Alta adhesión']},
    {'sku': 'HY513-NA', 'name': 'Resaltador HY513 Naranja x12', 'brand': 'Beifa', 'category': 'papeleria', 'price': 15000, 'image': '/productos/beifa-hy513-naranja.webp', 'description': 'Caja de 12 resaltadores naranjas de punta fina y color vivo.', 'features': ['12 unidades', 'Punta fina', 'Ref. HY513']},
    {'sku': 'HY513-MO', 'name': 'Resaltador HY513 Morado x12', 'brand': 'Beifa', 'category': 'papeleria', 'price': 15000, 'image': '/productos/beifa-hy513-morado.webp', 'description': 'Caja de 12 resaltadores morados de punta fina y color vivo.', 'features': ['12 unidades', 'Punta fina', 'Ref. HY513']},
]


def add_products(apps, schema_editor):
    Category = apps.get_model('catalog', 'Category')
    Product = apps.get_model('catalog', 'Product')
    ProductVariant = apps.get_model('catalog', 'ProductVariant')
    Price = apps.get_model('catalog', 'Price')
    ProductImage = apps.get_model('catalog', 'ProductImage')

    for entry in PRODUCTS:
        # Si la referencia ya existe no se toca: pudo editarse desde el panel.
        if ProductVariant.objects.filter(sku=entry['sku']).exists():
            continue
        product = Product.objects.create(
            name=entry['name'], brand=entry['brand'], description=entry['description'],
            category=Category.objects.get(slug=entry['category']), features=entry['features'],
            is_new=entry.get('is_new', False), is_best_seller=entry.get('is_best_seller', False),
        )
        variant = ProductVariant.objects.create(product=product, sku=entry['sku'], stock=0)
        Price.objects.create(variant=variant, amount=Decimal(entry['price']), is_active=True)
        ProductImage.objects.create(product=product, url=entry['image'], is_primary=True)


class Migration(migrations.Migration):

    dependencies = [
        ('catalog', '0005_more_products'),
    ]

    operations = [
        migrations.RunPython(add_products, migrations.RunPython.noop),
    ]
