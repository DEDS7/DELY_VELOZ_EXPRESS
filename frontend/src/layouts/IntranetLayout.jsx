import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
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

function SidebarContent({ menuItems, tienePermiso, user, onLogout, onCloseMobile }) {
  return (
    <div className="flex flex-col justify-between h-full">
      <div>
        <div className="p-5 border-b border-zinc-800 flex items-center justify-between">
          <BrandLogo lightText />
          <button
            onClick={onCloseMobile}
            className="lg:hidden text-zinc-400 hover:text-white p-1"
            aria-label="Cerrar menú"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="p-3 space-y-1">
          {menuItems.map((item) => {
            const Icon = item.icon;
            if (!tienePermiso(item.modulo, 'puede_ver')) return null;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition ${
                    isActive
                      ? 'bg-[#FACC15] text-[#111827] shadow-sm'
                      : 'text-zinc-300 hover:bg-zinc-800/90 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-zinc-800 space-y-3">
        <div className="bg-zinc-900/90 border border-zinc-800 rounded-lg p-3 text-xs">
          <p className="font-bold text-white truncate">{user?.nombre_completo}</p>
          <div className="flex items-center justify-between mt-1">
            <span className="uppercase text-[#FACC15] font-extrabold tracking-wide">{user?.rol}</span>
            <span className="text-[11px] text-zinc-400">
              {user?.sede_asignada || 'JULIACA'}
            </span>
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

  const menuItems = [
    { to: '/intranet/dashboard', label: 'Dashboard Gerencial', icon: LayoutDashboard, modulo: 'DASHBOARD' },
    { to: '/intranet/recepcion', label: 'Atención y Recepción', icon: ClipboardCheck, modulo: 'ALMACEN' },
    { to: '/intranet/almacen', label: 'Almacén y Escáner', icon: PackageCheck, modulo: 'ALMACEN' },
    { to: '/intranet/comercial', label: 'Comercial y Convenios', icon: Store, modulo: 'COMERCIAL' },
    { to: '/intranet/operaciones', label: 'Operaciones y Flota', icon: Truck, modulo: 'OPERACIONES' },
    { to: '/intranet/finanzas', label: 'Caja y Liquidaciones', icon: Wallet, modulo: 'FINANZAS' },
    { to: '/intranet/seguridad', label: 'Seguridad y Accesos', icon: ShieldCheck, modulo: 'SEGURIDAD' },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-[#F4F5F7] dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 bg-[#111827] text-white flex-col shrink-0 border-r border-zinc-800">
        <SidebarContent
          menuItems={menuItems}
          tienePermiso={tienePermiso}
          user={user}
          onLogout={handleLogout}
          onCloseMobile={() => setSidebarOpen(false)}
        />
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/60" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-[#111827] text-white h-full z-10 shadow-2xl">
            <SidebarContent
              menuItems={menuItems}
              tienePermiso={tienePermiso}
              user={user}
              onLogout={handleLogout}
              onCloseMobile={() => setSidebarOpen(false)}
            />
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white dark:bg-[#111827] border-b border-zinc-200 dark:border-zinc-800 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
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
                className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100 bg-zinc-50 dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-[#FACC15] disabled:opacity-80"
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
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-xs font-semibold cursor-pointer transition"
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

        <main className="p-4 sm:p-6 flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
