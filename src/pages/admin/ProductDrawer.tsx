import { useEffect, useState } from 'react';
import { btnPrimary, btnSecondary } from '../../components/admin';
import { useAdmin } from '../../context/AdminContext';
import { formatPrice, type Product } from '../../data/products';
import { uploadImage } from '../../services/catalog.service';
import { ApiError } from '../../services/http';

export type ProductForm = Omit<Product, 'id' | 'images' | 'variantId' | 'variants'>;

export const blankProduct: ProductForm = {
  name: '', brand: '', price: 0, originalPrice: undefined, discount: undefined, image: '', category: '', categoryId: '',
  isNew: false, isBestSeller: false, description: '', features: [], stock: 0, isActive: true,
};

const input = 'w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm outline-none';
const message = (e: unknown, fallback: string) => (e instanceof ApiError ? e.message : fallback);

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: () => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} title={label} disabled={disabled} onClick={onChange}
      className={`relative h-6 w-11 flex-shrink-0 rounded-full transition-colors disabled:opacity-50 ${checked ? 'bg-emerald-500' : 'bg-gray-300'}`}>
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-gray-600">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-gray-400">{hint}</span>}
    </label>
  );
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="space-y-4 border-b border-gray-100 px-6 py-5">
    <h3 className="text-sm font-bold text-gray-900">{title}</h3>
    {children}
  </section>
);

/** Panel lateral para crear o editar. `product` llega completo (con descripción). */
export default function ProductDrawer({ product, onClose, onSaved }: { product: Product | null; onClose: () => void; onSaved: (text: string) => void }) {
  const { categories, addProduct, updateProduct } = useAdmin();
  const [form, setForm] = useState<ProductForm>(() => {
    if (!product) return blankProduct;
    const { id, images, variants, variantId, ...rest } = product;
    return rest;
  });
  const [features, setFeatures] = useState(product?.features.join('\n') ?? '');
  const [busy, setBusy] = useState<'' | 'upload' | 'save'>('');
  const [error, setError] = useState('');
  const set = <K extends keyof ProductForm>(key: K, value: ProductForm[K]) => setForm(f => ({ ...f, [key]: value }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const problem = !form.name.trim() ? 'Escribe el nombre.'
    : !form.categoryId ? 'Elige una categoría.'
    : !(form.price > 0) ? 'El precio de venta debe ser mayor que cero.'
    : form.originalPrice && form.originalPrice <= form.price ? 'El precio anterior debe ser mayor que el de venta.'
    : !Number.isInteger(form.stock) || form.stock < 0 ? 'La cantidad debe ser un número entero, cero o más.'
    : '';

  const upload = async (file?: File) => {
    if (!file) return;
    setBusy('upload'); setError('');
    try { set('image', await uploadImage(file)); }
    catch (e) { setError(message(e, 'No se pudo subir la foto.')); }
    finally { setBusy(''); }
  };

  const save = async () => {
    if (problem) return setError(problem);
    setBusy('save'); setError('');
    try {
      const data = { ...form, name: form.name.trim(), features: features.split('\n').filter(f => f.trim()) };
      if (product) await updateProduct(product.id, data);
      else await addProduct(data);
      onSaved(product ? 'Cambios guardados.' : 'Producto creado.');
    } catch (e) {
      setError(message(e, 'No se pudo guardar el producto.'));
      setBusy('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-gray-900/40" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={product ? 'Editar producto' : 'Nuevo producto'}
        className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl" onClick={e => e.stopPropagation()}>
        <header className="flex items-start justify-between gap-3 border-b border-gray-100 px-6 py-4">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-gray-900">{product ? 'Editar producto' : 'Nuevo producto'}</h2>
            <p className="truncate text-xs text-gray-500">{product ? `${product.sku} · ${product.name}` : 'Los campos con * son obligatorios'}</p>
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="rounded-lg px-2 text-2xl leading-none text-gray-400 hover:bg-gray-100">×</button>
        </header>

        <div className="flex-1 overflow-y-auto">
          <Section title="Visibilidad">
            <div className="flex items-center justify-between gap-4 rounded-xl bg-[#f5f6fa] px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-gray-900">{form.isActive ? 'Activo en la tienda' : 'Inactivo'}</p>
                <p className="text-xs text-gray-500">{!form.isActive ? 'Nadie puede verlo ni comprarlo.' : form.stock === 0 ? 'Se muestra como agotado y no se puede comprar.' : 'Los clientes pueden verlo y comprarlo.'}</p>
              </div>
              <Toggle label="Activo en la tienda" checked={!!form.isActive} onChange={() => set('isActive', !form.isActive)} />
            </div>
          </Section>

          <Section title="Información">
            <Field label="Nombre *"><input value={form.name} onChange={e => set('name', e.target.value)} className={input} placeholder="Cuaderno universitario A4" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Marca"><input value={form.brand} onChange={e => set('brand', e.target.value)} className={input} /></Field>
              <Field label="Categoría *">
                <select value={form.categoryId} className={input}
                  onChange={e => { set('categoryId', e.target.value); set('category', categories.find(c => c.slug === e.target.value)?.name ?? ''); }}>
                  <option value="">Seleccionar…</option>
                  {categories.map(c => <option key={c.id} value={c.slug}>{c.name}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Descripción"><textarea rows={3} value={form.description} onChange={e => set('description', e.target.value)} className={input} /></Field>
            <Field label="Características" hint="Una por línea"><textarea rows={3} value={features} onChange={e => setFeatures(e.target.value)} className={input} /></Field>
          </Section>

          <Section title="Precio e inventario">
            <div className="grid grid-cols-3 gap-3">
              <Field label="Precio de venta *"><input type="number" min={1} value={form.price || ''} onChange={e => set('price', Number(e.target.value))} className={input} /></Field>
              <Field label="Precio anterior" hint="Solo si está en oferta"><input type="number" min={0} value={form.originalPrice || ''} onChange={e => set('originalPrice', Number(e.target.value) || undefined)} className={input} /></Field>
              <Field label="Cantidad" hint="0 = agotado"><input type="number" min={0} value={form.stock} onChange={e => set('stock', Number(e.target.value))} className={input} /></Field>
            </div>
            {!!form.originalPrice && form.originalPrice > form.price && form.price > 0 && (
              <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
                En oferta: {Math.round((1 - form.price / form.originalPrice) * 100)}% · el cliente ahorra {formatPrice(form.originalPrice - form.price)}
              </p>
            )}
          </Section>

          <Section title="Foto">
            <div className="flex items-start gap-4">
              <div className="flex h-28 w-24 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gray-200 bg-white text-[11px] text-gray-400">
                {form.image ? <img src={form.image} alt="Vista previa" className="h-full w-full object-contain" /> : 'Sin foto'}
              </div>
              <div className="min-w-0 flex-1 space-y-2">
                <label className={`${btnSecondary} cursor-pointer`}>
                  {busy === 'upload' ? 'Subiendo…' : 'Subir foto'}
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={!!busy}
                    onChange={e => { upload(e.target.files?.[0]); e.target.value = ''; }} />
                </label>
                <input value={form.image} onChange={e => set('image', e.target.value)} className={input} aria-label="Dirección de la imagen" placeholder="…o pega una dirección" />
                <p className="text-[11px] text-gray-400">JPG, PNG o WebP hasta 8 MB.</p>
              </div>
            </div>
          </Section>

          <Section title="Destacar">
            <div className="flex flex-wrap gap-5">
              {([['isNew', 'Nuevo ingreso'], ['isBestSeller', 'Más vendido']] as const).map(([key, name]) => (
                <label key={key} className="flex items-center gap-2 text-sm font-medium text-gray-700">
                  <input type="checkbox" className="h-4 w-4" checked={!!form[key]} onChange={e => set(key, e.target.checked)} />{name}
                </label>
              ))}
            </div>
          </Section>
        </div>

        <footer className="border-t border-gray-100 px-6 py-4">
          {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <button onClick={onClose} className={btnSecondary}>Cancelar</button>
            <button onClick={save} disabled={!!busy} className={btnPrimary}>{busy === 'save' ? 'Guardando…' : product ? 'Guardar cambios' : 'Crear producto'}</button>
          </div>
        </footer>
      </div>
    </div>
  );
}
