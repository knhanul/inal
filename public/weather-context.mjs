// Shared WEB/mobile renderer. Values and decisions come from the read-only context API.
const E = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const fmt = (v, u = "℃") => (Number.isFinite(v) ? `${v.toFixed(1)}${u}` : "자료 없음");
const cmpWord = (v) => !Number.isFinite(v) ? "비교 자료 없음" : Math.abs(v) < 0.5 ? "오늘이 비슷해요" : `오늘이 ${Math.abs(Math.round(v * 10) / 10)}℃ ${v > 0 ? "높아요" : "낮아요"}`;
const sg = (v, u = "℃") =>
  Number.isFinite(v) ? `${v > 0 ? "+" : ""}${v.toFixed(1)}${u}` : "비교 불가";
// 어제와의 차이를 말로: '11%p 낮아요', '0.4℃ 높아요', 아주 작으면 '비슷해요'
const diffWord = (v, u = "℃") => {
  if (!Number.isFinite(v)) return "비교 자료 없음";
  const a = Math.abs(v);
  if (a < (u === "℃" ? 0.05 : 0.5)) return "비슷해요";
  const n = u === "℃" || u === "m/s" || u === "mm" ? a.toFixed(1) : String(Math.round(a));
  return `${n}${u} ${v > 0 ? "높아요" : "낮아요"}`;
};
// 'YYYY-MM-DD HH:MM(:SS)' → 'M월 D일 HH:MM 기준'
const basisTime = (t) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}:\d{2})/.exec(String(t || ""));
  return m ? `${+m[2]}월 ${+m[3]}일 ${m[4]} 기준` : "";
};
const todayKst = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
const terms = [
  "초복",
  "중복",
  "말복",
  "소한",
  "대한",
  "입춘",
  "우수",
  "경칩",
  "춘분",
  "청명",
  "곡우",
  "입하",
  "소만",
  "망종",
  "하지",
  "소서",
  "대서",
  "입추",
  "처서",
  "백로",
  "추분",
  "한로",
  "상강",
  "입동",
  "소설",
  "대설",
  "동지",
];
const labels = {
  warmer: "더 따뜻한 날",
  cooler: "더 선선한 날",
  dry: "비가 적은 날",
  calm: "바람이 약한 날",
};
function style() {
  if (document.getElementById("wc-style")) return;
  const s = document.createElement("style");
  s.id = "wc-style";
  s.textContent = `
.wc{color:#1f2937;background:#fff;border:1px solid #dce6ec;border-radius:18px;padding:16px;margin:12px 0;min-width:0;line-height:1.6;font-size:14px;overflow-wrap:anywhere}.wc h2{margin:0 0 6px;font-size:19px;line-height:1.4}.wc h3{font-size:16px;margin:12px 0 4px}.wc p{margin:6px 0}.wc small,.wc .wc-note{color:#536477;font-size:12px}.wc .wc-lead{font-size:18px;font-weight:700;color:#164e63}.wc details{margin-top:10px}.wc summary{cursor:pointer;font-weight:600;min-height:36px}.wc .wc-controls{display:flex;flex-wrap:wrap;gap:10px;align-items:end;margin:10px 0}.wc label{display:flex;flex-direction:column;font-size:12px;gap:4px;min-width:0}.wc input,.wc select,.wc button{font:inherit;color:inherit;border:1px solid #c4d3dd;border-radius:9px;background:#fff;padding:9px;min-height:42px;max-width:100%;box-sizing:border-box}.wc input[type=date]{width:155px}.wc button{cursor:pointer;background:#eff7fb;font-weight:600}.wc button[type=submit]{background:#164e63;color:#fff}.wc fieldset{border:0;padding:0;margin:8px 0}.wc legend{font-weight:600;font-size:13px}.wc .wc-criteria{display:flex;flex-wrap:wrap;gap:8px}.wc .wc-check{flex-direction:row;align-items:center;border:1px solid #dce6ec;border-radius:12px;padding:3px 8px;min-height:40px}.wc input[type=checkbox]{min-height:20px;width:18px;height:18px;accent-color:#164e63}.wc .wc-result{border-top:1px solid #e2e8f0;padding-top:8px}.wc .wc-row{padding:10px 0;border-bottom:1px solid #edf2f7}.wc .wc-row strong{display:block;color:#164e63}.wc table{width:100%;border-collapse:collapse;font-size:12px;table-layout:fixed}.wc th,.wc td{padding:7px 3px;text-align:left;border-bottom:1px solid #e2e8f0;overflow-wrap:anywhere}.wc .wc-scroll{max-height:340px;overflow:auto}.wc svg{width:100%;height:auto;display:block}.wc .wc-error{color:#9f1239}.wc a{color:#075985;text-decoration:underline}.wc [hidden]{display:none!important}.wc .wc-sub{margin:0 0 4px;color:#0f766e;font-weight:600;font-size:13px}.wc .wc-meaning{border:1px solid #d5e7ee;background:#f6fbfd;border-radius:14px;padding:12px;margin:10px 0}.wc .wc-badge{display:inline-block;margin:0;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:700}.wc .wc-ok{background:#dcfce7;color:#166534}.wc .wc-no{background:#fee2e2;color:#991b1b}.wc .wc-wait{background:#e5e7eb;color:#374151}.wc .wc-big{font-size:20px;font-weight:800;color:#0f3d4f;margin:2px 0;line-height:1.3}.wc .wc-periods{margin:6px 0 0;padding-left:18px}.wc .wc-generic{font-size:12.5px;color:#475569;border-top:1px dashed #dce6ec;margin-top:10px;padding-top:6px}.wc .wc-generic h4{margin:4px 0;font-size:13px;color:#334155}.wc .wc-generic p{margin:3px 0}.wc.wc-app{font-family:inherit;color:var(--inal-text,#0d1b3d);border-color:var(--inal-border,#e0e8f4);border-radius:16px;font-size:13px;line-height:1.55;box-shadow:0 1px 2px rgba(13,27,61,.04)}.wc.wc-app h2{font-size:16px;font-weight:700;color:var(--inal-text,#0d1b3d)}.wc.wc-app h3{font-size:14px;font-weight:700}.wc.wc-app .wc-lead{font-size:16px;color:var(--inal-text,#0d1b3d)}.wc.wc-app .wc-note,.wc.wc-app small{color:var(--inal-text-muted,#5e7090);font-size:11.5px}.wc.wc-app .wc-row strong{color:var(--inal-accent,#026ef8)}.wc.wc-app button[type=submit]{background:var(--inal-accent,#026ef8)}.wc.wc-app input[type=checkbox]{accent-color:var(--inal-accent,#026ef8)}@media(min-width:700px){.wc{padding:20px}.wc .wc-result-grid{display:grid;grid-template-columns:1fr 1fr;gap:18px}.wc .wc-big{font-size:22px}}
`;
  document.head.append(s);
}
// Bounded resolved-response cache: no rejected or partial requests are cached.
// Each panel has one cancellable request; repeat opens do not refetch all years.
const responseCache = new Map();
let cachedBytes = 0;
const MAX_CACHE_BYTES = 1024 * 1024;
const get = async (path, signal) => {
  const hit = responseCache.get(path);
  if (hit && hit.until > Date.now() && !signal?.aborted) return hit.value;
  if (hit) {
    responseCache.delete(path);
    cachedBytes -= hit.bytes;
  }
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) controller.abort();
  signal?.addEventListener("abort", cancel, { once: true });
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    cancel();
  }, 15000);
  try {
    const r = await fetch(path, { signal: controller.signal });
    const d = await r.json();
    if (!r.ok || d.ok === false) throw new Error(d.message || "자료를 불러오지 못했어요");
    if (controller.signal.aborted) throw new DOMException("조회 취소", "AbortError");
    const bytes = JSON.stringify(d).length * 2;
    const ttl =
      path === "/api/stations"
        ? 1800000
        : path.startsWith("/api/stats/context-today?")
          ? 30000
          : path.startsWith("/api/stats/context-season?")
          ? 600000
          : 60000;
    if (bytes <= MAX_CACHE_BYTES) {
      // Concurrent panels can request the same metadata URL before either resolves.
      const previous = responseCache.get(path);
      if (previous) {
        cachedBytes -= previous.bytes;
        responseCache.delete(path);
      }
      while (responseCache.size >= 64 || cachedBytes + bytes > MAX_CACHE_BYTES) {
        const first = responseCache.keys().next().value;
        cachedBytes -= responseCache.get(first).bytes;
        responseCache.delete(first);
      }
      responseCache.set(path, { value: d, bytes, until: Date.now() + ttl });
      cachedBytes += bytes;
    }
    return d;
  } catch (error) {
    if (timedOut) throw new Error("조회가 늦어지고 있어요. 잠시 뒤 다시 시도해 주세요.");
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
};
const table = (heads, rows) =>
  `<div class="wc-scroll"><table><thead><tr>${heads.map((h) => `<th scope="col">${E(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map((c) => `<td>${E(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
export function lineChart(points) {
  const vals = points.flatMap((p) => [p.today, p.yesterday]).filter(Number.isFinite);
  if (!vals.length) return "<p>기온 그래프 자료 없음</p>";
  const lo = Math.floor(Math.min(...vals) - 1),
    hi = Math.ceil(Math.max(...vals) + 1),
    x = (h) => 35 + (h / 23) * 470,
    y = (v) => 150 - ((v - lo) / (hi - lo)) * 120;
  const paths = (k) => {
    let d = "";
    return points
      .map((p) => {
        if (!Number.isFinite(p[k])) {
          d = "";
          return "";
        }
        const seg = `${d ? "L" : "M"}${x(p.hour).toFixed(1)},${y(p[k]).toFixed(1)}`;
        d = "L";
        return seg;
      })
      .join(" ");
  };
  return `<p class="wc-note">파랑 오늘 · 회색 어제 / 정시 기온(℃) · 빈 시각은 선을 끊어요</p><svg viewBox="0 0 530 180" role="img" aria-label="오늘과 어제의 정시 관측 기온. 아래 표에서 값을 확인할 수 있습니다."><text x="0" y="28" font-size="12">${hi}℃</text><text x="0" y="153" font-size="12">${lo}℃</text><path d="${paths("yesterday")}" fill="none" stroke="#94a3b8" stroke-width="2"/><path d="${paths("today")}" fill="none" stroke="#0369a1" stroke-width="3"/>${points.flatMap((p) => ["yesterday", "today"].filter((k) => Number.isFinite(p[k])).map((k) => `<circle cx="${x(p.hour)}" cy="${y(p[k])}" r="2" fill="${k === "today" ? "#0369a1" : "#94a3b8"}"/>`)).join("")}<text x="35" y="174" font-size="12">0시</text><text x="265" y="174" font-size="12">12시</text><text x="480" y="174" font-size="12">23시</text></svg>`;
}
function recentHtml(d) {
  const headline =
    d.diff === null
      ? "어제 같은 시각과 비교할 자료가 없어요"
      : Math.abs(d.diff) < 0.05
        ? "어제 같은 시각과 기온이 같아요"
        : `어제 같은 시각보다 ${fmt(Math.abs(d.diff))} ${d.diff > 0 ? "높아요" : "낮아요"}`;
  return `<p class="wc-lead">${E(headline)}</p><p>${E(d.message)} · ${E(d.station.name)}</p><p class="wc-note">${E(d.source)}${d.grid ? ` (${d.grid.nx},${d.grid.ny}) · ${E(d.grid.note)}` : ""}</p>${d.available ? `<p>오늘 ${fmt(d.value)} / 어제 ${fmt(d.previous)}</p>` : ""}${d.recent7.computed === false ? '<p>기준 실황 시각이 없어 최근 7일 비교는 아직 계산하지 않았어요.</p>' : `<p>최근 7일 같은 시각 평균 ${fmt(d.recent7.mean)} · ${d.recent7.days}/7일 · ${cmpWord(d.recent7.diff)}</p>`}${d.extras.map((x) => `<p>${E(x.label)} 어제보다 ${sg(x.diff, x.unit)}</p>`).join("")}<details><summary>비교 근거·시간별 그래프 보기</summary>${lineChart(d.series)}${table(
    ["시각(KST)", "오늘(℃)", "어제(℃)"],
    d.series.map((p) => [`${p.hour}시`, fmt(p.today), fmt(p.yesterday)]),
  )}<h3>최근 완료일 ASOS 최고·최저 (별도 자료)</h3><p class="wc-note">${E(d.dailySource || "기상청 ASOS 공식 일자료")}</p>${table(
    ["날짜", "최고", "최저"],
    d.recentDays.map((p) => [p.date, fmt(p.max), fmt(p.min)]),
  )}<p class="wc-note">${E(d.policy)}</p><p class="wc-note">${E(d.thresholds)}</p><p class="wc-note">${d.recent7.computed === false ? "오늘 실황 시각 미정은 과거 자료가 0일이라는 뜻이 아닙니다." : `최근 7일 비교는 관측 ${d.recent7.days}/7일이며 없는 날은 0으로 세지 않아요.`}</p>${d.precipitation ? `<p class="wc-note">${E(d.precipitation.note)} 강수 원문: 오늘 ${E(d.precipitation.today.text || "자료 없음")} / 어제 ${E(d.precipitation.yesterday.text || "자료 없음")}</p>` : ""}${d.latestTemperatureTime ? `<p class="wc-note">이 격자의 최신 유효 기온 ${E(d.latestTemperatureTime)} KST</p>` : ""}</details>`;
}
function battleHtml(d) {
  return `<p>${E(d.station.name)} · 기준 ${E(d.date1)} / 상대 ${E(d.date2)}${d.window ? `의 월·일 · ${d.window.expected ? `${d.window.fromYear}~${d.window.toYear}년` : "비교 가능한 과거 연도 없음"}` : ""}</p><p class="wc-note">${E(d.kind)} · ${E(d.fieldNote)}</p>${d.rows.map((r) => `<div class="wc-row"><b>${E(r.label)}</b><p>기준 ${fmt(r.a, r.unit)} / 상대 ${fmt(r.b, r.unit)}${d.window ? ` (관측 ${r.samples}/${d.window.expected}개 해${r.samples < 3 ? " · 소표본 참고" : ""})` : ""}</p><strong>${E(r.reason)}</strong><small>무승부 기준: 차이 ${r.tie}${E(r.unit)} 이하</small></div>`).join("")}<p class="wc-note">선택한 항목 결과: 기준 ${d.wins.A}승 / 상대 ${d.wins.B}승 · 무승부 ${d.wins.draw} · 비교 불가 ${d.wins.unavailable}</p><details><summary>비교 기준·보유 범위</summary><p>${E(d.policy)}</p><p>${E(d.available.kind || "일자료")} 보유 범위: ${E(d.available.first || "없음")} ~ ${E(d.available.last || "없음")} (사이 결측 가능). 전체·5년·10년은 이 범위 안 관측만 사용해요.</p></details>`;
}
const sample = (s) =>
  `${fmt(s.mean)} (관측 ${s.days}/${s.expected}일${s.days < s.expected ? " · 불완전" : ""})`;
const MEANING_STATUS = {
  holds: ["맞음", "wc-ok"],
  fails: ["이름과 달랐음", "wc-no"],
  pending: ["아직 판정 전", "wc-wait"],
  unavailable: ["자료 부족", "wc-wait"],
};
function meaningCell(m) {
  if (!m || !m.kind) return "–";
  const [label] = MEANING_STATUS[m.status] || ["–"];
  return `${m.status === "holds" ? "맞음" : m.status === "fails" ? "아님" : label} · ${m.short || ""}`;
}
function hasMeaning(d) {
  const m = d.selected?.meaning,
    h = d.meaningHistory;
  return !!(m && m.kind && h);
}
function yearLabel(d) {
  const y = d.selected?.year;
  return d.thisYear ? `올해${y ? `(${y})` : ""}` : y ? `${y}년` : "선택한 해";
}
function meaningLead(d) {
  const s = d.selected,
    m = s.meaning,
    h = d.meaningHistory;
  const [label, cls] = MEANING_STATUS[m.status] || ["", ""];
  const period = (p, name) =>
    `<li><b>${name}</b> (${p.from}~${p.to}): ${p.years ? `${p.holds}/${p.years}년 맞음` : "판정된 해 없음"}${p.metricLabel ? ` · ${E(h.metric.label)} ${E(p.metricLabel)}` : ""}</li>`;
  return `<h3>${E(h.question)}</h3>${d.meaning ? `<p class="wc-sub">${E(d.name)}: ${E(d.meaning)}</p>` : ""}<p class="wc-note">${E(d.name)} ${E(s.date)} · ${E(d.station.name)} · ${E(yearLabel(d))}</p><div class="wc-meaning"><p class="wc-badge ${cls}">${E(label)}</p><p class="wc-lead">${E(m.headline)}</p>${m.note ? `<p class="wc-note">${E(m.note)}</p>` : ""}<h3>여러 해에도 그랬을까?</h3><p class="wc-big">${h.years ? `${h.holds}/${h.years}년 맞음` : "판정된 해 없음"}</p><p class="wc-note">${h.from}~${h.to}년 중 판정할 수 있었던 ${h.years}개 해${h.near !== null && h.near !== undefined ? ` · 절기 ±7일 안에 실제로 온 해 ${h.near}년` : ""}${h.unavailable ? ` · 자료 부족 ${h.unavailable}개 해 제외` : ""}</p><ul class="wc-periods">${period(h.early, "1970년대")}${period(h.recent, "최근 10년")}</ul></div>`;
}
// 한국 시각 오늘(YYYY-MM-DD). 아직 오지 않은 절기 날짜는 '자료 없음' 줄 대신 '이후 볼 수 있어요'로 보여 준다.
const kstToday = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
function genericSeasonLines(d, compact) {
  const s = d.selected;
  if (s && typeof s.date === "string" && s.date.slice(0, 10) > kstToday()) {
    const md = `${Number(s.date.slice(5, 7))}월 ${Number(s.date.slice(8, 10))}일`;
    return `<p class="wc-lead">${E(md)} 이후 볼 수 있어요.</p><p class="wc-note">아직 오지 않은 날이라 그날 기온은 비어 있어요. 아래 예년 비교만 먼저 보여 드려요.</p>`;
  }
  const adj = compact ? `앞뒤 7일 평균 ${fmt(s.adjacent.mean)}` : `앞뒤 7일 ${sample(s.adjacent)}`;
  const before = compact ? `직전 7일 평균 ${fmt(s.before.mean)}` : `직전 7일 ${sample(s.before)}`;
  const after = compact ? `이후 7일 평균 ${fmt(s.after.mean)}` : `이후 7일 ${sample(s.after)}`;
  const summer = s.summer
    ? compact
      ? `<p>그해 여름 평균 ${fmt(s.summer.mean)} · 복날과 ${sg(s.summer.diff)}</p>`
      : `<p>그해 여름(6~8월) 일평균 ${sample(s.summer)} · 복날과 ${sg(s.summer.diff)}</p>`
    : "";
  const freeze = s.firstFreeze
    ? compact
      ? `<p>확인된 첫 영하 날: ${E(s.firstFreeze.date || (s.firstFreeze.days ? "아직 없어요" : "자료 없음"))}</p>`
      : `<p>가을부터 첫 영하 관측: ${E(s.firstFreeze.date || (s.firstFreeze.days ? "관측된 범위에서 아직 없음" : "자료 없음"))} (일최저 관측 ${s.firstFreeze.days}/${s.firstFreeze.expected}일)</p><small>${E(s.firstFreeze.note)}</small>`
    : "";
  const later = s.laterCold
    ? compact
      ? `<p>입춘 다음 30일: 영하 ${s.laterCold.daysBelowZero === null ? "일수 자료 없음" : `${s.laterCold.daysBelowZero}일`}</p>`
      : `<p>입춘 다음 30일: 영하 ${s.laterCold.daysBelowZero === null ? "일수 자료 없음" : `${s.laterCold.daysBelowZero}일 (관측된 날 중)`} / 최저 관측 ${s.laterCold.days}/${s.laterCold.expected}일</p>`
    : "";
  const winter = s.winter
    ? compact
      ? `<p>동지 최저 ${fmt(s.winter.value)} / 겨울 최저 ${fmt(s.winter.min)} (${s.winter.dates.map(E).join(" · ") || "자료 없음"})</p>`
      : `<p>동지 일최저 ${fmt(s.winter.value)} / 겨울 최저 ${fmt(s.winter.min)} (${s.winter.dates.map(E).join(" · ") || "자료 없음"})</p><small>${E(s.winter.note)} 관측 ${s.winter.days}/${s.winter.expected}일</small>`
    : "";
  const caveat = compact
    ? [s.adjacent, s.before, s.after, s.summer, s.firstFreeze, s.laterCold, s.winter].some((v) => v && v.days < v.expected)
      ? '<p class="wc-note">아직 없는 날짜 자료가 있어 잠정 비교예요.</p>'
      : ""
    : s.adjacent.days < s.adjacent.expected
      ? " · 주변 자료가 덜 모여 잠정 비교예요"
      : "";
  return `<p>${d.thisYear ? "올해" : "선택한 해"} 일평균 ${fmt(s.value)} / ${adj}</p><p>주변보다 ${sg(s.diff)}${compact ? "" : caveat}</p><p>${before} → ${after} (변화 ${sg(s.change)})</p>${summer}${freeze}${later}${winter}${compact ? caveat : ""}`;
}
function historyLine(d, compact) {
  const h = d.history;
  return compact
    ? h.years > 0 && Number.isFinite(h.meanDiff)
      ? `여러 해의 주변 대비 평균 차이 ${sg(h.meanDiff)}`
      : "예년 비교 자료가 없어요."
    : `${h.eligibleYears === 0 ? "완료된 과거 연도 관측 없음 ·" : `${h.from}~${h.to}년 중`} 완전한 ${h.years}개 해: 주변 대비 평균 차이 ${sg(h.meanDiff)} · 제외 ${h.excluded}개 해`;
}
function seasonYearRows(d) {
  const checked = hasMeaning(d);
  const heads = checked
    ? ["연도·실제 날짜", "의미 검증", "일평균", "주변 대비"]
    : ["연도·실제 날짜", "일평균", "주변 대비"];
  const rows = (d.points || [])
    .slice()
    .reverse()
    .map((p) => {
      const base = [fmt(p.value), p.adjacent.days === 14 ? sg(p.diff) : "주변 자료 부족"];
      return checked ? [p.date, meaningCell(p.meaning), ...base] : [p.date, ...base];
    });
  return table(heads, rows);
}
function seasonHtml(d) {
  const checked = hasMeaning(d);
  return `${
    checked
      ? `${meaningLead(d)}<div class="wc-generic"><h4>그날 기온 숫자 (참고)</h4>${genericSeasonLines(d, false)}<p>여러 해 주변 대비: ${historyLine(d, false)}</p></div>`
      : `<h3>${E(d.question)}</h3>${d.meaning ? `<p class="wc-sub">${E(d.name)}: ${E(d.meaning)}</p>` : ""}<p class="wc-lead">${E(d.name)} ${E(d.selected.date)} · ${E(d.station.name)}</p><p class="wc-note">이 절기 이름은 기온·강수·적설로 맞았는지 가리기 어려워(천문·농사 의미) 주변 기온 비교만 보여 줘요.</p>${genericSeasonLines(d, false)}<h3>여러 해에도 그랬을까?</h3><p>${historyLine(d, false)}</p>`
  }<details><summary>해마다 결과·판정 기준·날짜 계산 근거</summary>${seasonYearRows(d)}${checked ? `<p class="wc-note"><b>판정 기준</b> ${E(d.meaningHistory.method)}</p>` : ""}<p class="wc-note">${E(d.policy)}</p><p class="wc-note">보유 ${E(d.available.first || "없음")} ~ ${E(d.available.last || "없음")}</p><p class="wc-note">${E(d.calendar.method)}</p>${d.calendar.links.map((a, i) => `<a href="${E(a)}" target="_blank" rel="noopener noreferrer">날짜 계산 출처 ${i + 1}</a>`).join(" · ")}</details>`;
}
// Mobile main-information view: API evidence stays intact, but is not put in the DOM.
// Detailed rendering remains the default for consumers that opt into evidence.
function mainRecentHtml(d) {
  const time = d.basis?.time || d.latestTemperatureTime ||
    (d.today && Number.isInteger(d.hour) ? `${d.today} ${String(d.hour).padStart(2, "0")}:00` : "");
  const when = basisTime(time);
  const place = `<p class="wc-note">${E(d.station.name)}${when ? ` · ${E(when)}` : ""}</p>`;
  if (!d.available) return `${place}<p class="wc-lead">오늘 비교할 날씨 자료가 아직 없어요.</p>`;
  const headline = d.diff === null ? "어제 같은 시각과 비교할 자료가 없어요"
    : Math.abs(d.diff) < 0.05 ? "어제 같은 시각과 기온이 같아요"
    : `어제 같은 시각보다 ${fmt(Math.abs(d.diff))} ${d.diff > 0 ? "높아요" : "낮아요"}`;
  const recent = d.recent7;
  return `${place}<p class="wc-lead">${E(headline)}</p><p>오늘 ${fmt(d.value)} / 어제 ${fmt(d.previous)}</p>${recent.computed === false || !Number.isFinite(recent.mean) ? '<p>최근 7일 비교 자료가 없어요.</p>' : `<p>최근 7일 같은 시각 평균 ${fmt(recent.mean)} · ${cmpWord(recent.diff)}</p>${recent.days < 7 ? '<p class="wc-note">일부 날짜 자료가 없어 있는 날만 비교했어요.</p>' : ''}`}${d.extras.map(x => `<p>${E(x.label)} 어제보다 ${E(diffWord(x.diff, x.unit))}</p>`).join("")}`;
}
function mainBattleHtml(d) {
  const partial = d.window && d.rows.some(r => r.samples > 0 && r.samples < d.window.expected);
  return `<p>${E(d.station.name)} · 기준 ${E(d.date1)} / 상대 ${E(d.date2)}${d.window ? `의 과거 평균${d.window.expected ? ` (${d.window.fromYear}~${d.window.toYear}년)` : ""}` : ""}</p><p>${d.kind === "같은 정시 관측" ? `${E(d.hour ?? "–")}시 기온·바람 / 직전 1시간 강수` : "하루 평균 기온·바람 / 하루 강수량"}</p>${d.rows.map(r => `<div class="wc-row"><b>${E(r.label)}</b><p>기준 ${fmt(r.a, r.unit)} / 상대 ${fmt(r.b, r.unit)}</p><strong>${E(r.reason)}</strong></div>`).join("")}${partial ? '<p class="wc-note">일부 과거 자료가 없어 있는 해만 비교했어요.</p>' : ''}<p class="wc-note">기준 ${d.wins.A}승 / 상대 ${d.wins.B}승 · 무승부 ${d.wins.draw} · 비교 불가 ${d.wins.unavailable}</p>`;
}
function mainSeasonHtml(d) {
  // Mobile main view uses the same weather-hub meaning fields (no local calculation).
  // A collapsible yearly table is included for the meaning check; today/battle stay evidence-free.
  if (!hasMeaning(d)) {
    return `<h3>${E(d.question)}</h3><p class="wc-lead">${E(d.name)} ${E(d.selected.date)} · ${E(d.station.name)}</p>${d.meaning ? `<p class="wc-note">이 절기 이름은 기온·강수·적설로 맞았는지 가리기 어려워 주변 기온 비교만 보여 줘요.</p>` : ""}${genericSeasonLines(d, true)}<h3>예년에는 어땠을까?</h3><p>${historyLine(d, true)}</p>`;
  }
  return `${meaningLead(d)}<div class="wc-generic"><h4>그날 기온 숫자 (참고)</h4>${genericSeasonLines(d, true)}<p>${historyLine(d, true)}</p></div><details><summary>해마다 결과 보기</summary>${seasonYearRows(d)}</details>`;
}
export function mountWeatherContext(
  root,
  { mode = "today", station = "108", compact = false, showEvidence = true } = {},
) {
  style();
  let stopped = false,
    firstBattle = true,
    request = 0,
    abort = null;
  const date = todayKst(),
    year = +date.slice(0, 4),
    defaultTerm =
      +date.slice(5, 7) <= 3
        ? "입춘"
        : +date.slice(5, 7) <= 8
          ? "초복"
          : +date.slice(5, 7) <= 11
            ? "입동"
            : "동지";
  const month = +date.slice(5, 7),
    coldSeason = month >= 11 || month <= 3; // 추운 철엔 '더 따뜻한 날'이 이기는 날
  root.classList.add("wc");
  if (!showEvidence) root.classList.add("wc-app"); // 이날 앱 안: 다른 카드와 같은 글꼴·색
  root.dataset.noCarouselSwipe = "true";
  root.innerHTML = `<h2>${{ today: "어제와 최근 날씨에 비하면", battle: "내 기준으로 날씨 배틀", season: "절기·복날 날씨 이야기" }[mode]}</h2>${
    mode === "today"
      ? ""
      : `<form class="wc-form"><div class="wc-controls"><label>${showEvidence ? "관측소" : "지역"}<select name="station"><option value="${E(station)}">${showEvidence ? E(station) : "지역 불러오는 중"}</option></select></label>${mode === "battle" ? `<label>기준 날짜<input type="date" name="date1" value="${date}" min="1970-01-01" max="${date}" required></label><label>비교 상대<select name="opponent"><option value="yesterday">어제 (기준일 전날)</option><option value="week">지난주 같은 요일</option><option value="year">작년 같은 날</option><option value="custom">직접 고른 날짜</option></select></label><label class="wc-custom" hidden>상대 날짜<input type="date" name="date2" min="1970-01-01" max="${date}" value="${date}"></label><label>비교 기간<select name="period"><option value="exact">그날 실제 관측</option><option value="recent5">최근 5년 같은 월·일</option><option value="recent10">최근 10년 같은 월·일</option><option value="all">보유 전체 같은 월·일</option></select></label>` : `<label>절기·복날<select name="name">${terms.map((t) => `<option${t === defaultTerm ? " selected" : ""}>${E(t)}</option>`).join("")}</select></label><label>연도<input name="year" type="number" min="1970" max="${year}" value="${year}" required></label>`}</div>${
          mode === "battle"
            ? `<fieldset><legend>무엇이 이기는 날인가요? (복수 선택)</legend><div class="wc-criteria">${Object.entries(
                labels,
              )
                .map(
                  ([k, v]) =>
                    `<label class="wc-check"><input type="checkbox" name="criteria" value="${k}"${k === (coldSeason ? "cooler" : "warmer") ? "" : " checked"}>${E(v)}</label>`,
                )
                .join("")}</div></fieldset>`
            : ""
        }<button type="submit">${mode === "battle" ? "배틀 결과 보기" : "이야기 보기"}</button>${mode === "battle" ? '<button type="button" class="wc-last" hidden>최근 완료 관측일로 비교</button>' : ""}</form>`
  }<div class="wc-result" role="status" aria-live="polite">관측 자료를 확인하는 중…</div>`;
  const out = root.querySelector(".wc-result"),
    form = root.querySelector("form");
  async function load() {
    const seq = ++request;
    abort?.abort();
    abort = new AbortController();
    const signal = abort.signal;
    out.setAttribute("aria-busy", "true");
    out.textContent = "관측 자료를 확인하는 중…";
    const q = form ? new URLSearchParams(new FormData(form)) : new URLSearchParams({ station });
    if (mode === "today") q.set("basis", "grid-v1"); // Separate browser/proxy cache key from the retired ASOS-only contract.
    const initializingBattle = mode === "battle" && firstBattle;
    if (initializingBattle) {
      q.delete("date1");
      firstBattle = false;
    }
    if (mode === "battle") {
      const selected = q.getAll("criteria");
      q.delete("criteria");
      q.set("criteria", selected.join(","));
      if (!selected.length) {
        out.textContent = "승리 조건을 하나 이상 골라 주세요.";
        out.removeAttribute("aria-busy");
        return;
      }
    }
    try {
      const d = await get(`/api/stats/context-${mode}?${q}`, signal);
      if (stopped || seq !== request) return;
      out.innerHTML =
        showEvidence
          ? (mode === "today" ? recentHtml(d) : mode === "battle" ? battleHtml(d) : seasonHtml(d))
          : (mode === "today" ? mainRecentHtml(d) : mode === "battle" ? mainBattleHtml(d) : mainSeasonHtml(d));
      if (mode === "battle") {
        if (initializingBattle) form.elements.date1.value = d.date1;
        const last = form.querySelector(".wc-last");
        const lastCompleted =
          d.available.lastCompleted ?? (d.available.kind === "시간자료" ? null : d.available.last);
        if (lastCompleted) {
          last.hidden = false;
          last.onclick = () => {
            form.elements.date1.value = lastCompleted;
            load();
          };
        }
        const hasHistory = d.available.first && +d.available.first.slice(0, 4) < year;
        for (const option of form.querySelectorAll("[name=period] option"))
          if (option.value !== "exact") option.disabled = !hasHistory;
        const from = d.available.first?.slice(0, 4),
          to = d.available.last?.slice(0, 4);
        const all = form.querySelector("[name=period] option[value=all]");
        all.textContent = showEvidence ? `보유 전체${from && to ? ` (${from}~${to})` : ""} 같은 월·일` : "전체 기간 같은 월·일"; // No invented coverage.
      }
    } catch (e) {
      if (stopped || seq !== request || e.name === "AbortError") return;
      out.innerHTML = `<p class="wc-error">${E(e.message)}</p><button type="button" class="wc-retry">다시 시도</button>`;
      out.querySelector(".wc-retry").onclick = load;
    } finally {
      if (seq === request) out.removeAttribute("aria-busy");
    }
  }
  if (form) {
    form.onsubmit = (e) => {
      e.preventDefault();
      load();
    };
    const opponent = form.querySelector("[name=opponent]");
    if (opponent)
      opponent.onchange = () => {
        form.querySelector(".wc-custom").hidden = opponent.value !== "custom";
      };
    get("/api/stations")
      .then((d) => {
        if (stopped) return;
        const all = Array.isArray(d) ? d : d.data || d.stations || []; // /api/stations 는 { data: [...] }
        // 꺼 둔 지점은 빼고(지역 선택 화면과 같게), 앱에서는 이야기를 보는 권역 대표 지점만 번호 순으로 보여 준다.
        const on = all.filter((s) => s.enabled !== false && s.enabled !== 0 && s.enabled !== "0");
        const hubs = showEvidence ? [] : on.filter((s) => s.is_hub === true || s.is_hub === 1);
        const rows = (hubs.length ? hubs : on).slice().sort((a, b) => Number(a.station_id) - Number(b.station_id));
        const sel = form.querySelector("[name=station]");
        if (rows.length)
          sel.innerHTML = rows
            .map(
              (s) =>
                `<option value="${E(s.station_id)}"${String(s.station_id) === String(station) ? " selected" : ""}>${E(s.station_name)}</option>`,
            )
            .join("");
      })
      .catch(() => {});
  }
  load();
  return () => {
    stopped = true;
    abort?.abort();
    root.innerHTML = "";
  };
}
