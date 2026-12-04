import { useState } from 'react';
import * as XLSX from 'xlsx';
import { Upload, FileSpreadsheet, AlertCircle, CheckCircle2, X, Download } from 'lucide-react';
import api from '../api/axios';

const SEDES_VALIDAS = ['JULIACA', 'AZANGARO', 'LAMPA'];

export default function CargaMasivaModal({ open, onClose, idConvenio, onSuccess }) {
  const [filas, setFilas] = useState([]);
  const [guardando, setGuardando] = useState(false);
  const [resultado, setResultado] = useState(null);

  if (!open) return null;

  const descargarPlantilla = () => {
    const ejemplo = [
      {
        codigo_externo: 'TEMU-9918273',
        destinatario_nombre: 'Juan Pérez Quispe',
        destinatario_dni: '45123456',
        destinatario_telefono: '951223344',
        sede_destino: 'JULIACA',
        sector_entrega: 'URBANO CENTRAL',
        direccion_entrega: 'Jr. Jáuregui 450',
        descripcion_contenido: 'Caja zapatillas',
        es_contraentrega: 1,
        monto_contraentrega: 85.0,
        sku: '',
        cantidad: 1,
      },
    ];
    const ws = XLSX.utils.json_to_sheet(ejemplo);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Plantilla_Envios');
    XLSX.writeFile(wb, 'Plantilla_Carga_Masiva_DelyVeloz.xlsx');
  };

  const validarFila = (f) => {
    const errores = [];
    if (!String(f.destinatario_nombre || '').trim()) errores.push('Falta destinatario');
    const tel = String(f.destinatario_telefono || '').trim();
    if (!tel || tel.length < 7) errores.push('Teléfono inválido');
    if (!String(f.direccion_entrega || '').trim()) errores.push('Falta dirección');
    const sede = String(f.sede_destino || 'JULIACA').trim().toUpperCase();
    if (!SEDES_VALIDAS.includes(sede)) errores.push(`Sede inválida (${sede})`);
    return errores;
  };

  const handleArchivo = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setResultado(null);

    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });

    const procesadas = rows.map((r, idx) => {
      const errs = validarFila(r);
      return {
        ...r,
        _fila: idx + 1,
        _errores: errs,
        _valido: errs.length === 0,
      };
    });
    setFilas(procesadas);
  };

  const filasValidas = filas.filter((f) => f._valido);
  const filasConError = filas.filter((f) => !f._valido);

  const handleGuardarValidos = async () => {
    if (filasValidas.length === 0) return;
    setGuardando(true);
    try {
      const { data } = await api.post('/encomiendas/carga-masiva', {
        id_convenio: idConvenio || undefined,
        filas: filasValidas,
      });
      setResultado(data);
      if (onSuccess) onSuccess();
    } catch (err) {
      alert(err.response?.data?.message || 'Error al procesar carga masiva');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-zinc-200 dark:border-zinc-800 max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 bg-[#111827] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-[#FACC15]" />
            <div>
              <h3 className="font-bold text-sm">Carga Masiva Excel / CSV con Validación</h3>
              <p className="text-[11px] text-zinc-400">
                Descarga la plantilla oficial, valida fila por fila y guarda solo registros limpios
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-zinc-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-zinc-50 dark:bg-zinc-950 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={descargarPlantilla}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#111827] text-white text-xs font-bold hover:bg-zinc-800 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#FACC15]" />
              Descargar Plantilla Oficial (.xlsx)
            </button>

            <label className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] text-xs font-extrabold cursor-pointer">
              <Upload className="w-4 h-4" />
              Subir Archivo Excel / CSV
              <input type="file" accept=".xlsx,.xls,.csv" onChange={handleArchivo} className="hidden" />
            </label>
          </div>

          {filas.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
              <span className="px-3 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800">
                Total filas: {filas.length}
              </span>
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Válidas: {filasValidas.length}
              </span>
              {filasConError.length > 0 && (
                <span className="px-3 py-1 rounded-full bg-red-100 text-red-700 flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> Con error (marcadas en rojo): {filasConError.length}
                </span>
              )}
            </div>
          )}

          {resultado && (
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 font-semibold">
              Proceso completado: {resultado.total_guardados} envíos guardados correctamente
              {resultado.total_errores > 0 ? ` (${resultado.total_errores} con error en servidor)` : ''}.
            </div>
          )}

          {filas.length > 0 && (
            <div className="border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-x-auto max-h-72">
              <table className="w-full text-xs text-left">
                <thead className="bg-zinc-100 dark:bg-zinc-800 uppercase text-zinc-600 dark:text-zinc-300 sticky top-0">
                  <tr>
                    <th className="p-2.5">#</th>
                    <th className="p-2.5">Cód. Ext.</th>
                    <th className="p-2.5">Destinatario</th>
                    <th className="p-2.5">Teléfono</th>
                    <th className="p-2.5">Sede</th>
                    <th className="p-2.5">Dirección</th>
                    <th className="p-2.5">Estado Validación</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {filas.map((f) => (
                    <tr
                      key={f._fila}
                      className={
                        f._valido
                          ? 'bg-white dark:bg-zinc-900'
                          : 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300'
                      }
                    >
                      <td className="p-2.5 font-mono tabular-nums">{f._fila}</td>
                      <td className="p-2.5 font-mono">{f.codigo_externo || '-'}</td>
                      <td className="p-2.5 font-semibold">{f.destinatario_nombre || '—'}</td>
                      <td className="p-2.5 tabular-nums">{f.destinatario_telefono || '—'}</td>
                      <td className="p-2.5 font-bold">{f.sede_destino || 'JULIACA'}</td>
                      <td className="p-2.5">{f.direccion_entrega || '—'}</td>
                      <td className="p-2.5 font-bold">
                        {f._valido ? (
                          <span className="text-emerald-600">OK</span>
                        ) : (
                          <span className="text-red-600">{f._errores.join(', ')}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-bold cursor-pointer"
          >
            Cerrar
          </button>
          <button
            type="button"
            disabled={guardando || filasValidas.length === 0}
            onClick={handleGuardarValidos}
            className="px-5 py-2 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-xs font-extrabold disabled:opacity-50 cursor-pointer"
          >
            {guardando ? 'Guardando...' : `Guardar ${filasValidas.length} Registros Válidos`}
          </button>
        </div>
      </div>
    </div>
  );
}
