/**
 * 30초 만화 「헤어진 우리, 1년 만의 편지」(2026-12-15 대표님: "보낸 사람이 보내고 설레는 모습, 받기 전 설레는 모습을
 * 헤어졌지만 서로 그리워하는 커플로 만화로" → 그림 도구 막혀서 "새 커플로 해").
 * 그녀 = 꽃핀 참새(서울), 그 = 안경·목도리 까치(부산), 배달 = 우체부 구구. 목소리 없음(음악+말풍선). 연출된 가상의 이야기.
 * npx tsx promo/build-toon-couple.mts → promo/video/toon-couple.mp4 (+ card/ 사본·표지)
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
const { koreaMapSvg, routeCurve } = await import("./mapArt.mts");
const { SLOGAN } = await import("./store.mts");
const { chromium } = (() => { try { return req("playwright"); } catch { return req("/opt/node-tools/node_modules/playwright"); } })();

const root = resolve(import.meta.dirname, "..");
const W = 1080, H = 1920, FPS = 30, T = 34;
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
const HER = art("sparrow", ["flower"]);
const HIM = art("magpie", ["glasses", "scarf"]);
const map = koreaMapSvg({ w: 900, h: 1000, from: "seoul", to: "busan", light: true });
const rc = routeCurve(900, 1000, "seoul", "busan");
const PTS = Array.from({ length: 41 }, (_, i) => { const q = rc.at(i / 40); return [Math.round(q.x), Math.round(q.y)]; });

// 장면 시각(초)
const S = { title: [0, 3.2], her: [3.2, 8.4], send: [8.4, 12.4], wait1: [12.4, 17.6], him: [17.6, 22.2], wait2: [22.2, 26.2], arrive: [26.2, 30.4], end: [30.4, T] };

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

.night { background: linear-gradient(#2B2D5C, #4B3F78); }
.star { position: absolute; width: 8px; height: 8px; background: #FFF6C8; border-radius: 50%; box-shadow: 0 0 12px #FFF6C8; }
.notif { position: absolute; left: 80px; right: 80px; background: #fff; border: 7px solid #16110E; border-radius: 36px; padding: 28px 34px; box-shadow: 10px 10px 0 #16110E; font-size: 40px; font-weight: 800; line-height: 1.4; }
.notif small { display: block; font-size: 30px; color: #8A7A66; font-weight: 700; }
.notif b.cd2 { font-variant-numeric: tabular-nums; color: #C1481F; font-size: 56px; }
.btn { position: absolute; background: #C1481F; color: #fff; border: 7px solid #16110E; border-radius: 40px; padding: 22px 44px; font-size: 46px; font-weight: 900; box-shadow: 8px 8px 0 #16110E; }
.letter { position: absolute; left: 110px; right: 110px; background: #FBF3E4; border: 7px solid #16110E; border-radius: 22px; padding: 44px 46px; font-size: 52px; font-weight: 800; line-height: 1.55; box-shadow: 12px 12px 0 #16110E; transform-origin: 50% 100%; }
.mapbox { position: absolute; left: 90px; top: 420px; width: 900px; height: 1000px; border: 8px solid #16110E; border-radius: 34px; overflow: hidden; box-shadow: 12px 12px 0 #16110E; }
.dot { position: absolute; width: 56px; height: 56px; }
.clock { position: absolute; right: 90px; top: 260px; width: 210px; height: 210px; border-radius: 50%; background: #fff; border: 8px solid #16110E; }
.clock i { position: absolute; left: 50%; top: 50%; width: 8px; background: #16110E; border-radius: 4px; transform-origin: 50% 0; }
</style></head><body>

<div class="sc night" id="title">
  <div class="star" style="left:140px;top:300px"></div><div class="star" style="left:820px;top:220px"></div><div class="star" style="left:600px;top:420px"></div><div class="star" style="left:260px;top:620px"></div>
  <div class="tag" style="left:80px;top:250px;transform:rotate(-4deg);background:#FFD43B;color:#16110E">새편지 만화</div>
  <div class="cap" id="t1" style="top:470px;font-size:120px;line-height:1.15;letter-spacing:-5px;color:#fff;-webkit-text-stroke:4px #16110E;paint-order:stroke fill">헤어진 지<br>1년</div>
  <div class="ch" id="th" style="left:60px;top:1050px;width:500px;height:400px">${HER}</div>
  <div class="ch" id="tm" style="left:560px;top:1080px;width:480px;height:384px;transform:scaleX(-1)">${HIM}</div>
  <div class="cap" style="top:1560px;color:#FFD9E5;font-size:48px">서울의 그녀 · 부산의 그</div>
</div>

<div class="sc" id="her" style="background:#FCE9F1"><div class="dots"></div>
  <div class="tag" style="left:60px;top:160px">🌙 서울, 밤 11시</div>
  <div class="ch" id="hh" style="left:30px;top:900px;width:580px;height:464px">${HER}</div>
  <div class="phone" id="ph" style="left:640px;top:620px;transform:rotate(6deg)"><div class="scr"><div style="color:#888;font-size:24px">그 사람</div><div class="msg" id="typed">잘 지내?</div></div></div>
  <div class="bub think" id="h1" style="left:70px;top:330px;max-width:880px">카톡 보내 볼까…</div>
  <div class="bub think" id="h2" style="left:70px;top:330px;max-width:880px">아니야… 1초 만에 읽히면<br>너무 가볍잖아 😢</div>
  <div class="sfx" id="h3" style="left:640px;top:1220px;font-size:110px;transform:rotate(8deg)">지움</div>
</div>

<div class="sc" id="send" style="background:#FFF0D6"><div class="dots"></div>
  <div class="btn" id="s0" style="left:170px;top:300px">🕊 새에게 맡기기</div>
  <div class="ch" id="sh" style="left:40px;top:950px;width:560px;height:448px">${HER}</div>
  <div class="ch" id="sg" style="left:0;top:0;width:420px;height:336px">${GUGU_FLY}</div>
  <div class="sfx" id="s1" style="left:420px;top:1300px;font-size:130px;transform:rotate(-6deg)">보냈다…!!</div>
  <div class="cap" id="s2" style="top:1640px;font-size:46px">서울 → 부산, 비둘기로 약 5시간</div>
</div>

<div class="sc" id="wait1" style="background:#E4F1F5">
  <div class="tag" style="left:60px;top:160px">💌 보낸 사람의 5시간</div>
  <div class="mapbox">${map}<svg class="dot" id="md" viewBox="0 0 56 56" style="left:0;top:0"><circle cx="28" cy="28" r="22" fill="#C1481F" stroke="#16110E" stroke-width="6"/><text x="28" y="38" font-size="26" text-anchor="middle">✉</text></svg></div>
  <div class="cd" id="cd" style="top:440px;right:110px">05:00:00</div>
  <div class="ch" id="wh" style="left:-20px;top:1250px;width:440px;height:352px">${HER}</div>
  <div class="bub" id="w1" style="left:380px;top:1420px;max-width:640px">지금 대전 지났대…<small>(5분마다 확인 중)</small></div>
  <div class="bub" id="w2" style="left:380px;top:1420px;max-width:640px">읽고 답장 안 하면<br>어떡하지 ㅠㅠ</div>
  <div class="heart" id="wa" style="left:300px;top:1300px">💗</div><div class="heart" id="wb" style="left:180px;top:1250px">💗</div>
</div>

<div class="sc" id="him" style="background:#DDF0FF"><div class="dots"></div>
  <div class="tag" style="left:60px;top:160px">🌊 부산, 같은 시각</div>
  <div class="notif" id="n1" style="top:330px"><small>새편지 · 지금</small>💌 편지가 날아오고 있어요<br><small>보낸 사람: 서울의 그 사람</small>도착까지 <b class="cd2" id="cd2">02:13:45</b></div>
  <div class="ch" id="mh" style="left:280px;top:930px;width:600px;height:480px;transform:scaleX(-1)">${HIM}</div>
  <div class="sfx" id="m1" style="left:760px;top:860px;font-size:150px">…!</div>
  <div class="bub" id="m2" style="left:80px;top:1500px;max-width:900px">…설마, 너야?</div>
</div>

<div class="sc night" id="wait2">
  <div class="star" style="left:140px;top:300px"></div><div class="star" style="left:520px;top:180px"></div>
  <div class="clock"><i id="hh1" style="height:60px;margin-left:-4px"></i><i id="mm1" style="height:86px;margin-left:-4px"></i></div>
  <div class="ch" id="xh" style="left:120px;top:880px;width:640px;height:512px;transform:scaleX(-1)">${HIM}</div>
  <div class="cap" id="x1" style="top:560px;color:#fff;font-size:64px;line-height:1.35">편지가 오는 몇 시간이<br>1년보다 길었다</div>
  <div class="bub think" id="x2" style="left:110px;top:1480px;max-width:860px">창밖만 벌써 37번째…</div>
</div>

<div class="sc" id="arrive" style="background:#FFE6C9"><div class="dots"></div>
  <div class="sfx" id="r0" style="left:120px;top:150px;font-size:130px;transform:rotate(-6deg)">도착!</div>
  <div class="letter" id="lt" style="top:380px">잘 지내?<br>카톡으론 못 하겠어서<br>새한테 맡겼어.<br><span style="color:#C1481F">…가끔 네 생각 나.</span></div>
  <div class="ch" id="rm" style="left:40px;top:1150px;width:520px;height:416px;transform:scaleX(-1)">${HIM}</div>
  <div class="btn" id="rb" style="left:520px;top:1300px">✍️ 답장 쓰기</div>
  <div class="bub" id="r1" style="left:330px;top:1560px;max-width:680px">나도. 🕊</div>
  <div class="heart" id="ra" style="left:820px;top:1150px">💛</div><div class="heart" id="rc" style="left:700px;top:1220px">💛</div>
</div>

<div class="sc" id="end" style="background:#FCE9F1"><div class="dots"></div>
  <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:30px;text-align:center">
    <div style="display:flex;gap:10px"><div class="ch" style="position:relative;width:340px;height:272px">${HER}</div><div class="ch" style="position:relative;width:340px;height:272px;transform:scaleX(-1)">${HIM}</div></div>
    <div style="font-size:80px;font-weight:900;line-height:1.2;letter-spacing:-3px">기다리는 동안,<br>우리는 다시 설렜다</div>
    <div style="font-size:44px;font-weight:900;color:#1E3A5C">${SLOGAN}</div>
    <div class="store">🍎 앱스토어 · 🤖 구글 플레이 ‘새편지’<br><span style="font-size:36px;color:#FFE34D">가입 없이 바로 써 보기 · 프로필 링크</span></div>
  </div>
</div>
<div class="fic" id="fic">연출된 가상의 이야기</div>

<script>
const S = ${JSON.stringify(S)};
const PTS = ${JSON.stringify(PTS)};
const $ = (id) => document.getElementById(id);
const cl = (x) => Math.max(0, Math.min(1, x));
const back = (x) => { x = cl(x); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const vis = (t, [a, b], f = 0.3) => cl(Math.min((t - a) / f, (b - t) / f + (b >= ${T} ? 9 : 0)));
const pop = (el, t, a, b) => { const on = t >= a && t < b; el.style.opacity = on ? cl((t - a) / 0.12) : 0; el.style.transform = (el.dataset.base || "") + " scale(" + (on ? back((t - a) / 0.35) : 0.6) + ")"; };
for (const id of ["h3", "s1", "m1", "r0"]) $(id).dataset.base = $(id).style.transform;
const wob = (t, f = 6, a = 6) => Math.sin(t * f) * a;
const z = (v) => String(v).padStart(2, "0");
const hms = (s) => z(Math.floor(s / 3600)) + ":" + z(Math.floor(s % 3600 / 60)) + ":" + z(s % 60);
const flip = (el) => el.style.transform.includes("scaleX(-1)") ? " scaleX(-1)" : "";
for (const id of ["tm", "mh", "xh", "rm"]) $(id).dataset.f = " scaleX(-1)";
window.at = (t) => {
  for (const k of Object.keys(S)) $(k).style.opacity = vis(t, S[k], k === "title" ? 0.01 : 0.3);
  $("fic").style.opacity = t > S.her[0] && t < S.end[0] ? 1 : 0;
  // 제목: 둘이 등 돌리고 살짝 흔들
  $("t1").style.transform = "scale(" + back(t / 0.5) + ")";
  $("th").style.transform = "scaleX(-1) translateY(" + wob(t, 2, 6) + "px)";
  $("tm").style.transform = "translateY(" + wob(t + 1, 2, 6) + "px)";
  // 그녀 방: 카톡 썼다 지움
  const a = S.her[0];
  const ty = "잘 지내?"; let n = Math.floor(cl((t - a - 0.4) / 1.0) * ty.length);
  if (t > a + 3.0) n = Math.max(0, ty.length - Math.floor((t - a - 3.0) / 0.12));
  $("typed").textContent = ty.slice(0, Math.max(0, n)) || " ";
  $("typed").style.opacity = n > 0 ? 1 : 0;
  pop($("h1"), t, a + 0.3, a + 2.4); pop($("h2"), t, a + 2.4, S.her[1]); pop($("h3"), t, a + 3.1, a + 4.4);
  $("hh").style.transform = "translateY(" + wob(t, 3, 6) + "px)";
  // 보내기: 버튼 꾹 → 구구 날아감 → 얼굴 감싸고 발동동
  const s = S.send[0];
  $("s0").style.transform = "scale(" + (t > s + 0.6 && t < s + 0.9 ? 0.9 : 1) + ")";
  const fp = cl((t - s - 0.9) / 2.4);
  $("sg").style.opacity = t > s + 0.9 ? 1 : 0;
  $("sg").style.transform = "translate(" + (200 + fp * 700) + "px," + (700 - fp * 640 + Math.sin(t * 9) * 20) + "px)";
  pop($("s1"), t, s + 1.3, S.send[1]); pop($("s2"), t, s + 1.8, S.send[1]);
  $("sh").style.transform = "translateY(" + (-Math.abs(Math.sin(t * 12)) * (t > s + 1.3 ? 26 : 0)) + "px)";
  // 보낸 사람의 설렘: 지도 위 편지, 시계 줄어듦
  const w = S.wait1[0], wk = cl((t - w) / (S.wait1[1] - w));
  const i = Math.min(40, Math.floor(wk * 40 * 0.62)); const [px, py] = PTS[i];
  $("md").style.left = (px - 28) + "px"; $("md").style.top = (py - 28) + "px";
  $("cd").textContent = hms(Math.round(5 * 3600 * (1 - wk * 0.62)));
  pop($("w1"), t, w + 0.4, w + 2.8); pop($("w2"), t, w + 2.8, S.wait1[1]);
  $("wh").style.transform = "rotate(" + wob(t, 5, 8) + "deg)";
  ["wa", "wb"].forEach((id, j) => { const q = (t - w - 0.6 - j * 0.5) % 1.6; $(id).style.opacity = t > w + 0.6 ? 1 - q / 1.6 : 0; $(id).style.transform = "translateY(" + (-q * 120) + "px)"; });
  // 부산의 그: 알림 → 멈칫
  const m = S.him[0];
  $("n1").style.transform = "translateY(" + (1 - back((t - m - 0.2) / 0.5)) * -500 + "px)";
  $("cd2").textContent = hms(Math.max(0, 8025 - Math.floor((t - m) * 1)));
  pop($("m1"), t, m + 1.2, m + 2.6); pop($("m2"), t, m + 2.4, S.him[1]);
  $("mh").style.transform = "scaleX(-1) translateY(" + (t > m + 1.2 && t < m + 1.6 ? -30 : 0) + "px)";
  // 받기 전 설렘: 시계 빙글, 창밖 보기
  const x = S.wait2[0];
  $("mm1").style.transform = "rotate(" + (t - x) * 540 + "deg)"; $("hh1").style.transform = "rotate(" + (t - x) * 45 + "deg)";
  $("x1").style.opacity = cl((t - x - 0.3) / 0.6);
  pop($("x2"), t, x + 1.8, S.wait2[1]);
  $("xh").style.transform = "scaleX(" + (Math.sin(t * 3) > 0 ? -1 : 1) + ") translateY(" + wob(t, 4, 6) + "px)";
  // 도착: 편지 펼침 → 답장
  const r = S.arrive[0];
  pop($("r0"), t, r + 0.05, r + 1.4);
  $("lt").style.opacity = cl((t - r - 0.4) / 0.3); $("lt").style.transform = "scale(" + back((t - r - 0.4) / 0.5) + ") rotate(-2deg)";
  $("rm").style.transform = "scaleX(-1) translateY(" + wob(t, 6, 5) + "px)";
  pop($("rb"), t, r + 2.2, S.arrive[1]); pop($("r1"), t, r + 2.9, S.arrive[1]);
  ["ra", "rc"].forEach((id, j) => { const q = t - r - 2.0 - j * 0.4; $(id).style.opacity = q > 0 && q < 2 ? 1 - q / 2 : 0; $(id).style.transform = "translateY(" + (-q * 150) + "px)"; });
};
</script></body></html>`;

const NAME = "toon-couple";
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
execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-ss", "1.6", "-i", tall, "-frames:v", "1", resolve(OUT, `${NAME}-cover.png`)]);
execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-ss", "1.6", "-i", tall, "-frames:v", "1", resolve(OUT, `card/${NAME}-cover.jpg`)]);
rmSync(tmp, { recursive: true, force: true });
console.log("✓", tall);
