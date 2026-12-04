import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import PortalPublico from './pages/public/PortalPublico';
import LoginPage from './pages/public/LoginPage';
import AccesoAgenciaPage from './pages/public/AccesoAgenciaPage';
import IntranetLayout from './layouts/IntranetLayout';
import DashboardPage from './pages/intranet/DashboardPage';
import RecepcionPage from './pages/intranet/RecepcionPage';
import ComercialPage from './pages/intranet/ComercialPage';
import AlmacenPage from './pages/intranet/AlmacenPage';
import OperacionesPage from './pages/intranet/OperacionesPage';
import FinanzasPage from './pages/intranet/FinanzasPage';
import SeguridadPage from './pages/intranet/SeguridadPage';
import RutaMovilPage from './pages/movil/RutaMovilPage';
import PortalConvenioPage from './pages/convenio/PortalConvenioPage';

function ProtectedRoute({ children, roles }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && user.rol !== 'SUPERADMIN' && !roles.includes(user.rol)) {
    return <Navigate to="/" replace />;
  }
  return children;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<PortalPublico />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/acceso-agencia" element={<AccesoAgenciaPage />} />

            <Route
              path="/intranet"
              element={
                <ProtectedRoute roles={['SUPERADMIN', 'CENTRAL', 'ALMACEN', 'CAJA']}>
                  <IntranetLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="recepcion" element={<RecepcionPage />} />
              <Route path="almacen" element={<AlmacenPage />} />
              <Route path="comercial" element={<ComercialPage />} />
              <Route path="operaciones" element={<OperacionesPage />} />
              <Route path="finanzas" element={<FinanzasPage />} />
              <Route path="seguridad" element={<SeguridadPage />} />
            </Route>

            <Route
              path="/ruta-movil"
              element={
                <ProtectedRoute roles={['MOTORIZADO', 'SUPERADMIN']}>
                  <RutaMovilPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/portal-convenio"
              element={
                <ProtectedRoute roles={['CONVENIO', 'CORPORATIVO', 'SUPERADMIN']}>
                  <PortalConvenioPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
