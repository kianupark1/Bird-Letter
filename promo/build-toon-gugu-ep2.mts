/**
 * 30초 만화 "우체부 구구" EP.2 「구구, 제주도 가다」(2026-12-11 대표님 "광고 다시 재미있게").
 * npx tsx promo/build-toon-gugu-ep2.mts → promo/video/toon-gugu-ep2.mp4 (+ card/ 사본·표지). 목소리 없음, EP.1과 같은 그림체.
 * 서울→제주 452km, 비둘기 약 7시간(core/routes·birds 기준). 연출된 가상의 이야기.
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
const FRIEND = art("magpie", ["flower"]);
const SHADES_OFF = art("pigeon", ["postman", "satchel"]);

// 장면 시각(초)
const S = { title: [0, 3.2], ask: [3.2, 8.4], prep: [8.4, 12.0], sea: [12.0, 21.0], arr: [21.0, 26.0], end: [26.0, T] };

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

.wave { position: absolute; left: -200px; width: 1500px; height: 120px; }
.gyul { position: absolute; width: 90px; height: 90px; border-radius: 50%; background: #FF9A1F; border: 7px solid #16110E; }
.gyul:after { content: ""; position: absolute; left: 30px; top: -22px; width: 26px; height: 18px; background: #4CAF50; border: 5px solid #16110E; border-radius: 50% 0; }
</style></head><body>

<div class="sc" id="title" style="background:#7FD3F5"><div class="dots"></div>
  <div class="tag" style="left:80px;top:250px;transform:rotate(-4deg)">새편지 만화 · EP.2</div>
  <div class="cap" id="t1" style="top:390px;font-size:140px;line-height:1.1;letter-spacing:-5px;color:#fff;-webkit-text-stroke:5px #16110E;paint-order:stroke fill">구구,<br>제주도<br>가다</div>
  <div class="ch" id="tg" style="left:190px;top:960px;width:700px;height:560px">${GUGU}</div>
  <div class="gyul" id="tgy" style="left:770px;top:880px"></div>
</div>

<div class="sc" id="ask" style="background:#FCE9F1"><div class="dots"></div>
  <div class="ch" id="aj" style="left:40px;top:1080px;width:520px;height:420px">${JJAK}</div>
  <div class="ch" id="ag" style="left:500px;top:700px;width:560px;height:450px">${GUGU}</div>
  <div class="bub" id="a1" style="left:60px;top:780px;max-width:520px">구구야, 이거<br>제주도로! 💌</div>
  <div class="bub" id="a2" style="left:280px;top:300px;max-width:740px">…제주도요?<br>바다 건너…?<small>서울 → 제주 452km</small></div>
  <div class="sfx" id="a3" style="left:520px;top:1180px;transform:rotate(12deg)">털썩!</div>
  <div class="bub think" id="a4" style="left:80px;top:1560px;max-width:920px">바다 위엔… 쉴 나무도 없는데 😨</div>
</div>

<div class="sc" id="prep" style="background:#E6F7E1"><div class="dots"></div>
  <div class="tag" style="left:60px;top:200px">출발 전 준비운동</div>
  <div class="ch" id="pg" style="left:190px;top:620px;width:700px;height:560px">${GUGU}</div>
  <div class="sfx" id="p1" style="left:90px;top:380px;transform:rotate(-8deg)">하나!</div>
  <div class="sfx" id="p2" style="left:580px;top:380px;transform:rotate(8deg)">둘!</div>
  <div class="bub" id="p3" style="left:80px;top:1360px;max-width:920px">비둘기 요원 구구, 출동합니다!<small>(날개 스트레칭 완료)</small></div>
</div>

<div class="sc" id="sea" style="background:linear-gradient(#BFE9FF 0%, #BFE9FF 55%, #2E8BD8 55%, #1E6FB8 100%)">
  <div class="tag" style="left:50px;top:150px">✉️ 서울 → 제주 배달 중</div>
  <div class="cd" id="cd">06:57:00</div>
  <svg class="wave" id="w1" style="top:1030px" viewBox="0 0 1500 120"><path d="M0 60 Q75 0 150 60 T300 60 T450 60 T600 60 T750 60 T900 60 T1050 60 T1200 60 T1350 60 T1500 60 V120 H0Z" fill="#4FA8E8" stroke="#16110E" stroke-width="8"/></svg>
  <svg class="wave" id="w2" style="top:1300px" viewBox="0 0 1500 120"><path d="M0 60 Q75 0 150 60 T300 60 T450 60 T600 60 T750 60 T900 60 T1050 60 T1200 60 T1350 60 T1500 60 V120 H0Z" fill="#3A92D6" stroke="#16110E" stroke-width="8"/></svg>
  <div id="isl" style="position:absolute;left:1100px;top:880px"><svg width="520" height="260" viewBox="0 0 520 260"><path d="M20 230 Q140 40 260 30 Q380 40 500 230 Z" fill="#7BC96F" stroke="#16110E" stroke-width="9" stroke-linejoin="round"/><path d="M200 70 Q260 10 320 70" fill="#fff" stroke="#16110E" stroke-width="7"/></svg>
    <div class="gyul" style="left:120px;top:140px"></div><div class="gyul" style="left:300px;top:150px"></div><div class="gyul" style="left:210px;top:105px"></div></div>
  <div class="ch" id="sg" style="left:0;top:0;width:520px;height:410px">${GUGU_FLY}</div>
  <div class="sfx" id="s1" style="left:600px;top:560px;font-size:110px;transform:rotate(8deg)">파닥파닥</div>
  <div class="bub" id="s2" style="left:70px;top:1500px;max-width:940px">날개가… 내 날개가… 😵</div>
  <div class="bub" id="s3" style="left:70px;top:1500px;max-width:940px">킁킁… 이건… 귤 냄새다!! 🍊</div>
  <div class="sfx" id="s4" style="left:90px;top:560px;font-size:130px;transform:rotate(-8deg)">부스트!</div>
</div>

<div class="sc" id="arr" style="background:#FFF0D6"><div class="dots"></div>
  <div class="sfx" id="r0" style="left:130px;top:170px;font-size:130px;transform:rotate(-6deg)">도착!</div>
  <div class="ch" id="rf" style="left:440px;top:560px;width:600px;height:480px">${FRIEND}</div>
  <div class="bub" id="r1" style="left:60px;top:400px;max-width:560px">육지에서 편지가?! 😭</div>
  <div class="ch" id="rg" style="left:40px;top:1120px;width:560px;height:450px">${SHADES_OFF}</div>
  <div class="sfx" id="r2" style="left:420px;top:1150px;font-size:110px;transform:rotate(10deg)">철퍼덕</div>
  <div class="bub" id="r3" style="left:300px;top:1540px;max-width:740px">답장은… 매한테… 부탁해요…<small>(귤은 챙김 🍊)</small></div>
</div>

<div class="sc" id="end" style="background:#7FD3F5"><div class="dots"></div>
  <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:30px;text-align:center">
    <div class="ch" id="eg" style="position:relative;width:500px;height:400px">${GUGU}</div>
    <div style="font-size:78px;font-weight:900;line-height:1.15;letter-spacing:-3px">멀리 사는 사람일수록<br>새는 더 열심히 날아요</div>
    <div style="font-size:44px;font-weight:900;color:#1E3A5C">${SLOGAN}</div>
    <div class="store">🍎 앱스토어 · 🤖 구글 플레이 ‘새편지’<br><span style="font-size:36px;color:#FFE34D">가입 없이 바로 써 보기 · 프로필 링크</span></div>
    <div style="font-size:30px;font-weight:800">다음 화: 구구, 부엉이와 야간 근무 🌙</div>
  </div>
</div>
<div class="fic" id="fic">연출된 가상의 이야기</div>

<script>
const S = ${JSON.stringify(S)};
const $ = (id) => document.getElementById(id);
const cl = (x) => Math.max(0, Math.min(1, x));
const back = (x) => { x = cl(x); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const vis = (t, [a, b], f = 0.25) => cl(Math.min((t - a) / f, (b - t) / f + (b >= ${T} ? 9 : 0)));
const pop = (el, t, a, b) => { const on = t >= a && t < b; el.style.opacity = on ? cl((t - a) / 0.12) : 0; el.style.transform = (el.dataset.base || "") + " scale(" + (on ? back((t - a) / 0.35) : 0.6) + ")"; };
for (const id of ["a3", "p1", "p2", "s1", "s4", "r0", "r2"]) $(id).dataset.base = $(id).style.transform;
const wob = (t, f = 6, a = 6) => Math.sin(t * f) * a;
window.at = (t) => {
  for (const k of Object.keys(S)) $(k).style.opacity = vis(t, S[k], k === "title" ? 0.01 : 0.25);
  $("fic").style.opacity = t > S.ask[0] && t < S.end[0] ? 1 : 0;
  $("tg").style.transform = "translateY(" + (1 - back(t / 0.7)) * 600 + "px) rotate(" + wob(t, 5, 3) + "deg)";
  $("t1").style.transform = "scale(" + back(t / 0.5) + ") rotate(-3deg)";
  $("tgy").style.transform = "translateY(" + (-Math.abs(Math.sin(t * 6)) * 60) + "px) rotate(" + t * 200 + "deg)";
  // 부탁: 짹이 → 구구 놀라 털썩
  const a0 = S.ask[0];
  $("aj").style.transform = "translateY(" + wob(t, 6, 10) + "px)";
  pop($("a1"), t, a0 + 0.2, a0 + 2.0);
  pop($("a2"), t, a0 + 1.9, S.ask[1]);
  const fall = cl((t - a0 - 2.6) / 0.3);
  $("ag").style.transform = "rotate(" + fall * 80 + "deg) translateY(" + fall * 120 + "px)";
  pop($("a3"), t, a0 + 2.7, a0 + 4.0);
  pop($("a4"), t, a0 + 3.6, S.ask[1]);
  // 준비운동: 좌우로 몸 기울이기
  const p0 = S.prep[0];
  const side = t < p0 + 1.2 ? -1 : t < p0 + 2.4 ? 1 : 0;
  $("pg").style.transform = "rotate(" + side * 18 + "deg) translateY(" + (-Math.abs(Math.sin(t * 8)) * 20) + "px)";
  pop($("p1"), t, p0 + 0.1, p0 + 1.2); pop($("p2"), t, p0 + 1.2, p0 + 2.4); pop($("p3"), t, p0 + 2.2, S.prep[1]);
  // 바다: 지쳐서 처졌다가 귤 냄새 → 부스트, 섬이 다가옴
  const s0 = S.sea[0], s1 = S.sea[1];
  const k = cl((t - s0) / (s1 - s0));
  const tired = t > s0 + 2.5 && t < s0 + 5.2;
  const boost = t > s0 + 5.8;
  const y = 520 + (tired ? (t - s0 - 2.5) * 110 : boost ? Math.max(0, 297 - (t - s0 - 5.8) * 500) : 0) + Math.sin(t * (boost ? 14 : 7)) * 16;
  const x = 120 + k * 380 + (boost ? (t - s0 - 5.8) * 30 : 0);
  $("sg").style.transform = "translate(" + x + "px," + y + "px) rotate(" + (tired ? 14 : boost ? -10 : 0) + "deg)";
  $("w1").style.transform = "translateX(" + (-(t * 240) % 300) + "px)";
  $("w2").style.transform = "translateX(" + (-(t * 160) % 300) + "px)";
  $("isl").style.transform = "translateX(" + (-cl((t - s0 - 4.5) / 4.5) * 560) + "px)";
  pop($("s1"), t, s0 + 0.3, s0 + 2.2); pop($("s2"), t, s0 + 2.6, s0 + 5.2); pop($("s3"), t, s0 + 5.2, s1); pop($("s4"), t, s0 + 6.0, s0 + 7.6);
  const left = Math.round((6 * 3600 + 57 * 60) * (1 - k));
  const z = (v) => String(v).padStart(2, "0");
  $("cd").textContent = t >= s1 - 0.15 ? "도착!" : z(Math.floor(left / 3600)) + ":" + z(Math.floor(left % 3600 / 60)) + ":" + z(left % 60);
  // 도착: 친구 감동, 구구 철퍼덕
  const r0 = S.arr[0];
  pop($("r0"), t, r0 + 0.05, r0 + 1.5);
  $("rf").style.transform = "translateY(" + wob(t, 9, 8) + "px)";
  pop($("r1"), t, r0 + 0.6, S.arr[1]);
  const flat = cl((t - r0 - 1.8) / 0.25);
  $("rg").style.transform = "rotate(" + flat * 90 + "deg) translate(" + flat * 60 + "px," + (-flat * 40) + "px)";
  pop($("r2"), t, r0 + 1.9, r0 + 3.2);
  pop($("r3"), t, r0 + 2.8, S.arr[1]);
  $("eg").style.transform = "translateY(" + (1 - back((t - S.end[0]) / 0.6)) * 300 + "px) rotate(" + wob(t, 4, 3) + "deg)";
};
</script></body></html>`;

const NAME = "toon-gugu-ep2";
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
