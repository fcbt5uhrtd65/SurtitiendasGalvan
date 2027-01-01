import { NavLink, Outlet } from 'react-router';
import { useAdmin } from '../../../context/AdminContext';

const SECTIONS: [string, string, string][] = [
  ['empleados', 'Empleados', 'Expedientes y documentos'],
  ['solicitudes', 'Solicitudes', 'Vacaciones y permisos'],
  ['calendario', 'Calendario', 'Novedades y cumpleaños'],
  ['nomina', 'Nómina', 'Cálculo y comprobantes'],
  ['asistencia', 'Asistencia', 'Huellero y horarios'],
  ['volantes', 'Volantes', 'PDF cargados a mano'],
  ['organigrama', 'Organigrama', 'Jerarquía'],
  ['normativa', 'Normativa', 'Reglamento y políticas'],
  ['sedes', 'Sedes', 'Sucursales'],
  ['catalogos', 'Catálogos', 'Áreas, cargos y horarios'],
  ['campos', 'Campos', 'Formulario del expediente'],
  ['accesos', 'Accesos contables', 'Usuarios de contabilidad'],
];

export default function HrLayout() {
  // Las cuentas de contabilidad (y sus claves) solo las maneja el administrador.
  const admin = useAdmin().currentUser?.role === 'ADMIN';
  return (
    <div className="mx-auto max-w-[1500px] p-4 md:p-6">
      <nav aria-label="Recursos Humanos" className="mb-5 flex flex-wrap gap-2">
        {SECTIONS.filter(([path]) => admin || path !== 'accesos').map(([path, name, hint]) => (
          <NavLink key={path} to={path} title={hint}
            className={({ isActive }) => `whitespace-nowrap rounded-xl px-3.5 py-2 text-[13px] font-semibold transition-colors ${isActive ? 'bg-navy text-white shadow-md' : 'bg-white text-ink shadow-sm hover:text-navy'}`}>
            {name}
          </NavLink>
        ))}
      </nav>
      <div className="min-w-0"><Outlet /></div>
    </div>
  );
}
