import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  Search,
  Clock,
  Sun,
  Moon,
  MapPin,
  X,
  PhoneCall,
  AlertTriangle,
  Loader2,
  BookOpen,
  MessageCircle,
  Send,
} from 'lucide-react';
import api from '../../api/axios';
import BrandLogo from '../../components/BrandLogo';
import RegistroPersonaForm from '../../components/RegistroPersonaForm';
import { useTheme } from '../../context/ThemeContext';

const CURRENT_YEAR = new Date().getFullYear();
const WHATSAPP_NUMBER = import.meta.env.VITE_WHATSAPP_NUMBER || '51951000000';
const CENTRAL_VISIBLE = `+${WHATSAPP_NUMBER.slice(0, 2)} ${WHATSAPP_NUMBER.slice(2, 5)} ${WHATSAPP_NUMBER.slice(5, 8)} ${WHATSAPP_NUMBER.slice(8)}`;

const waLink = (texto) => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(texto)}`;

/* ------------------------------------------------------------------ */
/* Contenido por perfil                                                */
/* ------------------------------------------------------------------ */
const PERFILES = {
  personas: {
    label: 'Personas',
    ctaTo: '/login?perfil=persona',
    registroHref: '#registro',
    kicker: 'Envíos personales · Juliaca, Azángaro y Lampa',
    tituloAntes: 'Tu paquete llega',
    tituloDestacado: 'puntual y seguro',
    tituloDespues: 'a todo Puno.',
    subtitulo:
      'Rastrea al instante con tu código Dely Veloz (DV-…) o el código de tu compra internacional (TEMU, SHEIN) y conoce cada movimiento hasta tu puerta.',
  },
  emprendedores: {
    label: 'Emprendedores (Convenios)',
    ctaTo: '/login?perfil=convenio',
    registroHref: '#convenio',
    kicker: 'Convenios para tiendas y emprendimientos',
    tituloAntes: 'Vende más. Nosotros',
    tituloDestacado: 'repartimos y cobramos',
    tituloDespues: 'por ti.',
    subtitulo:
      'Tarifa preferencial, contraentrega en efectivo, Yape o Plin, etiquetas 10×10 y liquidación transparente desde Lima, Arequipa o Cusco hacia Puno.',
  },
  corporativo: {
    label: 'Corporativo',
    ctaTo: '/login?perfil=corporativo',
    registroHref: '#convenio',
    kicker: 'Logística corporativa y custodia de inventario',
    tituloAntes: 'Carga, almacén y',
    tituloDestacado: 'auditoría con GPS',
    tituloDespues: 'para tu empresa.',
    subtitulo:
      'Control de stock por SKU, despachos masivos y reportes PDF súper detallados con escaneos, llamadas previas, incidencias y fotos geolocalizadas.',
  },
};

const SERVICIOS = [
  {
    titulo: 'Encomiendas',
    imagen: '/brand/servicio-encomiendas-600x800.jpg',
    alt: 'Paquetes de encomienda listos para despacho en agencia Dely Veloz Express',
    texto: 'Envíos entre sedes con código de seguimiento dual, escaneo en cada etapa y entrega verificada.',
  },
  {
    titulo: 'Delivery Urbano',
    imagen: '/brand/servicio-delivery-600x800.jpg',
    alt: 'Motorizado de reparto urbano de Dely Veloz Express',
    texto: 'Última milla en Juliaca (4 sectores), Azángaro y Lampa con llamada previa y cobro contraentrega.',
  },
  {
    titulo: 'Almacén y Fulfillment',
    imagen: '/brand/servicio-almacen-600x800.jpg',
    alt: 'Estanterías de almacén y fulfillment organizado por SKU',
    texto: 'Custodia de stock por SKU para convenios: reservamos al crear el pedido y descontamos al entregar.',
  },
  {
    titulo: 'Carga Corporativa',
    imagen: '/brand/servicio-corporativo-600x800.jpg',
    alt: 'Carga paletizada corporativa ingresando a unidad de transporte',
    texto: 'Lotes desde Lima, Arequipa o Cusco con descarga controlada y auditoría fotográfica geolocalizada.',
  },
];

const SEDES = {
  JULIACA: {
    nombre: 'Juliaca',
    subtitulo: 'San Miguel — Sede Principal',
    imagen: '/brand/sede-juliaca-800x500.jpg',
    alt: 'Fachada y patio de despacho de la sede principal en San Miguel, Juliaca',
    flete: 10,
    sectores: [
      'Cercado / San Miguel',
      'Salida Puno / Taparachi',
      'Salida Cusco / Tambopata',
      'Salida Arequipa / Chilla',
    ],
    direccion: 'Pj. Militar 720, San Miguel, Juliaca — Puno',
  },
  AZANGARO: {
    nombre: 'Azángaro',
    subtitulo: 'Sede Operativa',
    imagen: '/brand/sede-azangaro-800x500.jpg',
    alt: 'Cobertura urbana en la ciudad de Azángaro, Puno',
    flete: 15,
    sectores: ['Casco urbano de Azángaro'],
    direccion: 'Reparto urbano en la provincia de Azángaro',
  },
  LAMPA: {
    nombre: 'Lampa',
    subtitulo: 'Sede Operativa',
    imagen: '/brand/sede-lampa-800x500.jpg',
    alt: 'Cobertura urbana en la ciudad de Lampa, Puno',
    flete: 14,
    sectores: ['Casco urbano de Lampa'],
    direccion: 'Reparto urbano en la provincia de Lampa',
  },
};

const ETAPAS_PROGRESO = [
  { key: 'REGISTRADO', label: 'Registrado' },
  { key: 'EN_ALMACEN_ORIGEN', label: 'En almacén' },
  { key: 'EN_TRANSITO_SEDE', label: 'En tránsito' },
  { key: 'EN_ALMACEN_DESTINO', label: 'En sede' },
  { key: 'EN_CAMINO', label: 'En camino' },
  { key: 'ENTREGADO', label: 'Entregado' },
];

const INDICE_ESTADO = {
  REGISTRADO: 0,
  EN_ALMACEN_ORIGEN: 1,
  EN_TRANSITO_SEDE: 2,
  EN_ALMACEN_DESTINO: 3,
  ASIGNADO_RUTA: 3,
  EN_CAMINO: 4,
  INCIDENCIA_REPROGRAMADO: 4,
  ENTREGADO: 5,
};

const ETAPA_LABEL = {
  ADMISION_ALMACEN: 'Admitido en almacén',
  DESPACHO_INTERPROVINCIAL: 'Despachado a sede destino',
  ARRIBO_SEDE: 'Arribo a sede',
  SALIDA_RUTA: 'Salida a reparto',
  RETORNO_ALMACEN: 'Retorno a almacén',
};

const DEMO_TRACKING = {
  demo: true,
  pedido: {
    codigo_interno: `DV-${CURRENT_YEAR}-482913`,
    codigo_externo: 'TEMU-PO-77120938',
    destinatario_nombre: 'Ejemplo de destinatario',
    sede_destino: 'JULIACA',
    sector_entrega: 'Cercado / San Miguel',
    estado_actual: 'INCIDENCIA_REPROGRAMADO',
    intentos_visita: 1,
    es_contraentrega: 1,
    monto_producto_cobrar: 85,
    monto_flete: 10,
  },
  historial: [
    {
      etapa: 'ADMISION_ALMACEN',
      sede_operacion: 'JULIACA',
      observacion: 'Paquete recibido y rotulado en almacén central.',
      fecha_hora: '2026-03-10T09:12:00',
    },
    {
      etapa: 'ARRIBO_SEDE',
      sede_operacion: 'JULIACA',
      observacion: 'Ingreso a sede de reparto.',
      fecha_hora: '2026-03-10T14:40:00',
    },
    {
      etapa: 'SALIDA_RUTA',
      sede_operacion: 'JULIACA',
      observacion: 'Asignado a motorizado — ruta Cercado.',
      fecha_hora: '2026-03-11T08:55:00',
    },
  ],
  visitas: [
    {
      tipo_cierre: 'VISITA_FALLIDA',
      motivo_incidencia: 'Cliente ausente (llamada previa registrada)',
      fecha_hora: '2026-03-11T11:30:00',
    },
  ],
};

const SOL_INICIAL = {
  ruc: '',
  razon_social: '',
  nombre_comercial: '',
  contacto_nombre: '',
  telefono: '',
  email: '',
  volumen_estimado: '50 - 200 envíos/mes',
  observacion: '',
};

const limpiar = (s) => String(s || '').replaceAll('_', ' ');
const fmtFecha = (v) =>
  new Date(v).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
const fmtHora = (v) =>
  new Date(v).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false });

const fieldCls =
  'w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3.5 py-2.5 text-sm bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:ring-2 focus:ring-[#FACC15] focus:border-[#EAB308] focus:outline-none';
const labelCls = 'block text-xs font-bold mb-1 text-zinc-700 dark:text-zinc-300';

function construirEventos(res) {
  const sedeDestino = res.pedido.sede_destino;
  const eventos = [];
  (res.historial || []).forEach((h) =>
    eventos.push({
      tipo: 'escaneo',
      fecha: h.fecha_hora,
      titulo: ETAPA_LABEL[h.etapa] || limpiar(h.etapa),
      sede: h.sede_operacion,
      obs: h.observacion,
    })
  );
  (res.visitas || []).forEach((v, i) =>
    eventos.push({
      tipo: v.tipo_cierre === 'ENTREGA_EXITOSA' ? 'entrega' : 'visita',
      fecha: v.fecha_hora,
      titulo:
        v.tipo_cierre === 'ENTREGA_EXITOSA'
          ? 'Entrega exitosa'
          : `Intento de visita ${i + 1} — no se pudo entregar`,
      sede: sedeDestino,
      obs: v.motivo_incidencia,
      intento: i + 1,
    })
  );
  return eventos.sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
}

function ResultadoTracking({ resultado, onCerrar }) {
  const { pedido } = resultado;
  const eventos = useMemo(() => construirEventos(resultado), [resultado]);
  const estado = pedido.estado_actual;
  const critico = ['INCIDENCIA_REPROGRAMADO', 'DEVUELTO_ORIGEN', 'ANULADO'].includes(estado);
  const idx = INDICE_ESTADO[estado] ?? 0;
  const intentos = Number(pedido.intentos_visita || 0);

  return (
    <article
      aria-live="polite"
      className="bg-white dark:bg-[#111827] rounded-2xl shadow-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden"
    >
      {resultado.demo ? (
        <div className="bg-[#111827] text-[#FACC15] text-xs font-bold px-5 py-2 flex items-center justify-between gap-3">
          <span>Ejemplo ilustrativo — no es un envío real.</span>
          <button type="button" onClick={onCerrar} className="underline cursor-pointer">
            Cerrar ejemplo
          </button>
        </div>
      ) : null}

      <div className="p-5 sm:p-6 flex flex-wrap items-start justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Código interno</span>
          <h3 className="text-2xl font-black font-mono tabular-nums break-all text-zinc-900 dark:text-white">
            {pedido.codigo_interno}
          </h3>
          {pedido.codigo_externo ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Código externo:{' '}
              <strong className="font-mono tabular-nums text-zinc-800 dark:text-zinc-200">
                {pedido.codigo_externo}
              </strong>
            </p>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold uppercase tracking-wide ${
              critico
                ? 'bg-[#DC2626] text-white'
                : estado === 'ENTREGADO'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#FACC15] text-[#111827]'
            }`}
          >
            {limpiar(estado)}
          </span>
          {!resultado.demo ? (
            <button
              type="button"
              onClick={onCerrar}
              aria-label="Cerrar resultado de seguimiento"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          ) : null}
        </div>
      </div>

      {/* Barra de progreso */}
      <div className="px-5 sm:px-6 pt-5">
        <ol className="grid grid-cols-6 gap-1.5" aria-label="Progreso del envío">
          {ETAPAS_PROGRESO.map((e, i) => {
            const hecho = i <= idx;
            return (
              <li key={e.key} className="text-center">
                <div
                  className={`h-1.5 rounded-full ${
                    hecho ? (critico && i === idx ? 'bg-[#DC2626]' : 'bg-[#FACC15]') : 'bg-zinc-200 dark:bg-zinc-800'
                  }`}
                />
                <span
                  className={`block mt-1.5 text-[10px] sm:text-[11px] font-bold leading-tight ${
                    hecho ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-400'
                  }`}
                >
                  {e.label}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="px-5 sm:px-6 py-5 grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
        <div>
          <p className="text-zinc-500 text-xs">Destinatario</p>
          <p className="font-bold text-zinc-900 dark:text-white">{pedido.destinatario_nombre}</p>
        </div>
        <div>
          <p className="text-zinc-500 text-xs">Sede / sector</p>
          <p className="font-bold text-zinc-900 dark:text-white">
            {pedido.sede_destino} — {pedido.sector_entrega}
          </p>
        </div>
        <div>
          <p className="text-zinc-500 text-xs">Intentos de visita</p>
          <p className="font-bold tabular-nums text-zinc-900 dark:text-white">{intentos} / 2</p>
        </div>
        <div>
          <p className="text-zinc-500 text-xs">Cobro en entrega</p>
          <p className="font-bold tabular-nums text-zinc-900 dark:text-white">
            {Number(pedido.es_contraentrega) === 1
              ? `S/ ${Number(pedido.monto_producto_cobrar || 0).toFixed(2)}`
              : 'Sin cobro de producto'}
          </p>
        </div>
      </div>

      {/* Línea de tiempo */}
      <div className="px-5 sm:px-6 pb-6">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-zinc-500 mb-4 flex items-center gap-1.5">
          <Clock className="w-4 h-4 text-[#EAB308]" />
          Línea de tiempo cronológica
        </h4>
        {eventos.length === 0 ? (
          <p className="text-xs text-zinc-600 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-900 p-4 rounded-lg">
            Pedido registrado. Aún no tiene escaneos: aparecerá aquí apenas ingrese a almacén.
          </p>
        ) : (
          <ol className="relative border-l-2 border-zinc-200 dark:border-zinc-800 ml-2 space-y-5">
            {eventos.map((ev, i) => {
              const ultimo = i === eventos.length - 1;
              const esVisita = ev.tipo === 'visita';
              return (
                <li key={`${ev.fecha}-${i}`} className="pl-6 relative">
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[9px] top-0.5 w-4 h-4 rounded-full border-2 border-white dark:border-[#111827] ${
                      esVisita
                        ? 'bg-[#DC2626]'
                        : ev.tipo === 'entrega'
                          ? 'bg-emerald-500'
                          : ultimo
                            ? 'bg-[#FACC15]'
                            : 'bg-zinc-400'
                    }`}
                  />
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
                    <p className="text-sm font-extrabold text-zinc-900 dark:text-white">{ev.titulo}</p>
                    <p className="text-xs text-zinc-500 tabular-nums">
                      {fmtFecha(ev.fecha)} · {fmtHora(ev.fecha)}
                    </p>
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5 flex items-center gap-1">
                    <MapPin className="w-3 h-3 shrink-0" />
                    Sede {ev.sede}
                    {esVisita ? (
                      <span className="ml-2 text-[#DC2626] font-bold tabular-nums">
                        Intento {ev.intento} de 2
                      </span>
                    ) : null}
                  </p>
                  {ev.obs ? (
                    <p className="text-xs text-zinc-700 dark:text-zinc-300 mt-1 bg-zinc-50 dark:bg-zinc-900 rounded-md px-3 py-2">
                      {ev.obs}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Página                                                              */
/* ------------------------------------------------------------------ */
export default function PortalPublico() {
  const { darkMode, toggleDarkMode } = useTheme();
  const [searchParams] = useSearchParams();
  const location = useLocation();

  const [perfilActivo, setPerfilActivo] = useState('personas');
  const [codigo, setCodigo] = useState(searchParams.get('codigo') || '');
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState('');
  const [buscando, setBuscando] = useState(false);
  const resultadoRef = useRef(null);

  // Cotizador
  const [cotSede, setCotSede] = useState('JULIACA');
  const [cotSector, setCotSector] = useState(SEDES.JULIACA.sectores[0]);
  const [cotCod, setCotCod] = useState(false);
  const [cotMonto, setCotMonto] = useState('');
  const [cotPaga, setCotPaga] = useState('DESTINATARIO');

  // Solicitud de convenio
  const [solForm, setSolForm] = useState(SOL_INICIAL);
  const [solOk, setSolOk] = useState('');
  const [solError, setSolError] = useState('');
  const [solEnviando, setSolEnviando] = useState(false);

  // Libro de reclamaciones
  const [modalReclamo, setModalReclamo] = useState(false);
  const [reclamo, setReclamo] = useState({
    tipo: 'RECLAMO',
    nombre: '',
    documento: '',
    codigo: '',
    detalle: '',
  });

  const perfil = PERFILES[perfilActivo];

  const buscarCodigo = async (cod) => {
    const limpio = String(cod || '').trim();
    if (!limpio) return;
    setBuscando(true);
    setError('');
    setResultado(null);
    try {
      const { data } = await api.get(`/tracking/${encodeURIComponent(limpio)}`);
      setResultado(data);
    } catch (err) {
      setError(
        !err.response
          ? 'No pudimos conectar con el servidor. Intenta nuevamente en unos minutos.'
          : err.response?.data?.message || 'No se encontró ningún envío con ese código interno o externo.'
      );
    } finally {
      setBuscando(false);
    }
  };

  useEffect(() => {
    const initial = searchParams.get('codigo');
    if (initial) buscarCodigo(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!location.hash) return;
    const el = document.getElementById(location.hash.slice(1));
    if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  }, [location.hash]);

  useEffect(() => {
    if ((resultado || error) && resultadoRef.current) {
      resultadoRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [resultado, error]);

  const handleBuscar = (e) => {
    e.preventDefault();
    buscarCodigo(codigo);
  };

  const irA = (href) => {
    const el = document.getElementById(href.slice(1));
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSede = (sede) => {
    setCotSede(sede);
    setCotSector(SEDES[sede].sectores[0]);
  };

  const flete = SEDES[cotSede].flete;
  const montoProducto = cotCod ? Number(cotMonto) || 0 : 0;
  const totalDestinatario = (cotPaga === 'DESTINATARIO' ? flete : 0) + montoProducto;
  const totalRemitente = cotPaga === 'REMITENTE' ? flete : 0;

  const handleEnviarSolicitud = async (e) => {
    e.preventDefault();
    setSolError('');
    setSolOk('');
    setSolEnviando(true);
    try {
      const { data } = await api.post('/comercial/solicitudes', solForm);
      setSolOk(data.message || 'Solicitud enviada correctamente. Comercial te contactará pronto.');
      setSolForm(SOL_INICIAL);
    } catch (err) {
      setSolError(err.response?.data?.message || 'No se pudo enviar la solicitud. Intenta de nuevo.');
    } finally {
      setSolEnviando(false);
    }
  };

  const enviarReclamoWhatsApp = (e) => {
    e.preventDefault();
    const texto = [
      `*HOJA DE ${reclamo.tipo} — Libro de Reclamaciones*`,
      `Distribuidora & Servicios Delivery Dely Veloz S.A.C. (RUC 20606383291)`,
      `Nombre: ${reclamo.nombre}`,
      `Documento: ${reclamo.documento}`,
      reclamo.codigo ? `Código de envío: ${reclamo.codigo}` : null,
      `Detalle: ${reclamo.detalle}`,
      `Fecha: ${new Date().toLocaleString('es-PE')}`,
    ]
      .filter(Boolean)
      .join('\n');
    window.open(waLink(texto), '_blank', 'noopener,noreferrer');
    setModalReclamo(false);
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100">
      {/* ---------------- Header Negro Carbón estilo Olva + Jatsa ---------------- */}
      <header className="sticky top-0 z-40 bg-[#111827] text-white border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          <Link to="/" aria-label="Inicio Dely Veloz Express" className="shrink-0">
            <BrandLogo lightText />
          </Link>

          {/* Pestañas de perfil */}
          <nav
            aria-label="Perfil de cliente"
            className="order-3 xl:order-2 w-full xl:w-auto flex items-center justify-center sm:justify-start gap-1 border-t border-zinc-800 xl:border-t-0 pt-2.5 xl:pt-0 overflow-x-auto"
          >
            {Object.entries(PERFILES).map(([key, p]) => {
              const activo = perfilActivo === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => setPerfilActivo(key)}
                  className={`px-3.5 py-2 text-xs sm:text-sm font-bold whitespace-nowrap rounded-lg transition cursor-pointer ${
                    activo
                      ? 'bg-[#FACC15] text-[#111827]'
                      : 'text-zinc-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </nav>

          {/* Central + Modo Claro/Oscuro + Regístrate / Inicia sesión */}
          <div className="order-2 xl:order-3 flex items-center gap-2 sm:gap-3">
            <a
              href={waLink('Hola Central Dely Veloz Express, necesito asistencia.')}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden md:inline-flex items-center gap-2 bg-zinc-800/90 hover:bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-1.5 transition"
            >
              <span className="bg-[#FACC15] text-[#111827] text-[10px] font-black uppercase px-1.5 py-0.5 rounded">
                Central
              </span>
              <span className="text-xs font-bold text-white tabular-nums">{CENTRAL_VISIBLE}</span>
            </a>

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Activar modo claro' : 'Activar modo oscuro'}
              className="p-2 rounded-lg border border-zinc-700 text-zinc-300 hover:text-[#FACC15] hover:border-[#FACC15] transition cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4 text-[#FACC15]" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => irA(perfil.registroHref)}
              className="hidden sm:inline-flex items-center px-3.5 py-2 rounded-lg border border-zinc-600 hover:border-white text-xs font-bold text-white transition cursor-pointer"
            >
              Regístrate
            </button>

            <Link
              to={perfil.ctaTo}
              className="inline-flex items-center bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] px-4 py-2 rounded-lg text-xs font-extrabold transition"
            >
              Inicia sesión
            </Link>
          </div>
        </div>
      </header>

      {/* ---------------- Hero Fotográfico estilo Jatsa Cargo ---------------- */}
      <section id="tracking" className="relative bg-[#111827] scroll-mt-20">
        <div className="relative h-[460px] sm:h-[520px] overflow-hidden">
          <img
            src="/brand/hero-flota-1920x800.jpg"
            alt="Flota operativa de Dely Veloz Express en Juliaca, Puno"
            width={1920}
            height={800}
            fetchPriority="high"
            className="w-full h-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#111827]/90 via-[#111827]/70 to-[#111827]/40"
          />
          <div className="absolute inset-0 flex items-center">
            <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pb-14 sm:pb-16">
              <div className="max-w-2xl space-y-4">
                <p className="text-xs font-bold uppercase tracking-widest text-[#FACC15]">
                  {perfil.kicker}
                </p>
                <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-[1.08] text-balance">
                  {perfil.tituloAntes}{' '}
                  <span className="inline-block bg-[#FACC15] text-[#111827] px-2.5 py-0.5 rounded-md">
                    {perfil.tituloDestacado}
                  </span>{' '}
                  {perfil.tituloDespues}
                </h1>
                <p className="text-sm sm:text-base text-zinc-200 max-w-xl leading-relaxed">
                  {perfil.subtitulo}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Tarjeta blanca de Rastreo Dual superpuesta en la base del hero */}
        <div className="relative z-20 max-w-5xl mx-auto px-4 sm:px-6 -mt-20 sm:-mt-24">
          <div className="bg-white dark:bg-[#111827] rounded-2xl shadow-2xl border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6">
            <form onSubmit={handleBuscar} role="search" className="flex flex-col md:flex-row gap-3">
              <div className="flex-1">
                <label htmlFor="codigo-tracking" className="block text-xs font-extrabold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5">
                  Rastreo dual — Código interno DV o externo (TEMU / SHEIN)
                </label>
                <input
                  id="codigo-tracking"
                  name="codigo"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value)}
                  placeholder="Ej. DV-2026-482913 o TEMU-PO-77120938"
                  className="w-full px-4 py-3.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-900 dark:text-white placeholder-zinc-400 font-mono text-base tabular-nums focus:ring-2 focus:ring-[#FACC15] focus:border-[#EAB308] focus:outline-none"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={buscando}
                  className="w-full md:w-auto bg-[#DC2626] hover:bg-red-700 text-white font-extrabold px-8 py-3.5 rounded-xl transition disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  {buscando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  {buscando ? 'Consultando…' : 'Rastrear envío'}
                </button>
              </div>
            </form>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <span>Seguimiento en tiempo real para encomiendas locales y compras internacionales.</span>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setResultado(DEMO_TRACKING);
                }}
                className="font-bold text-zinc-800 dark:text-zinc-200 underline underline-offset-4 hover:text-[#DC2626] cursor-pointer"
              >
                Ver ejemplo de línea de tiempo
              </button>
            </div>
          </div>

          {/* Resultados del rastreo */}
          <div ref={resultadoRef} className="mt-5 space-y-4">
            {error ? (
              <div
                role="alert"
                className="bg-[#DC2626] text-white text-sm px-5 py-4 rounded-xl shadow-lg font-semibold flex items-start gap-2.5"
              >
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p>{error}</p>
                  <p className="text-xs font-normal opacity-90 mt-1">
                    Verifica que el código esté completo o comunícate con nuestra Central al{' '}
                    <span className="tabular-nums font-bold">{CENTRAL_VISIBLE}</span>.
                  </p>
                </div>
              </div>
            ) : null}
            {resultado ? <ResultadoTracking resultado={resultado} onCerrar={() => setResultado(null)} /> : null}
          </div>
        </div>
      </section>

      {/* ---------------- Nuestros Servicios (tarjetas fotográficas estilo Jatsa) ---------------- */}
      <section id="servicios" className="max-w-7xl mx-auto px-4 sm:px-6 pt-20 pb-16 scroll-mt-20">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-extrabold uppercase tracking-widest text-[#DC2626]">Nuestros Servicios</p>
          <h2 className="text-2xl sm:text-4xl font-black tracking-tight mt-1 text-zinc-900 dark:text-white text-balance">
            Soluciones logísticas diseñadas para cada envío
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {SERVICIOS.map((s) => (
            <article
              key={s.titulo}
              className="group bg-white dark:bg-[#111827] rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 shadow-sm hover:shadow-xl transition-shadow"
            >
              <div className="aspect-[3/4] overflow-hidden bg-zinc-100 dark:bg-zinc-900">
                <img
                  src={s.imagen}
                  alt={s.alt}
                  width={600}
                  height={800}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="p-5 bg-white dark:bg-[#111827] border-l-4 border-[#FACC15]">
                <h3 className="text-lg font-black text-zinc-900 dark:text-white">{s.titulo}</h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1.5 leading-relaxed">{s.texto}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ---------------- Nuestras Sedes y Cotizador ---------------- */}
      <section id="cobertura" className="bg-zinc-50 dark:bg-zinc-950/60 border-y border-zinc-200 dark:border-zinc-800/80 py-20 scroll-mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-extrabold uppercase tracking-widest text-[#DC2626]">
              Nuestras Sedes y Cotizador
            </p>
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight mt-1 text-zinc-900 dark:text-white text-balance">
              Presencia directa en Juliaca, Azángaro y Lampa
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-2">
              Selecciona una sede para revisar sus sectores de reparto o calcula tu tarifa referencial al instante.
            </p>
          </div>

          {/* 3 Tarjetas fotográficas de sedes */}
          <div className="grid md:grid-cols-3 gap-6 mb-12">
            {Object.entries(SEDES).map(([key, s]) => {
              const seleccionada = cotSede === key;
              return (
                <article
                  key={key}
                  className={`bg-white dark:bg-[#111827] rounded-2xl overflow-hidden border transition ${
                    seleccionada
                      ? 'border-[#EAB308] ring-2 ring-[#FACC15]/60 shadow-lg'
                      : 'border-zinc-200 dark:border-zinc-800'
                  }`}
                >
                  <div className="aspect-[8/5] overflow-hidden bg-zinc-200 dark:bg-zinc-900">
                    <img
                      src={s.imagen}
                      alt={s.alt}
                      width={800}
                      height={500}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-5">
                    <div className="flex items-baseline justify-between gap-2">
                      <div>
                        <h3 className="text-xl font-black text-zinc-900 dark:text-white">{s.nombre}</h3>
                        <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">{s.subtitulo}</p>
                      </div>
                      <span className="text-base font-black tabular-nums text-[#111827] bg-[#FACC15] px-2.5 py-1 rounded-md">
                        S/ {s.flete.toFixed(2)}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-3">{s.direccion}</p>
                    <ul className="mt-3 pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-1 text-xs text-zinc-700 dark:text-zinc-300">
                      {s.sectores.map((sec) => (
                        <li key={sec} className="font-medium">
                          · {sec}
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={() => handleSede(key)}
                      className={`mt-4 w-full py-2 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                        seleccionada
                          ? 'bg-[#111827] text-[#FACC15]'
                          : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-[#FACC15] hover:text-[#111827]'
                      }`}
                    >
                      {seleccionada ? 'Sede seleccionada en cotizador' : 'Cotizar en esta sede'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Cotizador instantáneo */}
          <div id="cotizador" className="grid lg:grid-cols-5 gap-6 scroll-mt-24">
            <div className="lg:col-span-3 bg-white dark:bg-[#111827] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-5">
              <div>
                <h3 className="text-lg font-black text-zinc-900 dark:text-white">Cotizador instantáneo</h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Tarifa referencial de reparto urbano. El flete definitivo lo confirma la agencia al registrar el envío.
                </p>
              </div>

              <div>
                <span className={labelCls}>Sede de destino</span>
                <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Sede de destino">
                  {Object.entries(SEDES).map(([key, s]) => (
                    <button
                      key={key}
                      type="button"
                      role="radio"
                      aria-checked={cotSede === key}
                      onClick={() => handleSede(key)}
                      className={`py-2.5 px-3 rounded-xl border-2 text-sm font-extrabold cursor-pointer transition ${
                        cotSede === key
                          ? 'border-[#111827] bg-[#FACC15] text-[#111827]'
                          : 'border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:border-[#EAB308]'
                      }`}
                    >
                      {s.nombre}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="cot-sector" className={labelCls}>
                  Sector de entrega
                </label>
                <select
                  id="cot-sector"
                  value={cotSector}
                  onChange={(e) => setCotSector(e.target.value)}
                  className={fieldCls}
                >
                  {SEDES[cotSede].sectores.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="cot-paga" className={labelCls}>
                    ¿Quién paga el flete?
                  </label>
                  <select id="cot-paga" value={cotPaga} onChange={(e) => setCotPaga(e.target.value)} className={fieldCls}>
                    <option value="DESTINATARIO">Destinatario (al recibir)</option>
                    <option value="REMITENTE">Remitente (al enviar)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="cot-monto" className={labelCls}>
                    Cobro contraentrega (S/)
                  </label>
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={cotCod}
                      onChange={(e) => setCotCod(e.target.checked)}
                      aria-label="Incluir cobro de producto contraentrega"
                      className="w-4 h-4 accent-[#DC2626] shrink-0"
                    />
                    <input
                      id="cot-monto"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.50"
                      disabled={!cotCod}
                      value={cotMonto}
                      onChange={(e) => setCotMonto(e.target.value)}
                      placeholder="0.00"
                      className={`${fieldCls} tabular-nums disabled:opacity-40`}
                    />
                  </div>
                </div>
              </div>
            </div>

            <aside className="lg:col-span-2 bg-[#111827] text-white rounded-2xl p-6 flex flex-col justify-between border-t-4 border-[#FACC15]">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-widest text-[#FACC15]">Tarifa referencial</p>
                <p className="text-5xl font-black tabular-nums mt-2">S/ {flete.toFixed(2)}</p>
                <p className="text-xs text-zinc-400 mt-1">
                  {SEDES[cotSede].nombre} · {cotSector}
                </p>
              </div>
              <dl className="mt-6 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-zinc-400">Paga el remitente</dt>
                  <dd className="font-bold tabular-nums">S/ {totalRemitente.toFixed(2)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-zinc-400">Producto contraentrega</dt>
                  <dd className="font-bold tabular-nums">S/ {montoProducto.toFixed(2)}</dd>
                </div>
                <div className="flex justify-between border-t border-zinc-700 pt-2.5 text-base">
                  <dt className="font-bold">Total al recibir</dt>
                  <dd className="font-black text-[#FACC15] tabular-nums">S/ {totalDestinatario.toFixed(2)}</dd>
                </div>
              </dl>
              <a
                href={waLink(`Hola Central Dely Veloz, deseo coordinar un envío a ${SEDES[cotSede].nombre} (${cotSector}).`)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 flex items-center justify-center gap-2 bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] font-extrabold py-3 rounded-xl transition text-sm"
              >
                <PhoneCall className="w-4 h-4" />
                Coordinar por Central
              </a>
            </aside>
          </div>
        </div>
      </section>

      {/* ---------------- Quiénes Somos ---------------- */}
      <section id="nosotros" className="max-w-7xl mx-auto px-4 sm:px-6 py-20 scroll-mt-20">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6">
            <div className="rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-800 shadow-lg aspect-[4/3] bg-zinc-100 dark:bg-zinc-900">
              <img
                src="/brand/quienes-somos-800x600.jpg"
                alt="Equipo operativo de Dely Veloz Express en sede central San Miguel, Juliaca"
                width={800}
                height={600}
                loading="lazy"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-extrabold uppercase tracking-widest text-[#DC2626]">Quiénes Somos</p>
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-zinc-900 dark:text-white text-balance">
              Operación logística propia en el altiplano puneño
            </h2>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-300 leading-relaxed">
              Somos <strong className="text-zinc-900 dark:text-white">Distribuidora &amp; Servicios Delivery Dely Veloz S.A.C.</strong>{' '}
              (RUC <span className="font-mono tabular-nums font-bold text-zinc-900 dark:text-white">20606383291</span>),
              empresa dedicada a la paquetería, última milla y custodia de inventario con sede principal en{' '}
              <strong className="text-zinc-900 dark:text-white">Pj. Militar 720, San Miguel – Juliaca</strong>.
            </p>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Conectamos envíos locales e interprovinciales procedentes de Lima, Arequipa y Cusco hacia nuestros cuatro
              sectores de reparto en Juliaca y nuestras sedes operativas de Azángaro y Lampa, respaldados por escaneo en
              cada etapa, llamada previa obligatoria y evidencia fotográfica geolocalizada.
            </p>
            <dl className="grid grid-cols-3 gap-4 pt-4 border-t border-zinc-200 dark:border-zinc-800">
              <div>
                <dt className="text-xs text-zinc-500">Sedes activas</dt>
                <dd className="text-2xl font-black tabular-nums text-zinc-900 dark:text-white">3</dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500">Sectores Juliaca</dt>
                <dd className="text-2xl font-black tabular-nums text-zinc-900 dark:text-white">4</dd>
              </div>
              <div>
                <dt className="text-xs text-zinc-500">Visitas por envío</dt>
                <dd className="text-2xl font-black tabular-nums text-zinc-900 dark:text-white">Hasta 2</dd>
              </div>
            </dl>
          </div>
        </div>
      </section>

      {/* ---------------- Registro de Persona & Solicitud de Convenio sobre fondo fotográfico ---------------- */}
      <section className="relative py-20 overflow-hidden">
        <img
          src="/brand/convenio-bg-1920x700.jpg"
          alt="Emprendedores preparando pedidos para despacho con Dely Veloz Express"
          width={1920}
          height={700}
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-[#111827]/85" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-2 gap-8 items-start">
          {/* Bloque Registro de Persona */}
          <div
            id="registro"
            className="bg-white dark:bg-[#111827] text-zinc-900 dark:text-zinc-100 rounded-2xl p-6 sm:p-8 shadow-2xl border-t-4 border-[#FACC15] scroll-mt-24"
          >
            <p className="text-xs font-extrabold uppercase tracking-widest text-[#DC2626]">Personas</p>
            <h2 className="text-2xl font-black mt-1">Crea tu cuenta personal</h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 mb-5">
              Regístrate con DNI (autocompletado RENIEC), Carnet de Extranjería o Pasaporte y tu correo electrónico.
            </p>
            <RegistroPersonaForm />
            <p className="mt-5 pt-4 border-t border-zinc-100 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-400">
              ¿Ya tienes una cuenta personal?{' '}
              <Link to="/login?perfil=persona" className="font-extrabold text-[#DC2626] hover:underline">
                Inicia sesión aquí
              </Link>
            </p>
          </div>

          {/* Bloque Solicitud de Convenio / Contacto */}
          <div
            id="convenio"
            className="bg-white dark:bg-[#111827] text-zinc-900 dark:text-zinc-100 rounded-2xl p-6 sm:p-8 shadow-2xl border-t-4 border-[#DC2626] scroll-mt-24"
          >
            <p className="text-xs font-extrabold uppercase tracking-widest text-[#DC2626]">
              Emprendedores y Corporativo
            </p>
            <h2 className="text-2xl font-black mt-1">Solicita tu convenio comercial</h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 mb-5">
              Activa tu portal exclusivo con tarifa preferencial, carga masiva y liquidación por periodos. El RUC es
              opcional para emprendedores.
            </p>

            <form onSubmit={handleEnviarSolicitud} className="space-y-3">
              {solOk ? (
                <div role="status" className="p-3 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold">
                  {solOk}
                </div>
              ) : null}
              {solError ? (
                <div role="alert" className="p-3 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs font-semibold">
                  {solError}
                </div>
              ) : null}

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sol-ruc" className={labelCls}>
                    RUC (opcional, 11 dígitos)
                  </label>
                  <input
                    id="sol-ruc"
                    name="ruc"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={11}
                    value={solForm.ruc}
                    onChange={(e) => setSolForm({ ...solForm, ruc: e.target.value.replace(/\D/g, '') })}
                    placeholder="20606383291"
                    className={`${fieldCls} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label htmlFor="sol-marca" className={labelCls}>
                    Nombre comercial / marca *
                  </label>
                  <input
                    id="sol-marca"
                    name="nombre_comercial"
                    required
                    value={solForm.nombre_comercial}
                    onChange={(e) => setSolForm({ ...solForm, nombre_comercial: e.target.value })}
                    placeholder="Ej. Tienda Altiplano"
                    className={fieldCls}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="sol-razon" className={labelCls}>
                  Razón social o titular *
                </label>
                <input
                  id="sol-razon"
                  name="razon_social"
                  required
                  value={solForm.razon_social}
                  onChange={(e) => setSolForm({ ...solForm, razon_social: e.target.value })}
                  className={fieldCls}
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sol-contacto" className={labelCls}>
                    Persona de contacto *
                  </label>
                  <input
                    id="sol-contacto"
                    name="contacto_nombre"
                    autoComplete="name"
                    required
                    value={solForm.contacto_nombre}
                    onChange={(e) => setSolForm({ ...solForm, contacto_nombre: e.target.value })}
                    className={fieldCls}
                  />
                </div>
                <div>
                  <label htmlFor="sol-tel" className={labelCls}>
                    Teléfono / WhatsApp *
                  </label>
                  <input
                    id="sol-tel"
                    name="telefono"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    required
                    value={solForm.telefono}
                    onChange={(e) => setSolForm({ ...solForm, telefono: e.target.value.replace(/[^\d+]/g, '') })}
                    className={`${fieldCls} tabular-nums`}
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sol-mail" className={labelCls}>
                    Correo electrónico *
                  </label>
                  <input
                    id="sol-mail"
                    name="email"
                    type="email"
                    autoComplete="email"
                    spellCheck={false}
                    required
                    value={solForm.email}
                    onChange={(e) => setSolForm({ ...solForm, email: e.target.value })}
                    className={fieldCls}
                  />
                </div>
                <div>
                  <label htmlFor="sol-vol" className={labelCls}>
                    Volumen mensual estimado
                  </label>
                  <select
                    id="sol-vol"
                    value={solForm.volumen_estimado}
                    onChange={(e) => setSolForm({ ...solForm, volumen_estimado: e.target.value })}
                    className={fieldCls}
                  >
                    <option>Menos de 50 envíos/mes</option>
                    <option>50 - 200 envíos/mes</option>
                    <option>200 - 1,000 envíos/mes</option>
                    <option>Más de 1,000 envíos/mes</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="sol-obs" className={labelCls}>
                  ¿Qué distribuyes o envías? (opcional)
                </label>
                <textarea
                  id="sol-obs"
                  name="observacion"
                  rows={2}
                  value={solForm.observacion}
                  onChange={(e) => setSolForm({ ...solForm, observacion: e.target.value })}
                  className={fieldCls}
                />
              </div>

              <button
                type="submit"
                disabled={solEnviando}
                className="w-full bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 text-[#111827] font-extrabold py-3 rounded-lg flex items-center justify-center gap-2 transition cursor-pointer"
              >
                {solEnviando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {solEnviando ? 'Enviando solicitud…' : 'Enviar solicitud de convenio'}
              </button>
            </form>

            <p className="mt-5 pt-4 border-t border-zinc-100 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-400">
              ¿Tu marca ya tiene convenio activo?{' '}
              <Link to="/login?perfil=convenio" className="font-extrabold text-[#DC2626] hover:underline">
                Ingresar al Portal de Convenios
              </Link>
            </p>
          </div>
        </div>
      </section>

      {/* ---------------- Footer Corporativo Negro Carbón ---------------- */}
      <footer className="bg-[#111827] text-zinc-300 border-t-4 border-[#FACC15]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-8 text-xs">
          <div className="space-y-3">
            <BrandLogo lightText />
            <p className="leading-relaxed text-zinc-400">
              Distribuidora &amp; Servicios Delivery Dely Veloz S.A.C.
              <br />
              RUC <span className="tabular-nums font-bold text-white">20606383291</span>
              <br />
              Pj. Militar 720, San Miguel, Juliaca — Puno, Perú.
            </p>
          </div>

          <div className="space-y-2">
            <p className="font-extrabold text-white uppercase tracking-wider text-[11px] mb-3">Enlaces rápidos</p>
            {[
              ['Rastrear envío', '#tracking'],
              ['Nuestros servicios', '#servicios'],
              ['Sedes y cotizador', '#cobertura'],
              ['Quiénes somos', '#nosotros'],
              ['Crear cuenta personal', '#registro'],
              ['Solicitar convenio', '#convenio'],
            ].map(([t, h]) => (
              <button key={h} type="button" onClick={() => irA(h)} className="block hover:text-[#FACC15] transition cursor-pointer">
                {t}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            <p className="font-extrabold text-white uppercase tracking-wider text-[11px]">Central de Atención</p>
            <a
              href={waLink('Hola Central Dely Veloz Express, necesito información.')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] font-extrabold px-4 py-2.5 rounded-lg transition"
            >
              <PhoneCall className="w-4 h-4" />
              <span className="tabular-nums">{CENTRAL_VISIBLE}</span>
            </a>
            <p className="text-zinc-400 leading-relaxed">
              Atención comercial y seguimiento de envíos en Juliaca, Azángaro y Lampa.
            </p>
          </div>

          <div className="space-y-3">
            <p className="font-extrabold text-white uppercase tracking-wider text-[11px]">Transparencia y Redes</p>
            <button
              type="button"
              onClick={() => setModalReclamo(true)}
              className="inline-flex items-center gap-2 border border-zinc-600 hover:border-[#FACC15] hover:text-[#FACC15] px-4 py-2.5 rounded-lg font-bold transition cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              Libro de Reclamaciones
            </button>
            <div className="flex items-center gap-4 pt-1 text-zinc-400 font-semibold">
              <a
                href={waLink('Hola Dely Veloz Express')}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#FACC15] transition"
              >
                WhatsApp
              </a>
              <a
                href="https://www.facebook.com"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#FACC15] transition"
              >
                Facebook
              </a>
              <a
                href="https://www.instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#FACC15] transition"
              >
                Instagram
              </a>
            </div>
          </div>
        </div>

        <div className="border-t border-zinc-800 py-4 text-center text-[11px] text-zinc-500">
          © {CURRENT_YEAR} Distribuidora &amp; Servicios Delivery Dely Veloz S.A.C. · RUC{' '}
          <span className="tabular-nums">20606383291</span> · Todos los derechos reservados.
        </div>
      </footer>

      {/* ---------------- Modal Libro de Reclamaciones ---------------- */}
      {modalReclamo ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reclamo-titulo"
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overscroll-contain"
        >
          <form
            onSubmit={enviarReclamoWhatsApp}
            className="bg-white dark:bg-[#111827] rounded-2xl max-w-lg w-full border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 bg-[#111827] text-white flex items-center justify-between border-b border-zinc-800">
              <div>
                <h3 id="reclamo-titulo" className="font-bold text-sm text-[#FACC15]">
                  Libro de Reclamaciones
                </h3>
                <p className="text-[11px] text-zinc-400 tabular-nums">Dely Veloz S.A.C. · RUC 20606383291</p>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setModalReclamo(false)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                {['RECLAMO', 'QUEJA'].map((t) => (
                  <label
                    key={t}
                    className={`flex items-center justify-center gap-2 py-2 rounded-lg border-2 font-extrabold cursor-pointer ${
                      reclamo.tipo === t ? 'border-[#111827] bg-[#FACC15] text-[#111827]' : 'border-zinc-200 dark:border-zinc-700'
                    }`}
                  >
                    <input
                      type="radio"
                      name="tipo-reclamo"
                      className="sr-only"
                      checked={reclamo.tipo === t}
                      onChange={() => setReclamo({ ...reclamo, tipo: t })}
                    />
                    {t === 'RECLAMO' ? 'Reclamo (servicio)' : 'Queja (atención)'}
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="rc-nombre" className={labelCls}>
                    Nombre completo *
                  </label>
                  <input
                    id="rc-nombre"
                    required
                    autoComplete="name"
                    value={reclamo.nombre}
                    onChange={(e) => setReclamo({ ...reclamo, nombre: e.target.value })}
                    className={fieldCls}
                  />
                </div>
                <div>
                  <label htmlFor="rc-doc" className={labelCls}>
                    DNI / CE / RUC *
                  </label>
                  <input
                    id="rc-doc"
                    required
                    autoComplete="off"
                    value={reclamo.documento}
                    onChange={(e) => setReclamo({ ...reclamo, documento: e.target.value })}
                    className={`${fieldCls} font-mono tabular-nums`}
                  />
                </div>
              </div>
              <div>
                <label htmlFor="rc-cod" className={labelCls}>
                  Código del envío (opcional)
                </label>
                <input
                  id="rc-cod"
                  autoComplete="off"
                  value={reclamo.codigo}
                  onChange={(e) => setReclamo({ ...reclamo, codigo: e.target.value })}
                  placeholder="DV-2026-…"
                  className={`${fieldCls} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="rc-detalle" className={labelCls}>
                  Detalle *
                </label>
                <textarea
                  id="rc-detalle"
                  rows={3}
                  required
                  value={reclamo.detalle}
                  onChange={(e) => setReclamo({ ...reclamo, detalle: e.target.value })}
                  className={fieldCls}
                />
              </div>
              <button
                type="submit"
                className="w-full bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] font-extrabold py-2.5 rounded-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                Enviar por Central WhatsApp
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
