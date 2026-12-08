/**
 * 실시간 비행 중계 영상(2026-12-07 대표님 "1번": 스레드 중계를 30초 영상으로, 틱톡·릴스용).
 * npx tsx promo/build-reel-live.mts [중계 번호, 기본 1]
 * 진짜 편지 한 통의 실제 비행 기록(live-log 의 sentAt, 편지 ID로 정해지는 planFor)을 그대로 30초로 줄여요 — 지어낸 장면 없음.
 * 목소리 없음(음악 + 자막), 끝에 앱스토어·구글 플레이 + 슬로건. 결과 promo/video/reel-live-N.mp4 (+ card/ 4:5 사본, -cover)
 */
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";

const req = createRequire(import.meta.url);
const React = req("react");
const { renderToStaticMarkup } = req("react-dom/server");
(globalThis as any).React = React;
const { default: FlyBird } = await import("../src/components/FlyBird.tsx");
const { getBird } = await import("../core/birds.ts");
const { getRoute } = await import("../core/routes.ts");
const { totalMinutes, planFor, elapsedAtFraction } = await import("../core/flight.ts");
const { koreaMapSvg, projector, MAP_CSS } = await import("./mapArt.mts");
const { SLOGAN } = await import("./store.mts");
const { chromium } = (() => { try { return req("playwright"); } catch { return req("/opt/node-tools/node_modules/playwright"); } })();

// 지난 중계 기록(live-log 브랜치 state.json history). 새 중계를 영상으로 만들 땐 여기에 한 줄 더해요
const RELAYS: Record<number, { id: string; routeId: string; birdId: string; sentAt: number; from: string; to: string }> = {
  1: { id: "LrMdFA95VXE5RSTj7JkK", routeId: "seoul-busan", birdId: "pigeon", sentAt: 1796606395520, from: "seoul", to: "busan" },
  2: { id: "X3DIs84hUevKnBPyomPb", routeId: "seoul-gangneung", birdId: "pigeon", sentAt: 1796632250150, from: "seoul", to: "gangneung" },
};
// 자동(flight-live.yml): LIVE='{"n":3,"id":"…","routeId":"seoul-gwangju","birdId":"pigeon","sentAt":…}' OUT_DIR=저장할 곳
const LIVE = process.env.LIVE ? JSON.parse(process.env.LIVE) : null;
const N = LIVE ? Number(LIVE.n) : Number(process.argv[2] ?? 1);
const R = LIVE ? { ...LIVE, from: LIVE.routeId.split("-")[0], to: LIVE.routeId.split("-")[1] } : RELAYS[N];
if (!R) throw new Error(`중계 #${N} 기록이 없어요`);
const route = getRoute(R.routeId), bird = getBird(R.birdId);
const arriveAt = R.sentAt + totalMinutes(R.id, R.birdId, route.km, R.sentAt, 1) * 60000;
const plan = planFor(R.id, R.birdId, R.sentAt, arriveAt);
const kst = (ms: number) => new Date(ms + 9 * 3_600_000).toISOString().slice(11, 16);
const dur = (ms: number) => { const m = Math.round(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ""}` : `${m}분`; };
// 지나는 곳마다 실제 시각
const destN = route.to.name.replace(/^서울 .*/, "서울");
const marks = route.points.map((pt, i) => ({ name: pt.name, f: route.fractions[i], at: R.sentAt + elapsedAtFraction(plan, route.fractions[i]) }));
marks[marks.length - 1].at = arriveAt;

const root = resolve(import.meta.dirname, "..");
const W = 1080, H = 1920, FPS = 30, T = 30;
const MAP_W = 1080, MAP_H = 1240, MAP_Y = 380;
const FONT = resolve(root, "node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2");
const P = projector(MAP_W, MAP_H);
const pts = route.points.map((p) => P(p.lng, p.lat));
const pathD = "M" + pts.map((q) => q.map((v) => v.toFixed(1)).join(" ")).join("L");
// 짧은 길(서울→강릉 등)은 지도를 길 쪽으로 당겨서 크게(지도·길·새가 함께 커져요)
const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
const bw = Math.max(...xs) - Math.min(...xs), bh = Math.max(...ys) - Math.min(...ys);
const ZOOM = Math.max(1, Math.min(2.2, (MAP_W * 0.62) / Math.max(bw, 1), (MAP_H * 0.55) / Math.max(bh, 1)));
const cxR = (Math.max(...xs) + Math.min(...xs)) / 2, cyR = (Math.max(...ys) + Math.min(...ys)) / 2;
// 지도 밖(빈 곳)이 보이지 않게 가장자리에서 멈춰요
const clampT = (v: number, size: number) => Math.min(0, Math.max(size - size * ZOOM, v));
const TX = clampT(MAP_W / 2 - cxR * ZOOM, MAP_W), TY = clampT(MAP_H * 0.42 - cyR * ZOOM, MAP_H);
const fly = renderToStaticMarkup(React.createElement(FlyBird as any, { birdId: R.birdId, x: 0, y: 0, size: 3.2 / ZOOM, angle: 0 }));

// 장면 시각(초)
const HOOK = [0, 3.2], FLY = [3.2, 22.5], ARR = [22.5, 26], END = [26, T];
// 지도 그림이 그리는 둥근 예시 길은 빼고, 실제 지나는 곳을 잇는 길만 그려요
const map = koreaMapSvg({ w: MAP_W, h: MAP_H, from: R.from, to: R.to, light: true }).replace(/<path d="M[^"]* Q[^"]*"[^>]*\/>/g, "");

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: P; src: url(file://${FONT}); font-weight: 100 900; }
* { box-sizing: border-box; margin: 0; }
body { width: ${W}px; height: ${H}px; overflow: hidden; background: #FBF3E4; font-family: P, sans-serif; color: #2A2118; word-break: keep-all; }
${MAP_CSS}
.sc { position: absolute; inset: 0; opacity: 0; }
.dark { background: #16110E; color: #FBF3E4; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; gap: 36px; }
.big { font-size: 92px; font-weight: 900; line-height: 1.25; }
.mid { font-size: 58px; font-weight: 800; line-height: 1.35; }
.dim { opacity: .7; }
.top { position: absolute; left: 0; right: 0; top: 70px; text-align: center; }
.live { display: inline-flex; align-items: center; gap: 14px; background: #C1481F; color: #fff; font-size: 40px; font-weight: 900; padding: 12px 30px; border-radius: 40px; }
.live i { width: 18px; height: 18px; border-radius: 50%; background: #fff; display: inline-block; }
.q { font-size: 86px; font-weight: 900; margin-top: 26px; color: #1E3A5C; }
.sub { font-size: 38px; font-weight: 700; margin-top: 10px; color: #6B5A45; }
#stage { position: absolute; left: 0; top: ${MAP_Y}px; width: ${MAP_W}px; height: ${MAP_H}px; overflow: hidden; background: #E4F1F5; }
#zoom { position: absolute; left: 0; top: 0; width: ${MAP_W}px; height: ${MAP_H}px; transform-origin: 0 0; transform: translate(${TX}px, ${TY}px) scale(${ZOOM}); }
#map { position: absolute; left: 0; top: 0; width: ${MAP_W}px; height: ${MAP_H}px; }
.clock { position: absolute; left: 50px; right: 50px; top: ${MAP_Y + MAP_H + 36}px; background: #1E3A5C; color: #fff; border-radius: 36px; padding: 30px 40px; display: flex; justify-content: space-between; align-items: center; }
.clock b { font-size: 96px; font-weight: 900; font-variant-numeric: tabular-nums; letter-spacing: 2px; }
.clock span { font-size: 40px; font-weight: 700; text-align: right; line-height: 1.4; }
.toast { position: absolute; left: 60px; right: 60px; top: ${MAP_Y + MAP_H - 190}px; background: #fff; border-radius: 30px; box-shadow: 0 10px 30px rgba(0,0,0,.18); padding: 26px 34px; font-size: 50px; font-weight: 900; opacity: 0; text-align: center; }
.toast small { display: block; font-size: 34px; font-weight: 700; color: #6B5A45; margin-top: 6px; }
.real { position: absolute; left: 0; right: 0; bottom: 40px; text-align: center; font-size: 30px; font-weight: 700; color: #6B5A45; }
.end { background: #FBF3E4; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; gap: 30px; }
.end .slogan { font-size: 60px; font-weight: 900; color: #1E3A5C; }
.store { background: #1E3A5C; color: #fff; border-radius: 30px; padding: 30px 46px; font-size: 46px; font-weight: 900; line-height: 1.45; }
.end img { width: 420px; border-radius: 36px; }
</style></head><body>
<div class="sc dark" id="hook">
  <div class="mid dim">카톡은 1초면 가는데</div>
  <div class="big">이 편지는<br>서울에서 ${destN}까지<br>${dur(arriveAt - R.sentAt)} 걸렸어요</div>
  <div class="mid dim">실제로 날아간 진짜 편지 기록이에요</div>
</div>
<div class="sc" id="fly">
  <div class="top"><span class="live"><i></i>실시간 비행 중계 #${N}</span><div class="q">편지가 지금 어디쯤?</div><div class="sub">서울 → ${destN} ${route.km}km · ${bird.name}가 물고 가는 중</div></div>
  <div id="stage"><div id="zoom"><div id="map">${map.replace("<svg ", '<svg id="msvg" ')}</div>
  <svg style="position:absolute;left:0;top:0" width="${MAP_W}" height="${MAP_H}">
    <path d="${pathD}" fill="none" stroke="#1E3A5C" stroke-width="${8 / ZOOM}" stroke-linecap="round" stroke-linejoin="round" opacity=".35"/>
    <path id="done" d="${pathD}" fill="none" stroke="#C1481F" stroke-width="${12 / ZOOM}" stroke-linecap="round" stroke-linejoin="round"/>
    ${marks.slice(1, -1).map((m, i) => { const [x, y] = pts[i + 1]; return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${13 / ZOOM}" fill="#fff" stroke="#1E3A5C" stroke-width="${5 / ZOOM}"/>`; }).join("")}
    <g id="bird">${fly}</g>
  </svg></div></div>
  ${marks.slice(1, -1).map((m, i) => `<div class="toast" id="t${i}">📍 ${kst(m.at)} ${m.name} 지나는 중<small>출발한 지 ${dur(m.at - R.sentAt)} · 남은 길 ${Math.round(route.km * (1 - m.f))}km</small></div>`).join("")}
  <div class="clock"><b id="clk">${kst(R.sentAt)}</b><span id="el">출발 ${kst(R.sentAt)}<br>도착 예정 ${kst(arriveAt)}</span></div>
</div>
<div class="sc dark" id="arr">
  <div style="font-size:160px">📬</div>
  <div class="big">${kst(arriveAt)} ${destN} 도착!</div>
  <div class="mid">${dur(arriveAt - R.sentAt)} 기다린 편지</div>
  <div class="mid dim">기다린 만큼, 더 반가워요</div>
</div>
<div class="sc end" id="end">
  <img src="file://${resolve(root, "public/agent-pigeon.webp")}">
  <div class="big" style="font-size:76px">실제 거리만큼<br>날아가는 편지, 새편지</div>
  <div class="slogan">${SLOGAN}</div>
  <div class="store">🍎 앱스토어 · 🤖 구글 플레이<br>‘새편지’ 검색</div>
  <div class="sub">설치 없이 써 보기는 프로필 링크에서</div>
</div>
<div class="real" id="real">실제 편지 한 통의 비행 기록을 30초로 줄였어요 (${new Date(R.sentAt + 9 * 3_600_000).toISOString().slice(0, 10).replace(/-/g, ".")})</div>
<script>
const MARKS = ${JSON.stringify(marks.map((m) => ({ f: m.f, at: m.at })))};
const S = { hook: ${JSON.stringify(HOOK)}, fly: ${JSON.stringify(FLY)}, arr: ${JSON.stringify(ARR)}, end: ${JSON.stringify(END)} };
const SENT = ${R.sentAt}, ARRIVE = ${arriveAt};
const path = document.getElementById("done"), L = path.getTotalLength();
// 지점 사이 길이 비율(그림 위 길)과 실제 거리 비율을 맞춰요
const segLen = []; { const p = ${JSON.stringify(pts)}; let acc = 0; segLen.push(0); for (let i = 1; i < p.length; i++) { acc += Math.hypot(p[i][0]-p[i-1][0], p[i][1]-p[i-1][1]); segLen.push(acc); } }
const kst = (ms) => new Date(ms + 9*3600000).toISOString().slice(11,16);
const dur = (ms) => { const m = Math.round(ms/60000); return m >= 60 ? Math.floor(m/60) + "시간" + (m%60 ? " " + (m%60) + "분" : "") : m + "분"; };
const vis = (t, [a, b], fade = 0.35) => Math.max(0, Math.min(1, (t - a) / fade, (b - t) / fade + (b >= ${T} ? 9 : 0)));
window.at = (t) => {
  for (const k of Object.keys(S)) document.getElementById(k).style.opacity = vis(t, S[k], k === "hook" ? 0.01 : 0.35);
  document.getElementById("real").style.opacity = t < S.arr[1] ? 1 : 0;
  document.getElementById("real").style.color = (t < S.hook[1] || t >= S.arr[0]) ? "#BFAF97" : "#6B5A45";
  // 시각: 지점 사이를 고르게(지점에서 잠깐 멈춤)
  const n = MARKS.length - 1, span = (S.fly[1] - S.fly[0] - 0.6) / n;
  const u = Math.max(0, t - S.fly[0] - 0.3);
  const seg = Math.min(n - 1, Math.floor(u / span)), k = Math.min(1, (u - seg * span) / (span * 0.78));
  const e = k * k * (3 - 2 * k);
  const now = t < S.fly[0] + 0.3 ? SENT : u >= n * span ? ARRIVE : MARKS[seg].at + (MARKS[seg+1].at - MARKS[seg].at) * e;
  const d = u >= n * span ? segLen[n] : segLen[seg] + (segLen[seg+1] - segLen[seg]) * (t < S.fly[0] + 0.3 ? 0 : e);
  const dl = Math.max(0.01, d);
  path.style.strokeDasharray = dl + " " + L;
  const pt = path.getPointAtLength(dl), pt2 = path.getPointAtLength(Math.min(L, dl + 4));
  const ang = Math.atan2(pt2.y - pt.y, pt2.x - pt.x) * 180 / Math.PI;
  document.getElementById("bird").setAttribute("transform", "translate(" + pt.x + " " + (pt.y + (-30 + Math.sin(t * 9) * 6) / ${ZOOM}) + ")" + (Math.abs(ang) > 90 ? " scale(-1 1)" : ""));
  document.getElementById("clk").textContent = kst(now);
  document.getElementById("el").innerHTML = now >= ARRIVE ? "도착!<br>" + dur(ARRIVE - SENT) + " 걸림" : "출발한 지 " + dur(now - SENT) + "<br>도착 예정 ${kst(arriveAt)}";
  for (let i = 0; i < n - 1; i++) {
    const t0 = S.fly[0] + 0.3 + (i + 1) * span - span * 0.22;
    document.getElementById("t" + i).style.opacity = Math.max(0, Math.min(1, (t - t0) / 0.2, (t0 + span * 0.55 - t) / 0.2));
  }
};
</script></body></html>`.replace("${arriveAt}", String(arriveAt));

const NAME = `reel-live-${N}`;
const tmp = resolve(root, `promo/.reel-frames-${NAME}`);
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });
writeFileSync(`${tmp}/index.html`, html);
const browser = await chromium.launch({ args: ["--allow-file-access-from-files"] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.goto("file://" + tmp + "/index.html", { waitUntil: "load" });
await page.evaluate(async () => { await (document as any).fonts.ready; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
const ONLY = process.env.FRAMES?.split(",").map(Number);
for (let i = 0; i < T * FPS; i++) {
  if (ONLY && !ONLY.includes(i)) continue;
  await page.evaluate((t) => (window as any).at(t), i / FPS);
  await page.screenshot({ path: `${tmp}/f${String(i).padStart(4, "0")}.jpg`, type: "jpeg", quality: 90 });
}
await browser.close();
if (ONLY) { console.log("미리보기 프레임:", tmp); process.exit(0); }

const OUT = process.env.OUT_DIR ? resolve(process.env.OUT_DIR) : resolve(root, "promo/video");
mkdirSync(resolve(OUT, "card"), { recursive: true });
const tall = resolve(OUT, `${NAME}.mp4`);
const music = resolve(root, "promo/video/saepyeonji-15s.mp4");
execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-framerate", String(FPS), "-i", `${tmp}/f%04d.jpg`, "-stream_loop", "-1", "-i", music,
  "-filter_complex", `[1:a]atrim=0:${T},volume=0.7,afade=t=out:st=${T - 2.5}:d=2.5[a]`,
  "-map", "0:v", "-map", "[a]", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-t", String(T), tall]);
// 4:5 사본(가운데 1080×1350)
execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", tall, "-vf", "crop=1080:1350:0:330", "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", resolve(OUT, `card/${NAME}.mp4`)]);
execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-ss", "8", "-i", tall, "-frames:v", "1", resolve(OUT, `${NAME}-cover.png`)]);
execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-ss", "8", "-i", tall, "-frames:v", "1", resolve(OUT, `card/${NAME}-cover.jpg`)]);
rmSync(tmp, { recursive: true, force: true });
console.log("✓", tall);
