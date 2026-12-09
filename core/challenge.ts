/**
 * 30일 편지 챌린지(2026-12-09 대표님 "광고 확 뒤집어, 다 바꿔" → "매일 미션 챌린지").
 * 날마다 미션 하나("오늘은 10년 전 친구에게"), 미션 링크(/c/N)를 누르면 받는 사람·첫 줄이 채워진 편지 쓰기 화면(가입 없이 버튼 한 번).
 */
export const CHALLENGE_START = "2026-12-09"; // 1일차(한국 날짜)
export type Mission = { title: string; to: string; starter: string };
export const MISSIONS: Mission[] = [
  { title: "엄마에게 한 통", to: "엄마", starter: "엄마, 오늘 문득 생각나서 편지 써요. 잘 지내죠?" },
  { title: "10년 전 친구에게", to: "오랜 친구", starter: "잘 지내? 갑자기 네 생각이 나서 편지 써." },
  { title: "1년 뒤의 나에게", to: "미래의 나", starter: "1년 뒤의 나에게. 지금 잘 지내고 있니?" },
  { title: "고마운 선생님께", to: "선생님", starter: "선생님, 그때 해 주신 말 아직 기억하고 있어요." },
  { title: "아빠에게 한 통", to: "아빠", starter: "아빠, 말로는 쑥스러워서 편지로 써요." },
  { title: "요즘 연락 뜸한 친구에게", to: "친구", starter: "요즘 바쁘지? 그냥 안부가 궁금해서." },
  { title: "나를 웃게 해 준 사람에게", to: "그 사람", starter: "덕분에 많이 웃었어. 고마워." },
  { title: "형제자매에게", to: "동생", starter: "어릴 때 싸운 거, 이제 생각하면 다 웃겨." },
  { title: "같이 일하는 사람에게", to: "동료", starter: "같이 일해서 든든해요. 늘 고마워요." },
  { title: "할머니·할아버지께", to: "할머니", starter: "할머니, 건강하시죠? 많이 보고 싶어요." },
  { title: "학창 시절 단짝에게", to: "단짝", starter: "우리 매점 가던 거 기억나? 그때가 그립다." },
  { title: "멀리 사는 사람에게", to: "멀리 있는 친구", starter: "거기 날씨는 어때? 여긴 많이 추워." },
  { title: "어제의 나에게", to: "어제의 나", starter: "어제 고생 많았어. 오늘은 조금 쉬어도 돼." },
  { title: "미안했던 사람에게", to: "그 사람", starter: "그때 미안했어. 늦었지만 꼭 말하고 싶었어." },
  { title: "응원하고 싶은 사람에게", to: "친구", starter: "요즘 힘들지? 넌 충분히 잘하고 있어." },
  { title: "크리스마스 카드 🎄", to: "고마운 사람", starter: "메리 크리스마스! 올해도 곁에 있어 줘서 고마워 🎄" },
  { title: "크리스마스에 생각나는 사람에게", to: "그 사람", starter: "크리스마스라 그런지 네 생각이 나더라." },
  { title: "내 생일을 챙겨 준 사람에게", to: "친구", starter: "그때 생일 챙겨 준 거, 진짜 감동이었어." },
  { title: "오래 못 본 사촌에게", to: "사촌", starter: "명절 말고 그냥 연락해 보고 싶었어. 잘 지내지?" },
  { title: "오늘 제일 먼저 떠오른 사람에게", to: "그 사람", starter: "그냥 오늘 네가 제일 먼저 떠올랐어." },
  { title: "내 첫 친구에게", to: "첫 친구", starter: "내 첫 친구가 너라서 정말 다행이야." },
  { title: "한 해 고마웠던 사람에게", to: "고마운 사람", starter: "올 한 해 정말 고마웠어요. 덕분에 버텼어요." },
  { title: "올해 마지막 편지", to: "소중한 사람", starter: "올해 마지막 편지는 너에게 보내고 싶었어." },
  { title: "새해 첫 편지 🎍", to: "보고 싶은 사람", starter: "새해 복 많이 받아. 올해는 꼭 얼굴 보자!" },
  { title: "올해의 나에게 다짐", to: "올해의 나", starter: "올해의 나에게. 너무 애쓰지 말고, 천천히 가자." },
  { title: "자주 못 보는 가족에게", to: "가족", starter: "자주 못 봐서 미안해. 늘 생각하고 있어." },
  { title: "나를 믿어 준 사람에게", to: "그 사람", starter: "나를 믿어 줘서 고마워. 그 말에 힘이 났어." },
  { title: "새로 알게 된 사람에게", to: "새 친구", starter: "알게 돼서 반가워요. 앞으로 잘 지내요!" },
  { title: "다시 연락하고 싶은 사람에게", to: "그 사람", starter: "오랜만이야. 다시 연락하고 싶었어." },
  { title: "30일 동안 고생한 나에게", to: "나", starter: "30일 동안 매일 편지 쓴 나, 정말 멋지다." },
];
export const CHALLENGE_DAYS = MISSIONS.length;
/** 한국 날짜 "2026-12-15" → 몇 일차(1~30, 아니면 0) */
export function dayOf(kstDate: string) {
  const n = Math.round((Date.parse(kstDate) - Date.parse(CHALLENGE_START)) / 864e5) + 1;
  return n >= 1 && n <= CHALLENGE_DAYS ? n : 0;
}
export const dateOfDay = (n: number) => new Date(Date.parse(CHALLENGE_START) + (n - 1) * 864e5).toISOString().slice(0, 10);
export const missionOf = (n: number): Mission | null => MISSIONS[n - 1] ?? null;
export const missionUrl = (n: number, origin = "https://bird-letter.vercel.app") => `${origin}/c/${n}`;
