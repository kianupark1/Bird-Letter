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
const FIRST_AUTO = 3; // 1·2번은 손으로 만들어 올림
if (process.env.MODE === "pending") {
  const h = (st.history ?? []).filter((x) => x.n >= FIRST_AUTO && !x.video && Date.now() - x.sentAt < 2 * 86_400_000).slice(-1)[0];
  console.log(h ? JSON.stringify({ n: h.n, id: h.id, routeId: h.routeId, birdId: h.birdId || "pigeon", sentAt: h.sentAt }) : "");
  process.exit(0);
}
const n = Number(process.env.PENDING_N);
const h = (st.history ?? []).find((x) => x.n === n);
if (!h) { console.log("그 중계가 없어요"); process.exit(0); }
const token = (process.env.THREADS_ACCESS_TOKEN ?? "").trim();
const url = `https://raw.githubusercontent.com/${process.env.GITHUB_REPOSITORY ?? "kianupark1/Bird-Letter"}/live-log/videos/reel-live-${n}.mp4`;
const bird = h.birdId || "pigeon";
const arriveAt = h.arriveAt ?? h.sentAt + totalMinutes(h.id, bird, getRoute(h.routeId).km, h.sentAt, 1) * 60000;
const text = liveVideoText(n, h.routeId, bird, h.sentAt, arriveAt);
if (process.env.SEND !== "true") { console.log(`미리보기: ${url}\n${text}`); process.exit(0); }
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
const me = (await call(`${G}/me?fields=id&access_token=${token}`)).id;
const c = await call(`${G}/${me}/threads`, { media_type: "VIDEO", video_url: url, text });
for (let i = 0; i < 40; i++) {
  const s = await call(`${G}/${c.id}?fields=status,error_message&access_token=${token}`);
  if (s.status === "FINISHED") break;
  if (s.status === "ERROR") throw new Error(`영상 처리 실패: ${s.error_message}`);
  await sleep(10000);
}
const p = await call(`${G}/${me}/threads_publish`, { creation_id: c.id });
h.video = true; h.videoPostId = p.id;
writeFileSync(STATE, JSON.stringify(st, null, 2));
console.log(`✓ 중계 #${n} 영상 올림 ${p.id}`);
