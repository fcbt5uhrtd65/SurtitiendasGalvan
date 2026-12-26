import { NavLink, Outlet } from 'react-router';

const SECTIONS: [string, string, string][] = [
  ['empleados', 'Empleados', 'Expedientes y documentos'],
  ['solicitudes', 'Solicitudes', 'Vacaciones y permisos'],
  ['calendario', 'Calendario', 'Novedades y cumpleaños'],
  ['volantes', 'Pagos', 'Volantes de pago'],
  ['organigrama', 'Organigrama', 'Jerarquía'],
  ['normativa', 'Normativa', 'Reglamento y políticas'],
  ['sedes', 'Sedes', 'Sucursales'],
  ['catalogos', 'Catálogos', 'Áreas, cargos y horarios'],
  ['accesos', 'Accesos contables', 'Usuarios de contabilidad'],
];

export default function HrLayout() {
  return (
    <div className="mx-auto flex max-w-[1500px] flex-col gap-4 p-4 md:p-6 xl:flex-row xl:gap-6">
      <nav aria-label="Recursos Humanos" className="flex flex-shrink-0 gap-1 overflow-x-auto xl:w-52 xl:flex-col xl:gap-0 xl:self-start xl:overflow-visible xl:border-t xl:border-line">
        {SECTIONS.map(([path, name, hint]) => (
          <NavLink key={path} to={path}
            className={({ isActive }) => `whitespace-nowrap border-b border-line px-3 py-2.5 transition-colors ${isActive ? 'bg-cream font-semibold text-navy' : 'text-ink hover:bg-cream'}`}>
            <span className="block text-[13px]">{name}</span>
            <span className="hidden text-[11px] opacity-60 xl:block">{hint}</span>
          </NavLink>
        ))}
      </nav>
      <div className="min-w-0 flex-1"><Outlet /></div>
    </div>
  );
}
