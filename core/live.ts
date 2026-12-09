/**
 * 스레드 "실시간 비행 중계"(2026-12-07 대표님: 매번 같은 광고 대신 새 방식).
 * 만든 사람이 진짜 편지를 한 통 보내고, 스레드 글 하나에 출발 → 지나는 곳 → (사고) → 도착을 댓글로 이어 붙여요.
 * 시각·사고는 편지 ID로 정해지는 실제 비행 계획(planFor) 그대로 — 지어낸 상황 없음.
 * 도착하면 링크를 연 누구나 가입 없이 편지를 읽고, 답장하려면 가입(답장은 만든 사람이 받음).
 */
import { getBird } from "./birds";
import { elapsedAtFraction, mishapMessage, planFor } from "./flight";
import { getRoute } from "./routes";
import { travelMinutes } from "./geo";

export const LIVE_FROM_NAME = "새편지 만든 사람";
export const LIVE_TO_NAME = "중계를 지켜본 분께";
export const LIVE_BIRDS = ["pigeon", "magpie", "hawk"] as const;
/** 날마다 돌아가며 쓰는 노선(서울 출발) */
export const LIVE_ROUTES = ["seoul-busan", "seoul-gangneung", "seoul-gwangju", "seoul-daejeon", "seoul-jeonju"] as const;

export const isLiveRoute = (id: string) => (LIVE_ROUTES as readonly string[]).includes(id);
export const isLiveBird = (id: string) => (LIVE_BIRDS as readonly string[]).includes(id);

/** n번째 중계의 노선(날마다 하나씩 돌아감) */
export const liveRouteFor = (n: number) => LIVE_ROUTES[((n % LIVE_ROUTES.length) + LIVE_ROUTES.length) % LIVE_ROUTES.length];

const destName = (routeId: string) => { const r = getRoute(routeId); return r.to.name; };
/** '부산으로'·'광주로' (받침 없거나 ㄹ 받침이면 '로') */
const toward = (w: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; const jong = c >= 0 && c < 11172 ? c % 28 : 0; return w + (jong === 0 || jong === 8 ? "로" : "으로"); };

/** 편지 내용(도착하면 링크를 연 누구나 읽음) */
export function liveMessage(routeId: string, birdId: string) {
  const b = getBird(birdId).name;
  return `안녕하세요 🕊\n\n이 편지는 스레드에서 실시간으로 중계된 편지예요.\n서울에서 ${destName(routeId)}까지, ${b}가 실제 거리만큼 날아왔어요.\n\n이 링크를 열어 준 당신이 받는 사람이에요.\n기다려 줘서 고마워요.\n\n답장은 새편지에서 보낼 수 있어요. 제가 받으면 꼭 읽을게요.\n\n기다림도 소통의 일부입니다.\n— ${LIVE_FROM_NAME}`;
}

const kst = (ms: number) => new Date(ms + 9 * 3_600_000).toISOString().slice(11, 16);
const dur = (ms: number) => { const m = Math.round(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ""}` : `${m}분`; };

export type LiveUpdate = { key: string; at: number; text: string };

/** 중계 글(첫 글) */
export function liveRootText(n: number, routeId: string, birdId: string, sentAt: number, arriveAt: number, link: string) {
  const b = getBird(birdId).name;
  // 맞히기 놀이라 정확한 도착 시각은 숨기고 "보통 걸리는 시간"만(비·나무 걸림이 있으면 더 늦어요)
  const base = travelMinutes(getBird(birdId), getRoute(routeId).km) * 60000;
  void arriveAt;
  return `🕊 실시간 비행 중계 #${n}\n지금 ${b}가 서울에서 ${toward(destName(routeId))} 진짜 편지를 물고 출발했어요.\n\n${link}\n\n보통 약 ${dur(base)} 걸려요 · 비 오면 늦고, 가끔 나무에도 걸려요.\n도착하면 이 링크로 누구나 편지를 열어 볼 수 있어요. 어디쯤인지 댓글로 계속 알려 드릴게요 👇\n\n🎯 도착 시각 맞히기! 몇 시 몇 분에 도착할지 댓글로 찍어 보세요 (예: ${kst(sentAt + base + 7 * 60000)})\n✋ 다음 중계는 어느 도시로 보낼까요? 그것도 댓글로!\n\n기다림도 소통의 일부입니다.\n\n#새편지`;
}

/** 중계 댓글들(시각 순): 지나는 곳마다, 사고 나면 멈춤·다시 출발, 마지막에 도착 */
export function liveUpdates(id: string, routeId: string, birdId: string, sentAt: number, arriveAt: number, link: string): LiveUpdate[] {
  const route = getRoute(routeId), bird = getBird(birdId), plan = planFor(id, birdId, sentAt, arriveAt);
  const out: LiveUpdate[] = [];
  route.points.forEach((pt, i) => {
    if (i === 0 || i === route.points.length - 1) return;
    const at = sentAt + elapsedAtFraction(plan, route.fractions[i]);
    out.push({ key: `p${i}`, at, text: `📍 ${kst(at)} ${pt.name} 지나는 중\n출발한 지 ${dur(at - sentAt)} · 남은 길 ${Math.round(route.km * (1 - route.fractions[i]))}km` });
  });
  if (plan.mishap && plan.stall) {
    const m = mishapMessage(plan.mishap.kind, bird.name);
    out.push({ key: "stall", at: sentAt + plan.stall.from, text: `⚠️ ${kst(sentAt + plan.stall.from)} ${m.title}\n${m.body}` });
    out.push({ key: "go", at: sentAt + plan.stall.to, text: `🕊 ${kst(sentAt + plan.stall.to)} ${bird.name}가 다시 날아올랐어요!` });
  }
  out.push({ key: "arrive", at: arriveAt, text: `📬 ${kst(arriveAt)} 도착했어요! ${dur(arriveAt - sentAt)} 걸렸어요.\n🎯 정답은 ${kst(arriveAt)}! 가장 가깝게 맞힌 분, 댓글에서 확인해 보세요 🙌\n이제 누구나 편지를 열어 볼 수 있어요 👇\n${link}\n\n나도 누군가에게 보내 보기 👉 https://bird-letter.vercel.app/welcome\n✋ 다음 중계 도시도 댓글로 정해 주세요!` });
  return out.sort((a, b) => a.at - b.at);
}

/** 중계가 도착한 뒤 올리는 30초 영상 글(2026-12-08 대표님 "자동화 돌려서 빨리 1000명": 중계마다 영상이 저절로) */
export function liveVideoText(n: number, routeId: string, birdId: string, sentAt: number, arriveAt: number) {
  const b = getBird(birdId).name, d = destName(routeId);
  return `📬 실시간 중계 #${n} 도착! 서울에서 ${d}까지 ${dur(arriveAt - sentAt)} 걸렸어요 🕊\n\n✉️ 가입 없이 바로 써서 보내기 👉 https://bird-letter.vercel.app/welcome\n\n${b}가 진짜 편지를 물고 날아간 기록을 30초로 줄였어요.\n실제 새의 비행 속도를 바탕으로, 실제 거리만큼.\n\n매일 아침 8:30·저녁 5:30 실시간으로 중계해요.\n다음엔 어느 도시로 보낼까요? 댓글로 정해 주세요 👇\n\n🍎🤖 앱스토어·구글 플레이에서 ‘새편지’\n\n기다림도 소통의 일부입니다.\n\n#실시간중계`;
}
