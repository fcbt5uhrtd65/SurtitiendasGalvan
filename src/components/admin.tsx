import { useEffect, useState } from 'react';
import type { PdfDocument } from '../utils/salesPdf';

export const btn = 'inline-flex items-center justify-center gap-2 rounded-md px-4 py-2.5 text-[13px] font-semibold transition-colors disabled:opacity-40';
export const btnPrimary = `${btn} bg-[#0F2A5F] text-white hover:bg-[#0A1D45]`;
export const btnSecondary = `${btn} border border-gray-200 bg-white text-gray-700 hover:border-[#0F2A5F] hover:text-[#0F2A5F]`;
export const card = 'admin-card';

/** Igual que los títulos de la tienda: la primera palabra gruesa y el resto delgado. */
export function Title({ children }: { children: string }) {
  const [first, ...rest] = children.split(' ');
  return <h1><span className="font-bold">{first}</span>{rest.length > 0 && <> <span className="font-extralight">{rest.join(' ')}</span></>}</h1>;
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
      <div>
        <Title>{title}</Title>
        {subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

/** Genera un PDF bajo demanda y lo muestra antes de descargarlo o imprimirlo. */
export function usePdfPreview() {
  const [preview, setPreview] = useState<{ url: string; filename: string } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);

  const open = async (build: () => Promise<PdfDocument>) => {
    setError('');
    try {
      const { doc, filename } = await build();
      setPreview({ url: URL.createObjectURL(doc.output('blob')), filename });
    } catch {
      setError('No se pudo generar el PDF.');
    }
  };

  const viewer = (
    <>
      {error && <p role="alert" className="fixed bottom-4 right-4 z-50 rounded-md bg-red-600 px-4 py-3 text-sm text-white">{error}</p>}
      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/60 p-3 md:p-8" role="dialog" aria-modal="true" aria-label="Vista previa del PDF">
          <div className="flex h-full w-full max-w-4xl flex-col overflow-hidden rounded-lg bg-white">
            <div className="flex items-center justify-between gap-3 border-b border-gray-200 px-4 py-3">
              <p className="truncate text-sm font-semibold text-gray-900">{preview.filename}</p>
              <div className="flex gap-2">
                <a href={preview.url} download={preview.filename} className={btnPrimary}>Descargar</a>
                <a href={preview.url} target="_blank" rel="noreferrer" className={btnSecondary}>Abrir e imprimir</a>
                <button onClick={() => setPreview(null)} className={btnSecondary}>Cerrar</button>
              </div>
            </div>
            <iframe title={preview.filename} src={preview.url} className="w-full flex-1 bg-gray-100" />
          </div>
        </div>
      )}
    </>
  );

  return { open, viewer };
}
