import { getBird } from "./birds";
import { getRoute } from "./routes";
import { withIGa } from "./korean";

/** 링크 미리보기 카드 기본 문구(편지를 못 읽었거나 예약 편지일 때) */
export const PREVIEW_DEFAULT = { title: "새가 편지를 물고 날아오고 있어요", description: "소식은 날아서 와요. 같이 기다려 보세요." };

export type PreviewMeta = { fromName?: string; birdId?: string; routeId?: string; departAt?: number; penpal?: boolean; sentAt?: number; arriveAt?: number };

/**
 * 카카오톡·문자에 링크를 붙였을 때 보이는 카드 문구(2026-10-26 대표님: "초대가 믿음직해야 해").
 * 아는 사람 이름이 보여야 눌러 봐요. 편지 내용·받는 사람 이름은 넣지 않아요.
 * 예약 편지(출발 전)와 펜팔 편지(진짜 이름이 아님)는 기본 문구를 그대로 써요.
 */
export function previewText(m: PreviewMeta | null, now: number) {
  if (!m || m.penpal || (m.departAt && m.departAt > now)) return PREVIEW_DEFAULT;
  const name = (m.fromName ?? "").trim().slice(0, 12);
  if (!name) return PREVIEW_DEFAULT;
  const bird = getBird(m.birdId ?? "");
  let where = "";
  try { const r = m.routeId ? getRoute(m.routeId) : null; if (r) where = ` ${r.title} ${r.km}km를`; } catch {}
  // 2026-11-09 대표님: 초대는 "내가 보낸 걸 상대가 받길 원하는 마음 · 궁금증"이 핵심 → 받는 사람 입장에서, 내용은 도착해야 열림
  return {
    title: `💌 ${name}님이 편지를 보냈어요`,
    description: m.arriveAt && m.arriveAt > now
      ? `도착까지 ${leftText(m.arriveAt - now)} · 무슨 내용일까요? 지금 ${withIGa(bird.name)}${where} 날아가는 중, 어디쯤인지 같이 봐요`
      : m.arriveAt ? `도착했어요! 무슨 내용인지 지금 열어 봐요 · ${withIGa(bird.name)}${where} 날아왔어요` : `무슨 내용일까요? 도착해야 열 수 있어요. 지금 ${withIGa(bird.name)}${where} 날아가는 중 · 어디쯤인지 같이 봐요`,
  };
}

/** 남은 시간 "2시간 13분" / "13분"(1분 미만은 "곧") */
export function leftText(ms: number) {
  const m = Math.ceil(ms / 60000);
  if (m <= 1) return "곧";
  return m >= 60 ? `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ""}` : `${m}분`;
}

/**
 * 링크 미리보기 그림(2026-12-09 대표님 "더 재미있게, 무조건 사람 들어오게"): 편지마다 보낸 사람·새·노선·남은 시간이 보이는 카드.
 * 받은 링크가 가장 큰 유입 길이라, 카톡에서 "누가 보냈지? 언제 와?"가 궁금해서 누르게.
 */
export function previewCard(m: PreviewMeta | null, now: number) {
  const ok = !!m && !m.penpal && !(m.departAt && m.departAt > now) && !!(m.fromName ?? "").trim();
  if (!ok) return { generic: true as const, head: "새가 편지를 물고 날아오고 있어요", big: "누가 보냈을까요?", foot: "눌러서 어디쯤인지 보기", route: "", birdId: "pigeon" };
  const name = m!.fromName!.trim().slice(0, 12);
  let route = "";
  try { const r = m!.routeId ? getRoute(m!.routeId) : null; if (r) route = `${r.title} · ${r.km}km`; } catch {}
  const bird = getBird(m!.birdId ?? "");
  const arrived = !!m!.arriveAt && m!.arriveAt <= now;
  return {
    generic: false as const,
    head: `${name}님이 보낸 편지`,
    big: arrived ? "도착했어요! 지금 열어 봐요" : m!.arriveAt ? `도착까지 ${leftText(m!.arriveAt - now)}` : `${withIGa(bird.name)} 날아오는 중`,
    foot: arrived ? "무슨 내용인지 눌러서 확인" : `${withIGa(bird.name)} 물고 날아오는 중 · 눌러서 어디쯤인지 보기`,
    route, birdId: bird.id,
  };
}
