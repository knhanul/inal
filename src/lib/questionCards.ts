/**
 * 이야기 탭 '질문으로 보는 날씨' 카드 만들기 — React 와 무관한 순수 함수.
 *
 * 기준 연대 규칙(weather.nuni.co.kr 질문 카드 qPick 과 같다):
 *  - 큰 숫자 = deltaLong. 일자료 첫해(1970)부터 온전한 해가 8개 이상인 가장 이른 연대(서울은 1970년대) 대비 최근 10년.
 *  - 작은 회색 줄 = 예전 기준(delta, 1990년대 대비). deltaLong 이 없거나 두 기준 연대가 같으면 회색 줄은 없다.
 *  - deltaLong 을 못 구하면(자료 부족) 예전 값(delta)만 쓴다.
 * 여기서는 숫자를 다시 계산하지 않는다. 서버가 준 delta·text 를 고르고 문구로 바꾼다.
 */
import type { ApiStatsDelta, ApiStatsHighlightCard, ApiStatsHighlightExtra, ApiStatsLifeHeatResponse, ApiStatsLifeWeekendResponse } from '../types/api';

export interface QuestionCardView {
  id: string;
  title: string;
  question?: string;
  /** 큰 숫자(부호·단위 포함). 예: '+1.7℃' */
  valueText: string;
  /** 작은 회색 줄. 예: '1990년대 대비 +0.9℃'. 없으면 null. */
  subText: string | null;
  /** 카드 아래 설명 한 줄(서버 문장) */
  description: string;
  badge: string;
  /** 비교에 쓴 기준·최근 구간 문구. 예: '1970~1979년 11.9℃ → 2016~2025년 13.7℃' */
  rangeText: string;
  /** 큰 숫자의 기준 연대 시작 연도 (없으면 null) */
  baselineFrom: number | null;
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const round1 = (v: number) => Math.round(v * 10) / 10;

export function signedText(v: number | null | undefined, unit = ''): string {
  if (!finite(v)) return '-';
  const r = round1(v);
  return `${r > 0 ? '+' : ''}${r}${unit}`;
}

/** 서버 qPick 과 같다: long 이 쓸 수 있으면 long 을 크게, 예전(legacy)은 기준 연대가 다를 때만 회색 줄로. */
export function pickDelta(long?: ApiStatsDelta | null, legacy?: ApiStatsDelta | null): { main: ApiStatsDelta | null; sub: ApiStatsDelta | null } {
  const main = long && long.available ? long : legacy ?? null;
  const sub = main && main === long && legacy && legacy.available && long!.baseline.from !== legacy.baseline.from ? legacy : null;
  return { main, sub };
}

const rangeOf = (d: ApiStatsDelta, unit: string, fmt: (m: number | null) => string = (m) => (finite(m) ? `${round1(m)}${unit}` : '-')) =>
  `${d.baseline.from}~${d.baseline.to}년 ${fmt(d.baseline.mean)} → ${d.recent.from}~${d.recent.to}년 ${fmt(d.recent.mean)}`;

export function buildHighlightCards(cards: ApiStatsHighlightCard[]): QuestionCardView[] {
  return cards.map((c, idx) => {
    const x = c as unknown as ApiStatsHighlightExtra & ApiStatsHighlightCard;
    const unit = x.metricInfo?.unit || x.unit || '';
    const { main, sub } = pickDelta(x.deltaLong, x.delta);
    const usingLong = !!main && main === x.deltaLong;
    const valueText = main && finite(main.delta) ? `${signedText(main.delta)}${main.unit || unit}` : c.value != null ? `${c.value}${c.unit || ''}` : '-';
    return {
      id: c.id || `hl-${idx}`,
      title: c.title || x.q || '기후 변화 질문',
      question: c.question || x.q,
      valueText,
      subText: sub && finite(sub.delta) ? `${sub.baseline.from}년대 대비 ${signedText(sub.delta)}${sub.unit || unit}` : null,
      description: (usingLong ? x.textLong : x.text) || c.description || x.text || '',
      badge: c.badge || x.periodLabel || '질문으로 보는 날씨',
      rangeText: main ? rangeOf(main, main.unit || unit) : '',
      baselineFrom: main ? main.baseline.from : null,
    };
  });
}

/** 연중 일(1~365)을 'M/D' 로. 서버 posToMdC 와 같은 규칙. */
export function posToMd(pos: number | null | undefined): string {
  if (!finite(pos)) return '';
  if (pos === 59.5) return '2/29';
  const p = ((Math.round(pos) - 1) % 365) + 1;
  const d = new Date(Date.UTC(2001, 0, p));
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
}

const shiftText = (d: ApiStatsDelta) => (finite(d.delta) ? (d.delta < 0 ? `${Math.abs(d.delta)}일 빨라짐` : d.delta > 0 ? `${d.delta}일 늦어짐` : '같음') : '-');

/** 더위가 더 일찍 찾아올까? — 첫 30℃ 이상 날의 이동. 서버 life/heat 의 firstDeltaLong(가장 이른 연대) 우선. */
export function buildHeatCard(heat: ApiStatsLifeHeatResponse | null | undefined): QuestionCardView | null {
  if (!heat) return null;
  const { main, sub } = pickDelta(heat.firstDeltaLong, heat.firstDelta);
  if (!main || !main.available) return null;
  return {
    id: 'life-heat',
    title: '더위가 더 일찍 찾아올까?',
    question: '더위가 더 일찍 찾아올까?',
    valueText: shiftText(main),
    subText: sub ? `${sub.baseline.from}년대 대비 ${shiftText(sub)}` : null,
    description: `첫 30℃ 이상 날 평균 ${main.baseline.from}~${main.baseline.to}년 ${posToMd(main.baseline.mean)} → ${main.recent.from}~${main.recent.to}년 ${posToMd(main.recent.mean)}`,
    badge: '생활 속 날씨 · 최고 30℃ 이상',
    rangeText: `${main.baseline.from}~${main.baseline.to}년 ${posToMd(main.baseline.mean)} → ${main.recent.from}~${main.recent.to}년 ${posToMd(main.recent.mean)}`,
    baselineFrom: main.baseline.from,
  };
}

/** 정말 주말마다 비가 올까? — 일자료 첫해부터 센 값(long)을 크게, 서버 기본(1990~)은 기간이 다를 때만 회색 줄. */
export function buildWeekendCard(
  long: ApiStatsLifeWeekendResponse | null | undefined,
  legacy: ApiStatsLifeWeekendResponse | null | undefined,
): QuestionCardView | null {
  const main = long && long.diff != null ? long : legacy && legacy.diff != null ? legacy : null;
  if (!main) return null;
  const sub = main === long && legacy && legacy.diff != null && legacy.fromYear !== long!.fromYear ? legacy : null;
  return {
    id: 'life-weekend',
    title: '정말 주말마다 비가 올까?',
    question: '정말 주말마다 비가 올까?',
    valueText: `${signedText(main.diff)}%p`,
    subText: sub ? `${sub.fromYear}년 이후만 보면 ${signedText(sub.diff)}%p` : null,
    description: `주말 ${main.weekend.share}% · 평일 ${main.weekday.share}% (${main.fromYear}~${main.toYear}년, 유효 관측일 중 강수일 비율)`,
    badge: '생활 속 날씨 · 주말 vs 평일',
    rangeText: `${main.fromYear}~${main.toYear}년`,
    baselineFrom: main.fromYear,
  };
}
