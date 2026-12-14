/**
 * 30일 편지 챌린지 카드(2026-12-09 대표님 "광고 다 바꿔" → 매일 미션 챌린지).
 * npx tsx promo/build-challenge.mts → promo/cards/challenge/day-01.png … day-30.png(+jpg), how.png(+jpg)
 */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
const req = createRequire(import.meta.url);
const React = req("react");
const { renderToStaticMarkup } = req("react-dom/server");
(globalThis as any).React = React;
const { default: BirdIcon } = await import("../src/components/BirdIcon.tsx");
const { MISSIONS } = await import("../core/challenge.ts");
const { SLOGAN } = await import("./store.mts");
const { chromium } = (() => { try { return req("playwright"); } catch { return req("/opt/node-tools/node_modules/playwright"); } })();

const root = resolve(import.meta.dirname, "..");
const out = resolve(root, "promo/cards/challenge");
mkdirSync(out, { recursive: true });
const FONT = resolve(root, "node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2");
const bird = (id: string) => renderToStaticMarkup(React.createElement(BirdIcon as any, { id, size: 220, letter: true }));
const COLORS = [{ bg: "#1E3A5C", fg: "#FFFFFF", acc: "#F0BC5C" }, { bg: "#C1481F", fg: "#FFFFFF", acc: "#FFE7A8" }];
const BIRDS = ["pigeon", "magpie", "hawk", "sparrow"];
const css = `@font-face { font-family: P; src: url(file://${FONT}); font-weight: 100 900; }
* { box-sizing: border-box; margin: 0; } body { width: 1080px; height: 1350px; font-family: P, sans-serif; word-break: keep-all; overflow: hidden; }
.c { position: absolute; inset: 0; padding: 90px 80px; display: flex; flex-direction: column; }
.pill { align-self: flex-start; font-size: 36px; font-weight: 800; padding: 12px 28px; border-radius: 40px; }
.day { font-size: 150px; font-weight: 900; line-height: 1; margin-top: 50px; letter-spacing: -4px; }
.lab { font-size: 40px; font-weight: 700; opacity: .8; margin-top: 40px; }
.title { font-size: 100px; font-weight: 900; line-height: 1.15; margin-top: 14px; letter-spacing: -2px; }
.paper { margin-top: auto; background: #FBF3E4; color: #2A2118; border-radius: 26px; padding: 34px 40px; font-size: 38px; font-weight: 600; line-height: 1.5; position: relative; }
.paper small { display: block; font-size: 28px; color: #8a7a66; margin-bottom: 8px; font-weight: 700; }
.bird { position: absolute; right: 60px; top: 760px; transform: scale(1.4); }
.foot { margin-top: 28px; display: flex; justify-content: space-between; font-size: 30px; font-weight: 700; opacity: .9; }`;
const card = (n: number) => {
  const m = MISSIONS[n - 1], c = COLORS[n % 2];
  return `<html><head><meta charset="utf-8"><style>${css}</style></head><body style="background:${c.bg};color:${c.fg}"><div class="c">
  <div class="pill" style="background:${c.acc};color:#16110E">📮 오늘의 새편지 미션</div>
  <div class="lab" style="margin-top:70px">오늘은…</div><div class="title" style="font-size:112px;max-width:820px">${m.title}</div>
  <div class="bird">${bird(BIRDS[n % 4])}</div>
  <div class="paper"><small>첫 줄은 채워 뒀어요 ✏️</small>“${m.starter}”</div>
  <div class="foot"><span>가입 없이 바로 써서 보내기 · 프로필 링크</span><span></span></div></div></body></html>`;
};
const how = `<html><head><meta charset="utf-8"><style>${css}
.step { display: flex; gap: 30px; align-items: center; margin-top: 46px; font-size: 52px; font-weight: 800; }
.step b { width: 96px; height: 96px; border-radius: 50%; background: #C1481F; color: #fff; display: grid; place-items: center; font-size: 52px; flex: none; }
.step span small { display: block; font-size: 34px; font-weight: 600; color: #6B5A45; margin-top: 6px; }</style></head>
<body style="background:#FBF3E4;color:#2A2118"><div class="c">
<div class="pill" style="background:#1E3A5C;color:#fff">📮 오늘의 새편지 미션</div>
<div class="title" style="font-size:84px;margin-top:50px">하루 한 통,<br>이렇게 해요</div>
<div class="step"><b>1</b><span>오늘의 미션 링크 누르기<small>프로필 링크 → 오늘 미션</small></span></div>
<div class="step"><b>2</b><span>받는 사람·첫 줄은 채워져 있어요<small>그대로 보내도, 고쳐 써도 OK</small></span></div>
<div class="step"><b>3</b><span>새가 실제 거리만큼 날아가요<small>받는 사람은 앱 없이 링크로 열어요</small></span></div>
<div class="paper" style="text-align:center;font-size:44px;font-weight:800">가입 없이 바로 · 무료<br><span style="font-size:34px;color:#C1481F">${SLOGAN}</span></div>
</div></body></html>`;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1080, height: 1350 } });
const shot = async (html: string, name: string) => {
  await p.setContent(html, { waitUntil: "load" }); await p.evaluate(() => (document as any).fonts.ready);
  const png = resolve(out, `${name}.png`); await p.screenshot({ path: png });
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", png, "-q:v", "3", resolve(out, `${name}.jpg`)]);
};
for (let n = 1; n <= MISSIONS.length; n++) await shot(card(n), `day-${String(n).padStart(2, "0")}`);
await shot(how, "how");
await b.close();
console.log("✓", out);
