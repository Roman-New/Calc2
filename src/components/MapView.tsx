import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { WAREHOUSE, VIA_NEW_BRIDGE, VIA_KOMINTERN } from '../utils/graphhopper';

interface MapViewProps {
  routePoints: [number, number][];
  destination: { lat: number; lon: number } | null;
  viaNewBridge: boolean;
  viaKomintern: boolean;
}

// Fix Leaflet default icon paths
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

function makeIcon(color: string, label: string) {
  return L.divIcon({
    className: '',
    html: `<div style="
      background: ${color};
      color: white;
      width: 32px;
      height: 32px;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      border: 2px solid white;
      box-shadow: 0 2px 6px rgba(0,0,0,0.4);
      display:flex;align-items:center;justify-content:center;
    ">
      <span style="transform:rotate(45deg);font-size:10px;font-weight:700;font-family:sans-serif;">${label}</span>
    </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
  });
}

export default function MapView({ routePoints, destination, viaNewBridge, viaKomintern }: MapViewProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layersRef = useRef<L.Layer[]>([]);

  useEffect(() => {
    if (!mapRef.current) return;
    if (!mapInstanceRef.current) {
      mapInstanceRef.current = L.map(mapRef.current, {
        center: [WAREHOUSE.lat, WAREHOUSE.lon],
        zoom: 12,
        zoomControl: true,
      });

      L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/">CARTO</a>',
        subdomains: 'abcd',
        maxZoom: 19,
      }).addTo(mapInstanceRef.current);

      // Warehouse marker (always shown)
      L.marker([WAREHOUSE.lat, WAREHOUSE.lon], { icon: makeIcon('#1e3a5f', 'С') })
        .bindPopup('<b>Склад</b><br>г. Киров')
        .addTo(mapInstanceRef.current);
    }

    const map = mapInstanceRef.current;

    // Clear previous dynamic layers
    layersRef.current.forEach(l => map.removeLayer(l));
    layersRef.current = [];

    // Via points
    if (viaNewBridge) {
      const m = L.marker([VIA_NEW_BRIDGE.lat, VIA_NEW_BRIDGE.lon], {
        icon: makeIcon('#2563eb', 'М'),
      }).bindPopup('<b>Новый мост</b>').addTo(map);
      layersRef.current.push(m);
    }

    if (viaNewBridge && viaKomintern) {
      const m = L.marker([VIA_KOMINTERN.lat, VIA_KOMINTERN.lon], {
        icon: makeIcon('#2563eb', 'К'),
      }).bindPopup('<b>Коминтерн</b>').addTo(map);
      layersRef.current.push(m);
    }

    // Destination marker
    if (destination) {
      const m = L.marker([destination.lat, destination.lon], {
        icon: makeIcon('#dc2626', 'Б'),
      }).bindPopup('<b>Место разгрузки</b>').addTo(map);
      layersRef.current.push(m);
    }

    // Route polyline
    if (routePoints.length > 1) {
      const poly = L.polyline(routePoints, {
        color: '#2563eb',
        weight: 5,
        opacity: 0.85,
      }).addTo(map);
      layersRef.current.push(poly);
      map.fitBounds(poly.getBounds(), { padding: [40, 40] });
    } else if (destination) {
      map.setView([destination.lat, destination.lon], 12);
    }
  }, [routePoints, destination, viaNewBridge, viaKomintern]);

  return (
    <div
      ref={mapRef}
      style={{ width: '100%', height: '100%', minHeight: '400px' }}
      className="rounded-none"
    />
  );
}
