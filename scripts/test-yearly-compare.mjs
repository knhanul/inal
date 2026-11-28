// 연도별 같은 기간 비교 카드 — 제목/기간/연도 수가 API 응답에서만 나오는지.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { transformSync } from 'esbuild';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = path.join(ROOT, 'node_modules/.cache'); fs.mkdirSync(tmp, { recursive: true });
const out = path.join(tmp, `yearlyCompare.${process.pid}.mjs`);
fs.writeFileSync(out, transformSync(fs.readFileSync(path.join(ROOT, 'src/lib/yearlyCompare.ts'), 'utf8'), { loader: 'ts', format: 'esm' }).code);
const { buildYearlyCompareView } = await import(pathToFileURL(out).href); fs.rmSync(out);

// Production shape (2026-11-11 /api/stats/yearly?station=108): 1990~2026, period 10월 전체.
const real = { 1990: 15.4, 1991: 13.8, 1992: 14, 2022: 14.6, 2023: 15.8, 2024: 16.7, 2025: 16.5, 2026: 16.2 };
const years = Array.from({ length: 37 }, (_, i) => 1990 + i);
const api = { ok: true, period: { key: 'month:10', label: '10월 전체' }, metric: { label: '평균기온' }, fromYear: 1990, toYear: 2026,
  rows: years.map((y) => ({ year: y, value: real[y] ?? 15, days: 31, obs: 31 })) };

test('title states the actual month and actual year range, not a hardcoded window', () => {
  const v = buildYearlyCompareView(api, 'all', '서울');
  assert.equal(v.title, '서울 10월 평균기온 · 1990~2026년');
  assert.equal(v.rows.length, 37);
  assert.deepEqual(v.shown.map((r) => r.year), [2026, 2025, 2024, 2023, 2022]);
  assert.equal(v.hiddenCount, 32);
  assert.match(v.summary, /1990~2026년 37개 해 평균/);
  assert.match(v.summary, /가장 높은 해 2024년 16\.7℃/);
  assert.match(v.summary, /가장 낮은 해 1991년 13\.8℃/);
});
test('expanded shows every year newest first', () => {
  const v = buildYearlyCompareView(api, 'all', '서울', true);
  assert.equal(v.shown.length, 37); assert.equal(v.shown[0].year, 2026); assert.equal(v.shown.at(-1).year, 1990);
});
test('최근 10년 / 5년 pills restrict the window to the latest actual years', () => {
  const r10 = buildYearlyCompareView(api, 'r10', '서울');
  assert.equal(r10.title, '서울 10월 평균기온 · 2017~2026년'); assert.equal(r10.rows.length, 10);
  const r5 = buildYearlyCompareView(api, 'r5', '서울');
  assert.equal(r5.title, '서울 10월 평균기온 · 2022~2026년'); assert.equal(r5.hiddenCount, 0);
});
test('missing values are excluded from summary, never zero; empty response says no data', () => {
  const gap = { ...api, rows: [{ year: 2024, value: null }, { year: 2025, value: 16.5 }, { year: 2026, value: 16.2 }] };
  const v = buildYearlyCompareView(gap, 'all', '서울');
  assert.match(v.summary, /2개 해 평균 16\.4℃/); assert.doesNotMatch(v.summary, /0\.0℃/);
  const empty = buildYearlyCompareView({ ok: true, rows: [] }, 'all', '서울');
  assert.equal(empty.title, '서울 같은 기간 평균기온 · 자료 없음'); assert.match(empty.summary, /자료가 없어요/);
});
test('ComparePage no longer hardcodes 1990/2025 or slices to five without a way to see all years', () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/pages/ComparePage.tsx'), 'utf8');
  const card = src.slice(src.indexOf('const renderYearlyCompareCard'), src.indexOf('const renderRegionStatsCard'));
  assert.doesNotMatch(card, /1990|2025|slice\(-5\)/);
  assert.match(card, /buildYearlyCompareView\(raw, basis/); assert.match(card, /aria-expanded/);
});

// 일자료 첫해(1970)부터 부르는 연도별 비교 — 서울 11월 전체(2026-11-28 /api/stats/yearly?from=1970 의 값).
const api70 = { ok: true, period: { key: 'month:11', label: '11월 전체' }, metric: { label: '평균기온', unit: '℃' }, fromYear: 1970, toYear: 2026,
  rows: Array.from({ length: 57 }, (_, i) => ({ year: 1970 + i, value: 7 + (i % 5) / 10, days: 30, obs: 30 })),
  delta: { baseline: { from: 1970, to: 1979, label: '1970년대', mean: 6.3 }, recent: { from: 2016, to: 2025, mean: 7.9 }, available: true, delta: 1.6, unit: '℃' },
  decadeMeans: [
    { decade: 1970, label: '1970년대', from: 1970, to: 1979, mean: 6.3, n: 10, status: 'complete' },
    { decade: 1980, label: '1980년대', from: 1980, to: 1989, mean: 6.6, n: 10, status: 'complete' },
    { decade: 2020, label: '2020년대', from: 2020, to: 2029, mean: 8.6, n: 6, status: 'ongoing' },
  ] };
test('1970부터 받으면 전체 57개 해, 제목은 1970~2026년, 기준 연대 문장과 10년 평균(온전한 연대만)', () => {
  const v = buildYearlyCompareView(api70, 'all', '서울');
  assert.equal(v.title, '서울 11월 평균기온 · 1970~2026년');
  assert.equal(v.rows.length, 57);
  assert.equal(v.deltaLine, '1970~1979년 평균 6.3℃ → 2016~2025년 평균 7.9℃ (+1.6℃)');
  assert.equal(v.decadeLine, '1970년대 6.3℃ · 1980년대 6.6℃');
});
test('서버가 delta·decadeMeans 를 안 주면 문장은 만들지 않는다', () => {
  const v = buildYearlyCompareView(api, 'all', '서울');
  assert.equal(v.deltaLine, null); assert.equal(v.decadeLine, null);
});
