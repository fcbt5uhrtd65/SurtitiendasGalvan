from decimal import Decimal

from django.db import migrations

# Los precios son de EJEMPLO y el stock queda en 0 para que nadie compre con un precio
# sin confirmar. Ambos se ajustan desde el panel de administración.
PRODUCTS = [
    {'sku': 'FOAMI-ESC-V', 'name': 'Foami escarchado, 8 colores vivos', 'brand': '', 'category': 'papeleria', 'price': 9000, 'image': '/productos/foami-escarchado-vivos.webp', 'is_new': True, 'description': 'Láminas de foami con escarcha en ocho colores vivos para decoración y manualidades.', 'features': ['8 colores surtidos', 'Acabado escarchado']},
    {'sku': 'FOAMI-ESC-S', 'name': 'Foami escarchado, 8 tonos surtidos', 'brand': '', 'category': 'papeleria', 'price': 9000, 'image': '/productos/foami-escarchado-surtido.webp', 'description': 'Láminas de foami con escarcha en ocho tonos: blanco, negro, vinotinto, lila, azules, champaña y rosado.', 'features': ['8 tonos surtidos', 'Acabado escarchado']},
    {'sku': 'ME1-HB12B4', 'name': 'Lápiz negro neón HB x12', 'brand': 'Beifa', 'category': 'papeleria', 'price': 9000, 'image': '/productos/beifa-lapiz-neon.webp', 'is_new': True, 'description': 'Caja de 12 lápices de grafito HB con franjas neón y borrador.', 'features': ['12 unidades', 'Grafito HB', 'Con borrador', 'Ref. ME1-HB12B4']},
    {'sku': 'BY700-A', 'name': 'Marcador para tablero BY700 Azul x12', 'brand': 'Beifa', 'category': 'papeleria', 'price': 18000, 'image': '/productos/beifa-by700-azul.webp', 'description': 'Caja de 12 marcadores para pizarra blanca color azul, de punta redonda, bajo olor y fácil borrado.', 'features': ['12 unidades', 'Punta redonda', 'Bajo olor, no tóxico', 'Ref. BY700']},
    {'sku': 'PY915-A', 'name': 'Marcador permanente PY915 Azul x12', 'brand': 'Beifa', 'category': 'papeleria', 'price': 16000, 'image': '/productos/beifa-py915-azul.webp', 'description': 'Caja de 12 marcadores permanentes azules de punta redonda.', 'features': ['12 unidades', 'Punta redonda', 'Ref. PY915']},
    {'sku': 'PY915-N', 'name': 'Marcador permanente PY915 Negro x12', 'brand': 'Beifa', 'category': 'papeleria', 'price': 16000, 'image': '/productos/beifa-py915-negro.webp', 'is_best_seller': True, 'description': 'Caja de 12 marcadores permanentes negros de punta redonda.', 'features': ['12 unidades', 'Punta redonda', 'Ref. PY915']},
    {'sku': 'PY906-R', 'name': 'Marcador permanente PY906 Rojo x12', 'brand': 'Beifa', 'category': 'papeleria', 'price': 20000, 'image': '/productos/beifa-py906-rojo.webp', 'description': 'Caja de 12 marcadores permanentes rojos de secado rápido para múltiples superficies.', 'features': ['12 unidades', 'Secado rápido', 'Punta redonda', 'Ref. PY906']},
    {'sku': 'DK100-A701-24', 'name': 'Pasta para moldear (arcilla) x24', 'brand': 'Beifa', 'category': 'papeleria', 'price': 26000, 'image': '/productos/beifa-pasta-24.webp', 'is_new': True, 'description': 'Arcilla para moldear en 24 colores vivos, suave, fácil de trabajar y no tóxica.', 'features': ['24 unidades', 'Suave y fácil de moldear', 'No tóxica', 'Ref. DK100-A701']},
    {'sku': 'FU1-40N', 'name': 'Pegante en barra 40 g x12', 'brand': 'Beifa', 'category': 'papeleria', 'price': 36000, 'image': '/productos/beifa-pegante-40g.webp', 'description': 'Paquete de 12 barras de pegante de 40 g, lavable, no tóxico y de fuerte adhesión.', 'features': ['12 barras de 40 g', 'Lavable', 'No tóxico', 'Ref. FU1-40N']},
    {'sku': 'AD86B', 'name': 'Lápices de color doble punta x12', 'brand': 'Metacolor', 'category': 'papeleria', 'price': 8000, 'image': '/productos/metacolor-doble-punta.webp', 'is_new': True, 'description': 'Lápices de color de doble punta con mina suave y resistente.', 'features': ['12 lápices', 'Doble punta', 'Ref. AD86B']},
    {'sku': 'AAA92-5E', 'name': 'Juego geométrico x4 piezas', 'brand': 'Metacolor', 'category': 'papeleria', 'price': 7000, 'image': '/productos/metacolor-geometrico.webp', 'is_best_seller': True, 'description': 'Juego de regla, escuadra de 45°, escuadra de 60° y transportador.', 'features': ['4 piezas', 'Ref. AAA92-5E']},
    {'sku': 'AB587B', 'name': 'Lápiz rojo x12', 'brand': 'Metacolor', 'category': 'papeleria', 'price': 8000, 'image': '/productos/metacolor-lapiz-rojo.webp', 'description': 'Caja de 12 lápices rojos hexagonales para escritura, corrección y señalización.', 'features': ['12 unidades', 'Cuerpo hexagonal', 'Ref. AB587B']},
    {'sku': 'COR-5X8', 'name': 'Cinta correctora 5 mm x 8 m', 'brand': 'Beifa', 'category': 'papeleria', 'price': 4000, 'image': '/productos/beifa-cinta-correctora.webp', 'is_best_seller': True, 'description': 'Cinta correctora en seco para escuela, hogar y oficina.', 'features': ['5 mm x 8 m', '1 unidad']},
    {'sku': 'EMB-300', 'name': 'Cinta de embalaje 300 yardas', 'brand': 'Beifa', 'category': 'papeleria', 'price': 12000, 'image': '/productos/beifa-embalaje-300.webp', 'description': 'Cinta de embalaje transparente de alta adhesión para uso general.', 'features': ['300 yardas', 'Alta adhesión']},
    {'sku': 'DF-18X5', 'name': 'Cinta doble faz 18 mm x 5 m', 'brand': 'Beifa', 'category': 'papeleria', 'price': 6000, 'image': '/productos/beifa-doble-faz.webp', 'is_new': True, 'description': 'Cinta doble faz de espuma para hogar, oficina y escuela.', 'features': ['18 mm x 5 m', 'Alta adhesión']},
    {'sku': 'EMB-100', 'name': 'Cinta de embalaje 100 yardas', 'brand': 'Beifa', 'category': 'papeleria', 'price': 5000, 'image': '/productos/beifa-embalaje-100.webp', 'description': 'Cinta de embalaje transparente de alta adhesión para uso general.', 'features': ['100 yardas', 'Alta adhesión']},
    {'sku': 'COL-12', 'name': 'Lápices de colores x12', 'brand': 'Beifa', 'category': 'papeleria', 'price': 7000, 'image': '/productos/beifa-colores-12.webp', 'is_best_seller': True, 'description': 'Caja de 12 lápices de colores sin madera, fáciles de sacar punta.', 'features': ['12 colores', 'No se astillan']},
    {'sku': 'S-963', 'name': 'Grapa galvanizada x5000', 'brand': 'Beifa', 'category': 'papeleria', 'price': 8000, 'image': '/productos/beifa-grapa-s963.webp', 'description': 'Caja de 5000 grapas galvanizadas de alta resistencia.', 'features': ['5000 unidades', 'Galvanizada', 'Ref. S-963']},
    {'sku': 'ME1-HB12V2', 'name': 'Lápiz negro HB V2 x12', 'brand': 'Beifa', 'category': 'papeleria', 'price': 8000, 'image': '/productos/beifa-lapiz-v2.webp', 'description': 'Caja de 12 lápices de grafito HB con borrador, para escuela y oficina.', 'features': ['12 unidades', 'Grafito HB', 'Con borrador', 'Ref. ME1-HB12V2']},
    {'sku': 'ME1-HB12B1', 'name': 'Lápiz negro HB x12', 'brand': 'Beifa', 'category': 'papeleria', 'price': 8000, 'image': '/productos/beifa-lapiz-b1.webp', 'is_best_seller': True, 'description': 'Caja de 12 lápices de grafito HB con punta resistente y borrador.', 'features': ['12 unidades', 'Grafito HB', 'Con borrador', 'Ref. ME1-HB12B1']},
    {'sku': 'PX100-12V1', 'name': 'Marcadores acrílicos x12 colores', 'brand': 'Beifa', 'category': 'papeleria', 'price': 32000, 'image': '/productos/beifa-acrilico-px100.webp', 'is_new': True, 'description': 'Marcadores de pintura acrílica de punta redonda para madera, vidrio, cerámica, plástico, metal y papel.', 'features': ['12 colores', 'Punta redonda', 'Ref. PX100-12V1']},
    {'sku': 'PY906-N', 'name': 'Marcador permanente PY906 Negro x12', 'brand': 'Beifa', 'category': 'papeleria', 'price': 20000, 'image': '/productos/beifa-py906-negro.webp', 'description': 'Caja de 12 marcadores permanentes negros de secado rápido para múltiples superficies.', 'features': ['12 unidades', 'Secado rápido', 'Punta redonda', 'Ref. PY906']},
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
        ('catalog', '0004_beifa_products'),
    ]

    operations = [
        migrations.RunPython(add_products, migrations.RunPython.noop),
    ]
