import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

export interface MapMarkerItem {
  id: string;
  name: string;
  subtitle?: string;
  lat: number;
  lng: number;
  link?: string;
}

interface InteractiveLeafletMapProps {
  center: [number, number];
  zoom?: number;
  markers: MapMarkerItem[];
  className?: string;
  onMarkerLinkClick?: (link: string) => void;
}

const defaultMarkerIcon = L.icon({
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34]
});

const InteractiveLeafletMap: React.FC<InteractiveLeafletMapProps> = ({
  center,
  zoom = 13,
  markers,
  className = 'w-full h-72 sm:h-80',
  onMarkerLinkClick
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    // Clean any leftover map instance before initializing (handles React 18 StrictMode safely)
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const map = L.map(el, {
      center,
      zoom,
      scrollWheelZoom: true
    });
    mapInstanceRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(map);

    markers.forEach((m) => {
      if (!Number.isFinite(m.lat) || !Number.isFinite(m.lng)) return;
      const marker = L.marker([m.lat, m.lng], { icon: defaultMarkerIcon }).addTo(map);

      const popupEl = document.createElement('div');
      popupEl.style.minWidth = '150px';

      if (m.subtitle) {
        const sub = document.createElement('div');
        sub.style.fontSize = '10px';
        sub.style.fontWeight = '700';
        sub.style.textTransform = 'uppercase';
        sub.style.color = '#2563eb';
        sub.textContent = m.subtitle;
        popupEl.appendChild(sub);
      }

      const titleEl = document.createElement('div');
      titleEl.style.fontSize = '13px';
      titleEl.style.fontWeight = '700';
      titleEl.style.color = '#0f172a';
      titleEl.style.marginTop = '2px';
      titleEl.textContent = m.name;
      popupEl.appendChild(titleEl);

      if (m.link && onMarkerLinkClick) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.style.marginTop = '6px';
        btn.style.fontSize = '12px';
        btn.style.fontWeight = '600';
        btn.style.color = '#2563eb';
        btn.style.background = 'transparent';
        btn.style.border = 'none';
        btn.style.padding = '0';
        btn.style.cursor = 'pointer';
        btn.textContent = 'View Details →';
        btn.onclick = () => onMarkerLinkClick(m.link!);
        popupEl.appendChild(btn);
      }

      marker.bindPopup(popupEl);
    });

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [center[0], center[1], zoom, JSON.stringify(markers)]);

  return <div ref={containerRef} className={className} />;
};

export default InteractiveLeafletMap;
