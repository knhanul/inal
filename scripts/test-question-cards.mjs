// 이야기 탭 질문 카드(1970년대 기준 큰 숫자 + 1990년대 회색 줄) — 서버(weather.nuni.co.kr)가 준 값만 고르고 문구로 바꾸는지.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { transformSync } from 'esbuild';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = path.join(ROOT, 'node_modules/.cache'); fs.mkdirSync(tmp, { recursive: true });
const out = path.join(tmp, `questionCards.${process.pid}.mjs`);
fs.writeFileSync(out, transformSync(fs.readFileSync(path.join(ROOT, 'src/lib/questionCards.ts'), 'utf8'), { loader: 'ts', format: 'esm' }).code);
const Q = await import(pathToFileURL(out).href); fs.rmSync(out);

const d = (from, to, base, recent, delta, extra = {}) => ({
  baseline: { from, to, label: `${from}년대`, mean: base },
  recent: { from: 2016, to: 2025, mean: recent },
  available: true, delta, unit: '℃', ...extra,
});
// 서울 /api/stats/highlights 2026-11-28 의 첫 카드(예전보다 더워졌을까?)
const warmer = { id: 'warmer', q: '예전보다 더워졌을까?', periodLabel: '연 전체(1/1~12/31)', metricInfo: { unit: '℃' },
  delta: d(1990, 1999, 12.8, 13.7, 0.9), deltaLong: d(1970, 1979, 11.9, 13.7, 1.7),
  text: '최근 2016~2025년 평균(13.7℃)이 1990~1999년 평균(12.8℃)보다 +0.9℃ 높습니다.',
  textLong: '최근 2016~2025년 평균(13.7℃)이 1970~1979년 평균(11.9℃)보다 +1.7℃ 높습니다.' };

test('큰 숫자는 deltaLong(1970년대 대비), 회색 줄은 1990년대 대비, 문장은 textLong', () => {
  const [c] = Q.buildHighlightCards([warmer]);
  assert.equal(c.valueText, '+1.7℃');
  assert.equal(c.subText, '1990년대 대비 +0.9℃');
  assert.match(c.description, /1970~1979년 평균\(11\.9℃\)/);
  assert.doesNotMatch(c.description, /1990~1999/);
  assert.equal(c.rangeText, '1970~1979년 11.9℃ → 2016~2025년 13.7℃');
  assert.equal(c.baselineFrom, 1970);
});
test('deltaLong 이 없으면(자료 부족) 예전 값만 쓰고 회색 줄은 없다', () => {
  const [c] = Q.buildHighlightCards([{ ...warmer, deltaLong: d(1970, 1979, null, 13.7, null, { available: false }) }]);
  assert.equal(c.valueText, '+0.9℃'); assert.equal(c.subText, null); assert.match(c.description, /1990~1999/);
});
test('두 기준 연대가 같으면 회색 줄을 내지 않는다', () => {
  const [c] = Q.buildHighlightCards([{ ...warmer, deltaLong: d(1990, 1999, 12.8, 13.7, 0.9) }]);
  assert.equal(c.valueText, '+0.9℃'); assert.equal(c.subText, null);
});
test('일수 단위·음수는 부호를 그대로(−0.5일)', () => {
  const [c] = Q.buildHighlightCards([{ id: 'winter', q: '겨울이 덜 추워졌을까?', metricInfo: { unit: '일' },
    delta: { ...d(1990, 1999, 72.1, 72.3, 0.2), unit: '일' }, deltaLong: { ...d(1970, 1979, 72.8, 72.3, -0.5), unit: '일' }, text: 'a', textLong: 'b' }]);
  assert.equal(c.valueText, '-0.5일'); assert.equal(c.subText, '1990년대 대비 +0.2일'); assert.equal(c.description, 'b');
});
test('더위가 더 일찍: firstDeltaLong 우선, 날짜는 M/D', () => {
  const c = Q.buildHeatCard({ ok: true, firstDelta: d(1990, 1999, 162, 141, -21), firstDeltaLong: d(1970, 1979, 162, 141, -21) });
  assert.equal(c.valueText, '21일 빨라짐'); assert.equal(c.subText, '1990년대 대비 21일 빨라짐');
  assert.match(c.description, /1970~1979년 6\/11 → 2016~2025년 5\/21/);
  assert.equal(Q.buildHeatCard(null), null);
  assert.equal(Q.buildHeatCard({ ok: true, firstDelta: { ...d(1990, 1999, null, null, null), available: false } }), null);
});
test('주말 비: 1970~ 값을 크게, 1990~ 은 기간이 다를 때만 회색 줄', () => {
  const long = { ok: true, fromYear: 1970, toYear: 2026, diff: 0.1, weekend: { share: 29.8 }, weekday: { share: 29.7 } };
  const legacy = { ok: true, fromYear: 1990, toYear: 2026, diff: -0.1, weekend: { share: 29.8 }, weekday: { share: 29.9 } };
  const c = Q.buildWeekendCard(long, legacy);
  assert.equal(c.valueText, '+0.1%p'); assert.equal(c.subText, '1990년 이후만 보면 -0.1%p');
  assert.match(c.description, /1970~2026년/);
  assert.equal(Q.buildWeekendCard(long, long).subText, null);
  assert.equal(Q.buildWeekendCard(null, legacy).valueText, '-0.1%p');
  assert.equal(Q.buildWeekendCard(null, null), null);
});

// 지역별 비교 카드: 가장 이른 연대(dl) 크게 + 1990년대(d) 괄호
const out2 = path.join(tmp, `regionDelta.${process.pid}.mjs`);
fs.writeFileSync(out2, transformSync(fs.readFileSync(path.join(ROOT, 'src/lib/regionDelta.ts'), 'utf8'), { loader: 'ts', format: 'esm' }).code);
const R = await import(pathToFileURL(out2).href); fs.rmSync(out2);
test('지역별 비교: dl(1970년대 대비)을 크게, 1990년대 대비는 괄호 — 옛 응답·같은 기준이면 한 줄', () => {
  const row = { metric: '평균기온', unit: '℃', m108: 14.9, d108: 0.9, dl108: 1.2, m159: 17.7, d159: 0.7, dl159: 1, base: '1970년대' };
  const hasLong = R.regionTableHasLong([row]);
  assert.equal(hasLong, true);
  const o = { hasLong, fallbackBase: '1990년대', legacyLabel: '1990년대' };
  assert.equal(R.regionDeltaText(R.regionRowDelta(row, '108', o), '℃'), '1970년대 대비 +1.2℃ (1990년대 대비 +0.9℃)');
  assert.equal(R.regionRowDelta(row, '159', o).value, 1);
  const same = { ...row, dl108: 0.9, base: '1990년대' };
  assert.equal(R.regionDeltaText(R.regionRowDelta(same, '108', o), '℃'), '1990년대 대비 +0.9℃');
  const old = { metric: '평균기온', unit: '℃', m108: 15.2, d108: 0.9 };
  const oo = { hasLong: R.regionTableHasLong([old]), fallbackBase: '1990년대', legacyLabel: '1990년대' };
  assert.equal(R.regionDeltaText(R.regionRowDelta(old, '108', oo), '℃'), '1990년대 대비 +0.9℃');
});
