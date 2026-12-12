import React from 'react';
import { CloudRain } from 'lucide-react';
import type { StoryCardViewModel } from '../../types/viewmodel';

export interface RainDay {
  date: string;
  state: 'wet' | 'dry' | 'missing' | 'pending';
  mm: number | null;
}

interface RainRecordsCardProps {
  stationName: string;
  days: RainDay[];
  /** 1시간 강수 기록(있으면) */
  rain1h?: { value: number | null; historicalMax: number | null; date: string | null } | null;
  rainStories: StoryCardViewModel[];
  onOpenStory?: (index: number) => void;
}

const RAIN_RULES = new Set(['R01', 'R02', 'R03', 'R04', 'L01', 'S01']);
export const isRainStory = (s: StoryCardViewModel): boolean =>
  (s.ruleId ? RAIN_RULES.has(s.ruleId) : false) || /비|강수|눈|우산/.test(s.title || '');

const dotClass = (d: RainDay): string => {
  if (d.state === 'pending') return 'border border-dashed border-inal-border bg-transparent';
  if (d.state === 'missing') return 'bg-inal-border';
  if (d.state === 'dry') return 'bg-inal-surfaceSubtle border border-inal-border';
  const mm = d.mm ?? 0;
  if (mm >= 30) return 'bg-[#0B3F9E]';
  if (mm >= 10) return 'bg-[#1F5FD6]';
  if (mm >= 3) return 'bg-[#4F8DF5]';
  return 'bg-[#A9C9FB]';
};

/** 하루 강수량을 감으로: 일강수량 기준 */
export const dayFeel = (mm: number): string =>
  mm >= 80 ? '하루에 아주 많은 비(호우 수준)' : mm >= 30 ? '하루 내내 많이 내린 비' : mm >= 10 ? '우산을 오래 써야 했던 비' : mm >= 1 ? '땅이 젖을 정도의 비' : '빗방울이 조금 떨어진 정도';

const md = (ymd: string) => `${Number(ymd.slice(5, 7))}월 ${Number(ymd.slice(8, 10))}일`;

/** 비 기록 묶음: 최근 30일 비 달력 + 가장 많이 온 날 + 1시간 최고 기록 + 비 이야기 */
export const RainRecordsCard: React.FC<RainRecordsCardProps> = ({ stationName, days, rain1h, rainStories, onOpenStory }) => {
  const closed = days.filter((d) => d.state !== 'pending');
  const wet = closed.filter((d) => d.state === 'wet');
  const missing = closed.filter((d) => d.state === 'missing').length;
  const total = wet.reduce((a, d) => a + (d.mm ?? 0), 0);
  const biggest = wet.reduce<RainDay | null>((a, d) => (!a || (d.mm ?? 0) > (a.mm ?? 0) ? d : a), null);
  const lastWet = [...wet].pop();
  let dryStreak = 0;
  for (let i = closed.length - 1; i >= 0 && closed[i].state === 'dry'; i--) dryStreak++;

  const headline = !closed.length
    ? '비 기록을 모으는 중이에요'
    : wet.length === 0
    ? `최근 30일 동안 비가 한 번도 오지 않았어요`
    : dryStreak >= 7
    ? `${dryStreak}일째 비가 없어요`
    : `최근 30일 중 ${wet.length}일 비가 왔어요`;

  return (
    <article className="rounded-card border border-inal-border bg-inal-surface p-5 shadow-card">
      <div className="flex items-center gap-1.5 text-[11px] font-bold text-inal-accent">
        <CloudRain className="h-3.5 w-3.5" /> 비 기록 · {stationName}
      </div>
      <h3 className="mt-1.5 text-base font-bold leading-snug text-inal-text">{headline}</h3>

      {closed.length > 0 && (
        <>
          {days.length > 0 && (
            <p className="mt-3 text-[10px] text-inal-textMuted">
              {md(days[0].date)} ~ {md(days[days.length - 1].date)}
            </p>
          )}
          <div className="mt-1 grid grid-cols-10 gap-1" role="img" aria-label={`최근 30일 비 달력, 비 온 날 ${wet.length}일`}>
            {days.map((d, i) => {
              const day = Number(d.date.slice(8, 10));
              const showMonth = i === 0 || day === 1;
              const dark = d.state === 'wet' && (d.mm ?? 0) >= 10;
              return (
                <span
                  key={d.date}
                  title={`${md(d.date)} ${d.state === 'wet' ? `${d.mm}mm` : d.state === 'dry' ? '비 없음' : d.state === 'missing' ? '자료 없음' : '오늘(집계 전)'}`}
                  className={`flex aspect-square items-center justify-center rounded-md text-[9px] font-medium leading-none ${dotClass(d)} ${dark ? 'text-white' : 'text-inal-textMuted'}`}
                >
                  {showMonth ? `${Number(d.date.slice(5, 7))}/${day}` : day}
                </span>
              );
            })}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] text-inal-textMuted">
            <span className="font-bold">하루 강수량</span>
            <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-[#A9C9FB]" />3mm 미만</span>
            <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-[#4F8DF5]" />3~10mm</span>
            <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-[#1F5FD6]" />10~30mm</span>
            <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-[#0B3F9E]" />30mm 이상</span>
          </div>

          <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-inal-surfaceSubtle px-3 py-2">
              <dt className="text-[10px] text-inal-textMuted">30일 합계</dt>
              <dd className="font-bold text-inal-text">{Math.round(total * 10) / 10}mm</dd>
            </div>
            <div className="rounded-xl bg-inal-surfaceSubtle px-3 py-2">
              <dt className="text-[10px] text-inal-textMuted">{lastWet ? '마지막 비' : '비 없는 날'}</dt>
              <dd className="font-bold text-inal-text">{lastWet ? `${md(lastWet.date)} ${lastWet.mm}mm` : `${dryStreak}일째`}</dd>
            </div>
            {biggest && (
              <div className="col-span-2 rounded-xl bg-inal-accentSoft px-3 py-2">
                <dt className="text-[10px] text-inal-textMuted">이 30일 중 가장 많이 온 날</dt>
                <dd className="font-bold text-inal-text">
                  {md(biggest.date)} {biggest.mm}mm
                  <span className="ml-1 font-normal text-inal-textMuted">· {dayFeel(biggest.mm ?? 0)}</span>
                </dd>
              </div>
            )}
            {rain1h && rain1h.historicalMax != null && (
              <div className="col-span-2 rounded-xl bg-inal-surfaceSubtle px-3 py-2">
                <dt className="text-[10px] text-inal-textMuted">1시간에 가장 세게 내린 기록(이맘때)</dt>
                <dd className="font-bold text-inal-text">
                  {rain1h.historicalMax}mm{rain1h.date ? ` · ${rain1h.date}` : ''}
                </dd>
              </div>
            )}
          </dl>
          {missing > 0 && <p className="mt-1.5 text-[10px] text-inal-textSoft">자료가 없는 {missing}일은 비 온 날로 세지 않았어요.</p>}
        </>
      )}

      {rainStories.length > 0 && (
        <div className="mt-3 border-t border-inal-border pt-3">
          <p className="text-[11px] font-bold text-inal-textMuted">비 이야기</p>
          <ul className="mt-1.5 space-y-1.5">
            {rainStories.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => onOpenStory?.(i)}
                  className="w-full rounded-xl border border-inal-border bg-inal-surfaceSubtle/60 px-3 py-2 text-left text-xs font-bold text-inal-text hover:border-inal-accent"
                >
                  {s.title}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-3 text-[10px] text-inal-textSoft">기상청 지상관측 일강수량 기준 · 0.1mm 이상 온 날을 비 온 날로 세요 · 색은 하루 동안 내린 양이라 예보의 '시간당' 강도와는 달라요 · 오늘은 집계 전</p>
    </article>
  );
};
