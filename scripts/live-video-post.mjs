#!/usr/bin/env node
/**
 * 중계가 도착하면 30초 영상(promo/build-reel-live.mts, flight-live.yml이 만들어 live-log 브랜치 videos/에 올림)을
 * 스레드에 새 글로 올려요(2026-12-08 대표님 "자동화 돌려서 빨리 1000명"). 올리면 state.json 의 그 중계에 video:true.
 *  MODE=pending → 영상이 필요한 중계 하나를 JSON 으로 출력(없으면 빈 줄)
 *  MODE=post    → PENDING_N 중계 영상을 올림
 */
import { readFileSync, writeFileSync } from "node:fs";
import { liveVideoText } from "../core/live.ts";
import { totalMinutes } from "../core/flight.ts";
import { getRoute } from "../core/routes.ts";

const STATE = process.env.STATE_FILE ?? "live-state.json";
const st = JSON.parse(readFileSync(STATE, "utf8"));
// 올린 기록은 따로(live-video 브랜치 posted.json: { "3": { video, igVideo, igTries } }) — 중계 작업과 서로 덮어쓰지 않게
const VSTATE = process.env.VSTATE_FILE ?? "live-video-posted.json";
let vs = {}; try { vs = JSON.parse(readFileSync(VSTATE, "utf8")); } catch {}
const flags = (n) => (vs[n] ??= {});
// 예전 방식(12/8 오후까지)으로 이미 스레드에 올린 중계(history 의 video:true)는 다시 올리지 않아요
for (const x of st.history ?? []) if (x.video) flags(x.n).video = true;
const saveV = () => writeFileSync(VSTATE, JSON.stringify(vs, null, 2));
const FIRST_AUTO = 3; // 1·2번은 손으로 만들어 올림. 중계 기록(STATE_FILE)은 읽기만
if (process.env.MODE === "pending") {
  const h = (st.history ?? []).filter((x) => x.n >= FIRST_AUTO && (!flags(x.n).video || (!flags(x.n).igVideo && (flags(x.n).igTries ?? 0) < 3)) && Date.now() - x.sentAt < 2 * 86_400_000).slice(-1)[0];
  console.log(h ? JSON.stringify({ n: h.n, id: h.id, routeId: h.routeId, birdId: h.birdId || "pigeon", sentAt: h.sentAt }) : "");
  process.exit(0);
}
const n = Number(process.env.PENDING_N);
const h0 = (st.history ?? []).find((x) => x.n === n);
if (!h0) { console.log("그 중계가 없어요"); process.exit(0); }
const f = flags(n);
const h = h0;
const token = (process.env.THREADS_ACCESS_TOKEN ?? "").trim();
const url = `https://raw.githubusercontent.com/${process.env.GITHUB_REPOSITORY ?? "kianupark1/Bird-Letter"}/live-video/videos/reel-live-${n}.mp4`;
const bird = h.birdId || "pigeon";
const arriveAt = h.arriveAt ?? h.sentAt + totalMinutes(h.id, bird, getRoute(h.routeId).km, h.sentAt, 1) * 60000;
const text = liveVideoText(n, h.routeId, bird, h.sentAt, arriveAt);
if (process.env.SEND !== "true") { console.log(`미리보기: ${url}\n${text}`); process.exit(0); }
if (!token && !f.video) { console.log("THREADS_ACCESS_TOKEN 이 없어요"); process.exit(1); }
const G = "https://graph.threads.net/v1.0";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function call(u, params) {
  const r = await fetch(u, { method: params ? "POST" : "GET", body: params ? new URLSearchParams({ ...params, access_token: token }) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(`${u.split("?")[0]} → ${r.status} ${JSON.stringify(j.error ?? j).slice(0, 200)}`);
  return j;
}
// raw 주소가 바로 열리는지 확인(방금 올린 파일은 몇 초 늦을 수 있어요)
for (let i = 0; i < 12; i++) { const r = await fetch(url, { method: "HEAD" }).catch(() => null); if (r?.ok) break; await sleep(5000); }
if (!f.video) {
  const me = (await call(`${G}/me?fields=id&access_token=${token}`)).id;
  const c = await call(`${G}/${me}/threads`, { media_type: "VIDEO", video_url: url, text });
  for (let i = 0; i < 40; i++) {
    const s = await call(`${G}/${c.id}?fields=status,error_message&access_token=${token}`);
    if (s.status === "FINISHED") break;
    if (s.status === "ERROR") throw new Error(`영상 처리 실패: ${s.error_message}`);
    await sleep(10000);
  }
  const p = await call(`${G}/${me}/threads_publish`, { creation_id: c.id });
  f.video = true; f.videoPostId = p.id; saveV();
  console.log(`✓ 스레드: 중계 #${n} 영상 올림 ${p.id}`);
}
// 표지(cover_url)를 꼭 정해요(2026-12-08 대표님 "인스타 썸네일 또 이상하게": 정하지 않으면 인스타가 아무 장면이나 고름)
// 2026-12-08 대표님 "광고비 없이 어떻게든": 인스타 릴스에도(팔로워 아닌 사람에게도 보이는 무료 노출). 격자(하루 3개 같은 색)는 그대로 두려고 릴스 탭에만(share_to_feed false)
const ig = (process.env.IG_ACCESS_TOKEN ?? "").trim();
if (!f.igVideo && ig) {
  try {
    const host = process.env.IG_LOGIN === "facebook" || /^EAA/.test(ig) ? "https://graph.facebook.com" : "https://graph.instagram.com";
    const igCall = async (u, params) => {
      const r = await fetch(u, { method: params ? "POST" : "GET", body: params ? new URLSearchParams({ ...params, access_token: ig }) : undefined });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.error) throw new Error(`${u.split("?")[0]} → ${r.status} ${JSON.stringify(j.error ?? j).slice(0, 200)}`);
      return j;
    };
    const igId = process.env.IG_USER_ID || (await igCall(`${host}/v21.0/me?fields=user_id,id&access_token=${encodeURIComponent(ig)}`)).user_id;
    const caption = text.replace(/👉 https:\/\/\S+/, "👉 프로필 링크에서").replace("#실시간중계", "#새편지 #실시간중계 #느린편지 #편지 #감성");
    const c = await igCall(`${host}/v21.0/${igId}/media`, { media_type: "REELS", video_url: url, caption, share_to_feed: "false", cover_url: url.replace(/reel-live-(\d+)\.mp4$/, "card/reel-live-$1-cover.jpg") });
    for (let i = 0; i < 40; i++) {
      const s = await igCall(`${host}/v21.0/${c.id}?fields=status_code&access_token=${encodeURIComponent(ig)}`);
      if (s.status_code === "FINISHED") break;
      if (s.status_code === "ERROR") throw new Error("인스타 영상 처리 실패");
      await sleep(10000);
    }
    const p = await igCall(`${host}/v21.0/${igId}/media_publish`, { creation_id: c.id });
    f.igVideo = true; f.igPostId = p.id; saveV();
    console.log(`✓ 인스타 릴스: 중계 #${n} 영상 올림 ${p.id}`);
  } catch (e) {
    f.igTries = (f.igTries ?? 0) + 1; saveV();
    console.log(`✗ 인스타 릴스 실패(${f.igTries}/3, 다음 실행이 다시) → ${e.message}`);
  }
}
