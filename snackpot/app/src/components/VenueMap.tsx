import React, { useEffect, useRef } from 'react';
import { Venue } from '../data';

declare global {
  interface Window {
    L: any;
  }
}

interface VenueMapProps {
  venues: Venue[];
  selectedVenue: Venue;
  onSelectVenue: (v: Venue) => void;
}

export const VenueMap: React.FC<VenueMapProps> = ({ venues, selectedVenue, onSelectVenue }) => {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const leafletInstance = useRef<any>(null);

  useEffect(() => {
    if (!mapRef.current || !window.L || leafletInstance.current) return;

    const map = window.L.map(mapRef.current, {
      center: [selectedVenue.lat, selectedVenue.lng],
      zoom: 15,
      zoomControl: false
    });

    window.L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO'
    }).addTo(map);

    venues.forEach((venue) => {
      const markerHtml = venue.isPartner
        ? `<div style="background: linear-gradient(135deg, #14b8a6, #fbbf24); color: #0f172a; font-weight: 900; width: 32px; height: 32px; border-radius: 9999px; display: flex; align-items: center; justify-content: center; border: 2px solid #fff; box-shadow: 0 0 15px rgba(251, 191, 36, 0.85);">P</div>`
        : `<div style="background: #334155; color: #cbd5e1; font-weight: 700; width: 24px; height: 24px; border-radius: 9999px; display: flex; align-items: center; justify-content: center; border: 1px solid #64748b; opacity: 0.75;">•</div>`;

      const icon = window.L.divIcon({
        html: markerHtml,
        className: 'snackpot-pin',
        iconSize: venue.isPartner ? [32, 32] : [24, 24]
      });

      const marker = window.L.marker([venue.lat, venue.lng], { icon }).addTo(map);
      marker.bindPopup(
        `<b>${venue.name}</b><br/>${venue.isPartner ? `Cashback ${venue.cashbackPercent} % (1. návšteva ${venue.newGuestPercent} %)` : 'Nepartner'}`
      );
      marker.on('click', () => onSelectVenue(venue));
    });

    leafletInstance.current = map;
  }, [venues, selectedVenue, onSelectVenue]);

  return (
    <div className="relative w-full h-48 rounded-xl overflow-hidden border border-slate-700 mb-4 shadow-lg">
      <div ref={mapRef} className="w-full h-full z-0" />
      <div className="absolute bottom-2 left-2 z-[400] bg-slate-900/90 backdrop-blur px-2.5 py-1 rounded-md text-[11px] text-amber-400 border border-slate-700 font-semibold">
        👑 Zlatý pin = Okamžitý Cashback
      </div>
    </div>
  );
};
