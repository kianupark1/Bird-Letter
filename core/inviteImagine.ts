/**
 * 친구 초대 "같이 하는 모습 상상하기"(2026-12-08 대표님). 누구랑 · 어떻게를 고르면 한 줄과 초대 글이 바뀌어요.
 * 초대 링크(/?try=1&to=보낸사람&via=invite)를 누른 친구는 보낸 사람에게 쓰는 편지가 미리 채워진 화면부터.
 */
import { withIGa } from "./korean";
const jong = (w: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 ? c % 28 : 0; };
/** 단짝이랑 · 엄마랑 */
export const withRang = (w: string) => w + (jong(w) ? "이랑" : "랑");

export const INVITE_WHO = ["단짝", "동생", "엄마", "동기", "멀리 사는 친구"] as const;
export type InviteIdea = { key: string; label: string; line: (me: string, who: string) => string; share: string };
export const INVITE_IDEAS: InviteIdea[] = [
  { key: "weekly", label: "📅 매주 한 통", line: (me, who) => `매주 금요일, ${me} 편지가 ${who}에게 날아가요 🕊`, share: "매주 한 통씩 주고받자. 금요일마다 새가 날아가게." },
  { key: "diary", label: "📓 교환일기처럼", line: (me, who) => `${me} 하루와 ${who}의 하루를 편지로 바꿔 읽어요`, share: "교환일기처럼 서로 하루를 편지로 바꿔 읽자." },
  { key: "night", label: "🌙 자기 전 한 줄", line: (_me, who) => `잠들기 전 한 줄, 아침이면 ${who}에게 도착해 있어요`, share: "자기 전에 한 줄씩 보내자. 아침이면 도착해 있어." },
  { key: "far", label: "🗺 날아오는 길 같이 보기", line: (_me, who) => `${who}에게 가는 길을 둘이 같이 지도로 지켜봐요`, share: "편지가 날아오는 길을 지도로 같이 보자. 지금 어디쯤인지 다 보여." },
];

export function inviteShareText(from: string, who: string, idea: InviteIdea) {
  void who;
  return `${from ? withIGa(from) : "내가"} 너랑 새편지 하고 싶어서 보내 🕊\n${idea.share}\n카톡 말고, 새가 실제 거리만큼 날아가서 전하는 편지야.\n링크 누르면 나한테 쓰는 편지가 준비돼 있어 (가입 없이 바로)`;
}
export const inviteUrl = (origin: string, from: string) => `${origin}/?try=1&via=invite${from ? `&to=${encodeURIComponent(from.slice(0, 20))}` : ""}`;
