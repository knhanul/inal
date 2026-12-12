/**
 * 시간당 강수량·적설을 기상청 예보 용어로 풀어 주는 도우미.
 *
 * 기준(기상청 날씨누리 「예보 용어」, 1시간 강수량·적설):
 * - 비: 약한 비 3mm 미만, 비 3~15mm 미만, 강한 비 15~30mm 미만, 매우 강한 비 30mm 이상
 * - 눈: 눈 1cm 미만, 많은 눈 1cm 이상
 * 단기예보 PCP·초단기 RN1 값은 '1mm 미만', '6.0mm', '30.0~50.0mm', '50.0mm 이상' 같은 글자로 온다.
 */

export type RainLevel = 0 | 1 | 2 | 3 | 4;

export interface RainInfo {
  /** 0 없음, 1 약한 비·눈, 2 비·많은 눈, 3 강한 비, 4 매우 강한 비 */
  level: RainLevel;
  /** 상세 화면용 양: '1mm 미만', '6mm', '30~50mm', '50mm 이상', '2cm' */
  amountText: string | null;
  /** 좁은 칸용 양: '<1mm', '6mm', '30~50mm', '50mm+' */
  amountShort: string | null;
  /** 기상청 강도 말: '약한 비', '비', '강한 비', '매우 강한 비', '눈', '많은 눈' */
  intensityText: string | null;
  isSnow: boolean;
  /** 합계에 더할 수 있는 mm(범위·미만이면 아래쪽 값, 눈이면 null) */
  mmLowerBound: number | null;
  /** 정확한 숫자가 아닌 범위·미만·이상 표기였는지 */
  isApprox: boolean;
}

export const RAIN_SCALE_TEXT = '시간당 3mm 미만 약한 비 · 3~15mm 비 · 15~30mm 강한 비 · 30mm 이상 매우 강한 비';

const NONE: RainInfo = {
  level: 0,
  amountText: null,
  amountShort: null,
  intensityText: null,
  isSnow: false,
  mmLowerBound: null,
  isApprox: false,
};

function trimNum(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10);
}

export function rainLevelFromMm(mm: number): RainLevel {
  if (!Number.isFinite(mm) || mm <= 0) return 0;
  if (mm < 3) return 1;
  if (mm < 15) return 2;
  if (mm < 30) return 3;
  return 4;
}

const RAIN_WORDS: Record<Exclude<RainLevel, 0>, string> = {
  1: '약한 비',
  2: '비',
  3: '강한 비',
  4: '매우 강한 비',
};

interface Parsed {
  value: number;
  upper?: number;
  kind: 'exact' | 'under' | 'range' | 'over';
}

/** '6.0mm', '1mm 미만', '30.0~50.0mm', '50.0mm 이상', '2.0cm', '1cm 미만' 해석 */
export function parseAmount(raw: unknown, unit: 'mm' | 'cm'): Parsed | null {
  if (raw == null) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) && raw > 0 ? { value: raw, kind: 'exact' } : null;
  const s = String(raw).replace(/\s+/g, ' ').trim();
  if (!s || /없음/.test(s)) return null;
  const re = new RegExp(unit, 'g');
  const body = s.replace(re, '').trim();
  const range = body.match(/^(\d+(?:\.\d+)?)\s*~\s*(\d+(?:\.\d+)?)$/);
  if (range) return { value: Number(range[1]), upper: Number(range[2]), kind: 'range' };
  const under = body.match(/^(\d+(?:\.\d+)?)\s*미만$/);
  if (under) return { value: Number(under[1]), kind: 'under' };
  const over = body.match(/^(\d+(?:\.\d+)?)\s*이상$/);
  if (over) return { value: Number(over[1]), kind: 'over' };
  const n = Number(body);
  if (Number.isFinite(n)) return n > 0 ? { value: n, kind: 'exact' } : null;
  return null;
}

function isSnowOnly(ptyLabel: string | null | undefined): boolean {
  if (!ptyLabel) return false;
  return ptyLabel.includes('눈') && !ptyLabel.includes('비');
}

/**
 * 한 시간 칸의 비(또는 눈) 정보를 만든다.
 * - pcpText/pcpMm: 서버 rt/forecast 의 hours[].pcp, hours[].pcpMm
 * - snoText: hours[].sno ('적설 없음', '1cm 미만', '2cm' …)
 * - ptyLabel: 강수형태('비', '눈', '비/눈', '소나기' …)
 */
export function describeRain(args: {
  pcpText?: unknown;
  pcpMm?: number | null;
  snoText?: unknown;
  ptyLabel?: string | null;
}): RainInfo {
  const { pcpText, pcpMm, snoText, ptyLabel } = args;

  if (isSnowOnly(ptyLabel)) {
    const snow = parseAmount(snoText, 'cm');
    if (snow) {
      const heavy = snow.kind === 'under' ? false : snow.value >= 1;
      const long =
        snow.kind === 'under'
          ? `${trimNum(snow.value)}cm 미만`
          : snow.kind === 'over'
          ? `${trimNum(snow.value)}cm 이상`
          : snow.kind === 'range'
          ? `${trimNum(snow.value)}~${trimNum(snow.upper!)}cm`
          : `${trimNum(snow.value)}cm`;
      const short =
        snow.kind === 'under'
          ? `<${trimNum(snow.value)}cm`
          : snow.kind === 'over'
          ? `${trimNum(snow.value)}cm+`
          : long;
      return {
        level: heavy ? 2 : 1,
        amountText: long,
        amountShort: short,
        intensityText: heavy ? '많은 눈' : '눈',
        isSnow: true,
        mmLowerBound: null,
        isApprox: snow.kind !== 'exact',
      };
    }
  }

  let parsed: Parsed | null = null;
  if (typeof pcpMm === 'number' && Number.isFinite(pcpMm)) {
    parsed = pcpMm > 0 ? { value: pcpMm, kind: 'exact' } : null;
  } else {
    parsed = parseAmount(pcpText, 'mm');
  }
  if (!parsed) return NONE;

  let level: RainLevel;
  let long: string;
  let short: string;
  let lower: number;
  switch (parsed.kind) {
    case 'under':
      // '1mm 미만'은 기상청 기준으로 약한 비 구간
      level = 1;
      long = `${trimNum(parsed.value)}mm 미만`;
      short = `<${trimNum(parsed.value)}mm`;
      lower = 0;
      break;
    case 'range':
      level = rainLevelFromMm(parsed.value);
      long = `${trimNum(parsed.value)}~${trimNum(parsed.upper!)}mm`;
      short = long;
      lower = parsed.value;
      break;
    case 'over':
      level = rainLevelFromMm(parsed.value);
      long = `${trimNum(parsed.value)}mm 이상`;
      short = `${trimNum(parsed.value)}mm+`;
      lower = parsed.value;
      break;
    default:
      level = rainLevelFromMm(parsed.value);
      long = `${trimNum(parsed.value)}mm`;
      short = long;
      lower = parsed.value;
  }
  if (level === 0) return NONE;
  const mixed = !!ptyLabel && ptyLabel.includes('비') && ptyLabel.includes('눈');
  // 눈인데 적설 값이 없으면 강수량(물 기준)만 보여 주고 강도는 '눈'으로만 말한다.
  const snowNoDepth = isSnowOnly(ptyLabel);
  return {
    level: snowNoDepth ? 1 : level,
    amountText: long,
    amountShort: short,
    intensityText: snowNoDepth ? '눈' : mixed ? '비/눈' : RAIN_WORDS[level as Exclude<RainLevel, 0>],
    isSnow: snowNoDepth,
    mmLowerBound: lower,
    isApprox: parsed.kind !== 'exact',
  };
}

export interface RainSpanSummary {
  /** 예: '15~18시 비 · 합계 약 6mm · 가장 셀 때 16시 강한 비' */
  text: string;
  peakLevel: RainLevel;
}

/** 여러 칸을 묶어 한 줄 요약. 비·눈 칸이 없으면 null. */
export function summarizeRainSlots(
  slots: Array<{ timeLabel: string; rain?: RainInfo | null }>
): RainSpanSummary | null {
  const wet = slots.filter((s) => s.rain && s.rain.level > 0);
  if (wet.length === 0) return null;
  const first = wet[0];
  const last = wet[wet.length - 1];
  const span = first === last ? first.timeLabel : `${first.timeLabel.replace(/시$/, '')}~${last.timeLabel}`;
  const allSnow = wet.every((s) => s.rain!.isSnow);
  const parts: string[] = [`${span} ${allSnow ? '눈' : '비'} 소식`];

  const rainy = wet.filter((s) => !s.rain!.isSnow);
  if (rainy.length > 0) {
    const sum = rainy.reduce((a, s) => a + (s.rain!.mmLowerBound ?? 0), 0);
    const hasOver = rainy.some((s) => s.rain!.isApprox && (s.rain!.mmLowerBound ?? 0) > 0);
    if (sum < 1) parts.push('합계 1mm 미만');
    else parts.push(hasOver ? `합계 ${trimNum(Math.round(sum))}mm 이상` : `합계 약 ${trimNum(Math.round(sum))}mm`);
  }

  let peak = wet[0];
  for (const s of wet) if (s.rain!.level > peak.rain!.level) peak = s;
  if (wet.length > 1) parts.push(`가장 셀 때 ${peak.timeLabel} ${peak.rain!.intensityText}`);
  else parts.push(peak.rain!.intensityText || '');
  return { text: parts.filter(Boolean).join(' · '), peakLevel: peak.rain!.level };
}

/**
 * 우산 가이드: 기상청 강도 단계에 서비스가 붙인 한 줄(참고용).
 * 강도 기준은 기상청 것이고 문장은 서비스 표현이므로 화면에 '참고용'을 함께 보인다.
 */
export function umbrellaGuide(level: RainLevel, isSnow: boolean): string | null {
  if (level <= 0) return null;
  if (isSnow) return level >= 2 ? '눈이 많이 와요. 미끄럼과 빙판길을 조심하세요' : '눈이 조금 와요. 길이 미끄러울 수 있어요';
  if (level === 1) return '작은 우산이면 충분해요';
  if (level === 2) return '우산을 써도 바지 밑단이 젖을 수 있어요';
  if (level === 3) return '우산이 버거울 만큼 내려요. 물웅덩이를 피하세요';
  return '외출을 줄이고 낮은 곳 침수에 주의하세요';
}

/** 여러 칸 중 가장 센 비(눈)로 우산 가이드를 고른다. */
export function umbrellaGuideForSlots(slots: Array<{ rain?: RainInfo | null }>): string | null {
  let peak: RainInfo | null = null;
  for (const s of slots) {
    if (s.rain && s.rain.level > 0 && (!peak || s.rain.level > peak.level || (peak.isSnow && !s.rain.isSnow))) peak = s.rain;
  }
  return peak ? umbrellaGuide(peak.level, peak.isSnow) : null;
}
