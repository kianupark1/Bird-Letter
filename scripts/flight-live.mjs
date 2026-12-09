#!/usr/bin/env node
/**
 * 스레드 "실시간 비행 중계"(core/live.ts). 상태는 STATE_FILE(JSON, live-log 브랜치)에 두고 이어서 돌아요.
 *  - 진행 중인 중계가 없고 START=true 면: 사이트(/api/campaign/letter, GitHub OIDC)로 진짜 편지를 만들고 스레드에 첫 글
 *  - 정해진 시각이 된 댓글(지나는 곳·사고·도착)을 첫 글 아래에 차례로 이어 붙여요(늦게 돌면 지난 것 먼저)
 *  - DEADLINE(ms)까지 다음 댓글 시각을 기다리고, 못 끝내면 다음 실행이 이어서
 *  SEND=true 가 아니면 미리보기만.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { liveRootText, liveRouteFor, liveUpdates } from "../core/live.ts";

const SEND = process.env.SEND === "true";
const START = process.env.START === "true";
const token = (process.env.THREADS_ACCESS_TOKEN ?? "").trim();
const STATE = process.env.STATE_FILE ?? "live-state.json";
const SITE = (process.env.SITE ?? "https://bird-letter.vercel.app").replace(/\/$/, "");
const DEADLINE = Number(process.env.DEADLINE ?? Date.now() + 5 * 60_000);
const BIRD = process.env.BIRD || "pigeon";
const G = "https://graph.threads.net/v1.0";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const st = existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : { n: 0, active: null, history: [] };
const save = () => writeFileSync(STATE, JSON.stringify(st, null, 2));

async function call(url, params) {
  const r = await fetch(url, { method: params ? "POST" : "GET", body: params ? new URLSearchParams({ ...params, access_token: token }) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(`${url.split("?")[0]} → ${r.status} ${JSON.stringify(j.error ?? j).slice(0, 200)}`);
  return j;
}
let meId = null;
async function post(text, replyTo) {
  if (!SEND) { console.log(`  미리보기${replyTo ? " (댓글)" : ""}:\n${text}\n`); return "preview-" + Math.random().toString(36).slice(2); }
  meId ??= (await call(`${G}/me?fields=id&access_token=${token}`)).id;
  const c = await call(`${G}/${meId}/threads`, { media_type: "TEXT", text, ...(replyTo ? { reply_to_id: replyTo } : {}) });
  await sleep(3000);
  const p = await call(`${G}/${meId}/threads_publish`, { creation_id: c.id });
  return p.id;
}

if (SEND && !token) { console.log("THREADS_ACCESS_TOKEN 이 없어요"); process.exit(0); }

// 2026-12-09 대표님 "광고 다 바꿔" → 30일 편지 챌린지 동안 새 중계는 쉬어요(promo/live-paused 파일을 지우면 다시 시작). 진행 중인 중계는 끝까지
const PAUSED = existsSync(new URL("../promo/live-paused", import.meta.url));
if (PAUSED && START) console.log("중계 쉬는 중(promo/live-paused)");
if (!st.active && START && !PAUSED) {
  // 출근·퇴근 시각에 딱 맞춰 출발(TARGET_AT보다 일찍 깼으면 기다림)
  const target = Number(process.env.TARGET_AT ?? 0);
  if (SEND && target > Date.now()) { console.log(`정각까지 ${Math.round((target - Date.now()) / 60000)}분 기다려요`); await sleep(target - Date.now()); }
  const n = (st.n ?? 0) + 1, routeId = process.env.ROUTE || liveRouteFor(n - 1);
  let L;
  if (SEND) {
    const r = await fetch(`${SITE}/api/campaign/letter`, { method: "POST", headers: { Authorization: `Bearer ${process.env.CAMPAIGN_OIDC}`, "Content-Type": "application/json" }, body: JSON.stringify({ live: { routeId, birdId: BIRD } }) });
    L = await r.json().catch(() => ({}));
    if (!r.ok || !L.link) { console.log(`✗ 편지 만들기 실패 ${r.status} ${JSON.stringify(L).slice(0, 200)}`); process.exit(1); }
  } else {
    const now = Date.now();
    L = { id: "previewLetterId0000", link: `${SITE}/letter/preview`, sentAt: now, arriveAt: now + 5 * 3_600_000, routeId, birdId: BIRD };
  }
  st.n = n;
  st.active = { n, id: L.id, link: L.link, routeId: L.routeId, birdId: L.birdId, sentAt: L.sentAt, arriveAt: L.arriveAt, done: [] };
  save();
  const rootId = await post(liveRootText(n, L.routeId, L.birdId, L.sentAt, L.arriveAt, L.link));
  st.active.rootId = st.active.lastId = rootId;
  save();
  console.log(`✓ 중계 #${n} 시작: ${L.routeId} ${L.birdId} → ${L.link}`);
}

const a = st.active;
if (!a) { console.log("진행 중인 중계가 없어요"); process.exit(0); }
const ups = liveUpdates(a.id, a.routeId, a.birdId, a.sentAt, a.arriveAt, a.link).filter((u) => !a.done.includes(u.key));
for (const u of ups) {
  const wait = u.at - Date.now();
  if (wait > 0) {
    if (SEND && Date.now() + wait > DEADLINE) { console.log(`다음(${u.key})은 ${Math.round(wait / 60000)}분 뒤 → 다음 실행이 이어서`); break; }
    if (SEND) await sleep(wait);
  }
  try {
    a.lastId = await post(u.text, a.lastId);
    a.done.push(u.key);
    save();
    console.log(`✓ ${u.key}`);
  } catch (e) { console.log(`✗ ${u.key} → ${e.message}`); break; }
}
if (a.done.includes("arrive")) {
  st.history = [...(st.history ?? []), { n: a.n, id: a.id, routeId: a.routeId, birdId: a.birdId, rootId: a.rootId, sentAt: a.sentAt, arriveAt: a.arriveAt }].slice(-60);
  st.active = null;
  save();
  console.log(`끝: 중계 #${a.n} 도착까지 다 올림`);
}
