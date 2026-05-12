export type CargoType = 'sand' | 'gravel' | 'crushed_stone' | 'soil';
export type TruckType = 'kamaz' | 'shakhman';
export type GravelType = 'limestone' | 'granite';

export interface RouteResult {
  distanceKm: number;
  routePoints: [number, number][];
}

export interface CalcResult {
  truckType: TruckType;
  totalDistanceKm: number;
  excessKm: number;
  basePrice: number;
  excessPrice: number;
  deliveryTotal: number;
  cargoPrice: number | null;
  grandTotal: number;
}

export interface GeocodingSuggestion {
  name: string;
  lat: number;
  lon: number;
}
