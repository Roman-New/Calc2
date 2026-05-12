import { useState, useEffect, useRef, useCallback } from 'react';
import type { CargoType, GravelType, GeocodingSuggestion, RouteResult } from './types';
import { geocode, getRoute } from './utils/graphhopper';
import { calculate, calcWeight, BASE_DISTANCE_KM } from './utils/calc';
import MapView from './components/MapView';

const CARGO_LABELS: Record<CargoType, string> = {
  sand: 'Песок',
  crushed_stone: 'Щебень',
  gravel: 'Гравий',
  soil: 'Грунт',
};

function fmt(n: number) {
  return n.toLocaleString('ru-RU', { maximumFractionDigits: 0 });
}

export default function App() {
  /* ── Form state ─────────────────────────────────────── */
  const [cargoType, setCargoType] = useState<CargoType>('sand');
  const [volumeM3, setVolumeM3] = useState('');
  const [weightTon, setWeightTon] = useState('');
  const [addressInput, setAddressInput] = useState('');
  const [selectedAddress, setSelectedAddress] = useState<GeocodingSuggestion | null>(null);
  const [viaNewBridge, setViaNewBridge] = useState(false);
  const [viaKomintern, setViaKomintern] = useState(false);
  const [includeCargoPrice, setIncludeCargoPrice] = useState(false);
  const [gravelType, setGravelType] = useState<GravelType>('limestone');

  /* ── Geocoding ──────────────────────────────────────── */
  const [suggestions, setSuggestions] = useState<GeocodingSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const geocodeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  /* ── Route ──────────────────────────────────────────── */
  const [routeResult, setRouteResult] = useState<RouteResult | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  /* ── Derived: calculation ───────────────────────────── */
  const w = parseFloat(weightTon);
  const v = parseFloat(volumeM3) || 0;
  const calcResult = (() => {
    if (!selectedAddress || !routeResult) return null;
    if (!w || w <= 0) return null;
    return calculate(routeResult.distanceKm, w, cargoType, v, includeCargoPrice, gravelType);
  })();

  /* ── Auto-weight from volume ────────────────────────── */
  useEffect(() => {
    const vol = parseFloat(volumeM3);
    if (!isNaN(vol) && vol > 0) {
      setWeightTon(String(calcWeight(cargoType, vol)));
    }
  }, [volumeM3, cargoType]);

  /* ── Reset Komintern when New Bridge unchecked ──────── */
  useEffect(() => {
    if (!viaNewBridge) setViaKomintern(false);
  }, [viaNewBridge]);

  /* ── Route calculation ──────────────────────────────── */
  const buildRoute = useCallback(async (
    addr: GeocodingSuggestion,
    bridge: boolean,
    komintern: boolean
  ) => {
    setRouteLoading(true);
    setRouteError(null);
    try {
      const r = await getRoute({ lat: addr.lat, lon: addr.lon }, bridge, komintern);
      setRouteResult(r);
    } catch (e: any) {
      setRouteError(e.message || 'Ошибка расчёта маршрута');
      setRouteResult(null);
    } finally {
      setRouteLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedAddress) buildRoute(selectedAddress, viaNewBridge, viaKomintern);
  }, [selectedAddress, viaNewBridge, viaKomintern, buildRoute]);

  /* ── Geocoding with debounce ────────────────────────── */
  const handleAddressChange = (val: string) => {
    setAddressInput(val);
    if (selectedAddress && val !== selectedAddress.name) {
      setSelectedAddress(null);
      setRouteResult(null);
      setRouteError(null);
    }
    if (geocodeTimer.current) clearTimeout(geocodeTimer.current);
    if (val.length < 3) { setSuggestions([]); return; }
    geocodeTimer.current = setTimeout(async () => {
      setGeocoding(true);
      try {
        const res = await geocode(val);
        setSuggestions(res);
        setShowSuggestions(true);
      } catch { setSuggestions([]); }
      finally { setGeocoding(false); }
    }, 420);
  };

  const handleSelectSuggestion = (s: GeocodingSuggestion) => {
    setAddressInput(s.name);
    setSelectedAddress(s);
    setSuggestions([]);
    setShowSuggestions(false);
  };

  const clearAddress = () => {
    setAddressInput('');
    setSelectedAddress(null);
    setRouteResult(null);
    setRouteError(null);
    setSuggestions([]);
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (suggestionsRef.current && !suggestionsRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const truckLabel = calcResult?.truckType === 'kamaz' ? 'Камаз' : 'Шахман';

  /* ── Render ─────────────────────────────────────────── */
  return (
    <div className="min-h-screen" style={{ background: '#f0f2f5', fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" }}>

      {/* ── HEADER ── */}
      <header style={{ background: '#1e3a5f', borderBottom: '3px solid #2563eb' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', padding: '1rem 1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{ width: 4, height: 32, background: '#2563eb' }} />
              <div>
                <h1 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#fff', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                  Калькулятор доставки сыпучих грузов
                </h1>
                <p style={{ margin: 0, fontSize: '0.7rem', color: '#7eb3e0', letterSpacing: '0.12em', textTransform: 'uppercase', marginTop: 2 }}>
                  г. Киров · Промышленная логистика
                </p>
              </div>
            </div>
          </div>
          <div className="kpi-row" style={{ textAlign: 'right', display: 'flex', gap: '1.5rem' }}>
            <Kpi label="Базовое расстояние" value={`${BASE_DISTANCE_KM} км`} />
            <Kpi label="Склад (база)" value="г. Киров" />
          </div>
        </div>
      </header>

      <div style={{ maxWidth: 1280, margin: '0 auto', padding: '1.5rem 1rem' }}>
        <div className="responsive-grid">

          {/* ── LEFT COLUMN ─────────────────────────────────── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

            {/* Параметры груза */}
            <Card title="Параметры груза">
              <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>

                <Field label="Вид груза">
                  <select
                    value={cargoType}
                    onChange={e => {
                      setCargoType(e.target.value as CargoType);
                      setVolumeM3('');
                      setWeightTon('');
                    }}
                    className="gh-input"
                  >
                    {(Object.entries(CARGO_LABELS) as [CargoType, string][]).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </Field>

                <Field
                  label="Объём груза"
                  badge="м³"
                  hint={`Коэф. плотности: ×${cargoType === 'soil' ? '1.7' : '1.6'}`}
                >
                  <input
                    type="number" min="0" step="0.1"
                    placeholder="0.0"
                    value={volumeM3}
                    onChange={e => setVolumeM3(e.target.value)}
                    className="gh-input"
                  />
                </Field>

                <Field label="Вес груза" badge="тонн" hint="Авто из объёма или ввод вручную">
                  <input
                    type="number" min="0" step="0.01"
                    placeholder="0.00"
                    value={weightTon}
                    onChange={e => setWeightTon(e.target.value)}
                    className="gh-input"
                  />
                </Field>

                {/* Truck indicator pill */}
                {w > 0 && (
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: '0.625rem',
                    padding: '0.625rem 0.875rem',
                    background: w <= 16 ? '#eff6ff' : '#fdf4ff',
                    border: `1.5px solid ${w <= 16 ? '#bfdbfe' : '#e9d5ff'}`,
                  }}>
                    <div style={{
                      width: 8, height: 8, borderRadius: '50%',
                      background: w <= 16 ? '#2563eb' : '#7c3aed',
                      flexShrink: 0,
                    }} />
                    <div style={{ fontSize: '0.8125rem', color: '#374151' }}>
                      Тип ТС:{' '}
                      <strong style={{ color: w <= 16 ? '#1d4ed8' : '#6d28d9' }}>
                        {w <= 16 ? `Камаз — до 16 т (${w.toFixed(2)} т)` : `Шахман — свыше 16 т (${w.toFixed(2)} т)`}
                      </strong>
                    </div>
                  </div>
                )}
              </div>
            </Card>

            {/* Маршрут доставки */}
            <Card title="Маршрут доставки">
              <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>

                <Field label="Место разгрузки">
                  <div style={{ position: 'relative' }} ref={suggestionsRef}>
                    <input
                      type="text"
                      placeholder="Введите адрес в г. Киров..."
                      value={addressInput}
                      onChange={e => handleAddressChange(e.target.value)}
                      onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                      className="gh-input"
                      style={{
                        paddingRight: '2.5rem',
                        borderColor: selectedAddress ? '#2563eb' : undefined,
                        background: selectedAddress ? '#eff6ff' : undefined,
                      }}
                    />
                    <div style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', display: 'flex', alignItems: 'center' }}>
                      {geocoding && <Spinner />}
                      {selectedAddress && !geocoding && (
                        <button
                          onClick={clearAddress}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, lineHeight: 1, color: '#9ca3af' }}
                          title="Очистить"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                          </svg>
                        </button>
                      )}
                    </div>

                    {/* Dropdown suggestions */}
                    {showSuggestions && suggestions.length > 0 && (
                      <div style={{
                        position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100,
                        background: '#fff', border: '1.5px solid #2563eb',
                        borderTop: 'none', boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                        maxHeight: 220, overflowY: 'auto',
                      }}>
                        {suggestions.map((s, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => handleSelectSuggestion(s)}
                            style={{
                              display: 'block', width: '100%', textAlign: 'left',
                              padding: '0.625rem 0.875rem',
                              fontSize: '0.8125rem', color: '#374151',
                              background: 'none', border: 'none',
                              borderBottom: i < suggestions.length - 1 ? '1px solid #f3f4f6' : 'none',
                              cursor: 'pointer',
                            }}
                            onMouseEnter={e => (e.currentTarget.style.background = '#eff6ff')}
                            onMouseLeave={e => (e.currentTarget.style.background = 'none')}
                          >
                            {s.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {selectedAddress && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.375rem' }}>
                      <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#22c55e', flexShrink: 0 }} />
                      <span style={{ fontSize: '0.72rem', color: '#16a34a' }}>Адрес подтверждён · маршрут строится</span>
                    </div>
                  )}
                </Field>

                {/* Via points */}
                <div>
                  <div style={{ fontSize: '0.65rem', fontWeight: 700, color: '#9ca3af', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: '0.625rem' }}>
                    Промежуточные точки
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <CheckRow
                      id="bridge"
                      label="Через Новый мост"
                      sub="58.671312, 49.649983"
                      checked={viaNewBridge}
                      onChange={setViaNewBridge}
                    />
                    <CheckRow
                      id="komintern"
                      label="Через Коминтерн"
                      sub={viaNewBridge ? '58.656871, 49.692628' : 'Доступно только с "Новым мостом"'}
                      checked={viaKomintern}
                      onChange={setViaKomintern}
                      disabled={!viaNewBridge}
                    />
                  </div>
                </div>

                {/* Route status */}
                {routeLoading && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem', color: '#6b7280' }}>
                    <Spinner /> Строим маршрут...
                  </div>
                )}
                {routeError && (
                  <div style={{ fontSize: '0.8rem', color: '#dc2626', background: '#fef2f2', border: '1px solid #fecaca', padding: '0.625rem 0.875rem' }}>
                    {routeError}
                  </div>
                )}
                {routeResult && !routeLoading && (
                  <div style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    padding: '0.75rem 1rem',
                    background: '#f0f4f8', border: '1px solid #d1d9e0',
                  }}>
                    <span style={{ fontSize: '0.8125rem', color: '#6b7280' }}>Расстояние маршрута</span>
                    <span style={{ fontSize: '1.25rem', fontWeight: 800, color: '#1e3a5f', fontVariantNumeric: 'tabular-nums' }}>
                      {routeResult.distanceKm.toFixed(2)} км
                    </span>
                  </div>
                )}
              </div>
            </Card>

            {/* Дополнительно */}
            <Card title="Дополнительные опции">
              <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <CheckRow
                  id="cargo-cost"
                  label="Рассчитать стоимость груза?"
                  checked={includeCargoPrice}
                  onChange={setIncludeCargoPrice}
                />

                {includeCargoPrice && cargoType === 'crushed_stone' && (
                  <Field label="Вид щебня">
                    <select
                      value={gravelType}
                      onChange={e => setGravelType(e.target.value as GravelType)}
                      className="gh-input"
                    >
                      <option value="limestone">Известняковый / Шлаковый — 2 000 ₽/т</option>
                      <option value="granite">Гранитный — 3 200 ₽/т</option>
                    </select>
                  </Field>
                )}

                {includeCargoPrice && (
                  <div style={{ fontSize: '0.75rem', color: '#6b7280', background: '#f9fafb', border: '1px solid #e5e7eb', padding: '0.625rem 0.875rem', lineHeight: 1.5 }}>
                    {cargoType === 'sand' && '🪨 Стоимость песка: Вес (т) × 350 ₽/т'}
                    {cargoType === 'crushed_stone' && gravelType === 'granite' && '🪨 Стоимость щебня: Вес (т) × 3 200 ₽/т (гранитный)'}
                    {cargoType === 'crushed_stone' && gravelType !== 'granite' && '🪨 Стоимость щебня: Вес (т) × 2 000 ₽/т (известняк/шлак)'}
                    {cargoType === 'gravel' && '🪨 Стоимость гравия: Вес (т) × 1 250 ₽/т'}
                    {cargoType === 'soil' && '🪨 Стоимость грунта: Объём (м³) × 1 000 ₽/м³'}
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* ── RIGHT COLUMN ─────────────────────────────── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>

            {/* MAP */}
            <Card title="Карта маршрута">
              <div style={{ height: 420, position: 'relative' }}>
                <MapView
                  routePoints={routeResult?.routePoints ?? []}
                  destination={selectedAddress ? { lat: selectedAddress.lat, lon: selectedAddress.lon } : null}
                  viaNewBridge={viaNewBridge}
                  viaKomintern={viaKomintern}
                />
              </div>
              {/* Legend */}
              <div style={{
                display: 'flex', flexWrap: 'wrap', gap: '1rem',
                padding: '0.5rem 1rem',
                background: '#f9fafb', borderTop: '1px solid #e5e7eb',
                fontSize: '0.7rem', color: '#6b7280',
              }}>
                <LegendDot color="#1e3a5f" label="Склад (С)" />
                {viaNewBridge && <LegendDot color="#2563eb" label="Новый мост (М)" />}
                {viaNewBridge && viaKomintern && <LegendDot color="#2563eb" label="Коминтерн (К)" />}
                {selectedAddress && <LegendDot color="#dc2626" label="Место разгрузки (Б)" />}
                {routeResult && <LegendDot color="#2563eb" label="Маршрут" line />}
              </div>
            </Card>

            {/* RESULT */}
            {calcResult ? (
              <div style={{ border: '1px solid #d1d9e0', background: '#fff', boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}>
                {/* Header bar */}
                <div style={{
                  background: '#1e3a5f', color: '#fff',
                  padding: '1rem 1.25rem',
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                }}>
                  <div>
                    <div style={{ fontSize: '0.65rem', color: '#7eb3e0', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 2 }}>Транспортное средство</div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 800, letterSpacing: '0.02em' }}>
                      Перевозка {truckLabel}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.65rem', color: '#7eb3e0', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Вес груза</div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{w.toFixed(2)} т</div>
                  </div>
                </div>

                {/* KPI row */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', borderBottom: '1px solid #e5e7eb' }}>
                  <KpiCell label="Расстояние" value={`${calcResult.totalDistanceKm.toFixed(2)} км`} />
                  <KpiCell label={`База`} value={`${BASE_DISTANCE_KM} км`} border />
                  <KpiCell
                    label="Превышение"
                    value={calcResult.excessKm > 0 ? `+${calcResult.excessKm.toFixed(2)} км` : '— нет'}
                    accent={calcResult.excessKm > 0}
                    border
                  />
                </div>

                {/* Excess notice */}
                {calcResult.excessKm > 0 && (
                  <div style={{
                    margin: '0.875rem 1.25rem 0',
                    padding: '0.625rem 0.875rem',
                    background: '#fffbeb', border: '1px solid #fcd34d',
                    fontSize: '0.8125rem', color: '#92400e',
                  }}>
                    Базовое расстояние <strong>{BASE_DISTANCE_KM} км</strong> превышено на{' '}
                    <strong>{calcResult.excessKm.toFixed(2)} км</strong>
                  </div>
                )}

                {/* Price breakdown */}
                <div style={{ margin: '0.875rem 1.25rem 0', border: '1px solid #e5e7eb' }}>
                  <PriceRow label="Базовая стоимость перевозки" value={`${fmt(calcResult.basePrice)} ₽`} />
                  <PriceRow
                    label={`Доплата свыше ${BASE_DISTANCE_KM} км (${calcResult.excessKm.toFixed(2)} км)`}
                    value={calcResult.excessPrice > 0 ? `${fmt(calcResult.excessPrice)} ₽` : '—'}
                    muted={calcResult.excessPrice === 0}
                  />
                  <PriceRow label="Итого доставка" value={`${fmt(calcResult.deliveryTotal)} ₽`} bold />
                  {calcResult.cargoPrice !== null && (
                    <>
                      <PriceRow
                        label={`Стоимость ${CARGO_LABELS[cargoType].toLowerCase()}`}
                        value={`${fmt(calcResult.cargoPrice)} ₽`}
                      />
                      <PriceRow
                        label="Общая стоимость"
                        value={`${fmt(calcResult.grandTotal)} ₽`}
                        highlight
                      />
                    </>
                  )}
                </div>

                {/* Summary line */}
                <div style={{ padding: '0.75rem 1.25rem', fontSize: '0.72rem', color: '#9ca3af', borderTop: '1px solid #f3f4f6', marginTop: '0.875rem' }}>
                  {fmt(calcResult.basePrice)} ₽ базово
                  {calcResult.excessPrice > 0 && ` + ${fmt(calcResult.excessPrice)} ₽ свыше ${BASE_DISTANCE_KM} км`}
                  {calcResult.cargoPrice !== null && ` + ${fmt(calcResult.cargoPrice)} ₽ стоимость ${CARGO_LABELS[cargoType].toLowerCase()}`}
                </div>
              </div>
            ) : (
              /* Empty state */
              <div style={{
                background: '#fff', border: '1px solid #d1d9e0',
                padding: '3rem 1.5rem',
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.875rem',
                textAlign: 'center',
              }}>
                <div style={{
                  width: 52, height: 52,
                  border: '2px solid #e5e7eb', background: '#f9fafb',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#d1d9e0" strokeWidth="1.5">
                    <rect x="2" y="3" width="20" height="14" rx="2" />
                    <path d="M8 21h8M12 17v4" />
                    <path d="M7 8h10M7 12h6" />
                  </svg>
                </div>
                <div>
                  <p style={{ margin: 0, fontWeight: 700, color: '#374151', fontSize: '0.9rem' }}>Результат расчёта появится здесь</p>
                  <p style={{ margin: '0.375rem 0 0', color: '#9ca3af', fontSize: '0.8rem' }}>
                    Укажите адрес разгрузки и вес груза
                  </p>
                </div>
                <ol style={{ margin: '0.5rem 0 0', padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.375rem', fontSize: '0.78rem', color: '#6b7280' }}>
                  {[
                    !w && '1. Введите вес или объём груза',
                    !selectedAddress && '2. Выберите адрес разгрузки',
                    (!calcResult && w > 0 && selectedAddress) && '3. Дождитесь построения маршрута',
                  ].filter(Boolean).map((step, i) => (
                    <li key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <div style={{ width: 5, height: 5, borderRadius: '50%', background: '#d1d9e0', flexShrink: 0 }} />
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {/* Tariff table */}
            <Card title={`Тарифная сетка — доплата сверх ${BASE_DISTANCE_KM} км`}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8125rem' }}>
                <thead>
                  <tr style={{ background: '#f0f4f8', borderBottom: '1px solid #d1d9e0' }}>
                    <Th>Интервал превышения</Th>
                    <Th right>Камаз (≤16 т)</Th>
                    <Th right>Шахман (&gt;16 т)</Th>
                  </tr>
                </thead>
                <tbody>
                  <Tr r="0 – 5 км" k="180 ₽/км" s="250 ₽/км" hi={calcResult ? (calcResult.excessKm > 0 && calcResult.excessKm <= 5) : false} />
                  <Tr r="5 – 15 км" k="100 ₽/км" s="130 ₽/км" hi={calcResult ? (calcResult.excessKm > 5 && calcResult.excessKm <= 15) : false} />
                  <Tr r="15 – 35 км" k="75 ₽/км" s="90 ₽/км" hi={calcResult ? (calcResult.excessKm > 15 && calcResult.excessKm <= 35) : false} />
                  <Tr r="Свыше 35 км" k="55 ₽/км" s="65 ₽/км" hi={calcResult ? (calcResult.excessKm > 35) : false} />
                </tbody>
              </table>
              <div style={{ padding: '0.5rem 1rem', background: '#f9fafb', borderTop: '1px solid #e5e7eb', fontSize: '0.7rem', color: '#9ca3af' }}>
                Базовые цены: Камаз — 5 500 ₽, Шахман — 7 500 ₽ · Превышение округляется до ближайших 100 ₽ вверх
              </div>
            </Card>

          </div>
        </div>
      </div>

      {/* ── FOOTER ── */}
      <footer style={{ borderTop: '1px solid #e5e7eb', background: '#fff', marginTop: '1.5rem' }}>
        <div style={{ maxWidth: 1280, margin: '0 auto', padding: '0.875rem 1.5rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.72rem', color: '#9ca3af' }}>
            Калькулятор доставки сыпучих грузов · г. Киров
          </span>
          <span style={{ fontSize: '0.72rem', color: '#9ca3af' }}>
            Маршрутизация: GraphHopper Directions API
          </span>
        </div>
      </footer>

      {/* Global styles injected via style tag */}
      <style>{`
        .gh-input {
          width: 100%;
          padding: 0.5rem 0.75rem;
          font-size: 0.875rem;
          line-height: 1.5;
          color: #1f2937;
          background: #fff;
          border: 1.5px solid #d1d9e0;
          border-radius: 0;
          outline: none;
          font-family: inherit;
          transition: border-color 0.15s, box-shadow 0.15s;
          -webkit-appearance: none;
          appearance: none;
        }
        .gh-input:focus {
          border-color: #2563eb;
          box-shadow: 0 0 0 3px rgba(37,99,235,0.08);
        }
        .gh-input::placeholder { color: #9ca3af; }
        select.gh-input {
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%236b7280' stroke-width='2'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: right 0.75rem center;
          padding-right: 2.25rem;
          cursor: pointer;
        }
        input[type='number']::-webkit-inner-spin-button,
        input[type='number']::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
        input[type='number'] { -moz-appearance: textfield; }
        .responsive-grid {
          display: grid;
          grid-template-columns: minmax(300px, 400px) 1fr;
          gap: 1.25rem;
          align-items: start;
        }
        @media (max-width: 960px) {
          .responsive-grid {
            grid-template-columns: 1fr !important;
          }
        }
        @media (max-width: 480px) {
          .kpi-row { display: none !important; }
          .header-inner { flex-direction: column; align-items: flex-start !important; }
        }
      `}</style>
    </div>
  );
}

/* ─── Sub-components ──────────────────────────────────────────────────────── */

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ background: '#fff', border: '1px solid #d1d9e0', boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}>
      <div style={{
        padding: '0.625rem 1.25rem',
        borderBottom: '1px solid #e5e7eb',
        background: '#f9fafb',
      }}>
        <h2 style={{ margin: 0, fontSize: '0.65rem', fontWeight: 700, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
          {title}
        </h2>
      </div>
      {children}
    </div>
  );
}

function Field({ label, badge, hint, children }: {
  label: string;
  badge?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: '0.375rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
          <label style={{ fontSize: '0.72rem', fontWeight: 700, color: '#374151', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            {label}
          </label>
          {badge && (
            <span style={{ fontSize: '0.65rem', fontWeight: 600, color: '#fff', background: '#6b7280', padding: '0.05rem 0.35rem' }}>
              {badge}
            </span>
          )}
        </div>
        {hint && <span style={{ fontSize: '0.65rem', color: '#9ca3af' }}>{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function CheckRow({ id, label, sub, checked, onChange, disabled }: {
  id: string;
  label: string;
  sub?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label
      htmlFor={id}
      style={{
        display: 'flex', alignItems: 'flex-start', gap: '0.625rem',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.45 : 1,
        padding: '0.5rem 0.625rem',
        border: `1px solid ${checked && !disabled ? '#bfdbfe' : '#e5e7eb'}`,
        background: checked && !disabled ? '#eff6ff' : '#fafafa',
        transition: 'background 0.1s, border-color 0.1s',
      }}
    >
      <input
        type="checkbox" id={id}
        checked={checked}
        onChange={e => !disabled && onChange(e.target.checked)}
        disabled={disabled}
        style={{ display: 'none' }}
      />
      {/* Custom checkbox */}
      <div style={{
        width: 16, height: 16, flexShrink: 0, marginTop: 2,
        border: `2px solid ${checked && !disabled ? '#2563eb' : '#9ca3af'}`,
        background: checked && !disabled ? '#2563eb' : '#fff',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'background 0.1s, border-color 0.1s',
      }}>
        {checked && !disabled && (
          <svg width="9" height="7" viewBox="0 0 9 7" fill="none">
            <path d="M1 3.5L3.2 5.7L8 1" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </div>
      <div>
        <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#1f2937' }}>{label}</div>
        {sub && <div style={{ fontSize: '0.7rem', color: '#9ca3af', marginTop: 1 }}>{sub}</div>}
      </div>
    </label>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ textAlign: 'right' }}>
      <div style={{ fontSize: '0.6rem', color: '#7eb3e0', textTransform: 'uppercase', letterSpacing: '0.1em' }}>{label}</div>
      <div style={{ fontSize: '0.875rem', fontWeight: 700, color: '#fff', marginTop: 1 }}>{value}</div>
    </div>
  );
}

function KpiCell({ label, value, accent, border }: { label: string; value: string; accent?: boolean; border?: boolean }) {
  return (
    <div style={{
      padding: '0.75rem 1rem',
      borderLeft: border ? '1px solid #e5e7eb' : undefined,
      background: '#f9fafb',
    }}>
      <div style={{ fontSize: '0.65rem', color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 2 }}>{label}</div>
      <div style={{ fontSize: '1rem', fontWeight: 800, color: accent ? '#2563eb' : '#1e3a5f', fontVariantNumeric: 'tabular-nums' }}>{value}</div>
    </div>
  );
}

function PriceRow({ label, value, bold, highlight, muted }: {
  label: string;
  value: string;
  bold?: boolean;
  highlight?: boolean;
  muted?: boolean;
}) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '0.625rem 0.875rem',
      background: highlight ? '#1e3a5f' : 'transparent',
      borderBottom: '1px solid #f3f4f6',
    }}>
      <span style={{ fontSize: '0.8125rem', color: highlight ? '#7eb3e0' : muted ? '#9ca3af' : '#374151' }}>
        {label}
      </span>
      <span style={{
        fontSize: highlight ? '1.1rem' : '0.875rem',
        fontWeight: highlight || bold ? 800 : 500,
        color: highlight ? '#fff' : muted ? '#9ca3af' : '#1e3a5f',
        fontVariantNumeric: 'tabular-nums',
      }}>
        {value}
      </span>
    </div>
  );
}

function Th({ children, right }: { children: React.ReactNode; right?: boolean }) {
  return (
    <th style={{
      padding: '0.625rem 1rem',
      textAlign: right ? 'right' : 'left',
      fontSize: '0.65rem', fontWeight: 700, color: '#6b7280',
      textTransform: 'uppercase', letterSpacing: '0.08em',
    }}>
      {children}
    </th>
  );
}

function Tr({ r, k, s, hi }: { r: string; k: string; s: string; hi: boolean }) {
  return (
    <tr style={{ background: hi ? '#eff6ff' : 'transparent', borderBottom: '1px solid #f3f4f6' }}>
      <td style={{ padding: '0.5rem 1rem', color: hi ? '#1d4ed8' : '#374151', fontWeight: hi ? 600 : 400 }}>{r}</td>
      <td style={{ padding: '0.5rem 1rem', textAlign: 'right', color: '#1e3a5f', fontWeight: 600 }}>{k}</td>
      <td style={{ padding: '0.5rem 1rem', textAlign: 'right', color: '#1e3a5f', fontWeight: 600 }}>{s}</td>
    </tr>
  );
}

function LegendDot({ color, label, line }: { color: string; label: string; line?: boolean }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
      {line ? (
        <div style={{ width: 16, height: 3, background: color, flexShrink: 0, opacity: 0.85 }} />
      ) : (
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: color, flexShrink: 0 }} />
      )}
      <span>{label}</span>
    </div>
  );
}

function Spinner() {
  return (
    <svg style={{ animation: 'spin 0.8s linear infinite' }} width="15" height="15" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" stroke="#e5e7eb" strokeWidth="3" />
      <path fill="#2563eb" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
      <style>{`@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>
    </svg>
  );
}
