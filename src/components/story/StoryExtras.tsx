import React, { useMemo, useState } from 'react';
import { ChevronRight, Sparkles, Star, Trash2, CalendarHeart, Plus, Share2 } from 'lucide-react';
import type { StoryCardViewModel } from '../../types/viewmodel';
import {
  DEX_KINDS,
  addMyDate,
  hasUnseenStories,
  quizStreak,
  recordQuizAnswer,
  removeMyDate,
  todayKey,
  toggleSavedStory,
  useStoryProgress,
} from '../../lib/storyProgress';
import { shareText, storyShareUrl } from '../../lib/share';
import { isValidNumber } from '../../api/mappers';

const card = 'rounded-card border border-inal-border bg-inal-surface p-5 shadow-card';

/** 오늘의 한 줄: 그날 첫 이야기 제목을 크게, 누르면 넘겨 보기. 내 날짜가 오늘이면 그 줄을 먼저. */
export const TodayLineCard: React.FC<{
  stories: StoryCardViewModel[];
  onOpen: (index: number) => void;
  myDateLine?: string | null;
}> = ({ stories, onOpen, myDateLine }) => {
  const progress = useStoryProgress();
  if (stories.length === 0 && !myDateLine) return null;
  const top = stories[0];
  const isNew = hasUnseenStories(stories, progress);
  return (
    <div className="mt-3 space-y-2">
      {myDateLine && (
        <div className="flex items-start gap-2 rounded-2xl bg-inal-accentSoft px-4 py-3 text-[13px] font-semibold leading-snug text-inal-text">
          <CalendarHeart className="mt-0.5 h-4 w-4 shrink-0 text-inal-accent" aria-hidden="true" />
          <span>{myDateLine}</span>
        </div>
      )}
      {top && (
        <button
          type="button"
          onClick={() => onOpen(0)}
          className="flex w-full items-center gap-3 rounded-2xl bg-gradient-to-r from-[#0069FC] to-[#00A0F0] px-4 py-3.5 text-left text-white shadow-card"
        >
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5 text-[11px] font-bold text-white/85">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              오늘의 한 줄
              {isNew && <span className="rounded-full bg-amber-300 px-1.5 py-px text-[9px] font-extrabold text-[#0D1B3D]">새 이야기</span>}
            </span>
            <span className="mt-1 block text-[16px] font-extrabold leading-snug">{top.title}</span>
            {stories.length > 1 && <span className="mt-0.5 block text-[11px] text-white/80">이야기 {stories.length}개 넘겨 보기</span>}
          </span>
          <ChevronRight className="h-5 w-5 shrink-0" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};

type QuizChoice = 'higher' | 'similar' | 'lower';
const CHOICE_TEXT: Record<QuizChoice, string> = { higher: '평균보다 높아요', similar: '평균과 비슷해요', lower: '평균보다 낮아요' };

/**
 * 오늘의 날씨 퀴즈: 이야기 후보가 가진 값(지금 값·같은 시기 평균·보통 범위)만으로 만드는 3지선다.
 * 숫자를 새로 지어내지 않는다.
 */
export function buildQuiz(stories: StoryCardViewModel[]) {
  for (let i = 0; i < stories.length; i += 1) {
    const d = stories[i].dist;
    if (!d || !isValidNumber(d.value) || !isValidNumber(d.mean)) continue;
    const spread =
      isValidNumber(d.p10) && isValidNumber(d.p90) && d.p90 > d.p10
        ? d.p90 - d.p10
        : isValidNumber(d.min) && isValidNumber(d.max) && d.max > d.min
        ? (d.max - d.min) / 2
        : null;
    if (spread === null) continue;
    const diff = d.value - d.mean;
    const answer: QuizChoice = Math.abs(diff) < spread * 0.15 ? 'similar' : diff > 0 ? 'higher' : 'lower';
    const r = (v: number) => Math.round(v * 10) / 10;
    return {
      storyIndex: i,
      question: `${/^(최근|오늘|어제|내일|이번|지난|지금)/.test(d.label || '') ? '' : '지금 '}${d.label || '값'} ${r(d.value)}${d.unit}. ${d.range ? `${d.range}년` : '과거'} 같은 시기 평균과 비교하면?`,
      answer,
      explain: `같은 시기 평균은 ${r(d.mean)}${d.unit}이에요${
        answer === 'similar' ? '. 거의 같아요' : ` (${diff > 0 ? '+' : ''}${r(diff)}${d.unit})`
      }.`,
    };
  }
  return null;
}

export const WeatherQuizCard: React.FC<{ stories: StoryCardViewModel[]; onOpenStory: (index: number) => void }> = ({ stories, onOpenStory }) => {
  const progress = useStoryProgress();
  const quiz = useMemo(() => buildQuiz(stories), [stories]);
  const [picked, setPicked] = useState<QuizChoice | null>(null);
  if (!quiz) return null;
  const today = todayKey();
  const already = today in progress.quiz;
  const streak = quizStreak(progress);
  const done = picked !== null || already;
  const correct = picked !== null ? picked === quiz.answer : progress.quiz[today];

  return (
    <article className={card}>
      <div className="flex items-center justify-between">
        <span className="rounded-full bg-inal-accentSoft px-2.5 py-1 text-[11px] font-bold text-inal-accent">오늘의 날씨 퀴즈</span>
        {streak > 0 && <span className="text-[11px] font-bold text-inal-textMuted">{streak}일 연속 정답</span>}
      </div>
      <h3 className="mt-3 text-[15px] font-bold leading-snug text-inal-text">{quiz.question}</h3>
      <div className="mt-3 grid gap-1.5">
        {(Object.keys(CHOICE_TEXT) as QuizChoice[]).map((c) => {
          const isAnswer = done && c === quiz.answer;
          const isWrongPick = picked === c && c !== quiz.answer;
          return (
            <button
              key={c}
              type="button"
              disabled={done}
              onClick={() => {
                setPicked(c);
                recordQuizAnswer(c === quiz.answer, today);
              }}
              className={`rounded-xl border px-3 py-2.5 text-left text-[13px] font-semibold transition ${
                isAnswer
                  ? 'border-emerald-400 bg-emerald-50 text-emerald-800'
                  : isWrongPick
                  ? 'border-rose-300 bg-rose-50 text-rose-700'
                  : 'border-inal-border bg-inal-surfaceSubtle/60 text-inal-text'
              }`}
            >
              {CHOICE_TEXT[c]}
            </button>
          );
        })}
      </div>
      {done && (
        <div className="mt-3 rounded-xl bg-inal-surfaceSubtle px-3 py-2.5 text-[12px] text-inal-text">
          <p className="font-bold">{already && picked === null ? '오늘 퀴즈는 이미 풀었어요.' : correct ? '정답이에요!' : '아쉬워요.'} {quiz.explain}</p>
          <button type="button" onClick={() => onOpenStory(quiz.storyIndex)} className="mt-1 inline-flex items-center gap-0.5 font-bold text-inal-accent">
            이 이야기 보기 <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </article>
  );
};

/** 이야기 도감: 본 이야기 종류가 채워지고, 못 본 칸은 힌트만 보인다. */
export const StoryDexCard: React.FC = () => {
  const progress = useStoryProgress();
  const found = DEX_KINDS.filter((k) => progress.dex[k.id]).length;
  return (
    <article className={card}>
      <div className="flex items-center justify-between">
        <h3 className="text-[15px] font-bold text-inal-text">이야기 도감</h3>
        <span className="text-[12px] font-bold tabular-nums text-inal-accent">
          {found}/{DEX_KINDS.length}
        </span>
      </div>
      <p className="mt-1 text-[12px] text-inal-textMuted">날씨가 특별한 날마다 새 이야기가 열려요. 이 기기에만 저장돼요.</p>
      <div className="mt-3 grid grid-cols-3 gap-1.5">
        {DEX_KINDS.map((k) => {
          const at = progress.dex[k.id];
          return (
            <div
              key={k.id}
              className={`rounded-xl border px-2 py-2 text-center ${
                at ? 'border-inal-accent/40 bg-inal-accentSoft' : 'border-dashed border-inal-border bg-inal-surfaceSubtle/50'
              }`}
              title={at ? `${at}에 처음 봤어요` : k.hint}
            >
              <span className={`block text-[11px] font-bold leading-tight ${at ? 'text-inal-text' : 'text-inal-textSoft'}`}>{at ? k.name : '?'}</span>
              <span className="mt-0.5 block text-[9px] leading-tight text-inal-textSoft">{at ? at.slice(5).replace('-', '/') : k.hint}</span>
            </div>
          );
        })}
      </div>
    </article>
  );
};

/** 저장한 이야기 */
export const SavedStoriesCard: React.FC<{ stationId: string }> = ({ stationId }) => {
  const progress = useStoryProgress();
  const [note, setNote] = useState<string | null>(null);
  return (
    <article className={card}>
      <h3 className="flex items-center gap-1.5 text-[15px] font-bold text-inal-text">
        <Star className="h-4 w-4 text-amber-500" aria-hidden="true" /> 저장한 이야기
      </h3>
      {progress.saved.length === 0 ? (
        <p className="mt-2 text-[12px] text-inal-textMuted">이야기를 넘겨 볼 때 ‘저장’을 누르면 여기에 모여요.</p>
      ) : (
        <ul className="mt-2 divide-y divide-inal-border">
          {progress.saved.map((s) => (
            <li key={s.id} className="flex items-start gap-2 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-bold leading-snug text-inal-text">{s.title}</p>
                <p className="mt-0.5 text-[11px] text-inal-textSoft">
                  {s.stationName} · {s.savedAt}
                </p>
              </div>
              <button
                type="button"
                aria-label={`${s.title} 공유`}
                onClick={async () => {
                  const r = await shareText({ title: `이날 · ${s.stationName} ${s.title}`, text: s.summary, url: storyShareUrl(stationId) });
                  setNote(r === 'copied' ? '글을 복사했어요' : r === 'failed' ? '공유하지 못했어요' : null);
                }}
                className="touch-target inline-flex items-center justify-center text-inal-textMuted"
              >
                <Share2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label={`${s.title} 저장 취소`}
                onClick={() => toggleSavedStory(s)}
                className="touch-target inline-flex items-center justify-center text-inal-textMuted"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {note && <p role="status" className="mt-1 text-[11px] text-inal-textMuted">{note}</p>}
    </article>
  );
};

/** 내 날짜: 생일·기념일을 저장해 두면 그날 아침 오늘의 한 줄에 나오고, 날짜로 보는 날씨에서 바로 볼 수 있다. */
export const MyDatesCard: React.FC<{ onPick: (month: number, day: number) => void }> = ({ onPick }) => {
  const progress = useStoryProgress();
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [day, setDay] = useState(new Date().getDate());
  const [label, setLabel] = useState('');
  const maxDay = new Date(2024, month, 0).getDate();
  return (
    <article className={card}>
      <h3 className="flex items-center gap-1.5 text-[15px] font-bold text-inal-text">
        <CalendarHeart className="h-4 w-4 text-inal-accent" aria-hidden="true" /> 내 날짜
      </h3>
      <p className="mt-1 text-[12px] text-inal-textMuted">생일·기념일을 넣어 두면 그날 아침 오늘 화면에 그 날짜의 지난 날씨를 알려 드려요.</p>
      {progress.myDates.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {progress.myDates.map((d) => (
            <li key={d.id} className="flex items-center gap-2 rounded-xl bg-inal-surfaceSubtle/60 px-3 py-2">
              <span className="min-w-0 flex-1 text-[13px] font-semibold text-inal-text">
                {d.label} <span className="font-normal text-inal-textMuted">{d.month}월 {d.day}일</span>
              </span>
              <button type="button" onClick={() => onPick(d.month, d.day)} className="text-[12px] font-bold text-inal-accent">
                날씨 보기
              </button>
              <button type="button" aria-label={`${d.label} 지우기`} onClick={() => removeMyDate(d.id)} className="touch-target inline-flex items-center justify-center text-inal-textMuted">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="mt-3 flex flex-wrap items-center gap-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          addMyDate(month, Math.min(day, maxDay), label || '내 날짜');
          setLabel('');
        }}
      >
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="이름 (예: 엄마 생신)"
          maxLength={20}
          aria-label="날짜 이름"
          className="min-w-0 flex-1 rounded-xl border border-inal-border bg-white px-3 py-2 text-[13px]"
        />
        <select aria-label="월" value={month} onChange={(e) => setMonth(Number(e.target.value))} className="rounded-xl border border-inal-border bg-white px-2 py-2 text-[13px]">
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i + 1} value={i + 1}>{i + 1}월</option>
          ))}
        </select>
        <select aria-label="일" value={Math.min(day, maxDay)} onChange={(e) => setDay(Number(e.target.value))} className="rounded-xl border border-inal-border bg-white px-2 py-2 text-[13px]">
          {Array.from({ length: maxDay }, (_, i) => (
            <option key={i + 1} value={i + 1}>{i + 1}일</option>
          ))}
        </select>
        <button type="submit" className="inline-flex items-center gap-1 rounded-xl bg-inal-accent px-3 py-2 text-[13px] font-bold text-white">
          <Plus className="h-4 w-4" /> 추가
        </button>
      </form>
    </article>
  );
};
