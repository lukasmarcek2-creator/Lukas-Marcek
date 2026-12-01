import { useEffect, useRef } from 'react';
import type { LiveVenue } from '../api';

declare global {
  interface Window {
    L: any;
  }
}

export interface NearbyVenue {
  id: string;
  name: string;
  category: string;
  lat: number;
  lng: number;
  isPartner: false;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/**
 * Mapa: partneri (zlaté značky s % cashbacku), skutočné podniky v okolí z OpenStreetMap
 * (sivé bodky – zatiaľ nie partneri) a modrá bodka = ty.
 */
export function VenueMap({ partners, nearby, me, onSelectPartner, onSelectNearby }: {
  partners: LiveVenue[];
  nearby: NearbyVenue[];
  me: { lat: number; lng: number } | null;
  onSelectPartner: (id: string) => void;
  onSelectNearby: (v: NearbyVenue) => void;
}) {
  const box = useRef<HTMLDivElement | null>(null);
  const map = useRef<any>(null);
  const layer = useRef<any>(null);
  const centered = useRef(false);

  // mapa sa vytvorí raz
  useEffect(() => {
    if (!box.current || !window.L || map.current) return;
    const L = window.L;
    const first = me ?? partners[0] ?? { lat: 47.7113, lng: 13.6212 };
    map.current = L.map(box.current, { center: [first.lat, first.lng], zoom: 15, zoomControl: false, attributionControl: true });
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; CARTO',
      maxZoom: 19
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => { map.current?.remove(); map.current = null; };
  }, []);

  // keď prvýkrát poznáme polohu, presunieme mapu k tebe
  useEffect(() => {
    if (me && map.current && !centered.current) {
      centered.current = true;
      map.current.setView([me.lat, me.lng], 15);
    }
  }, [me]);

  // značky sa prekreslia pri každej zmene (happy hour, jackpot, nové podniky v okolí)
  useEffect(() => {
    const L = window.L;
    if (!L || !layer.current) return;
    layer.current.clearLayers();
    for (const v of nearby) {
      const icon = L.divIcon({
        className: '',
        html: '<div style="width:14px;height:14px;border-radius:50%;background:#5b5b6b;border:2px solid #0b0b0f;box-shadow:0 0 0 1px #8e8e9c"></div>',
        iconSize: [14, 14]
      });
      L.marker([v.lat, v.lng], { icon, title: v.name }).on('click', () => onSelectNearby(v)).addTo(layer.current);
    }
    for (const v of partners) {
      const pct = v.cashbackPercent * (v.happyHourNow?.multiplier ?? 1);
      const ring = v.jackpot ? '#ff6b4a' : v.happyHourNow ? '#ffb627' : '#ffffff';
      const icon = L.divIcon({
        className: '',
        html: `<div style="transform:translate(-50%,-100%);display:inline-flex;align-items:center;gap:4px;white-space:nowrap;padding:5px 9px;border-radius:999px;background:linear-gradient(135deg,#ffb627,#ff6b4a);color:#0b0b0f;font:800 13px Inter,system-ui,sans-serif;border:2px solid ${ring};box-shadow:0 4px 14px rgba(0,0,0,.5)">${v.jackpot ? '🎰 ' : v.happyHourNow ? '⚡ ' : ''}${esc(String(pct))} %</div>`,
        iconSize: [0, 0]
      });
      L.marker([v.lat, v.lng], { icon, title: v.name, zIndexOffset: 1000 }).on('click', () => onSelectPartner(v.id)).addTo(layer.current);
    }
    if (me) {
      L.circleMarker([me.lat, me.lng], { radius: 8, color: '#ffffff', weight: 3, fillColor: '#2f80ff', fillOpacity: 1 }).addTo(layer.current);
    }
  }, [partners, nearby, me]);

  return (
    <div className="relative w-full h-[62vh] min-h-[360px] rounded-3xl overflow-hidden border border-line">
      <div ref={box} className="w-full h-full z-0" />
    </div>
  );
}
