import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { ArrowLeft, HelpCircle } from '../components/Icons';

const SECTIONS = [
  { id: 'nosotros', label: 'Nosotros' },
  { id: 'trabaja-con-nosotros', label: 'Trabaja con nosotros' },
  { id: 'blog', label: 'Blog' },
  { id: 'contacto', label: 'Contacto' },
];



export default function Company() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const id = location.hash.replace('#', '');
    if (!id) return;
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [location.hash]);

  return (
    <div className="max-w-5xl mx-auto px-6 py-8">
      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => navigate('/home')} className="w-8 h-8 rounded-lg border border-gray-200 flex items-center justify-center text-gray-500 hover:border-gray-400 transition-colors">
          <ArrowLeft size={16} />
        </button>
        <h1 className="text-2xl font-bold text-[#16203A]">La empresa</h1>
      </div>

      <div className="lg:grid lg:grid-cols-[220px_1fr] lg:gap-12 lg:items-start">
        {/* Desktop sidebar nav */}
        <nav className="hidden lg:block sticky top-24 space-y-1">
          {SECTIONS.map(s => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="block px-3 py-2 rounded-lg text-sm font-semibold text-gray-600 hover:bg-[#EEF1F8] hover:text-[#0F2A5F] transition-colors"
            >
              {s.label}
            </a>
          ))}
        </nav>

        <div className="min-w-0 max-w-2xl">
          {/* Mobile jump nav */}
          <div className="flex lg:hidden flex-wrap gap-2 mb-10">
            {SECTIONS.map(s => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="text-xs font-semibold text-[#0F2A5F] bg-[#EEF1F8] hover:bg-[#E0E6F3] px-3 py-1.5 rounded-full transition-colors"
              >
                {s.label}
              </a>
            ))}
          </div>

          {/* Nosotros */}
          <section id="nosotros" className="scroll-mt-6 mb-12">
        <h2 className="text-sm font-bold text-[#16203A] uppercase tracking-widest mb-3">Nosotros</h2>
        <p className="text-sm text-gray-600 leading-relaxed">
          Desde 1998, Surtitiendas Galván le trae a Colombia papelería, belleza, cuidado capilar y facial, libros, pinturas
          y todo para el hogar en un solo lugar — con variedad, precio justo y la cercanía de un almacén de barrio.
        </p>
      </section>

      {/* Trabaja con nosotros */}
      <section id="trabaja-con-nosotros" className="scroll-mt-6 mb-12">
        <h2 className="text-sm font-bold text-[#16203A] uppercase tracking-widest mb-3">Trabaja con nosotros</h2>
        <p className="text-sm text-gray-600 leading-relaxed mb-5">
          Somos un equipo que crece cada año. Si te gusta el trabajo en equipo y la atención al cliente, queremos conocerte.
        </p>

        <a
          href="mailto:trabajaconnosotros@surtitiendasgalvan.co"
          className="inline-flex items-center gap-2 text-sm font-bold text-[#0F2A5F] bg-[#EEF1F8] hover:bg-[#E0E6F3] px-4 py-2.5 rounded-full transition-colors"
        >
          Envíanos tu hoja de vida a trabajaconnosotros@surtitiendasgalvan.co
        </a>
      </section>

      {/* Blog */}
      <section id="blog" className="scroll-mt-6 mb-12">
        <h2 className="text-sm font-bold text-[#16203A] uppercase tracking-widest mb-3">Blog</h2>
        <p className="text-sm text-gray-600 leading-relaxed">
          Muy pronto vas a encontrar aquí tips, ideas y novedades de Surtitiendas Galván.
        </p>
      </section>

      {/* Contacto */}
      <section id="contacto" className="scroll-mt-6">
        <h2 className="text-sm font-bold text-[#16203A] uppercase tracking-widest mb-3">Contacto</h2>
        <div className="rounded-2xl border border-gray-100 p-5 flex items-start gap-4">
          <span className="text-[#0F2A5F] mt-0.5"><HelpCircle size={20} /></span>
          <div>
            <p className="text-sm font-semibold text-gray-900">¿Necesitas hablar con alguien?</p>
            <p className="text-sm text-gray-500 mt-1">
              Escríbenos a <span className="font-semibold text-gray-700">soporte@surtitiendasgalvan.co</span> o llámanos al{' '}
              <span className="font-semibold text-gray-700">304 637 7598</span>, de lunes a sábado, 8 am – 6 pm.
            </p>
          </div>
        </div>
      </section>
        </div>
      </div>
    </div>
  );
}
