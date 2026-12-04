import { useEffect, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';
import { Printer, Download, X } from 'lucide-react';
import { descargarEtiqueta10x10Pdf } from '../utils/pdfReports';

export default function EtiquetaTermicaModal({ pedido, onClose }) {
  const barcodeRef = useRef(null);
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    if (!pedido) return;
    if (barcodeRef.current) {
      JsBarcode(barcodeRef.current, String(pedido.codigo_interno || 'DV-000000'), {
        format: 'CODE128',
        width: 1.8,
        height: 44,
        displayValue: false,
        margin: 0,
      });
    }
    QRCode.toDataURL(`${window.location.origin}/?codigo=${encodeURIComponent(pedido.codigo_interno)}`, {
      width: 120,
      margin: 1,
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [pedido]);

  if (!pedido) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-zinc-200 dark:border-zinc-800 max-w-md w-full overflow-hidden">
        <div className="px-5 py-3.5 bg-[#111827] text-white flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm">Etiqueta Térmica 10 × 10 cm</h3>
            <p className="text-[11px] text-zinc-400">Formato estándar 100mm × 100mm (Zebra / Xprinter)</p>
          </div>
          <button onClick={onClose} className="text-zinc-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 flex justify-center bg-zinc-100 dark:bg-zinc-950">
          {/* Etiqueta real 100mm x 100mm */}
          <div
            id="thermal-label-10x10"
            className="w-[340px] h-[340px] bg-white text-black border-2 border-zinc-900 rounded-md p-3 flex flex-col justify-between shadow-sm"
          >
            <div>
              <div className="bg-[#111827] text-white px-2.5 py-1.5 rounded flex items-center justify-between border-l-4 border-[#FACC15]">
                <div>
                  <div className="font-black text-xs text-[#FACC15] leading-none">DELY VELOZ EXPRESS</div>
                  <div className="text-[9px] text-zinc-300 mt-0.5">JULIACA • AZÁNGARO • LAMPA</div>
                </div>
                <span className="bg-[#DC2626] text-white font-black text-[11px] px-2 py-0.5 rounded">
                  {pedido.sede_destino}
                </span>
              </div>

              <div className="mt-2 flex items-center justify-between gap-2 border-b border-zinc-300 pb-2">
                <div className="flex-1 text-center">
                  <svg ref={barcodeRef} className="w-full h-11" />
                  <div className="font-mono font-black text-xs tracking-wider tabular-nums">
                    {pedido.codigo_interno}
                  </div>
                  {pedido.codigo_externo && (
                    <div className="text-[9px] text-zinc-600 font-mono">EXT: {pedido.codigo_externo}</div>
                  )}
                </div>
                {qrDataUrl && <img src={qrDataUrl} alt="QR" className="w-16 h-16 shrink-0 border border-zinc-200" />}
              </div>

              <div className="mt-2 space-y-0.5 text-[11px] leading-tight">
                <div className="text-[9px] uppercase font-bold text-zinc-500">Destinatario</div>
                <div className="font-black text-xs truncate">{pedido.destinatario_nombre}</div>
                <div className="tabular-nums">
                  <strong>Tel:</strong> {pedido.destinatario_telefono} | <strong>Sector:</strong> {pedido.sector_entrega}
                </div>
                <div className="line-clamp-2">
                  <strong>Dir:</strong> {pedido.direccion_entrega}
                </div>
                <div className="truncate text-[10px] text-zinc-700">
                  <strong>Cont:</strong> {pedido.descripcion_contenido}
                </div>
              </div>
            </div>

            <div className="border border-zinc-900 bg-zinc-50 rounded px-2.5 py-1.5 flex items-center justify-between text-[11px]">
              <div>
                <div className="font-bold tabular-nums">
                  Flete: S/ {Number(pedido.monto_flete || 0).toFixed(2)}
                </div>
                <div className="text-[9px] text-zinc-600">Paga: {pedido.quien_paga_flete}</div>
              </div>
              {Number(pedido.es_contraentrega) === 1 ? (
                <div className="text-right">
                  <div className="text-[9px] font-bold text-[#DC2626] uppercase">Contraentrega</div>
                  <div className="font-black text-sm text-[#DC2626] tabular-nums">
                    S/ {Number(pedido.monto_producto_cobrar || 0).toFixed(2)}
                  </div>
                </div>
              ) : (
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                  PAGADO
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111827] hover:bg-zinc-800 text-white text-xs font-bold cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#FACC15]" />
            Imprimir Directo
          </button>
          <button
            type="button"
            onClick={() => descargarEtiqueta10x10Pdf(pedido)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] text-xs font-extrabold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Descargar PDF 10×10
          </button>
        </div>
      </div>
    </div>
  );
}
