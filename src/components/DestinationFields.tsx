import { useEffect, useState } from 'react';
import Combobox from './Combobox';
import { DEPARTMENTS } from '../data/colombia';
import type { Destination } from '../hooks/useShipping';

let cache: Promise<Record<string, string[]>> | null = null;

/** Municipios del departamento (lista oficial DIVIPOLA del DANE); se cargan solo cuando hacen falta. */
export function useMunicipios(department: string) {
  const [all, setAll] = useState<Record<string, string[]>>({});
  useEffect(() => {
    cache ??= import('../data/municipios.json').then(m => m.default);
    cache.then(setAll).catch(() => { cache = null; });
  }, []);
  return all[department] ?? [];
}

export default function DestinationFields({ value, onChange, className = 'grid gap-4 sm:grid-cols-2' }: {
  value: Destination; onChange: (value: Destination) => void; className?: string;
}) {
  const municipios = useMunicipios(value.department);
  return (
    <div className={className}>
      <Combobox label="Departamento" value={value.department} options={DEPARTMENTS}
        onChange={department => department !== value.department && onChange({ department, city: department === 'Bogotá D.C.' ? department : '' })} />
      <Combobox label="Municipio" value={value.city} options={municipios} disabled={!value.department}
        placeholder={value.department ? 'Escribe para buscar…' : 'Primero el departamento'}
        onChange={city => onChange({ ...value, city })} />
    </div>
  );
}
