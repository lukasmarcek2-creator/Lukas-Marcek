import { useEffect, useRef, useState } from 'react';
import { Camera, Image as ImageIcon } from 'lucide-react';
import type { Strings } from '../ui';

/**
 * Fotka jedla priamo z fotoaparátu v appke (getUserMedia).
 * <input capture> mnohé prehliadače vo vnútri iných appiek (Messenger, Instagram…) ignorujú
 * a otvoria galériu – preto kameru spúšťame sami. Galéria ostáva ako záloha.
 */
export function CameraCapture({ s, onPhoto }: { s: Strings; onPhoto: (dataUrl: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<'starting' | 'live' | 'failed'>('starting');

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    const fail = () => { if (!cancelled) setState('failed'); };
    if (!navigator.mediaDevices?.getUserMedia) { fail(); return; }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then((st) => {
        if (cancelled) { st.getTracks().forEach((t) => t.stop()); return; }
        stream = st;
        const v = video.current;
        if (!v) return;
        v.srcObject = st;
        v.play().then(() => setState('live')).catch(fail);
      })
      .catch(fail);
    return () => { cancelled = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  const shoot = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    // zmenšiť na max 1280 px (rýchlejšie odoslanie, stačí na kontrolu)
    const k = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(v.videoWidth * k);
    c.height = Math.round(v.videoHeight * k);
    c.getContext('2d')?.drawImage(v, 0, 0, c.width, c.height);
    onPhoto(c.toDataURL('image/jpeg', 0.85));
  };

  const fromFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => onPhoto(r.result as string);
    r.readAsDataURL(f);
  };

  return (
    <div className="mt-6">
      <div className="relative w-full aspect-square rounded-3xl overflow-hidden bg-card border border-line grid place-items-center">
        <video ref={video} playsInline muted className={`absolute inset-0 w-full h-full object-cover ${state === 'live' ? '' : 'hidden'}`} />
        {state === 'starting' && <p role="status" className="text-muted">{s.camStarting}</p>}
        {state === 'failed' && <p role="alert" className="p-6 text-center text-muted">{s.noCam}</p>}
      </div>
      {state === 'live' && (
        <button onClick={shoot} className="press mt-4 w-full h-16 rounded-2xl brand-grad text-ink font-black text-xl flex items-center justify-center gap-2">
          <Camera className="w-6 h-6" /> {s.shoot}
        </button>
      )}
      <label className={`press mt-3 w-full rounded-2xl flex items-center justify-center gap-2 cursor-pointer font-semibold ${state === 'failed' ? 'h-16 brand-grad text-ink font-black text-lg' : 'h-12 bg-card2 text-white'}`}>
        <input type="file" accept="image/*" onChange={fromFile} className="sr-only" />
        <ImageIcon className="w-5 h-5" /> {s.gallery}
      </label>
    </div>
  );
}
