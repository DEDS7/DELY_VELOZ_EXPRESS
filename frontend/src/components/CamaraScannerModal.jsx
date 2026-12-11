import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { Camera, X, AlertTriangle, CheckCircle2, ScanBarcode } from 'lucide-react';

const COOLDOWN_MS = 1800;

export default function CamaraScannerModal({
  open,
  onClose,
  onScan,
  continuo = true,
  titulo = 'Escáner de Cámara (Código de Barras y QR)',
  subtitulo = 'Apunta la cámara trasera al código DV-… o código externo (TEMU / SHEIN)',
  ultimoResultado = null,
}) {
  const videoRef = useRef(null);
  const lastScanRef = useRef({ code: '', time: 0 });
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const [camaraError, setCamaraError] = useState('');
  const [iniciando, setIniciando] = useState(true);
  const [motorActivo, setMotorActivo] = useState('');

  useEffect(() => {
    if (!open) return undefined;

    let cancelado = false;
    let stream = null;
    let rafId = null;
    let zxingControls = null;

    const emitirCodigo = (raw) => {
      const codigo = String(raw || '').trim();
      if (!codigo) return;
      const ahora = Date.now();
      if (
        lastScanRef.current.code === codigo &&
        ahora - lastScanRef.current.time < COOLDOWN_MS
      ) {
        return;
      }
      lastScanRef.current = { code: codigo, time: ahora };
      onScanRef.current?.(codigo);
      if (!continuo) {
        onClose?.();
      }
    };

    const iniciar = async () => {
      setCamaraError('');
      setIniciando(true);

      if (!window.isSecureContext && window.location.hostname !== 'localhost') {
        setCamaraError(
          `El navegador requiere HTTPS para abrir la cámara en ${window.location.origin}. Usa el túnel HTTPS o localhost.`
        );
        setIniciando(false);
        return;
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        setCamaraError('Tu navegador no soporta acceso a cámara.');
        setIniciando(false);
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (cancelado) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const videoEl = videoRef.current;
        if (!videoEl) return;
        videoEl.srcObject = stream;
        await videoEl.play();
        setIniciando(false);

        // 1. Intentar BarcodeDetector nativo (hardware-accelerated en Chrome Android)
        if ('BarcodeDetector' in window) {
          try {
            const formatos = [
              'code_128',
              'code_39',
              'ean_13',
              'ean_8',
              'qr_code',
              'itf',
              'codabar',
              'data_matrix',
            ];
            const detector = new window.BarcodeDetector({ formats: formatos });
            setMotorActivo('BarcodeDetector nativo');

            const loop = async () => {
              if (cancelado) return;
              if (videoEl.readyState >= 2) {
                try {
                  const barcodes = await detector.detect(videoEl);
                  if (barcodes.length > 0 && barcodes[0].rawValue) {
                    emitirCodigo(barcodes[0].rawValue);
                  }
                } catch {
                  // Ignorar frame inválido
                }
              }
              rafId = requestAnimationFrame(loop);
            };
            rafId = requestAnimationFrame(loop);
            return;
          } catch {
            // Si falla la inicialización nativa, continúa con ZXing
          }
        }

        // 2. Respaldo JS multi-formato con @zxing/browser
        setMotorActivo('Lector ZXing');
        const reader = new BrowserMultiFormatReader();
        zxingControls = await reader.decodeFromStream(stream, videoEl, (result) => {
          if (cancelado) return;
          if (result?.getText) {
            emitirCodigo(result.getText());
          }
        });
      } catch (err) {
        if (!cancelado) {
          setCamaraError(
            err?.name === 'NotAllowedError'
              ? 'Permiso de cámara denegado. Habilita el acceso a la cámara en tu navegador.'
              : 'No se pudo iniciar la cámara trasera del dispositivo.'
          );
          setIniciando(false);
        }
      }
    };

    iniciar();

    return () => {
      cancelado = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (zxingControls?.stop) {
        try {
          zxingControls.stop();
        } catch {
          // Ignorar
        }
      }
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [open, continuo, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
    >
      <div className="bg-white dark:bg-[#111827] w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-[#111827] text-white flex items-center justify-between border-b border-zinc-800">
          <div>
            <h3 className="font-black text-sm text-[#FACC15] flex items-center gap-2">
              <Camera className="w-4 h-4" />
              {titulo}
            </h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">{subtitulo}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar cámara"
            className="p-1.5 rounded-lg bg-zinc-800 text-zinc-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="relative aspect-[4/3] bg-zinc-950 rounded-xl overflow-hidden border border-zinc-800 flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="w-full h-full object-cover"
            />

            {/* Marco guía */}
            {!camaraError ? (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-8">
                <div className="w-full max-w-[280px] aspect-[3/2] relative">
                  <span className="absolute top-0 left-0 w-7 h-7 border-t-4 border-l-4 border-[#FACC15] rounded-tl-md" />
                  <span className="absolute top-0 right-0 w-7 h-7 border-t-4 border-r-4 border-[#FACC15] rounded-tr-md" />
                  <span className="absolute bottom-0 left-0 w-7 h-7 border-b-4 border-l-4 border-[#FACC15] rounded-bl-md" />
                  <span className="absolute bottom-0 right-0 w-7 h-7 border-b-4 border-r-4 border-[#FACC15] rounded-br-md" />
                </div>
              </div>
            ) : null}

            {iniciando && !camaraError ? (
              <div className="absolute inset-0 bg-black/70 flex items-center justify-center text-xs font-bold text-[#FACC15]">
                Activando cámara trasera…
              </div>
            ) : null}

            {camaraError ? (
              <div className="absolute inset-0 bg-zinc-950/95 p-6 flex flex-col items-center justify-center text-center gap-3 text-xs text-red-300">
                <AlertTriangle className="w-8 h-8 text-[#DC2626]" />
                <p className="font-bold">{camaraError}</p>
              </div>
            ) : null}
          </div>

          {ultimoResultado ? (
            <div
              className={`p-3.5 rounded-xl text-xs font-bold border flex items-center gap-2.5 tabular-nums ${
                ultimoResultado.ok
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 text-emerald-800 dark:text-emerald-200'
                  : 'bg-red-50 dark:bg-red-950/60 border-red-300 text-[#DC2626] dark:text-red-300'
              }`}
            >
              {ultimoResultado.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 text-[#DC2626]" />
              )}
              <span>{ultimoResultado.texto}</span>
            </div>
          ) : null}

          <div className="flex items-center justify-between text-[11px] text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <ScanBarcode className="w-3.5 h-3.5 text-[#EAB308]" />
              {motorActivo ? `Motor: ${motorActivo}` : 'Code128 · QR · EAN'}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-[#111827] text-white font-bold cursor-pointer"
            >
              Cerrar Cámara
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
