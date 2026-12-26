import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useStore } from '../context/StoreContext';
import ProductCarousel from '../components/ProductCarousel';
import * as catalogService from '../services/catalog.service';
import { useFreeFrom } from '../hooks/useShipping';
import { formatPrice, type Product } from '../data/products';
import {
  ArrowLeft, Heart, Plus, Minus, Truck, Shield, RotateCcw, Check, ChevronRight,
  ShoppingCart,
} from '../components/Icons';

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

  return (
    <div className="bg-white">
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-1.5 text-xs text-gray-400 mb-8">
          <button onClick={() => navigate('/home')} className="hover:text-gray-700">Inicio</button>
          <ChevronRight size={12} />
          <button onClick={() => navigate(`/categories/${product.categoryId}`)} className="hover:text-gray-700">{product.category}</button>
          <ChevronRight size={12} />
          <span className="text-gray-700 truncate max-w-[200px]">{product.name}</span>
        </nav>

        <div className="grid lg:grid-cols-2 gap-8 lg:gap-16 mb-16">
          {/* Gallery */}
          <div>
            <div className="relative aspect-square bg-gray-50 border border-gray-100 overflow-hidden mb-3">
              <img src={images[activeImg]} alt={product.name} className="w-full h-full object-cover" />
              <button
                onClick={() => toggleFavorite(product.id)}
                className={`absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center shadow-sm transition-colors ${
                  fav ? 'bg-red-500 text-white' : 'bg-white text-gray-400 hover:text-red-500'
                }`}
              >
                <Heart size={16} filled={fav} />
              </button>
            </div>
            {images.length > 1 && (
              <div className="flex gap-2">
                {images.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImg(i)}
                    className={`w-16 h-16 border overflow-hidden transition-colors ${
                      i === activeImg ? 'border-[#16203A]' : 'border-gray-200 hover:border-gray-400'
                    }`}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info */}
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-widest font-semibold mb-2">{product.brand}</p>
            <h1 className="text-3xl font-bold text-[#16203A] leading-tight mb-3">
              {product.name}
            </h1>

            {/* Price + badges */}
            <div className="flex flex-wrap items-center gap-3 mb-6 pb-6 border-b border-gray-100">
              {displayOriginalPrice && displayOriginalPrice > displayPrice ? (
                <div className="w-full rounded-xl bg-emerald-50 p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="rounded-lg bg-emerald-600 px-3 py-1.5 text-lg font-bold text-white">−{displayDiscount}%</span>
                    <span className="text-4xl font-bold text-emerald-700 md:text-5xl">{formatPrice(displayPrice)}</span>
                  </div>
                  <p className="mt-2 text-sm text-gray-600">
                    Antes <span className="line-through">{formatPrice(displayOriginalPrice)}</span>
                    <span className="ml-2 text-base font-bold text-emerald-700">Ahorras {formatPrice(displayOriginalPrice - displayPrice)}</span>
                  </p>
                </div>
              ) : (
                <span className="text-4xl font-bold text-[#16203A]">{formatPrice(displayPrice)}</span>
              )}
              <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${
                displayStock > 10 ? 'bg-emerald-50 text-emerald-700' : displayStock > 0 ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-600'
              }`}>
                {displayStock > 0 && (
                  <span className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-white ${displayStock > 10 ? 'bg-emerald-500' : 'bg-amber-500'}`}>
                    <Check size={9} />
                  </span>
                )}
                {displayStock > 10 ? 'En stock' : displayStock > 0 ? `Últimas ${displayStock} unidades` : 'Sin stock'}
              </span>
            </div>

            {/* Description */}
            <p className="text-sm text-gray-600 leading-relaxed mb-6">{product.description}</p>

            {/* Features */}
            {product.features.length > 0 && (
              <div className="mb-6">
                <p className="text-sm font-bold text-[#16203A] mb-2.5">Características</p>
                <ul className="space-y-2">
                  {product.features.map(f => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-gray-600">
                      <span className="text-[#0F2A5F] mt-0.5 flex-shrink-0"><Check size={14} /></span>
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Size / presentation selector — solo si el producto tiene más de una variante */}
            {variants.length > 1 && (
              <div className="mb-6">
                <p className="text-sm font-bold text-[#16203A] mb-2.5">Tamaño:</p>
                <div className="flex flex-wrap gap-2">
                  {variants.map(v => (
                    <button
                      key={v.id}
                      onClick={() => { setSelectedVariantId(v.id); setQty(1); }}
                      className={`px-4 py-2 rounded-lg border text-sm font-semibold transition-colors ${
                        v.id === activeVariant?.id
                          ? 'bg-[#0F2A5F] border-[#0F2A5F] text-white'
                          : 'bg-white border-gray-200 text-gray-700 hover:border-[#0F2A5F]'
                      }`}
                    >
                      {v.presentation}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity + CTA */}
            <div className="flex items-center gap-3 mb-3">
              <div className="flex items-center border border-gray-200 rounded-full">
                <button
                  onClick={() => setQty(q => Math.max(1, q - 1))}
                  className="w-10 h-10 flex items-center justify-center text-gray-500 hover:bg-gray-50 transition-colors rounded-l-full"
                >
                  <Minus size={14} />
                </button>
                <span className="w-10 text-center font-semibold text-sm">{qty}</span>
                <button
                  onClick={() => setQty(q => Math.max(1, Math.min(displayStock, q + 1)))}
                  className="w-10 h-10 flex items-center justify-center text-gray-500 hover:bg-gray-50 transition-colors rounded-r-full"
                >
                  <Plus size={14} />
                </button>
              </div>

              <button
                onClick={handleAdd}
                disabled={displayStock <= 0}
                className={`flex-1 h-11 rounded-full disabled:opacity-40 font-bold text-sm flex items-center justify-center gap-2 transition-colors ${
                  added ? 'bg-emerald-600 text-white' : 'bg-[#0F2A5F] text-white hover:bg-[#0A1D45]'
                }`}
              >
                <ShoppingCart size={16} />
                {added ? 'Agregado al carrito' : 'Agregar al carrito'}
              </button>
            </div>

            <button
              onClick={handleBuyNow}
              disabled={displayStock <= 0}
              className="w-full h-11 rounded-full border-2 border-[#0F2A5F] text-[#0F2A5F] font-bold text-sm hover:bg-[#0F2A5F] hover:text-white transition-colors mb-6 disabled:opacity-40"
            >
              Comprar ahora
            </button>

            {/* Trust */}
            <div className="border border-gray-100 rounded-xl divide-y divide-gray-100">
              {[
                { icon: <Truck size={15} />, text: freeFrom ? `Envío gratis en compras desde ${formatPrice(freeFrom)}` : 'Envíos a domicilio o recoge en tienda' },
                { icon: <Shield size={15} />, text: 'Compra segura' },
                { icon: <RotateCcw size={15} />, text: 'Devoluciones hasta 30 días' },
              ].map(({ icon, text }) => (
                <div key={text} className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-500">
                  <span className="text-[#0F2A5F]">{icon}</span>
                  {text}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Related */}
        {related.length > 0 && (
          <section className="border-t border-gray-100 pt-12">
            <h2 className="text-xl font-bold text-gray-900 mb-6">
              También te puede interesar
            </h2>
            <ProductCarousel products={related} />
          </section>
        )}
      </div>
    </div>
  );
}
