/**
 * 지역별 비교 카드의 변화량 문구.
 *  - 큰 숫자 = 서버가 고른 '가장 이른 기준 연대'(deltaLong·표의 dl{id}, 보통 1970년대) 대비 최근 10년.
 *  - 작은 괄호 = 예전 기준 1990년대 대비(delta·표의 d{id}). 두 기준 연대가 같거나 옛 응답(dl 없음)이면 한 줄만.
 * 숫자는 서버가 준 값을 그대로 쓰고 새로 계산하지 않는다.
 */
export interface RegionTableRow {
  [key: string]: unknown;
}


export function regionTableHasLong(rows: RegionTableRow[]): boolean {
  return rows.some((r) => r.dl108 != null);
}

/** 한 지점(id: '108' 등)의 표 값. 큰 값은 dl{id}(없으면 d{id}), 기준 이름은 base(없으면 fallbackBase). */
export function regionRowDelta(
  r: RegionTableRow,
  id: string,
  { hasLong, fallbackBase = '1990년대', legacyLabel = '1990년대' }: { hasLong: boolean; fallbackBase?: string; legacyLabel?: string },
): { base: string; value: unknown; legacy: unknown | null } {
  const base = hasLong && typeof r.base === 'string' && r.base ? r.base : fallbackBase;
  const long = r[`dl${id}`];
  const old = r[`d${id}`];
  const value = hasLong && long != null ? long : old;
  const legacy = hasLong && long != null && old != null && base !== legacyLabel ? old : null;
  return { base, value, legacy };
}

export function regionDeltaText(d: { base: string; value: unknown; legacy: unknown | null }, unit: string, legacyLabel = '1990년대'): string {
  const v = signedDelta(d.value, unit);
  return `${d.base} 대비 ${v}${d.legacy != null ? ` (${legacyLabel} 대비 ${signedDelta(d.legacy, unit)})` : ''}`;
}

/** 변화량 한 칸: 부호와 단위를 붙인다(1.9 → '+1.9℃'). 값이 없으면 '-'. */
export function signedDelta(value: unknown, unit: string): string {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  if (!Number.isFinite(n)) return '-';
  return `${n > 0 ? '+' : ''}${n}${unit}`;
}

