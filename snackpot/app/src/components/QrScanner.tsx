import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';

/** Číta QR kód z kamery. Natívny BarcodeDetector (Chrome/Android), inak jsQR. */
export function QrScanner({ onResult, onError }: { onResult: (text: string) => void; onError: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const done = useRef(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const Detector = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => { detect: (s: CanvasImageSource) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
    const detector = Detector ? new Detector({ formats: ['qr_code'] }) : null;

    const finish = (text: string) => {
      if (done.current || !text) return;
      done.current = true;
      onResult(text);
    };

    const scan = async () => {
      const v = video.current;
      if (!v || done.current) return;
      if (v.readyState >= 2 && v.videoWidth) {
        try {
          if (detector) {
            const codes = await detector.detect(v);
            if (codes[0]?.rawValue) return finish(codes[0].rawValue);
          } else if (ctx) {
            canvas.width = v.videoWidth;
            canvas.height = v.videoHeight;
            ctx.drawImage(v, 0, 0);
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
            if (code?.data) return finish(code.data);
          }
        } catch { /* ďalší snímok */ }
      }
      raf = requestAnimationFrame(scan);
    };

    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false })
      .then((s) => {
        stream = s;
        if (video.current) {
          video.current.srcObject = s;
          video.current.play().then(() => { setReady(true); scan(); }).catch(onError);
        }
      })
      .catch(onError) ?? onError();

    return () => {
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="relative aspect-square w-full rounded-3xl overflow-hidden bg-black">
      <video ref={video} playsInline muted className="absolute inset-0 w-full h-full object-cover" />
      <div className="absolute inset-[12%] rounded-2xl border-2 border-white/80" />
      {ready && <div className="scan-line" />}
    </div>
  );
}
