from decimal import Decimal

from django.db import migrations

# Los precios son de EJEMPLO y el stock queda en 0 para que nadie compre con un precio
# sin confirmar. Ambos se ajustan desde el panel de administración.
PRODUCTS = [
    {'sku': 'BY700-N', 'name': 'Marcador para tablero BY700 Negro x12', 'brand': 'Beifa', 'category': 'papeleria',
     'price': 18000, 'image': '/productos/beifa-by700-negro.webp', 'is_new': True,
     'description': 'Caja de 12 marcadores para pizarra blanca con punta redonda, tinta negra de bajo olor y fácil borrado.',
     'features': ['12 unidades', 'Punta redonda', 'Bajo olor, no tóxico', 'Fácil borrado', 'Ref. BY700']},
    {'sku': 'BY700-R', 'name': 'Marcador para tablero BY700 Rojo x12', 'brand': 'Beifa', 'category': 'papeleria',
     'price': 18000, 'image': '/productos/beifa-by700-rojo.webp', 'is_new': True,
     'description': 'Caja de 12 marcadores para pizarra blanca con punta redonda, tinta roja de bajo olor y fácil borrado.',
     'features': ['12 unidades', 'Punta redonda', 'Bajo olor, no tóxico', 'Fácil borrado', 'Ref. BY700']},
    {'sku': 'PY915-R', 'name': 'Marcador permanente PY915 Rojo x12', 'brand': 'Beifa', 'category': 'papeleria',
     'price': 16000, 'image': '/productos/beifa-py915-rojo.webp', 'is_new': True,
     'description': 'Caja de 12 marcadores permanentes rojos de punta redonda.',
     'features': ['12 unidades', 'Punta redonda', 'Tinta permanente', 'Ref. PY915']},
    {'sku': 'DK100-A701', 'name': 'Pasta para moldear (arcilla) x12', 'brand': 'Beifa', 'category': 'papeleria',
     'price': 14000, 'image': '/productos/beifa-pasta-dk100.webp', 'is_best_seller': True,
     'description': 'Arcilla para moldear en 12 colores vivos, suave, fácil de trabajar y no tóxica.',
     'features': ['12 unidades', 'Suave y fácil de moldear', 'No tóxica', 'Ref. DK100-A701']},
    {'sku': 'FU1-20N', 'name': 'Pegante en barra 20 g x12', 'brand': 'Beifa', 'category': 'papeleria',
     'price': 22000, 'image': '/productos/beifa-pegante-fu1.webp', 'is_best_seller': True,
     'description': 'Paquete de 12 barras de pegante de 20 g, lavable, no tóxico y de fuerte adhesión.',
     'features': ['12 barras de 20 g', 'Lavable', 'No tóxico', 'Ref. FU1-20N']},
    {'sku': 'DD103-B701', 'name': 'Pintura para dedos 12 potes x 22 ml', 'brand': 'Beifa', 'category': 'pinturas',
     'price': 24000, 'image': '/productos/beifa-pintura-dd103.webp', 'is_new': True,
     'description': 'Pintura para dedos segura y lavable, de colores intensos, ideal para manos pequeñas.',
     'features': ['12 potes de 22 ml', 'Lavable', 'No tóxica', 'Ref. DD103-B701']},
    {'sku': 'DK112-12B2', 'name': 'Plastilina moldeable x12 potes', 'brand': 'Beifa', 'category': 'papeleria',
     'price': 19000, 'image': '/productos/beifa-plastilina-dk112.webp', 'is_best_seller': True,
     'description': 'Plastilina moldeable en 12 potes de colores brillantes, suave y no tóxica.',
     'features': ['12 potes', 'Suave y fácil de moldear', 'No tóxica', 'Ref. DK112-12B2']},
    {'sku': 'HY500-B401', 'name': 'Resaltadores HY500 x6 colores', 'brand': 'Beifa', 'category': 'papeleria',
     'price': 11000, 'image': '/productos/beifa-resaltador-hy500.webp', 'is_best_seller': True,
     'description': 'Estuche de 6 resaltadores de punta biselada, colores vivos y secado rápido.',
     'features': ['6 colores', 'Punta biselada', 'Secado rápido', 'Ref. HY500-B401']},
    {'sku': 'FOAMI-8', 'name': 'Foami en láminas, 8 colores', 'brand': '', 'category': 'papeleria',
     'price': 6000, 'image': '/productos/foami-8-colores.webp',
     'description': 'Láminas de foami en ocho colores surtidos para manualidades y trabajos escolares.',
     'features': ['8 colores surtidos']},
    {'sku': 'PF2038', 'name': 'Papel fotográfico glossy A4 180 g x20', 'brand': 'Metacolor', 'category': 'papeleria',
     'price': 9000, 'image': '/productos/metacolor-pf2038.webp', 'is_new': True,
     'description': 'Papel fotográfico brillante tamaño A4 de 180 g, de secado rápido y colores vibrantes.',
     'features': ['20 hojas', 'Tamaño A4', '180 g', 'Acabado glossy', 'Ref. PF2038']},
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
        ('catalog', '0003_seed_catalog_data'),
    ]

    operations = [
        migrations.RunPython(add_products, migrations.RunPython.noop),
    ]
