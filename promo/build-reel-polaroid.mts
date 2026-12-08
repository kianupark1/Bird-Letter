/**
 * 폴라로이드 사진 영상(2026-12-08 대표님 "폴라로이드식으로 사진 전달되는 게 재미 포인트인데 홍보에 너무 빠져 있음").
 * npx tsx promo/build-reel-polaroid.mts → promo/video/reel-polaroid.mp4 (+ card/ 4:5 사본·표지), 세로 23초, 목소리 없음(음악+자막).
 * 흐름: 공감(사진 보내면 '읽음'으로 끝) → 사진도 새가 물고 감 → 도착하면 폴라로이드처럼 천천히 선명해짐(앱의 develop 연출과 같게) → 그림 장면 → 끝 카드.
 * 그림은 promo/inbox/kakao-friend(이미 쓰던 연출 그림) → "연출된 가상의 이야기" 표시.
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
const { koreaMapSvg } = await import("./mapArt.mts");
const { SLOGAN } = await import("./store.mts");
const { chromium } = (() => { try { return req("playwright"); } catch { return req("/opt/node-tools/node_modules/playwright"); } })();

const root = resolve(import.meta.dirname, "..");
const W = 1080, H = 1920, FPS = 30, T = 23;
const FONT = resolve(root, "node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2");
const IMG = (f: string) => "file://" + resolve(root, "promo/inbox/kakao-friend", f);
const fly = renderToStaticMarkup(React.createElement(FlyBird as any, { birdId: "pigeon", x: 0, y: 0, size: 3, angle: 0 }));
const map = koreaMapSvg({ w: 1080, h: 1500, from: "seoul", to: "busan", light: true, faded: true });
const S = { hook: [0, 3], fly: [3, 8], dev: [8, 15.5], img: [15.5, 19], end: [19, T] };

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: P; src: url(file://${FONT}); font-weight: 100 900; }
* { box-sizing: border-box; margin: 0; }
body { width: ${W}px; height: ${H}px; overflow: hidden; background: #FBF3E4; font-family: P, sans-serif; color: #2A2118; word-break: keep-all; }
.sc { position: absolute; inset: 0; opacity: 0; }
.dark { background: #16110E; color: #FBF3E4; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; gap: 40px; }
.big { font-size: 96px; font-weight: 900; line-height: 1.25; }
.mid { font-size: 56px; font-weight: 800; line-height: 1.4; }
.dim { opacity: .65; }
.cap { position: absolute; left: 60px; right: 60px; text-align: center; }
.cap b { display: block; font-size: 74px; font-weight: 900; line-height: 1.25; color: #1E3A5C; }
.cap span { display: block; font-size: 42px; font-weight: 700; color: #6B5A45; margin-top: 18px; }
.pol { position: absolute; background: #fdfbf6; padding: 34px 34px 40px; border-radius: 10px; box-shadow: 0 30px 60px rgba(0,0,0,.28); }
.pol .ph { width: 100%; aspect-ratio: 1; overflow: hidden; background: #ddd; }
.pol .ph img { width: 100%; height: 100%; object-fit: cover; }
.pol figcaption { text-align: center; font-style: italic; padding-top: 30px; font-size: 44px; font-weight: 600; color: #2b211a; }
.pol figcaption small { display: block; font-size: 32px; font-style: normal; color: #6b5b4e; margin-top: 8px; }
#mini { width: 150px; padding: 10px 10px 22px; border-radius: 4px; }
#bigp { left: 140px; width: 800px; top: 560px; }
.full { position: absolute; inset: 0; overflow: hidden; }
.full img { position: absolute; height: 100%; left: 50%; transform-origin: 50% 50%; }
.shade { position: absolute; left: 0; right: 0; bottom: 0; height: 760px; background: linear-gradient(transparent, rgba(0,0,0,.72)); }
.fic { position: absolute; top: 60px; right: 50px; font-size: 30px; font-weight: 700; color: #fff; background: rgba(0,0,0,.4); padding: 8px 20px; border-radius: 30px; }
.end { display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; gap: 34px; background: #FBF3E4; }
.end .slogan { font-size: 58px; font-weight: 900; color: #1E3A5C; }
.store { background: #1E3A5C; color: #fff; border-radius: 30px; padding: 30px 46px; font-size: 46px; font-weight: 900; line-height: 1.45; }
.sub { font-size: 38px; font-weight: 700; color: #6B5A45; }
</style></head><body>
<div class="sc dark" id="hook">
  <div class="mid dim">사진, 보내자마자</div>
  <div class="big">'읽음' 뜨고<br>끝나죠?</div>
</div>
<div class="sc" id="fly">
  <div style="position:absolute;left:0;top:300px">${map}</div>
  <div class="cap" style="top:140px"><b>새편지에선<br>사진도 새가 물고 가요 📸</b></div>
  <div id="carry" style="position:absolute;left:0;top:0">
    <svg width="300" height="300" viewBox="-150 -150 300 300" style="position:absolute;left:-150px;top:-150px">${fly}</svg>
    <figure class="pol" id="mini" style="left:-40px;top:40px;transform:rotate(-8deg)"><div class="ph"><img src="${IMG("f5.png")}" style="object-position:40% 50%"></div></figure>
  </div>
  <div class="cap" style="bottom:170px"><span style="color:#1E3A5C;font-size:46px">실제 거리만큼, 천천히 날아가요</span></div>
</div>
<div class="sc" id="dev">
  <div class="cap" style="top:160px"><b>도착하면<br>폴라로이드처럼</b><span>천천히 선명해져요</span></div>
  <figure class="pol" id="bigp"><div class="ph"><img id="devimg" src="${IMG("f5.png")}" style="object-position:40% 50%"></div>
    <figcaption>노을 지는 베란다에서 🌇<small>비둘기가 물고 온 사진 · 서울 → 부산</small></figcaption></figure>
  <div class="cap" style="bottom:120px"><span>폰에 저장도 돼요</span></div>
</div>
<div class="sc" id="img">
  <div class="full"><img id="kb" src="${IMG("f6.png")}"></div>
  <div class="shade"></div>
  <div class="cap" style="bottom:210px"><b style="color:#fff">기다린 사진은<br>더 오래 남아요</b></div>
</div>
<div class="sc end" id="end">
  <figure class="pol" style="position:relative;width:460px;padding:20px 20px 26px;transform:rotate(-4deg)"><div class="ph"><img src="${IMG("f5.png")}" style="object-position:40% 50%"></div></figure>
  <div class="big" style="font-size:72px">사진은 폴라로이드로,<br>새편지</div>
  <div class="slogan">${SLOGAN}</div>
  <div class="store">🍎 앱스토어 · 🤖 구글 플레이<br>‘새편지’ 검색</div>
  <div class="sub">가입 없이 바로 써 보기는 프로필 링크에서</div>
</div>
<div class="fic" id="fic">연출된 가상의 이야기</div>
<script>
const S = ${JSON.stringify(S)};
const vis = (t, [a, b], f = 0.35) => Math.max(0, Math.min(1, (t - a) / f, (b - t) / f + (b >= ${T} ? 9 : 0)));
const ease = (x) => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
window.at = (t) => {
  for (const k of Object.keys(S)) document.getElementById(k).style.opacity = vis(t, S[k], k === "hook" ? 0.01 : 0.35);
  document.getElementById("fic").style.opacity = t >= S.fly[0] && t < S.img[1] ? 1 : 0;
  // 새가 사진을 물고 지도 위를 왼쪽 위(서울) → 오른쪽 아래(부산)로
  const k = ease((t - S.fly[0]) / (S.fly[1] - S.fly[0]));
  const x = 330 + k * 470, y = 620 + k * 760 + Math.sin(t * 8) * 14;
  document.getElementById("carry").style.transform = "translate(" + x + "px," + y + "px)";
  // 앱과 같은 develop: 흐리고 하얀 사진 → 선명하게(약 5.5초)
  const d = Math.max(0, Math.min(1, (t - S.dev[0] - 0.6) / 5.5));
  const g = 1 - d, br = 1.9 - 0.9 * d, ct = 0.55 + 0.45 * d, bl = 7 * (1 - d) * (1 - d), op = 0.45 + 0.55 * d;
  document.getElementById("devimg").style.filter = "grayscale(" + g + ") brightness(" + br + ") contrast(" + ct + ") blur(" + bl + "px)";
  document.getElementById("devimg").style.opacity = op;
  const drop = ease((t - S.dev[0]) / 0.8);
  document.getElementById("bigp").style.transform = "translateY(" + (1 - drop) * -260 + "px) rotate(" + (3 - drop * 6) + "deg)";
  const z = 1 + 0.08 * ease((t - S.img[0]) / (S.img[1] - S.img[0]));
  document.getElementById("kb").style.transform = "translateX(-50%) scale(" + z + ")";
};
</script></body></html>`;

const NAME = "reel-polaroid";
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
const OUT = resolve(root, "promo/video");
mkdirSync(resolve(OUT, "card"), { recursive: true });
const tall = resolve(OUT, `${NAME}.mp4`);
const music = resolve(root, "promo/video/saepyeonji-15s.mp4");
execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-framerate", String(FPS), "-i", `${tmp}/f%04d.jpg`, "-stream_loop", "-1", "-i", music,
  "-filter_complex", `[1:a]atrim=0:${T},volume=0.7,afade=t=out:st=${T - 2.5}:d=2.5[a]`,
  "-map", "0:v", "-map", "[a]", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-t", String(T), tall]);
execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", tall, "-vf", "crop=1080:1350:0:330", "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", resolve(OUT, `card/${NAME}.mp4`)]);
execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-ss", "14", "-i", tall, "-frames:v", "1", resolve(OUT, `${NAME}-cover.png`)]);
execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-ss", "14", "-i", tall, "-frames:v", "1", resolve(OUT, `card/${NAME}-cover.jpg`)]);
rmSync(tmp, { recursive: true, force: true });
console.log("✓", tall);
