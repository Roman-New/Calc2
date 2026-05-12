import type { CargoType, TruckType, GravelType, CalcResult } from '../types';

export const BASE_DISTANCE_KM = 6.5;

export const BASE_PRICE: Record<TruckType, number> = {
  kamaz: 5500,
  shakhman: 7500,
};

// Rate per km of excess for each interval
const RATES: Record<TruckType, { limit: number; rate: number }[]> = {
  kamaz: [
    { limit: 5, rate: 180 },
    { limit: 15, rate: 100 },
    { limit: 35, rate: 75 },
    { limit: Infinity, rate: 55 },
  ],
  shakhman: [
    { limit: 5, rate: 250 },
    { limit: 15, rate: 130 },
    { limit: 35, rate: 90 },
    { limit: Infinity, rate: 65 },
  ],
};

export function determineTruck(weightTon: number): TruckType {
  return weightTon <= 16 ? 'kamaz' : 'shakhman';
}

export function calcExcessPrice(excessKm: number, truck: TruckType): number {
  if (excessKm <= 0) return 0;
  const intervals = RATES[truck];
  let cost = 0;
  let remaining = excessKm;
  let prev = 0;

  for (const { limit, rate } of intervals) {
    if (remaining <= 0) break;
    const intervalSize = limit - prev;
    const used = Math.min(remaining, intervalSize);
    cost += used * rate;
    remaining -= used;
    prev = limit;
  }

  // Round up to nearest hundred
  return Math.ceil(cost / 100) * 100;
}

export function calcCargoPrice(
  cargoType: CargoType,
  weightTon: number,
  volumeM3: number,
  gravelType: GravelType
): number {
  switch (cargoType) {
    case 'sand':
      return weightTon * 350;
    case 'crushed_stone':
      return weightTon * (gravelType === 'granite' ? 3200 : 2000);
    case 'gravel':
      return weightTon * 1250;
    case 'soil':
      return volumeM3 * 1000;
    default:
      return 0;
  }
}

export function calcWeight(cargoType: CargoType, volumeM3: number): number {
  const coeff = cargoType === 'soil' ? 1.7 : 1.6;
  return parseFloat((volumeM3 * coeff).toFixed(2));
}

export function calculate(
  totalDistanceKm: number,
  weightTon: number,
  cargoType: CargoType,
  volumeM3: number,
  includeCargoPrice: boolean,
  gravelType: GravelType
): CalcResult {
  const truck = determineTruck(weightTon);
  const excessKm = Math.max(0, totalDistanceKm - BASE_DISTANCE_KM);
  const base = BASE_PRICE[truck];
  const excess = calcExcessPrice(excessKm, truck);
  const deliveryTotal = base + excess;

  let cargoPrice: number | null = null;
  if (includeCargoPrice) {
    cargoPrice = calcCargoPrice(cargoType, weightTon, volumeM3, gravelType);
  }

  const grandTotal = deliveryTotal + (cargoPrice ?? 0);

  return {
    truckType: truck,
    totalDistanceKm,
    excessKm,
    basePrice: base,
    excessPrice: excess,
    deliveryTotal,
    cargoPrice,
    grandTotal,
  };
}
