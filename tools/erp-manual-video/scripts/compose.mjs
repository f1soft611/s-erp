import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mapClick } from './timeline-mapping.mjs';

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const text = (value) => typeof value === 'string' && value.trim().length > 0;
const localAsset = (value) => text(value)
  && /^[a-zA-Z0-9_./-]+$/.test(value)
  && !value.startsWith('/')
  && !value.split('/').includes('..');

export function compose(scenario) {
  if (!text(scenario?.title) || !Array.isArray(scenario.shots) || !scenario.shots.length) {
    throw new RangeError('A title and at least one recorded shot are required');
  }
  const { width, height } = scenario.viewport ?? {};
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0
      || Math.abs(width / height - 16 / 9) > 1e-6) {
    throw new RangeError('A 16:9 recording viewport is required');
  }
  let start = 0;
  const scenes = scenario.shots.map((shot, index) => {
    if (!localAsset(shot.source) || !text(shot.title) || !text(shot.caption)
        || !Array.isArray(shot.clicks)
        || !Number.isFinite(shot.sourceStart) || shot.sourceStart < 0
        || !Number.isFinite(shot.sourceEnd) || shot.sourceEnd <= shot.sourceStart
        || !Number.isFinite(shot.speed) || shot.speed <= 0) {
      throw new RangeError('Shot must contain a local recording, valid times, text and click list');
    }
    const duration = (shot.sourceEnd - shot.sourceStart) / shot.speed;
    const clip = { ...shot, outputStart: 0 };
    const frame = { viewportWidth: width, viewportHeight: height, left: 0, top: 0, width: 1200, height: 675 };
    const clicks = shot.clicks.map((click) => {
      const point = mapClick(click, clip, frame);
      return `<span class="pulse" style="left:${point.x}px;top:${point.y}px" data-start="${point.time}" data-duration="${Math.min(0.8, duration - point.time)}"></span>`;
    }).join('\n');
    const highlights = (shot.highlights ?? []).map((highlight) => {
      if (!Number.isFinite(highlight.width) || highlight.width <= 0
          || !Number.isFinite(highlight.height) || highlight.height <= 0
          || !Number.isFinite(highlight.end) || highlight.end <= highlight.start
          || highlight.end > shot.sourceEnd
          || highlight.x + highlight.width > width || highlight.y + highlight.height > height) {
        throw new RangeError('Invalid recorded highlight');
      }
      const point = mapClick({ time: highlight.start, x: highlight.x, y: highlight.y }, clip, frame);
      const scaledWidth = highlight.width * frame.width / width;
      const scaledHeight = highlight.height * frame.height / height;
      return `<span class="highlight" style="left:${point.x}px;top:${point.y}px;width:${scaledWidth}px;height:${scaledHeight}px" data-start="${point.time}" data-duration="${(highlight.end - highlight.start) / shot.speed}"></span>`;
    }).join('\n');
    const arrows = (shot.arrows ?? []).map((arrow, arrowIndex) => {
      if (!Number.isFinite(arrow.end) || arrow.end <= arrow.start || arrow.end > shot.sourceEnd) {
        throw new RangeError('Invalid recorded arrow');
      }
      const from = mapClick({ time: arrow.start, x: arrow.x1, y: arrow.y1 }, clip, frame);
      const to = mapClick({ time: arrow.start, x: arrow.x2, y: arrow.y2 }, clip, frame);
      const marker = `arrow-${index}-${arrowIndex}`;
      return `<svg class="arrow" data-start="${from.time}" data-duration="${(arrow.end - arrow.start) / shot.speed}" viewBox="0 0 1200 675"><defs><marker id="${marker}" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="#f7784e"/></marker></defs><line x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}" stroke="#f7784e" stroke-width="5" stroke-linecap="round" marker-end="url(#${marker})"/></svg>`;
    }).join('\n');
    const scene = `<section class="shot" data-start="${start}" data-duration="${duration}">
      <div class="browser">
        <div class="browser-bar"><span class="dots"><i></i><i></i><i></i></span><span class="address">S-ERP · ${escapeHtml(scenario.title)}</span></div>
        <div class="viewport"><div class="camera">
          <video src="${escapeHtml(shot.source)}" data-from="${shot.sourceStart}" data-rate="${shot.speed}" data-duration="${duration}" muted></video>
          ${highlights}${arrows}${clicks}
        </div></div>
      </div>
      <aside class="card">
        <div class="eyebrow"><span class="number">${String(index + 1).padStart(2, '0')}</span> STEP ${String(index + 1).padStart(2, '0')}</div>
        <h2>${escapeHtml(shot.title)}</h2><p>${escapeHtml(shot.caption)}</p>
        <div class="card-line"></div><div class="tip">S-ERP · 사용 가이드</div>
      </aside>
    </section>`;
    start += duration;
    return scene;
  }).join('\n');
  return `<!doctype html>
<html lang="ko" data-width="1920" data-height="1080" data-fps="30" data-duration="${start}">
<head><meta charset="utf-8"><style>
*{box-sizing:border-box} body{margin:0;background:#f7f6fc;color:#1c2335;font-family:"Malgun Gothic","Noto Sans KR",sans-serif}
.background{position:absolute;inset:0;background:radial-gradient(circle at 16% 20%,#eadfff 0,transparent 36%),radial-gradient(circle at 85% 85%,#ffede5 0,transparent 32%)}
.header{position:absolute;left:80px;right:80px;top:58px;display:flex;align-items:center;justify-content:space-between}
.brand{font-size:28px;font-weight:800;letter-spacing:.08em;color:#7454c7}.header-title{font-size:23px;font-weight:600;color:#687086}
.shot{position:absolute;inset:0}.browser{position:absolute;left:80px;top:190px;width:1200px;background:#fff;border:1px solid #e6e2ef;border-radius:20px;box-shadow:0 24px 70px #31235b20;overflow:hidden}
.browser-bar{height:56px;display:flex;align-items:center;gap:26px;padding:0 22px;background:#fff}.dots{display:flex;gap:8px}.dots i{width:10px;height:10px;border-radius:50%;background:#dfd9e8}.dots i:first-child{background:#ff9489}
.address{padding:9px 22px;border-radius:9px;background:#f5f4f8;color:#555b69;font-size:24px;flex:1}
.viewport{position:relative;width:1200px;height:675px;overflow:hidden;background:white}.camera{position:absolute;inset:0;animation:soft-push 5s ease-in-out both;transform-origin:center}
video{display:block;width:1200px;height:675px;object-fit:contain}.pulse{position:absolute;width:50px;height:50px;margin:-25px;border:4px solid #f7784e;border-radius:50%;pointer-events:none;animation:pulse .8s ease-out both}
.highlight{position:absolute;border:3px solid #f7784e;border-radius:6px;box-shadow:0 0 0 4px #f7784e40;pointer-events:none;animation:highlight-in .3s ease-out both}
.arrow{position:absolute;inset:0;width:1200px;height:675px;pointer-events:none;animation:highlight-in .3s ease-out both}
.card{position:absolute;left:1340px;top:278px;width:480px;min-height:402px;padding:43px;background:#fff;border:1px solid #ede8f1;border-radius:25px;box-shadow:0 20px 60px #38245114;animation:card-in .5s ease-out both}
.eyebrow{display:flex;align-items:center;gap:14px;color:#6b538f;font-weight:800;font-size:24px;letter-spacing:.12em}.number{display:grid;place-items:center;width:47px;height:47px;border-radius:15px;background:#f0e9ff;color:#60419c;letter-spacing:0;font-size:24px}
h2{font-size:40px;line-height:1.3;margin:32px 0 18px;word-break:keep-all}p{font-size:28px;line-height:1.65;color:#626a7d;margin:0;word-break:keep-all}.card-line{width:58px;height:4px;background:#fa8260;border-radius:4px;margin-top:35px}.tip{font-size:24px;color:#656a76;margin-top:24px}
.footer{position:absolute;left:80px;bottom:60px;font-size:24px;color:#686270;letter-spacing:.05em}
@keyframes pulse{0%{transform:scale(.4);opacity:1}100%{transform:scale(1.7);opacity:0}}
@keyframes highlight-in{from{opacity:0}to{opacity:1}}
@keyframes card-in{from{opacity:0;transform:translateY(25px)}to{opacity:1;transform:translateY(0)}}
@keyframes soft-push{from{transform:scale(1)}50%{transform:scale(1.035)}to{transform:scale(1)}}
</style></head>
<body><div class="background"></div><header class="header"><div class="brand">S-ERP</div><div class="header-title">${escapeHtml(scenario.title)} · 메뉴얼</div></header>
${scenes}<div class="footer">WORKFLOW GUIDE &nbsp; / &nbsp; S-ERP</div></body></html>`;
}

async function main() {
  const [input, output] = process.argv.slice(2);
  if (!input || !output) throw new Error('Usage: node scripts/compose.mjs <scenario.json> <output.html>');
  const scenario = JSON.parse(await readFile(input, 'utf8'));
  await writeFile(output, compose(scenario), 'utf8');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
