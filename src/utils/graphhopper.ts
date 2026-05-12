import type { GeocodingSuggestion, RouteResult } from '../types';

const API_KEY = '815dcb17-ae9f-4045-8cd7-ffc715e44b23';
const BASE_URL = 'https://graphhopper.com/api/1';

// Warehouse base point: Kirov
export const WAREHOUSE = { lat: 58.600618, lon: 49.639762 };

// Via points
export const VIA_NEW_BRIDGE = { lat: 58.671312, lon: 49.649983 };
export const VIA_KOMINTERN = { lat: 58.656871, lon: 49.692628 };

export async function geocode(query: string): Promise<GeocodingSuggestion[]> {
  if (!query || query.length < 3) return [];
  const params = new URLSearchParams({
    q: `${query}, Киров`,
    key: API_KEY,
    locale: 'ru',
    limit: '7',
    point: `${WAREHOUSE.lat},${WAREHOUSE.lon}`,
  });
  const res = await fetch(`${BASE_URL}/geocode?${params}`);
  if (!res.ok) throw new Error('Geocoding failed');
  const data = await res.json();
  return (data.hits || []).map((h: any) => ({
    name: [h.name, h.city, h.country].filter(Boolean).join(', '),
    lat: h.point.lat,
    lon: h.point.lng,
  }));
}

export async function getRoute(
  destination: { lat: number; lon: number },
  viaNewBridge: boolean,
  viaKomintern: boolean
): Promise<RouteResult> {
  const points: [number, number][] = [
    [WAREHOUSE.lon, WAREHOUSE.lat],
  ];

  if (viaNewBridge) {
    points.push([VIA_NEW_BRIDGE.lon, VIA_NEW_BRIDGE.lat]);
  }

  if (viaNewBridge && viaKomintern) {
    points.push([VIA_KOMINTERN.lon, VIA_KOMINTERN.lat]);
  }

  points.push([destination.lon, destination.lat]);

  const body = {
    points,
    profile: 'car',
    points_encoded: false,
    locale: 'ru',
  };

  const res = await fetch(`${BASE_URL}/route?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Route calculation failed');
  }

  const data = await res.json();
  const path = data.paths?.[0];
  if (!path) throw new Error('No route found');

  const distanceKm = path.distance / 1000;
  const coords: [number, number][] = path.points.coordinates.map(
    ([lon, lat]: [number, number]) => [lat, lon] as [number, number]
  );

  return { distanceKm, routePoints: coords };
}
