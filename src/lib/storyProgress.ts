/**
 * 이야기 둘러보기 기록(이 기기에만 저장, 서버로 보내지 않음).
 * - 본 이야기: materialHash 목록 → 새 이야기가 있으면 하단 '이야기' 탭에 점
 * - 오늘의 날씨 퀴즈: 날짜별 정답 여부와 연속 기록
 * - 내 날짜: 생일·기념일(월·일)
 *
 * 예전에 쓰던 이야기 도감(dex)·저장한 이야기(saved)는 화면에서 뺐다. 이미 저장된 기기 자료가
 * 깨지지 않도록 저장 모양(필드)은 그대로 읽고 그대로 다시 쓰지만, 새로 채우지는 않는다.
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

/** 이야기를 봤다고 적는다(새 이야기 점). */
export function markStoriesSeen(stories: Array<{ id: string; materialHash?: string }>) {
  const seen = new Set(state.seen);
  let changed = false;
  for (const s of stories) {
    const h = s.materialHash || s.id;
    if (!seen.has(h)) {
      seen.add(h);
      changed = true;
    }
  }
  if (changed) commit({ ...state, seen: [...seen].slice(-300) });
}

export function hasUnseenStories(stories: Array<{ id: string; materialHash?: string }>, st: StoryProgressState = state): boolean {
  if (stories.length === 0) return false;
  const seen = new Set(st.seen);
  return stories.some((s) => !seen.has(s.materialHash || s.id));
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
