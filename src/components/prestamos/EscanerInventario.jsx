import React, { useEffect, useRef, useState } from 'react';
import { Camera, ScanLine, X } from 'lucide-react';

const hayCamara = () => typeof window !== 'undefined' && 'BarcodeDetector' in window && Boolean(navigator.mediaDevices?.getUserMedia);

// Lectura con la cámara (Chrome/Android). Se cierra al leer un código o al cancelar.
function LectorCamara({ onLeido, onCerrar, onError }) {
  const video = useRef(null);
  useEffect(() => {
    let flujo;
    let timer;
    let activo = true;
    (async () => {
      try {
        const detector = new window.BarcodeDetector({ formats: ['code_128'] });
        flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (!activo) return;
        video.current.srcObject = flujo;
        await video.current.play();
        const mirar = async () => {
          if (!activo) return;
          const [codigo] = await detector.detect(video.current).catch(() => []);
          if (codigo?.rawValue) onLeido(codigo.rawValue);
          else timer = setTimeout(mirar, 250);
        };
        mirar();
      } catch (err) {
        onError(`No se pudo usar la cámara: ${err.message}`);
        onCerrar();
      }
    })();
    return () => {
      activo = false;
      clearTimeout(timer);
      flujo?.getTracks().forEach((t) => t.stop());
    };
  }, [onLeido, onCerrar, onError]);

  return (
    <div className="relative">
      <video ref={video} muted playsInline className="w-full max-w-sm rounded-xl bg-black" />
      <button type="button" onClick={onCerrar} aria-label="Cerrar cámara" className="absolute top-2 right-2 bg-white/90 rounded-full p-1">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

// Lector USB: escribe el código como un teclado y termina con Enter. El campo queda con foco.
export function EscanerInventario({ onCodigo, ocupado, toastError, ayuda = "Disponible → abre el préstamo con ese ejemplar. Prestado → ofrece la devolución.", placeholder = "Escaneá o tipeá el inventario y Enter" }) {
  const [texto, setTexto] = useState('');
  const [camara, setCamara] = useState(false);
  const input = useRef(null);
  // Ref al callback: la cámara no se reinicia cuando el padre se vuelve a renderizar.
  const alCodigo = useRef(onCodigo);
  useEffect(() => { alCodigo.current = onCodigo; }, [onCodigo]);

  const enviar = (valor) => {
    setTexto('');
    alCodigo.current(valor);
    input.current?.focus();
  };

  const leidoCamara = React.useCallback((valor) => {
    setCamara(false);
    alCodigo.current(valor);
  }, []);
  const cerrarCamara = React.useCallback(() => setCamara(false), []);

  return (
    <div className="bg-white rounded-2xl shadow-xl p-4 space-y-3 border-l-8 border-secundario-500">
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (texto.trim() && !ocupado) enviar(texto);
        }}
      >
        <ScanLine className="w-6 h-6 text-secundario-600" aria-hidden />
        <input
          ref={input}
          autoFocus
          value={texto}
          aria-busy={ocupado}
          onChange={(e) => setTexto(e.target.value)}
          placeholder={placeholder}
          aria-label="Inventario escaneado"
          inputMode="numeric"
          className="flex-1 min-w-[14rem] px-4 py-3 border-2 border-secundario-300 rounded-xl font-mono focus:border-secundario-500 focus:ring-2 focus:ring-secundario-200"
        />
        {hayCamara() && (
          <button type="button" onClick={() => setCamara((c) => !c)} className="inline-flex items-center gap-1 px-4 py-3 rounded-xl bg-secundario-100 hover:bg-secundario-200 text-secundario-900 font-semibold">
            <Camera className="w-4 h-4" /> Cámara
          </button>
        )}
      </form>
      <p className="text-xs text-gray-500">{ayuda}</p>
      {camara && <LectorCamara onLeido={leidoCamara} onCerrar={cerrarCamara} onError={toastError} />}
    </div>
  );
}
