import React, { useEffect, useRef, useState } from 'react';
import { QrCode, Camera, CameraOff, Search, X, Sparkles } from 'lucide-react';
import { api } from '../lib/api.js';

function extractFolio(raw) {
  const txt = String(raw || '').trim();
  if (!txt) return '';
  try {
    if (txt.includes('track=')) {
      const url = new URL(txt.startsWith('http') ? txt : `https://gildux.mx/${txt.replace(/^\/+/, '')}`);
      const t = url.searchParams.get('track');
      if (t) return t.replace(/^#/, '').trim();
    }
  } catch {
    // ignore URL parse error
  }
  const match = txt.match(/#?(\d{3,6})/);
  return match ? match[1] : txt.replace(/^#/, '');
}

export function QrScannerModal({ orders = [], onFoundOrder, onClose, onNotifyToast }) {
  const [manualInput, setManualInput] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [searching, setSearching] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);

  const stopCamera = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  async function resolveFolio(rawText) {
    const folio = extractFolio(rawText);
    if (!folio) return;
    setSearching(true);
    try {
      const local = orders.find(
        (o) => String(o.folio).toLowerCase() === folio.toLowerCase() || String(o.folio).padStart(4, '0') === folio.padStart(4, '0')
      );
      if (local) {
        stopCamera();
        onFoundOrder(local);
        onClose();
        return;
      }
      const remote = await api.getOrderByFolio(folio);
      if (remote && remote.id) {
        stopCamera();
        onFoundOrder(remote);
        onClose();
        return;
      }
      onNotifyToast?.(`No se encontró ningún ticket con folio #${folio}.`, 'error');
    } catch (err) {
      onNotifyToast?.(err.message || `No se encontró el folio #${folio}.`, 'error');
    } finally {
      setSearching(false);
    }
  }

  async function startCamera() {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Este navegador no expone acceso a cámara. Usa el ingreso manual o lector USB abajo.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      if ('BarcodeDetector' in window) {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        const tick = async () => {
          if (!videoRef.current || !streamRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              await resolveFolio(codes[0].rawValue);
              return;
            }
          } catch {
            // ignore transient frame error
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setCameraError('Cámara activa, pero tu navegador no soporta BarcodeDetector nativo. Ingresa o escanea el folio con lector USB abajo.');
      }
    } catch {
      setCameraError('No se pudo abrir la cámara (permiso denegado o sin dispositivo). Usa la búsqueda rápida de folio.');
      stopCamera();
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    resolveFolio(manualInput);
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="atelier-panel-elevated atelier-corners rounded-lg w-full max-w-lg overflow-hidden animate-atelier-in">
        <div className="px-6 py-4 border-b border-[#C8A267]/18 flex items-center justify-between bg-[#0F0C0A]">
          <div>
            <div className="atelier-eyebrow">Lectura de Mostrador & Taller</div>
            <h3 className="font-serif-gildux text-2xl text-[#F5EFE4] mt-0.5 flex items-center gap-2">
              <QrCode className="w-5 h-5 text-[#C8A267]" /> Escáner QR de Etiquetas
            </h3>
          </div>
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-2 rounded-lg text-[#9B9080] hover:text-[#F5EFE4] hover:bg-[#1E1914] transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Camera viewport */}
          <div className="relative rounded-lg overflow-hidden border border-[#C8A267]/25 bg-[#0A0908] aspect-[16/10] flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
            />
            {!cameraActive && (
              <div className="text-center p-6 space-y-3">
                <div className="w-12 h-12 rounded-lg border border-[#C8A267]/30 bg-[#17130F] flex items-center justify-center mx-auto">
                  <Camera className="w-5 h-5 text-[#C8A267]" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#F5EFE4]">Escanea la etiqueta de taller o el comprobante QR</p>
                  <p className="text-[11px] text-[#8E8375]">
                    Compatible con cámara móvil, webcam y lectores de código QR USB de mostrador.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={startCamera}
                  className="gildux-gradient gildux-gradient-hover px-4 py-2 rounded-lg text-xs inline-flex items-center gap-2 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" /> Activar Cámara
                </button>
              </div>
            )}

            {cameraActive && (
              <>
                <div className="pointer-events-none absolute inset-6 border border-[#C8A267]/50 rounded-md">
                  <div className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-[#EAD2A8]" />
                  <div className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-[#EAD2A8]" />
                  <div className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-[#EAD2A8]" />
                  <div className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-[#EAD2A8]" />
                </div>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="absolute bottom-3 right-3 px-3 py-1.5 rounded-lg bg-black/75 border border-[#C8A267]/40 text-[11px] text-[#EAD2A8] flex items-center gap-1.5 cursor-pointer"
                >
                  <CameraOff className="w-3.5 h-3.5" /> Detener
                </button>
              </>
            )}
          </div>

          {cameraError && (
            <div className="p-3 rounded-lg bg-amber-950/40 border border-amber-700/45 text-[11px] text-amber-200">
              {cameraError}
            </div>
          )}

          <div className="stitch-divider" />

          {/* Manual / USB Scanner input */}
          <form onSubmit={handleSubmit} className="space-y-2.5">
            <label className="text-[10px] uppercase tracking-[0.22em] text-[#9B9080] block">
              Folio manual o entrada de lector USB (ej. 0047 o enlace ?track=0047)
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#8E8375] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  autoFocus
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="Escanea o escribe el folio (#0047)..."
                  className="atelier-input w-full rounded-lg pl-9 pr-3 py-2.5 text-xs font-mono-gildux"
                />
              </div>
              <button
                type="submit"
                disabled={searching || !manualInput.trim()}
                className="gildux-gradient gildux-gradient-hover px-4 py-2.5 rounded-lg text-xs cursor-pointer disabled:opacity-50"
              >
                {searching ? 'Buscando...' : 'Abrir Folio'}
              </button>
            </div>
          </form>

          {orders.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap pt-1">
              <span className="text-[10px] uppercase tracking-[0.18em] text-[#6D6458] flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#C8A267]" /> Recientes:
              </span>
              {orders.slice(0, 4).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => resolveFolio(o.folio)}
                  className="font-mono-gildux text-[11px] px-2.5 py-1 rounded-md bg-[#171411] border border-[#C8A267]/22 text-[#EAD2A8] hover:border-[#C8A267]/60 transition cursor-pointer"
                >
                  #{o.folio}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
