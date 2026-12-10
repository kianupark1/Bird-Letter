/**
 * 30초 만화 "우체부 구구" EP.1(2026-12-10 대표님: "너만의 만화를 캐릭터 있게, 재미 요소, 30초, 요즘 유행하는 그림체").
 * npx tsx promo/build-toon-gugu.mts → promo/video/toon-gugu-ep1.mp4 (+ card/ 4:5 사본·표지). 세로 9:16, 목소리 없음(음악+말풍선·효과 글자).
 * 그림체: 굵은 테두리 스티커 캐릭터 + 웹툰 칸 + 망점 배경 + 튀는 말풍선(앱의 CuteBird·BirdOutfit 그림 그대로).
 * 캐릭터: 구구(비둘기 우체부, 선글라스·우체부 모자·가방) · 짹이(참새, 리본) · 엄마 까치(동글 안경). 연출된 가상의 이야기.
 */
import { createRequire } from "node:module";
import { writeFileSync, mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";

const req = createRequire(import.meta.url);
const React = req("react");
const { renderToStaticMarkup } = req("react-dom/server");
(globalThis as any).React = React;
const { CuteArt } = await import("../src/components/CuteBird.tsx");
const { OutfitArt, OutfitHeadC } = await import("../src/components/BirdOutfit.tsx");
const { koreaMapSvg } = await import("./mapArt.mts");
const { SLOGAN } = await import("./store.mts");
const { chromium } = (() => { try { return req("playwright"); } catch { return req("/opt/node-tools/node_modules/playwright"); } })();

const root = resolve(import.meta.dirname, "..");
const W = 1080, H = 1920, FPS = 30, T = 30;
const FONT = resolve(root, "node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2");
const h = React.createElement;
// 구구 전용 선글라스(앱 옷에는 없음): 눈 위 검은 렌즈 + 반짝
const shades = `<g><rect x="134" y="50" width="26" height="15" rx="6" fill="#16110E"/><path d="M118 55 L134 56" stroke="#16110E" stroke-width="3.5" stroke-linecap="round"/><path d="M139 53 l6 0" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".8"/></g>`;
const art = (id: string, items: string[], extra = "", variant: "A" | "C" = "A", flap = false) =>
  `<svg viewBox="0 0 200 160" width="100%" height="100%" style="overflow:visible">${renderToStaticMarkup(h(React.Fragment, null,
    h(CuteArt, { id, variant, flap, letter: variant === "C" }), variant === "A" ? h(OutfitArt, { items }) : h(OutfitHeadC, { items })))}${extra}</svg>`;
const GUGU = art("pigeon", ["postman", "satchel"], shades);
const GUGU_FLY = art("pigeon", ["postman"], `<g transform="translate(152 72) scale(0.846) translate(-140 -60)">${shades}</g>`, "C", true);
const JJAK = art("sparrow", ["ribbon"]);
const MOM = art("magpie", ["glasses", "scarf"]);
const map = koreaMapSvg({ w: 1080, h: 1500, from: "seoul", to: "busan", light: true });

// 장면 시각(초)
const S = { title: [0, 3.4], room: [3.4, 8.6], door: [8.6, 12.2], fly: [12.2, 20.2], mom: [20.2, 25.6], end: [25.6, T] };

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: P; src: url(file://${FONT}); font-weight: 100 900; }
* { box-sizing: border-box; margin: 0; }
body { width: ${W}px; height: ${H}px; overflow: hidden; font-family: P, sans-serif; color: #16110E; word-break: keep-all; background: #FFF6D8; }
.sc { position: absolute; inset: 0; opacity: 0; overflow: hidden; }
.dots { position: absolute; inset: -40px; background-image: radial-gradient(rgba(22,17,14,.09) 3px, transparent 3.5px); background-size: 26px 26px; }
.panel { position: absolute; border: 10px solid #16110E; border-radius: 34px; overflow: hidden; box-shadow: 14px 14px 0 #16110E; }
.ch { position: absolute; filter: drop-shadow(0 6px 0 rgba(22,17,14,.18)); }
.bub { position: absolute; background: #fff; border: 7px solid #16110E; border-radius: 40px; padding: 26px 34px; font-size: 50px; font-weight: 900; line-height: 1.3; box-shadow: 8px 8px 0 #16110E; transform-origin: 50% 100%; }
.bub small { display: block; font-size: 34px; font-weight: 700; color: #6B5A45; margin-top: 6px; }
.bub.think { border-style: dashed; border-radius: 60px; }
.sfx { position: absolute; font-size: 150px; font-weight: 900; color: #FFD43B; -webkit-text-stroke: 9px #16110E; paint-order: stroke fill; transform-origin: 50% 50%; letter-spacing: -4px; }
.cap { position: absolute; left: 0; right: 0; text-align: center; font-size: 46px; font-weight: 900; }
.tag { position: absolute; background: #16110E; color: #FFD43B; font-size: 40px; font-weight: 900; padding: 12px 26px; border-radius: 40px; }
.phone { position: absolute; width: 300px; height: 520px; background: #1E3A5C; border: 8px solid #16110E; border-radius: 50px; padding: 26px 18px; }
.phone .scr { background: #fff; border-radius: 26px; height: 100%; padding: 22px 16px; font-size: 30px; font-weight: 800; display: flex; flex-direction: column; gap: 14px; }
.msg { align-self: flex-end; background: #FFE34D; border-radius: 22px; padding: 12px 18px; }
.cd { position: absolute; right: 50px; top: 230px; background: #16110E; color: #FFD43B; font-size: 64px; font-weight: 900; padding: 14px 30px; border-radius: 30px; font-variant-numeric: tabular-nums; border: 6px solid #fff; }
.pol { position: absolute; background: #fff; border: 7px solid #16110E; padding: 22px 22px 70px; box-shadow: 10px 10px 0 #16110E; transform-origin: 50% 100%; }
.pol .ph { width: 380px; height: 380px; background: linear-gradient(#FFD9A8, #FF9E7A); display: grid; place-items: center; overflow: hidden; position: relative; }
.pol .lbl { position: absolute; left: 0; right: 0; bottom: 14px; text-align: center; font-size: 34px; font-weight: 800; }
.heart { position: absolute; font-size: 90px; }
.fic { position: absolute; top: 46px; right: 40px; font-size: 28px; font-weight: 700; color: #fff; background: rgba(22,17,14,.55); padding: 8px 18px; border-radius: 30px; }
.store { background: #1E3A5C; color: #fff; border: 7px solid #16110E; border-radius: 34px; padding: 26px 40px; font-size: 46px; font-weight: 900; line-height: 1.45; box-shadow: 10px 10px 0 #16110E; text-align: center; }
</style></head><body>

<div class="sc" id="title" style="background:#FFE34D"><div class="dots"></div>
  <div class="tag" style="left:80px;top:250px;transform:rotate(-4deg)">새편지 만화 · EP.1</div>
  <div class="cap" id="t1" style="top:380px;font-size:130px;line-height:1.1;letter-spacing:-5px;-webkit-text-stroke:3px #16110E">우체부<br>구구의<br>첫 배달</div>
  <div class="ch" id="tg" style="left:190px;top:930px;width:700px;height:560px">${GUGU}</div>
  <div class="sfx" id="tsfx" style="left:620px;top:840px;font-size:120px;transform:rotate(10deg)">두둥!</div>
</div>

<div class="sc" id="room" style="background:#FCE9F1"><div class="dots"></div>
  <div class="panel" style="left:50px;top:170px;width:980px;height:1250px;background:#FFF7FB">
    <div class="ch" id="jj" style="left:40px;top:560px;width:560px;height:450px">${JJAK}</div>
    <div class="phone" id="ph" style="left:600px;top:470px;transform:rotate(8deg)"><div class="scr"><div style="color:#888;font-size:24px">엄마 💛</div><div class="msg" id="typed">보고싶어</div><div id="read" style="align-self:flex-end;font-size:22px;color:#F5A623">1</div></div></div>
  </div>
  <div class="bub" id="b1" style="left:80px;top:250px;max-width:620px">엄마 보고 싶다…<small>카톡으로 보낼까?</small></div>
  <div class="bub think" id="b2" style="left:110px;top:1460px;max-width:860px">'보고싶어' 1초 컷…<br>너무 가볍잖아 😢</div>
</div>

<div class="sc" id="door" style="background:#D8F0FF"><div class="dots"></div>
  <div class="sfx" id="ding" style="left:90px;top:200px;transform:rotate(-12deg)">띵동!</div>
  <div class="ch" id="dg" style="left:160px;top:640px;width:820px;height:660px">${GUGU}</div>
  <div class="bub" id="b3" style="left:70px;top:420px;max-width:940px">새편지 우체부 구구! 😎<small>서울 → 부산 325km, 실제 거리만큼 날아서 갑니다</small></div>
  <div class="ch" id="dj" style="left:-40px;top:1300px;width:420px;height:340px;transform:scaleX(1)">${JJAK}</div>
  <div class="bub" id="b4" style="left:360px;top:1380px;max-width:640px">진짜 날아가?! 😳</div>
</div>

<div class="sc" id="fly" style="background:#E4F1F5">
  <div style="position:absolute;left:0;top:300px">${map}</div>
  <div class="tag" style="left:50px;top:150px">✉️ 서울 → 부산 배달 중</div>
  <div class="cd" id="cd">05:00:00</div>
  <div id="tree" style="position:absolute;left:560px;top:930px;opacity:0"><svg width="300" height="360" viewBox="0 0 300 360"><g stroke="#16110E" stroke-width="9" stroke-linejoin="round"><rect x="128" y="270" width="44" height="80" fill="#A0774F"/><path d="M150 20 L250 150 L200 150 L270 260 L30 260 L100 150 L50 150 Z" fill="#5FB36A"/></g><circle cx="120" cy="140" r="9" fill="#fff" opacity=".6"/></svg></div>
  <div class="ch" id="fg" style="left:0;top:0;width:360px;height:290px">${GUGU_FLY}</div>
  <div id="rain" style="position:absolute;left:0;top:0;width:520px;height:330px;opacity:0"><svg width="420" height="300" viewBox="0 0 420 300"><g stroke="#16110E" stroke-width="8" stroke-linejoin="round"><path d="M90 150 Q60 150 60 120 Q60 88 96 90 Q104 46 156 50 Q196 20 240 56 Q296 44 304 96 Q348 96 348 128 Q348 150 318 150 Z" fill="#fff"/></g><g stroke="#4AA3DF" stroke-width="12" stroke-linecap="round"><path d="M120 186 l-14 36"/><path d="M190 196 l-14 36"/><path d="M260 186 l-14 36"/><path d="M155 246 l-14 36"/><path d="M225 252 l-14 36"/></g></svg></div>
  <div class="bub" id="b5" style="left:90px;top:1520px;max-width:900px">비 오는 날엔… 천천히 🌧</div>
  <div class="sfx" id="kk" style="left:120px;top:760px;transform:rotate(-8deg)">끼익!</div>
  <div class="bub" id="b6" style="left:90px;top:1520px;max-width:900px">나무에 걸렸다… 체면이… 😵</div>
  <div class="bub" id="b7" style="left:90px;top:1520px;max-width:900px">그래도 편지는 꼭 도착! 💪</div>
</div>

<div class="sc" id="mom" style="background:#FFF0D6"><div class="dots"></div>
  <div class="sfx" id="arr" style="left:130px;top:170px;font-size:130px;transform:rotate(-6deg)">도착!</div>
  <div class="ch" id="mm" style="left:30px;top:930px;width:640px;height:512px">${MOM}</div>
  <div class="pol" id="pol" style="left:520px;top:520px"><div class="ph"><div id="phc" style="width:100%;height:100%;display:grid;place-items:center;font-size:52px;font-weight:900;color:#C1481F;text-align:center;line-height:1.3">엄마<br>보고 싶어 💛<br><span style="font-size:110px">🐤</span></div></div><div class="lbl">짹이가 보낸 사진</div></div>
  <div class="bub" id="b8" style="left:70px;top:1500px;max-width:940px">어머… 우리 짹이가 편지를?! 😢<small>기다린 만큼 더 반갑네</small></div>
  <div class="heart" id="h1" style="left:780px;top:1180px">💛</div><div class="heart" id="h2" style="left:880px;top:1280px">💛</div><div class="heart" id="h3" style="left:700px;top:1300px">💛</div>
</div>

<div class="sc" id="end" style="background:#FFE34D"><div class="dots"></div>
  <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:34px;text-align:center">
    <div class="ch" id="eg" style="position:relative;width:520px;height:416px">${GUGU}</div>
    <div style="font-size:84px;font-weight:900;line-height:1.15;letter-spacing:-3px">기다릴수록 반가운 편지<br>새편지</div>
    <div style="font-size:44px;font-weight:900;color:#1E3A5C">${SLOGAN}</div>
    <div class="store">🍎 앱스토어 · 🤖 구글 플레이 ‘새편지’<br><span style="font-size:36px;color:#FFE34D">가입 없이 바로 써 보기 · 프로필 링크</span></div>
    <div style="font-size:30px;font-weight:800">다음 화: 구구, 제주도 가다 ✈️</div>
  </div>
</div>
<div class="fic" id="fic">연출된 가상의 이야기</div>

<script>
const S = ${JSON.stringify(S)};
const $ = (id) => document.getElementById(id);
const cl = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => { x = cl(x); return x * x * (3 - 2 * x); };
const back = (x) => { x = cl(x); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }; // 톡 튀어나오기
const vis = (t, [a, b], f = 0.25) => cl(Math.min((t - a) / f, (b - t) / f + (b >= ${T} ? 9 : 0)));
const pop = (el, t, a, b) => { const on = t >= a && t < b; el.style.opacity = on ? cl((t - a) / 0.12) : 0; el.style.transform = (el.dataset.base || "") + " scale(" + (on ? back((t - a) / 0.35) : 0.6) + ")"; };
for (const id of ["tsfx", "ding", "kk", "arr"]) $(id).dataset.base = $(id).style.transform;
const wob = (t, f = 6, a = 6) => Math.sin(t * f) * a;
window.at = (t) => {
  for (const k of Object.keys(S)) $(k).style.opacity = vis(t, S[k], k === "title" ? 0.01 : 0.25);
  $("fic").style.opacity = t > S.room[0] && t < S.end[0] ? 1 : 0;
  // 제목: 구구가 통통 튀며 등장
  $("tg").style.transform = "translateY(" + (1 - back(t / 0.7)) * 600 + "px) rotate(" + wob(t, 5, 3) + "deg)";
  $("t1").style.transform = "scale(" + back(t / 0.5) + ") rotate(-3deg)";
  pop($("tsfx"), t, 1.0, S.title[1]);
  // 방: 짹이 한숨, 폰 글자 쳐지고 '1'
  $("jj").style.transform = "translateY(" + wob(t, 3, 8) + "px)";
  const ty = "보고싶어"; const n = Math.floor(cl((t - 4.2) / 1.2) * ty.length); $("typed").textContent = ty.slice(0, Math.max(1, n));
  $("read").style.opacity = t > 5.6 ? 1 : 0;
  pop($("b1"), t, 3.7, 6.2); pop($("b2"), t, 6.2, S.room[1]);
  // 문: 띵동 → 구구 미끄러져 들어옴 → 짹이 놀람
  pop($("ding"), t, S.door[0] + 0.1, S.door[0] + 1.4);
  const k = back((t - S.door[0] - 0.3) / 0.6);
  $("dg").style.transform = "translateX(" + (1 - k) * 900 + "px) rotate(" + (t < S.door[0] + 1.2 ? (1 - k) * 25 : wob(t, 4, 2)) + "deg)";
  pop($("b3"), t, S.door[0] + 1.0, S.door[1]); pop($("b4"), t, S.door[0] + 2.4, S.door[1]);
  $("dj").style.transform = "translateY(" + (t > S.door[0] + 2.4 ? -Math.abs(Math.sin((t - S.door[0]) * 14)) * 30 : 0) + "px)";
  // 비행: 서울(위) → 부산(아래 오른쪽), 비·나무 걸림·카운트다운
  const f0 = S.fly[0], f1 = S.fly[1];
  let p = cl((t - f0) / (f1 - f0));
  const stall = t > f0 + 4.2 && t < f0 + 6.0;
  if (t > f0 + 6.0) p = cl((t - f0 - 1.8) / (f1 - f0 - 1.8));
  else if (stall) p = cl(4.2 / (f1 - f0 - 1.8));
  else p = cl((t - f0) / (f1 - f0 - 1.8));
  const slow = t > f0 + 1.8 && t < f0 + 4.0 ? 0.6 : 1;
  const x = 230 + p * 430 + (stall ? Math.sin(t * 40) * 10 : 0), y = 480 + p * 900 + Math.sin(t * 7) * 14 * slow;
  $("fg").style.transform = "translate(" + (x - 180) + "px," + (y - 145) + "px)" + (stall ? " rotate(" + Math.sin(t * 30) * 12 + "deg)" : "");
  $("rain").style.opacity = t > f0 + 1.6 && t < f0 + 4.1 ? 1 : 0; $("rain").style.transform = "translate(" + (x - 260) + "px," + (y - 380) + "px)";
  // 나무는 걸린 자리에 그대로(새가 앞에서 버둥)
  const ps = cl(4.2 / (f1 - f0 - 1.8)), trx = 230 + ps * 430, tryy = 480 + ps * 900;
  $("tree").style.opacity = t > f0 + 3.9 && t < f0 + 6.4 ? 1 : 0;
  $("tree").style.left = (trx - 130) + "px"; $("tree").style.top = (tryy - 230) + "px";
  pop($("b5"), t, f0 + 1.7, f0 + 4.0); pop($("kk"), t, f0 + 4.2, f0 + 5.4); pop($("b6"), t, f0 + 4.4, f0 + 6.1); pop($("b7"), t, f0 + 6.2, f1);
  const left = Math.round(5 * 3600 * (1 - cl((t - f0) / (f1 - f0))));
  const z = (v) => String(v).padStart(2, "0");
  $("cd").textContent = t >= f1 - 0.15 ? "도착!" : z(Math.floor(left / 3600)) + ":" + z(Math.floor(left % 3600 / 60)) + ":" + z(left % 60);
  // 엄마: 도착 → 폴라로이드 툭 → 천천히 선명 → 하트
  pop($("arr"), t, S.mom[0] + 0.05, S.mom[0] + 1.6);
  const dp = back((t - S.mom[0] - 0.4) / 0.6);
  $("pol").style.transform = "translateY(" + (1 - dp) * -700 + "px) rotate(" + (8 - dp * 14) + "deg)";
  const dv = cl((t - S.mom[0] - 1.0) / 2.4);
  $("phc").style.filter = "grayscale(" + (1 - dv) + ") brightness(" + (1.9 - 0.9 * dv) + ") blur(" + 8 * (1 - dv) * (1 - dv) + "px)";
  $("phc").style.opacity = 0.35 + 0.65 * dv;
  $("mm").style.transform = "translateY(" + wob(t, 5, 6) + "px)";
  pop($("b8"), t, S.mom[0] + 2.8, S.mom[1]);
  ["h1", "h2", "h3"].forEach((id, i) => { const a = t - S.mom[0] - 3.0 - i * 0.3; $(id).style.opacity = a > 0 && a < 2 ? 1 - a / 2 : 0; $(id).style.transform = "translateY(" + (-a * 160) + "px) scale(" + (0.6 + Math.min(a, 1) * 0.6) + ")"; });
  // 끝: 구구 경례 통통
  $("eg").style.transform = "translateY(" + (1 - back((t - S.end[0]) / 0.6)) * 300 + "px) rotate(" + wob(t, 4, 3) + "deg)";
};
</script></body></html>`;

const NAME = "toon-gugu-ep1";
const tmp = resolve(root, `promo/.frames-${NAME}`);
rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });
writeFileSync(`${tmp}/index.html`, html);
const browser = await chromium.launch({ args: ["--allow-file-access-from-files"] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.goto("file://" + tmp + "/index.html", { waitUntil: "load" });
await page.evaluate(async () => { await (document as any).fonts.ready; });
// 날갯짓(SVG 애니메이션)도 그 시각에 맞춰 멈춰서 찍어요
const ONLY = process.env.FRAMES?.split(",").map(Number);
for (let i = 0; i < T * FPS; i++) {
  if (ONLY && !ONLY.includes(i)) continue;
  await page.evaluate((t) => { (window as any).at(t); document.querySelectorAll("svg").forEach((s: any) => { try { s.pauseAnimations(); s.setCurrentTime(t); } catch {} }); }, i / FPS);
  await page.screenshot({ path: `${tmp}/f${String(i).padStart(4, "0")}.jpg`, type: "jpeg", quality: 90 });
}
await browser.close();
if (ONLY) { console.log("미리보기 프레임:", tmp); process.exit(0); }
const OUT = resolve(root, "promo/video");
mkdirSync(resolve(OUT, "card"), { recursive: true });
const tall = resolve(OUT, `${NAME}.mp4`);
const music = resolve(root, "promo/video/saepyeonji-15s.mp4");
execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-framerate", String(FPS), "-i", `${tmp}/f%04d.jpg`, "-stream_loop", "-1", "-i", music,
  "-filter_complex", `[1:a]atrim=0:${T},volume=0.75,afade=t=out:st=${T - 2}:d=2[a]`,
  "-map", "0:v", "-map", "[a]", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-t", String(T), tall]);
execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-i", tall, "-vf", "crop=1080:1350:0:285", "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", resolve(OUT, `card/${NAME}.mp4`)]);
execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-ss", "1.5", "-i", tall, "-frames:v", "1", resolve(OUT, `${NAME}-cover.png`)]);
execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-ss", "1.5", "-i", tall, "-frames:v", "1", resolve(OUT, `card/${NAME}-cover.jpg`)]);
rmSync(tmp, { recursive: true, force: true });
console.log("✓", tall);
