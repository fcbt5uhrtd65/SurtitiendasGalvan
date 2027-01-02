import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useStore } from '../context/StoreContext';
import ProductCarousel from '../components/ProductCarousel';
import SectionHeading from '../components/SectionHeading';
import * as catalogService from '../services/catalog.service';
import { useFreeFrom } from '../hooks/useShipping';
import { formatPrice, type Product } from '../data/products';
import {
  Heart, Plus, Minus, Truck, Shield, RotateCcw, Check, ChevronDown,
} from '../components/Icons';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 text-xs font-bold uppercase tracking-[0.16em] text-ink [&::-webkit-details-marker]:hidden">
        {title}
        <span className="transition-transform group-open:rotate-180"><ChevronDown size={18} /></span>
      </summary>
      <div className="px-5 pb-5 text-sm leading-relaxed text-ink">{children}</div>
    </details>
  );
}

export default function ProductDetail() {
  const navigate = useNavigate();
  const { productId } = useParams();
  const { products, addToCart, toggleFavorite, isFavorite } = useStore();
  const freeFrom = useFreeFrom();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);
  const [activeImg, setActiveImg] = useState(0);
  const [added, setAdded] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);

  useEffect(() => {
    if (!productId) return;
    setLoading(true);
    catalogService.getProduct(productId)
      .then(p => { setProduct(p); setSelectedVariantId(p.variantId); setActiveImg(0); setQty(1); })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [productId]);

  if (loading) {
    return <div className="py-24 text-center text-sm text-gray-400">Cargando producto…</div>;
  }

  if (!product) return (
    <div className="max-w-7xl mx-auto px-6 py-20 text-center text-gray-400">
      <p className="text-lg">Producto no encontrado</p>
      <button onClick={() => navigate('/categories')} className="mt-4 text-sm text-[#0F2A5F] hover:underline">
        Volver al catálogo
      </button>
    </div>
  );

  const fav = isFavorite(product.id);
  const images = product.images?.length ? product.images : [product.image];
  const related = products.filter(p => p.categoryId === product.categoryId && p.id !== product.id).slice(0, 4);

  // Si el producto tiene varias presentaciones (talla/tamaño), la seleccionada
  // manda sobre precio/stock; con una sola variante (el caso actual del
  // catálogo) esto simplemente refleja los datos del producto.
  const variants = product.variants ?? [];
  const activeVariant = variants.find(v => v.id === selectedVariantId) ?? variants[0];
  const displayPrice = activeVariant?.price ?? product.price;
  const displayOriginalPrice = activeVariant?.originalPrice ?? product.originalPrice;
  const displayStock = activeVariant?.stock ?? product.stock;
  const displayDiscount = displayOriginalPrice && displayOriginalPrice > displayPrice
    ? Math.round((1 - displayPrice / displayOriginalPrice) * 100)
    : undefined;

  const buildCartProduct = (): Product => activeVariant
    ? { ...product, variantId: activeVariant.id, price: activeVariant.price, originalPrice: activeVariant.originalPrice, stock: activeVariant.stock }
    : product;

  const handleAdd = () => {
    addToCart(buildCartProduct(), qty);
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const handleBuyNow = () => {
    addToCart(buildCartProduct(), qty);
    navigate('/cart');
  };

  const card = 'rounded-2xl bg-white/85 shadow-[0_2px_16px_rgba(0,0,0,0.07)]';
  const onSale = displayOriginalPrice !== undefined && displayOriginalPrice > displayPrice;
  const soldOut = displayStock <= 0;

  return (
    <div>
      <div className="bg-[#eef0f6]">
        <div className="mx-auto grid max-w-[1600px] gap-5 px-4 py-5 md:grid-cols-2 md:items-start md:gap-x-8 md:px-8 md:py-10 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)_minmax(0,380px)] xl:grid-cols-[minmax(0,360px)_minmax(0,1fr)_minmax(0,400px)]">
          {/* Foto: primero en el celular, al centro en computador */}
          <div className="min-w-0 md:col-start-1 md:row-span-2 md:row-start-1 lg:col-start-2">
            <div className="mx-auto flex aspect-square w-full max-w-[640px] max-md:aspect-[4/3] items-center justify-center">
              <img src={images[activeImg]} alt={product.name} className="h-full w-full object-contain mix-blend-multiply" />
            </div>
            {images.length > 1 && (
              <div className="mt-3 flex flex-wrap justify-center gap-3">
                {images.map((img, i) => (
                  <button key={i} onClick={() => setActiveImg(i)} aria-label={`Foto ${i + 1}`} aria-pressed={i === activeImg}
                    className={`h-16 w-16 overflow-hidden rounded-xl border-2 bg-white p-1 ${i === activeImg ? 'border-brand-red' : 'border-transparent'}`}>
                    <img src={img} alt="" className="h-full w-full object-contain" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Nombre */}
          <div className="min-w-0 md:col-start-2 md:row-start-1 lg:col-start-1">
            <nav aria-label="Ruta" className="mb-4 flex flex-wrap items-center gap-2 text-xs text-ink">
              <button onClick={() => navigate('/home')} className="underline underline-offset-4">Inicio</button>
              <span aria-hidden>•</span>
              <button onClick={() => navigate(`/categories/${product.categoryId}`)} className="underline underline-offset-4">{product.category}</button>
            </nav>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-red">{product.brand}</p>
            <h1 className="mt-2 break-words text-3xl font-light leading-[1.1] tracking-tight text-navy md:text-4xl xl:text-5xl"><span className="font-light">{product.name}</span></h1>
            {product.description && <p className="mt-4 text-sm leading-relaxed text-ink md:text-base">{product.description}</p>}
          </div>

          {/* Compra */}
          <div className="min-w-0 space-y-4 md:col-start-2 md:row-start-2 lg:col-start-3 lg:row-start-1 lg:row-span-2">
            {variants.length > 1 && (
              <div className={`${card} p-5`}>
                <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-ink">Presentación ({variants.length})</p>
                <div className="flex flex-wrap gap-2">
                  {variants.map(v => (
                    <button key={v.id} onClick={() => { setSelectedVariantId(v.id); setQty(1); }} aria-pressed={v.id === activeVariant?.id}
                      className={`rounded-lg border-2 px-4 py-2 text-sm font-semibold ${v.id === activeVariant?.id ? 'border-navy bg-navy text-white' : 'border-line bg-white text-ink hover:border-navy'}`}>
                      {v.presentation}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className={`${card} p-5`}>
              {onSale && (
                <span className="inline-block rounded-full border-[1.5px] border-emerald-600 px-3 py-0.5 text-sm font-bold uppercase text-emerald-700">−{displayDiscount}% oferta</span>
              )}
              <div className="mt-2 flex flex-wrap items-baseline gap-x-3">
                <span className={`text-4xl font-bold ${onSale ? 'text-emerald-700' : 'text-ink'}`}>{formatPrice(displayPrice)}</span>
                {onSale && <span className="text-base text-stone line-through">{formatPrice(displayOriginalPrice)}</span>}
              </div>
              {onSale && <p className="mt-1 text-sm font-bold text-emerald-700">Ahorras {formatPrice(displayOriginalPrice - displayPrice)}</p>}
              {soldOut && <p className="mt-2 text-sm font-bold text-brand-red">Sin stock</p>}

              <div className="mt-4 flex gap-2">
                <div className="flex items-center rounded-lg border border-line bg-white">
                  <button aria-label="Quitar una unidad" onClick={() => setQty(q => Math.max(1, q - 1))} className="flex h-12 w-9 items-center justify-center text-ink"><Minus size={14} /></button>
                  <span className="w-7 text-center text-sm font-bold">{qty}</span>
                  <button aria-label="Agregar una unidad" onClick={() => setQty(q => Math.max(1, Math.min(displayStock, q + 1)))} className="flex h-12 w-9 items-center justify-center text-ink"><Plus size={14} /></button>
                </div>
                <button onClick={handleAdd} disabled={soldOut}
                  className={`btn-dark h-12 min-w-0 flex-1 px-2 text-xs xl:text-sm ${added ? '!bg-emerald-600' : ''}`}>
                  {added ? 'Agregado ✓' : 'Agregar al carrito'}
                </button>
                <button onClick={() => toggleFavorite(product.id)} aria-label={fav ? 'Quitar de favoritos' : 'Guardar en favoritos'} aria-pressed={fav}
                  className={`btn-soft h-12 w-12 flex-shrink-0 ${fav ? '!text-brand-red' : ''}`}>
                  <Heart size={18} filled={fav} />
                </button>
              </div>
              <button onClick={handleBuyNow} disabled={soldOut}
                className="btn-soft mt-3 h-12 w-full text-sm !text-brand-red disabled:opacity-40">
                Comprar ahora
              </button>
            </div>

            <div className={`${card} space-y-3 p-5`}>
              {[
                { icon: <Truck size={18} />, text: freeFrom ? `Envío gratis en compras desde ${formatPrice(freeFrom)}` : 'Envíos a domicilio o recoge en tienda' },
                { icon: <Shield size={18} />, text: 'Compra segura' },
                { icon: <RotateCcw size={18} />, text: 'Devoluciones hasta 30 días' },
              ].map(({ icon, text }) => (
                <div key={text} className="flex items-center gap-3 text-sm text-ink">
                  <span className="text-navy">{icon}</span>
                  {text}
                </div>
              ))}
            </div>

            <div className={`${card} divide-y divide-line`}>
              {product.features.length > 0 && (
                <Section title="Características">
                  <ul className="space-y-2">
                    {product.features.map(f => (
                      <li key={f} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex-shrink-0 text-navy"><Check size={14} /></span>
                        {f}
                      </li>
                    ))}
                  </ul>
                </Section>
              )}
              <Section title="Envíos y entregas">
                El costo y el tiempo dependen de tu municipio: los ves en el carrito antes de pagar.{' '}
                <Link to="/help#envios" className="underline">Ver envíos</Link>
              </Section>
              <Section title="Cambios y devoluciones">
                Tienes hasta 30 días después de recibir tu pedido.{' '}
                <Link to="/help#devoluciones" className="underline">Ver condiciones</Link>
              </Section>
            </div>
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-14 md:px-6">
          <SectionHeading title="También te puede gustar" />
          <ProductCarousel products={related} />
        </section>
      )}
    </div>
  );
}
