import { useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardCheck,
  Store,
  PackageCheck,
  Truck,
  Wallet,
  ShieldCheck,
  LogOut,
  MapPin,
  Sun,
  Moon,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import BrandLogo from '../components/BrandLogo';

const SEDE_LABELS = {
  TODAS: 'Todas las Sedes (Global)',
  JULIACA: 'Juliaca / San Miguel',
  AZANGARO: 'Azángaro',
  LAMPA: 'Lampa',
};

const MODULOS_NAV = [
  {
    modulo: 'DASHBOARD',
    titulo: 'Dashboard Gerencial',
    icon: LayoutDashboard,
    basePath: '/intranet/dashboard',
    subvistas: [{ label: 'Panel Operativo y GPS', to: '/intranet/dashboard' }],
  },
  {
    modulo: 'ALMACEN',
    titulo: 'Atención y Recepción',
    icon: ClipboardCheck,
    basePath: '/intranet/recepcion',
    defaultTab: 'confirmar',
    subvistas: [
      { label: 'Confirmar Pre-registros', to: '/intranet/recepcion?tab=confirmar', tab: 'confirmar' },
      { label: 'Ingreso Directo Agencia', to: '/intranet/recepcion?tab=nuevo', tab: 'nuevo' },
      { label: 'Devoluciones y Reprogramaciones', to: '/intranet/recepcion?tab=devoluciones', tab: 'devoluciones' },
    ],
  },
  {
    modulo: 'ALMACEN',
    titulo: 'Almacén y Escáner',
    icon: PackageCheck,
    basePath: '/intranet/almacen',
    defaultTab: 'escaner',
    subvistas: [
      { label: 'Escáner Continuo', to: '/intranet/almacen?tab=escaner', tab: 'escaner' },
      { label: 'Stock por SKU', to: '/intranet/almacen?tab=stock', tab: 'stock' },
      { label: 'Valijas / Shippers', to: '/intranet/almacen?tab=valijas', tab: 'valijas' },
    ],
  },
  {
    modulo: 'COMERCIAL',
    titulo: 'Comercial y Convenios',
    icon: Store,
    basePath: '/intranet/comercial',
    defaultTab: 'solicitudes',
    subvistas: [
      { label: 'Solicitudes del Portal', to: '/intranet/comercial?tab=solicitudes', tab: 'solicitudes' },
      { label: 'Convenios y Marcas', to: '/intranet/comercial?tab=convenios', tab: 'convenios' },
      { label: 'Tarifario por Sede', to: '/intranet/comercial?tab=tarifario', tab: 'tarifario' },
    ],
  },
  {
    modulo: 'OPERACIONES',
    titulo: 'Operaciones y Flota',
    icon: Truck,
    basePath: '/intranet/operaciones',
    defaultTab: 'despacho',
    subvistas: [
      { label: 'Despacho Masivo', to: '/intranet/operaciones?tab=despacho', tab: 'despacho' },
      { label: 'Ajuste de Ruta en Caliente', to: '/intranet/operaciones?tab=caliente', tab: 'caliente' },
      { label: 'Gestión de Motorizados', to: '/intranet/operaciones?tab=flota', tab: 'flota' },
    ],
  },
  {
    modulo: 'FINANZAS',
    titulo: 'Finanzas y Liquidaciones',
    icon: Wallet,
    basePath: '/intranet/finanzas',
    defaultTab: 'caja',
    subvistas: [
      { label: 'Caja y Movimientos', to: '/intranet/finanzas?tab=caja', tab: 'caja' },
      { label: 'Gastos de Flota', to: '/intranet/finanzas?tab=gastos', tab: 'gastos' },
      { label: 'Liquidación y Puntos', to: '/intranet/finanzas?tab=liquidacion', tab: 'liquidacion' },
      { label: 'Bono Clima por Sede', to: '/intranet/finanzas?tab=clima', tab: 'clima' },
    ],
  },
  {
    modulo: 'SEGURIDAD',
    titulo: 'Seguridad y Accesos',
    icon: ShieldCheck,
    basePath: '/intranet/seguridad',
    defaultTab: 'trabajadores',
    subvistas: [
      { label: 'Trabajadores (RENIEC)', to: '/intranet/seguridad?tab=trabajadores', tab: 'trabajadores' },
      { label: 'Roles y Facultades', to: '/intranet/seguridad?tab=roles', tab: 'roles' },
      { label: 'Sedes y Maniobra', to: '/intranet/seguridad?tab=sedes', tab: 'sedes' },
    ],
  },
];

function SidebarContent({ tienePermiso, user, onLogout, onCloseMobile }) {
  const location = useLocation();
  const currentTab = new URLSearchParams(location.search).get('tab');

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="p-5 border-b border-zinc-800 flex items-center justify-between sticky top-0 bg-[#111827] z-10">
          <BrandLogo lightText />
          <button
            onClick={onCloseMobile}
            className="lg:hidden text-zinc-400 hover:text-white p-1"
            aria-label="Cerrar menú"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="p-4 pb-8 space-y-5" aria-label="Navegación principal de intranet">
          {MODULOS_NAV.map((grupo) => {
            if (!tienePermiso(grupo.modulo, 'puede_ver')) return null;
            const Icon = grupo.icon;
            const enModulo = location.pathname === grupo.basePath;

            return (
              <div key={grupo.titulo} className="space-y-1">
                <div className="px-2.5 py-1 flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-zinc-400">
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${enModulo ? 'text-[#FACC15]' : 'text-zinc-500'}`} />
                  <span>{grupo.titulo}</span>
                </div>
                <div className="space-y-0.5 pl-2">
                  {grupo.subvistas.map((sub) => {
                    const active = enModulo && (sub.tab ? (currentTab || grupo.defaultTab) === sub.tab : true);
                    return (
                      <Link
                        key={sub.to}
                        to={sub.to}
                        onClick={onCloseMobile}
                        className={`block px-3 py-2 rounded-lg text-xs font-semibold transition ${
                          active
                            ? 'bg-[#FACC15] text-[#111827] font-extrabold shadow-xs'
                            : 'text-zinc-300 hover:bg-zinc-800/80 hover:text-white'
                        }`}
                      >
                        {sub.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-zinc-800 space-y-3 bg-[#111827] shrink-0">
        <div className="bg-zinc-900/90 border border-zinc-800 rounded-lg p-3 text-xs">
          <p className="font-bold text-white truncate">{user?.nombre_completo}</p>
          <div className="flex items-center justify-between mt-1">
            <span className="uppercase text-[#FACC15] font-extrabold tracking-wide">{user?.rol}</span>
            <span className="text-[11px] text-zinc-400">{user?.sede_asignada || 'JULIACA'}</span>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 bg-[#DC2626] hover:bg-red-700 text-white py-2.5 rounded-lg text-xs font-bold cursor-pointer transition"
        >
          <LogOut className="w-4 h-4" />
          Cerrar Sesión
        </button>
      </div>
    </div>
  );
}

export default function IntranetLayout() {
  const { user, logout, sedeActiva, setSedeActiva, sedesDisponibles, tienePermiso } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/acceso-agencia');
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-72 bg-[#111827] text-white flex-col shrink-0 border-r border-zinc-800 h-screen sticky top-0">
        <SidebarContent
          tienePermiso={tienePermiso}
          user={user}
          onLogout={handleLogout}
          onCloseMobile={() => setSidebarOpen(false)}
        />
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-[#111827] text-white h-full z-10 shadow-2xl">
            <SidebarContent
              tienePermiso={tienePermiso}
              user={user}
              onLogout={handleLogout}
              onCloseMobile={() => setSidebarOpen(false)}
            />
          </aside>
        </div>
      ) : null}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white dark:bg-[#111827] border-b border-[#E2E8F0] dark:border-zinc-800 px-5 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#E2E8F0] dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              aria-label="Abrir menú"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-xs sm:text-sm text-zinc-600 dark:text-zinc-300">
              <MapPin className="w-4 h-4 text-[#DC2626] shrink-0" />
              <span className="hidden sm:inline font-medium">Sede Operativa:</span>
              <select
                value={sedeActiva}
                onChange={(e) => setSedeActiva(e.target.value)}
                disabled={sedesDisponibles.length <= 1}
                className="border border-[#E2E8F0] dark:border-zinc-700 rounded-lg px-3 py-1.5 text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100 bg-[#F8FAFC] dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#FACC15] disabled:opacity-80"
              >
                {sedesDisponibles.map((s) => (
                  <option key={s} value={s}>
                    {SEDE_LABELS[s] || s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleDarkMode}
              title={darkMode ? 'Cambiar a Modo Claro Ergonómico' : 'Cambiar a Modo Oscuro'}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-zinc-700 bg-[#F8FAFC] dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-xs font-semibold cursor-pointer transition"
            >
              {darkMode ? (
                <>
                  <Sun className="w-4 h-4 text-[#FACC15]" />
                  <span className="hidden sm:inline">Modo Claro</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-zinc-700" />
                  <span className="hidden sm:inline">Modo Oscuro</span>
                </>
              )}
            </button>

            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 rounded-full font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              En Línea
            </span>
          </div>
        </header>

        <main className="p-5 sm:p-8 flex-1 overflow-y-auto">
          <div className="max-w-[1440px] mx-auto w-full">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
