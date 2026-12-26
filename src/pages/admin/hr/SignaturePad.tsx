import { useRef, useState } from 'react';

/** Firma con el dedo o el mouse; entrega un PNG en data URL. */
export default function SignaturePad({ onChange }: { onChange: (dataUrl: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [signed, setSigned] = useState(false);

  const point = (e: React.PointerEvent) => {
    const canvas = ref.current!;
    const box = canvas.getBoundingClientRect();
    return [(e.clientX - box.left) * (canvas.width / box.width), (e.clientY - box.top) * (canvas.height / box.height)] as const;
  };

  return (
    <div>
      <canvas ref={ref} width={600} height={200} aria-label="Firma del solicitante"
        className="w-full touch-none rounded-lg border border-dashed border-gray-300 bg-white"
        onPointerDown={e => {
          drawing.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          const ctx = ref.current!.getContext('2d')!;
          ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.strokeStyle = '#16203a';
          ctx.beginPath(); ctx.moveTo(...point(e));
        }}
        onPointerMove={e => {
          if (!drawing.current) return;
          const ctx = ref.current!.getContext('2d')!;
          ctx.lineTo(...point(e)); ctx.stroke();
        }}
        onPointerUp={() => {
          if (!drawing.current) return;
          drawing.current = false;
          setSigned(true);
          onChange(ref.current!.toDataURL('image/png'));
        }} />
      <button type="button" disabled={!signed} className="mt-1 text-xs font-semibold text-gray-500 disabled:opacity-40"
        onClick={() => { ref.current!.getContext('2d')!.clearRect(0, 0, 600, 200); setSigned(false); onChange(''); }}>
        Limpiar firma
      </button>
    </div>
  );
}
