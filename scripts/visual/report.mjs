// 비교 결과 HTML 한 장. 바뀐 화면만 펼치고, 안 바뀐 화면은 이름만 접어 둔다
import fs from "node:fs";
import path from "node:path";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const THEME_LABEL = { light: "라이트", dark: "다크" };
const violationKey = (v) => `${v.text}|${v.fg}|${v.bg}`;

function shotCell(r, name) {
  const img = (kind) => `img/${name}-${kind}.png`;
  const hasBefore = !!r.before.png;
  const hasAfter = !!r.after.png;
  const err = (x) => `<div class="err">찍지 못함: ${esc(x.error)}</div>`;
  return `
    <figure><figcaption>before</figcaption>${hasBefore ? `<a href="${img("before")}" target="_blank"><img loading="lazy" src="${img("before")}"></a>` : err(r.before)}</figure>
    <figure><figcaption>after <span class="hint">(누르고 있으면 before)</span></figcaption>${
      hasAfter
        ? `<div class="swap"><img loading="lazy" class="a" src="${img("after")}">${hasBefore ? `<img loading="lazy" class="b" src="${img("before")}">` : ""}</div>`
        : err(r.after)
    }</figure>
    <figure><figcaption>차이</figcaption>${hasBefore && hasAfter ? `<a href="${img("diff")}" target="_blank"><img loading="lazy" src="${img("diff")}"></a>` : ""}</figure>`;
}

function notes(r) {
  const out = [];
  if (r.sizeChanged) out.push(`화면 크기 ${r.sizes[0].join("×")} → ${r.sizes[1].join("×")}`);
  if (r.diffCount) out.push(`바뀐 픽셀 ${r.diffCount.toLocaleString()}`);
  for (const [side, x] of [["before", r.before], ["after", r.after]]) {
    if (x.actionError) out.push(`<span class="warn">${side} 조작 실패: ${esc(x.actionError)}</span>`);
    if (x.stable === false) out.push(`<span class="warn">${side} 화면이 계속 움직여 마지막 장면으로 찍음</span>`);
    if (x.pageErrors?.length) out.push(`<span class="warn">${side} 페이지 오류: ${esc(x.pageErrors[0])}</span>`);
  }
  return out.join(" · ");
}

function colorChip(c) {
  return c ? `<span class="chip" style="background:${esc(c)}"></span><code>${esc(c)}</code>` : "";
}

export function writeReport(dir, { results, specs, clock, viewport }) {
  const byScreen = new Map();
  for (const r of results) {
    if (!byScreen.has(r.id)) byScreen.set(r.id, []);
    byScreen.get(r.id).push(r);
  }
  const changedScreens = [...byScreen.values()].filter((rs) => rs.some((r) => r.changed));
  const unchanged = results.filter((r) => !r.changed);

  const changedHtml = changedScreens
    .map((rs) => {
      const rows = rs
        .filter((r) => r.changed)
        .map(
          (r) => `
        <div class="row">
          <div class="rowhead"><b>${THEME_LABEL[r.theme]}</b> <span class="muted">${notes(r)}</span></div>
          <div class="shots">${shotCell(r, `${r.id}-${r.theme}`)}</div>
        </div>`
        )
        .join("");
      const same = rs.filter((r) => !r.changed).map((r) => THEME_LABEL[r.theme]);
      return `<section class="screen"><h3>${esc(rs[0].title)} <code>${esc(rs[0].id)}</code>${
        same.length ? ` <span class="muted">(${same.join("·")}은 그대로)</span>` : ""
      }</h3>${rows}</section>`;
    })
    .join("");

  // 대비: after에서 미달인 곳. before에도 같은 글씨·색으로 있었으면 "원래 있던"으로 표시
  const contrastRows = results
    .filter((r) => r.after.axe?.violations.length)
    .map((r) => {
      const old = new Set((r.before.axe?.violations ?? []).map(violationKey));
      const items = r.after.axe.violations
        .map(
          (v) => `<tr>
            <td>${old.has(violationKey(v)) ? '<span class="tag old">원래 있던</span>' : '<span class="tag new">새로 생김</span>'}</td>
            <td>${esc(v.text) || '<span class="muted">(글씨 없음)</span>'}<div class="sel">${esc(v.target)}</div></td>
            <td>${colorChip(v.fg)}</td><td>${colorChip(v.bg)}</td>
            <td><b>${esc(v.ratio)}</b> / ${esc(v.expected)}</td></tr>`
        )
        .join("");
      const name = `${r.id}-${r.theme}`;
      return `<section class="screen"><h3>${esc(r.title)} · ${THEME_LABEL[r.theme]} <a href="img/${name}-after.png" target="_blank">화면</a></h3>
        <table><thead><tr><th></th><th>글씨</th><th>글자색</th><th>배경</th><th>대비 / 기준</th></tr></thead><tbody>${items}</tbody></table></section>`;
    })
    .join("");
  const violationCount = results.reduce((n, r) => n + (r.after.axe?.violations.length ?? 0), 0);
  const newViolationCount = results.reduce((n, r) => {
    const old = new Set((r.before.axe?.violations ?? []).map(violationKey));
    return n + (r.after.axe?.violations ?? []).filter((v) => !old.has(violationKey(v))).length;
  }, 0);

  const incomplete = results
    .filter((r) => r.after.axe?.incomplete.length)
    .map((r) => {
      const reasons = [...new Set(r.after.axe.incomplete.map((v) => v.reason))].slice(0, 3);
      return `<li>${esc(r.title)} · ${THEME_LABEL[r.theme]}: ${r.after.axe.incomplete.length}곳 <span class="muted">${esc(reasons.join(" / "))}</span></li>`;
    })
    .join("");

  const blocked = [...new Set(results.flatMap((r) => [...(r.before.blocked ?? []), ...(r.after.blocked ?? [])]))];

  const html = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>화면 비교 · ${esc(specs.before.label)} → ${esc(specs.after.label)}</title>
<style>
  :root { color-scheme: light dark; --bg:#fff; --fg:#1f2328; --muted:#6b7280; --line:#e5e7eb; --card:#f8fafc; --new:#dc2626; --old:#6b7280; }
  @media (prefers-color-scheme: dark) { :root { --bg:#0d1117; --fg:#e6edf3; --muted:#9ca3af; --line:#30363d; --card:#161b22; --new:#f87171; --old:#9ca3af; } }
  body { margin:0; background:var(--bg); color:var(--fg); font:14px/1.5 system-ui, "Pretendard", sans-serif; }
  main { max-width: 1200px; margin: 0 auto; padding: 24px 20px 80px; }
  h1 { font-size: 20px; margin: 0 0 4px; } h2 { font-size: 16px; margin: 36px 0 12px; padding-bottom: 6px; border-bottom: 1px solid var(--line); }
  h3 { font-size: 14px; margin: 0 0 10px; } code { font-size: 12px; color: var(--muted); }
  .muted { color: var(--muted); font-weight: normal; } .warn { color: #d97706; }
  .summary { display:flex; gap:12px; flex-wrap:wrap; margin-top:16px; }
  .stat { background:var(--card); border:1px solid var(--line); border-radius:8px; padding:10px 14px; min-width:120px; }
  .stat b { display:block; font-size:22px; font-variant-numeric: tabular-nums; }
  .screen { background:var(--card); border:1px solid var(--line); border-radius:10px; padding:14px; margin-bottom:14px; }
  .row + .row { margin-top: 14px; padding-top: 14px; border-top: 1px dashed var(--line); }
  .rowhead { margin-bottom: 8px; }
  .shots { display:grid; grid-template-columns: repeat(3, minmax(0, 260px)); gap: 12px; }
  figure { margin:0; } figcaption { font-size:12px; color:var(--muted); margin-bottom:4px; } .hint { font-size:11px; }
  .shots img { width:100%; display:block; border:1px solid var(--line); border-radius:6px; }
  .swap { position:relative; cursor:pointer; user-select:none; }
  .swap .b { position:absolute; inset:0; opacity:0; } .swap:active .b { opacity:1; }
  .err { color: var(--new); font-size: 12px; }
  table { border-collapse: collapse; width: 100%; font-size: 13px; }
  th, td { text-align:left; padding:6px 8px; border-top:1px solid var(--line); vertical-align: top; }
  th { color: var(--muted); font-weight: 500; }
  .sel { font-size: 11px; color: var(--muted); word-break: break-all; }
  .chip { display:inline-block; width:12px; height:12px; border-radius:3px; border:1px solid var(--line); vertical-align:-2px; margin-right:4px; }
  .tag { font-size:11px; padding:1px 6px; border-radius:999px; border:1px solid currentColor; white-space:nowrap; }
  .tag.new { color: var(--new); } .tag.old { color: var(--old); }
  details summary { cursor: pointer; color: var(--muted); }
  ul.names { columns: 2; }
  @media (max-width: 760px) { .shots { grid-template-columns: repeat(3, 1fr); } ul.names { columns: 1; } }
</style></head>
<body><main>
  <h1>${esc(specs.before.label)} → ${esc(specs.after.label)}</h1>
  <div class="muted">${viewport.width}×${viewport.height} · 시각 고정 ${esc(clock.today)} 15:00 KST · 바뀐 화면만 펼쳐 보여줍니다</div>
  <div class="summary">
    <div class="stat"><b>${results.filter((r) => r.changed).length}</b>바뀐 화면 / ${results.length}</div>
    <div class="stat"><b>${newViolationCount}</b>새로 생긴 대비 미달</div>
    <div class="stat"><b>${violationCount}</b>after 대비 미달 전체</div>
  </div>

  <h2>바뀐 화면</h2>
  ${changedHtml || '<p class="muted">바뀐 화면이 없습니다.</p>'}

  <h2>명도 대비 기준 미달 (after, axe)</h2>
  ${contrastRows || '<p class="muted">기준 미달 글씨가 없습니다.</p>'}
  ${
    incomplete
      ? `<details><summary>자동으로 판정하지 못한 글씨 (반투명·겹친 배경 등, 필요하면 눈으로 확인)</summary><ul>${incomplete}</ul></details>`
      : ""
  }
  <p class="muted">axe는 글씨만 검사합니다. 아이콘·테두리 대비는 화면에서 봐야 합니다.</p>

  <h2>안 바뀐 화면 (${unchanged.length})</h2>
  <details><summary>목록 보기</summary><ul class="names">${unchanged
    .map((r) => `<li>${esc(r.title)} · ${THEME_LABEL[r.theme]}</li>`)
    .join("")}</ul></details>
  ${blocked.length ? `<p class="muted">막은 외부 요청: ${blocked.map(esc).join(", ")}</p>` : ""}
</main></body></html>`;

  const file = path.join(dir, "index.html");
  fs.writeFileSync(file, html);
  return file;
}
