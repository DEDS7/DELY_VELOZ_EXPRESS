import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Navigation, Radio } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const SEDE_CENTROS = {
  TODAS: { coords: [-15.22, -70.18], zoom: 9, label: 'Cobertura Puno (Todas las Sedes)' },
  JULIACA: { coords: [-15.4906, -70.1353], zoom: 13, label: 'Juliaca / San Miguel (Sede Principal)' },
  AZANGARO: { coords: [-14.9089, -70.1964], zoom: 14, label: 'Sede Azángaro' },
  LAMPA: { coords: [-15.3636, -70.3658], zoom: 14, label: 'Sede Lampa' },
};

const SEDES_HUBS = [
  { key: 'JULIACA', nombre: 'Sede Juliaca (San Miguel)', coords: [-15.4906, -70.1353] },
  { key: 'AZANGARO', nombre: 'Sede Azángaro', coords: [-14.9089, -70.1964] },
  { key: 'LAMPA', nombre: 'Sede Lampa', coords: [-15.3636, -70.3658] },
];

function formatHora(valor) {
  if (!valor) return 'Actualizado ahora';
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return String(valor);
  return d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function crearIconoMotorizado(m, seleccionado) {
  const nombreCorto = String(m.nombre_completo || 'Motorizado').split(' ').slice(0, 2).join(' ');
  const ringColor = seleccionado ? '#DC2626' : '#FACC15';
  const coreBg = seleccionado ? '#DC2626' : '#111827';
  const coreBorder = seleccionado ? '#FFFFFF' : '#FACC15';

  return L.divIcon({
    className: 'dv-gps-marker',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `
      <div style="position:relative;width:28px;height:28px;display:flex;align-items:center;justify-content:center;">
        <span style="position:absolute;inset:0;border-radius:9999px;background:${ringColor};opacity:0.45;animation:dvPing 1.8s cubic-bezier(0,0,0.2,1) infinite;"></span>
        <span style="position:relative;width:14px;height:14px;border-radius:9999px;background:${coreBg};border:2.5px solid ${coreBorder};box-shadow:0 2px 6px rgba(0,0,0,0.45);"></span>
        <span style="position:absolute;top:28px;left:50%;transform:translateX(-50%);white-space:nowrap;background:#111827;color:#FACC15;font-size:10px;font-weight:800;padding:2px 6px;border-radius:4px;box-shadow:0 2px 6px rgba(0,0,0,0.3);font-variant-numeric:tabular-nums;">
          ${nombreCorto} (${m.pendientes || 0})
        </span>
      </div>
    `,
  });
}

function crearIconoSede(nombre) {
  return L.divIcon({
    className: 'dv-sede-marker',
    iconSize: [14, 14],
    iconAnchor: [7, 7],
    html: `
      <div title="${nombre}" style="width:12px;height:12px;border-radius:3px;background:#111827;border:2px solid #FFFFFF;box-shadow:0 1px 4px rgba(0,0,0,0.4);"></div>
    `,
  });
}

export default function MapaFlotaGPS({ flota = [], sedeActiva = 'TODAS', ultimaActualizacion }) {
  const { darkMode } = useTheme();
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const tileLayerRef = useRef(null);
  const markersRef = useRef(new Map());
  const hubMarkersRef = useRef([]);

  const [seleccionadoId, setSeleccionadoId] = useState(null);
  const [tileError, setTileError] = useState(false);

  const flotaConGps = useMemo(
    () =>
      flota.filter(
        (m) =>
          m.ultima_latitud !== null &&
          m.ultima_latitud !== undefined &&
          m.ultima_longitud !== null &&
          m.ultima_longitud !== undefined &&
          !Number.isNaN(Number(m.ultima_latitud)) &&
          !Number.isNaN(Number(m.ultima_longitud))
      ),
    [flota]
  );

  const motorizadoSeleccionado = useMemo(
    () => flota.find((m) => m.id_motorizado === seleccionadoId) || null,
    [flota, seleccionadoId]
  );

  // Inicializa el mapa Leaflet una sola vez
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const centro = SEDE_CENTROS[sedeActiva] || SEDE_CENTROS.TODAS;
    const map = L.map(mapContainerRef.current, {
      center: centro.coords,
      zoom: centro.zoom,
      zoomControl: true,
      attributionControl: true,
    });

    const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    });
    tiles.on('tileerror', () => setTileError(true));
    tiles.on('tileload', () => setTileError(false));
    tiles.addTo(map);

    // Marcadores fijos de referencia de sedes
    hubMarkersRef.current = SEDES_HUBS.map((hub) =>
      L.marker(hub.coords, { icon: crearIconoSede(hub.nombre), interactive: true })
        .bindTooltip(hub.nombre, { direction: 'top', offset: [0, -6] })
        .addTo(map)
    );

    mapInstanceRef.current = map;
    tileLayerRef.current = tiles;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  // Re-centrar al cambiar de sede
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const centro = SEDE_CENTROS[sedeActiva] || SEDE_CENTROS.TODAS;
    map.flyTo(centro.coords, centro.zoom, { duration: 0.7 });
  }, [sedeActiva]);

  // Sincronizar marcadores de motorizados con interpolación suave de movimiento
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const activosIds = new Set(flotaConGps.map((m) => m.id_motorizado));

    // Eliminar marcadores que ya no están activos
    markersRef.current.forEach((entry, id) => {
      if (!activosIds.has(id)) {
        map.removeLayer(entry.marker);
        markersRef.current.delete(id);
      }
    });

    flotaConGps.forEach((m) => {
      const targetLat = Number(m.ultima_latitud);
      const targetLng = Number(m.ultima_longitud);
      const esSel = m.id_motorizado === seleccionadoId;
      const tooltipHtml = `
        <div style="font-size:11px;line-height:1.35;">
          <strong>${m.nombre_completo}</strong><br/>
          Sede: <strong>${m.sede || 'JULIACA'}</strong> · Pedidos: <strong>${m.pendientes || 0}</strong><br/>
          Actualizado: ${formatHora(ultimaActualizacion || m.actualizado_en)}
        </div>
      `;

      const existing = markersRef.current.get(m.id_motorizado);
      if (!existing) {
        const marker = L.marker([targetLat, targetLng], {
          icon: crearIconoMotorizado(m, esSel),
          zIndexOffset: esSel ? 500 : 100,
        })
          .bindTooltip(tooltipHtml, { direction: 'top', offset: [0, -14] })
          .on('click', () => {
            setSeleccionadoId(m.id_motorizado);
            map.flyTo([targetLat, targetLng], Math.max(map.getZoom(), 15), { duration: 0.6 });
          })
          .addTo(map);

        markersRef.current.set(m.id_motorizado, { marker, lat: targetLat, lng: targetLng });
      } else {
        existing.marker.setIcon(crearIconoMotorizado(m, esSel));
        existing.marker.setZIndexOffset(esSel ? 500 : 100);
        existing.marker.setTooltipContent(tooltipHtml);

        const startLat = existing.lat;
        const startLng = existing.lng;
        if (Math.abs(startLat - targetLat) > 0.00001 || Math.abs(startLng - targetLng) > 0.00001) {
          const duration = 700;
          const startTime = performance.now();
          const animate = (now) => {
            const t = Math.min(1, (now - startTime) / duration);
            const ease = 1 - Math.pow(1 - t, 3);
            const curLat = startLat + (targetLat - startLat) * ease;
            const curLng = startLng + (targetLng - startLng) * ease;
            existing.marker.setLatLng([curLat, curLng]);
            if (t < 1) {
              requestAnimationFrame(animate);
            } else {
              existing.lat = targetLat;
              existing.lng = targetLng;
            }
          };
          requestAnimationFrame(animate);
        }
      }
    });
  }, [flotaConGps, seleccionadoId, ultimaActualizacion]);

  const enfocarMotorizado = (m) => {
    setSeleccionadoId(m.id_motorizado);
    const map = mapInstanceRef.current;
    if (map && m.ultima_latitud && m.ultima_longitud) {
      map.flyTo([Number(m.ultima_latitud), Number(m.ultima_longitud)], 15, { duration: 0.6 });
      const entry = markersRef.current.get(m.id_motorizado);
      if (entry) entry.marker.openTooltip();
    }
  };

  return (
    <div className="space-y-4">
      <style>{`
        @keyframes dvPing {
          0% { transform: scale(0.9); opacity: 0.75; }
          75%, 100% { transform: scale(2.1); opacity: 0; }
        }
      `}</style>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Mapa siempre visible */}
        <div className="lg:col-span-8 flex flex-col gap-3">
          <div className="relative h-[360px] sm:h-[420px] rounded-xl overflow-hidden border border-[#E2E8F0] dark:border-zinc-800 bg-[#F1F5F9] dark:bg-zinc-900">
            {/* Respaldo visual de grilla si no cargan tiles externos */}
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none opacity-40"
              style={{
                backgroundImage: darkMode
                  ? 'radial-gradient(#3f3f46 1px, transparent 1px)'
                  : 'radial-gradient(#cbd5e1 1px, transparent 1px)',
                backgroundSize: '20px 20px',
              }}
            />

            <div
              ref={mapContainerRef}
              className={`w-full h-full z-10 ${darkMode ? 'brightness-90 contrast-110' : ''}`}
            />

            {/* Indicador superior sobre el mapa */}
            <div className="absolute top-3 right-3 z-[400] flex items-center gap-2 bg-[#111827]/90 text-white px-3 py-1.5 rounded-lg text-[11px] font-bold shadow-md">
              <span className="w-2 h-2 rounded-full bg-[#FACC15] animate-pulse" />
              <span className="tabular-nums">
                {flotaConGps.length} con GPS activo · {formatHora(ultimaActualizacion)}
              </span>
            </div>

            {tileError ? (
              <div className="absolute bottom-3 left-3 z-[400] bg-white/95 dark:bg-[#111827]/95 border border-[#E2E8F0] dark:border-zinc-700 px-3 py-1.5 rounded-lg text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                Mapa base sin conexión externa — mostrando coordenadas sobre grilla de respaldo.
              </div>
            ) : null}
          </div>

          {/* Resumen rápido del motorizado seleccionado sin ocultar el mapa */}
          {motorizadoSeleccionado ? (
            <div className="bg-[#F8FAFC] dark:bg-zinc-900/70 border border-[#E2E8F0] dark:border-zinc-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full bg-[#DC2626] ring-4 ring-[#DC2626]/20 shrink-0" />
                <div>
                  <p className="font-black text-sm text-zinc-900 dark:text-white">
                    {motorizadoSeleccionado.nombre_completo}
                  </p>
                  <p className="text-zinc-500 tabular-nums">
                    Sede: <strong>{motorizadoSeleccionado.sede || 'JULIACA'}</strong> · Pedidos activos:{' '}
                    <strong>{motorizadoSeleccionado.pendientes}</strong> · Hora:{' '}
                    <strong>{formatHora(ultimaActualizacion || motorizadoSeleccionado.actualizado_en)}</strong>
                  </p>
                </div>
              </div>
              {motorizadoSeleccionado.ultima_latitud && motorizadoSeleccionado.ultima_longitud ? (
                <span className="font-mono text-[11px] tabular-nums bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-zinc-700 px-2.5 py-1 rounded-md">
                  {Number(motorizadoSeleccionado.ultima_latitud).toFixed(5)},{' '}
                  {Number(motorizadoSeleccionado.ultima_longitud).toFixed(5)}
                </span>
              ) : (
                <span className="text-zinc-400 font-semibold">Sin coordenada GPS registrada aún</span>
              )}
            </div>
          ) : null}
        </div>

        {/* Lista lateral de motorizados */}
        <div className="lg:col-span-4 flex flex-col gap-3">
          <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-zinc-500 px-1">
            <span className="flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-[#DC2626]" />
              Unidades en Ruta ({flota.length})
            </span>
            <span className="tabular-nums text-[11px]">{SEDE_CENTROS[sedeActiva]?.label || sedeActiva}</span>
          </div>

          <div className="flex-1 max-h-[380px] overflow-y-auto space-y-2.5 pr-1">
            {flota.length === 0 ? (
              <div className="p-6 text-center text-xs text-zinc-500 bg-[#F8FAFC] dark:bg-zinc-900/50 rounded-xl border border-dashed border-[#E2E8F0] dark:border-zinc-800">
                No hay motorizados con ruta activa en {sedeActiva}. El mapa permanece listo para recibir señales GPS.
              </div>
            ) : (
              flota.map((m) => {
                const tieneGps = Boolean(m.ultima_latitud && m.ultima_longitud);
                const activo = seleccionadoId === m.id_motorizado;
                return (
                  <button
                    key={m.id_motorizado}
                    type="button"
                    onClick={() => enfocarMotorizado(m)}
                    className={`w-full text-left p-3.5 rounded-xl border transition cursor-pointer flex items-center justify-between gap-3 ${
                      activo
                        ? 'border-[#111827] bg-[#FACC15]/20 dark:border-[#FACC15] dark:bg-[#FACC15]/10'
                        : 'border-[#E2E8F0] dark:border-zinc-800 bg-[#F8FAFC] dark:bg-zinc-900/40 hover:border-[#EAB308]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-sm truncate text-zinc-900 dark:text-white">{m.nombre_completo}</p>
                      <p className="text-xs text-zinc-500 tabular-nums mt-0.5">
                        {m.sede || 'JULIACA'} · Activos: <strong className="text-zinc-800 dark:text-zinc-200">{m.pendientes}</strong>
                      </p>
                    </div>
                    <span
                      className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${
                        tieneGps
                          ? 'bg-[#111827] text-[#FACC15]'
                          : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500'
                      }`}
                    >
                      {tieneGps ? <Navigation className="w-3 h-3" /> : <MapPin className="w-3 h-3" />}
                      {tieneGps ? 'Ubicar' : 'Sin GPS'}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
