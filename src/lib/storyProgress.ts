/**
 * 이야기 둘러보기 기록(이 기기에만 저장, 서버로 보내지 않음).
 * - 본 이야기: materialHash 목록 → 새 이야기가 있으면 하단 '이야기' 탭에 점
 * - 이야기 도감: 이야기 종류(ruleId)별 처음 본 날
 * - 저장한 이야기(즐겨찾기)
 * - 오늘의 날씨 퀴즈: 날짜별 정답 여부와 연속 기록
 * - 내 날짜: 생일·기념일(월·일)
 */
import { useSyncExternalStore } from 'react';

export interface SavedStory {
  id: string;
  title: string;
  summary: string;
  stationName: string;
  savedAt: string;
}

export interface MyDate {
  id: string;
  month: number;
  day: number;
  label: string;
}

export interface StoryProgressState {
  seen: string[];
  dex: Record<string, string>;
  saved: SavedStory[];
  quiz: Record<string, boolean>;
  myDates: MyDate[];
}

const KEY = 'inal.storyProgress.v1';
const EMPTY: StoryProgressState = { seen: [], dex: {}, saved: [], quiz: {}, myDates: [] };

function load(): StoryProgressState {
  if (typeof window === 'undefined') return EMPTY;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const v = JSON.parse(raw) as Partial<StoryProgressState>;
    return {
      seen: Array.isArray(v.seen) ? v.seen.filter((x) => typeof x === 'string') : [],
      dex: v.dex && typeof v.dex === 'object' ? (v.dex as Record<string, string>) : {},
      saved: Array.isArray(v.saved) ? v.saved : [],
      quiz: v.quiz && typeof v.quiz === 'object' ? (v.quiz as Record<string, boolean>) : {},
      myDates: Array.isArray(v.myDates) ? v.myDates : [],
    };
  } catch {
    return EMPTY;
  }
}

let state: StoryProgressState = load();
const listeners = new Set<() => void>();

function commit(next: StoryProgressState) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* 저장 공간이 없어도 화면은 그대로 */
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useStoryProgress(): StoryProgressState {
  return useSyncExternalStore(subscribe, () => state, () => EMPTY);
}

export function todayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** 이야기를 봤다고 적고, 그 종류를 도감에 채운다. */
export function markStoriesSeen(stories: Array<{ id: string; ruleId?: string; materialHash?: string }>) {
  const seen = new Set(state.seen);
  const dex = { ...state.dex };
  let changed = false;
  for (const s of stories) {
    const h = s.materialHash || s.id;
    if (!seen.has(h)) {
      seen.add(h);
      changed = true;
    }
    const kind = dexKindOf(s.ruleId);
    if (kind && !dex[kind]) {
      dex[kind] = todayKey();
      changed = true;
    }
  }
  if (changed) commit({ ...state, seen: [...seen].slice(-300), dex });
}

export function hasUnseenStories(stories: Array<{ id: string; materialHash?: string }>, st: StoryProgressState = state): boolean {
  if (stories.length === 0) return false;
  const seen = new Set(st.seen);
  return stories.some((s) => !seen.has(s.materialHash || s.id));
}

export function isStorySaved(id: string, st: StoryProgressState = state): boolean {
  return st.saved.some((s) => s.id === id);
}

export function toggleSavedStory(story: Omit<SavedStory, 'savedAt'>) {
  if (state.saved.some((s) => s.id === story.id)) {
    commit({ ...state, saved: state.saved.filter((s) => s.id !== story.id) });
  } else {
    commit({ ...state, saved: [{ ...story, savedAt: todayKey() }, ...state.saved].slice(0, 50) });
  }
}

export function recordQuizAnswer(correct: boolean, date = todayKey()) {
  if (date in state.quiz) return;
  commit({ ...state, quiz: { ...state.quiz, [date]: correct } });
}

/** 오늘(또는 어제)까지 이어서 맞힌 날 수 */
export function quizStreak(st: StoryProgressState = state, now = new Date()): number {
  let n = 0;
  const d = new Date(now);
  if (!(todayKey(d) in st.quiz)) d.setDate(d.getDate() - 1);
  for (;;) {
    const k = todayKey(d);
    if (st.quiz[k] !== true) break;
    n += 1;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function addMyDate(month: number, day: number, label: string) {
  const clean = label.trim().slice(0, 20) || '내 날짜';
  const id = `${month}-${day}-${Date.now().toString(36)}`;
  commit({ ...state, myDates: [...state.myDates, { id, month, day, label: clean }].slice(0, 20) });
}

export function removeMyDate(id: string) {
  commit({ ...state, myDates: state.myDates.filter((d) => d.id !== id) });
}

export function myDateToday(st: StoryProgressState = state, now = new Date()): MyDate | null {
  return st.myDates.find((d) => d.month === now.getMonth() + 1 && d.day === now.getDate()) || null;
}

/** 이야기 도감 칸: 서버 이야기 규칙(ruleId)을 사람이 알아볼 종류로 묶는다. */
export const DEX_KINDS: Array<{ id: string; name: string; hint: string }> = [
  { id: 'now-anomaly', name: '지금 기온', hint: '지금 기온이 평소와 다른 날' },
  { id: 'T02', name: '쌀쌀한 아침', hint: '아침 최저기온이 낮은 날' },
  { id: 'T01', name: '큰 일교차', hint: '낮과 밤 기온 차가 큰 날' },
  { id: 'T03', name: '기온 급변', hint: '3시간 사이 기온이 크게 바뀐 날' },
  { id: 'H01', name: '건조·눅눅', hint: '습도가 평소와 다른 날' },
  { id: 'W01', name: '센 바람', hint: '바람이 평소보다 센 날' },
  { id: 'R04', name: '지금 내리는 비', hint: '비가 오는 시간' }, // 서버 R04 = 지금(1시간) 강수
  { id: 'L01', name: '출퇴근길 비', hint: '출퇴근 시간대 비 예보' },
  { id: 'R02', name: '연속 비', hint: '비 오는 날이 이어질 때' },
  { id: 'R01', name: '마른 날 이어짐', hint: '비 없는 날이 이어질 때' },
  { id: 'R03', name: '한 주 많은 비', hint: '최근 7일 비가 많을 때' }, // 서버 R03 = 최근 7일 강수량 합
  { id: 'S01', name: '눈 쌓인 날', hint: '눈이 새로 쌓인 날' },
  { id: 'N01', name: '더운 밤', hint: '밤에도 기온이 높을 때' },
  { id: 'C01', name: '하늘 바뀜', hint: '하늘 상태가 바뀌는 날' },
  { id: 'week', name: '이번 주 기온', hint: '한 주가 평소와 다를 때' },
  { id: 'record', name: '기록', hint: '같은 시기 기록에 닿은 날' },
  { id: 'region-deviation', name: '우리 지역만', hint: '다른 지역과 유독 다를 때' },
  { id: 'r5-vs-all', name: '최근 5년 변화', hint: '요즘 이맘때가 예전과 다를 때' },
  { id: 'ytd', name: '올해 누적', hint: '올해 기온·비 누적이 남다를 때' },
];

export function dexKindOf(ruleId: string | undefined): string | null {
  if (!ruleId) return null;
  if (ruleId === 'rec-obs' || ruleId === 'rec-fc') return 'record';
  if (ruleId.startsWith('ytd-')) return 'ytd';
  return DEX_KINDS.some((k) => k.id === ruleId) ? ruleId : null;
}
