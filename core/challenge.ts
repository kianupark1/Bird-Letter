/**
 * 30일 편지 챌린지(2026-12-09 대표님 "광고 확 뒤집어, 다 바꿔" → "매일 미션 챌린지").
 * 2026-12-11 대표님 "1년 뒤의 나에게는 새편지랑 안 맞아, 재미있게" → 나에게 쓰는 미션은 빼고, 거리·새·기다림·내기로 노는 미션으로.
 * 날마다 미션 하나("오늘은 10년 전 친구에게"), 미션 링크(/c/N)를 누르면 받는 사람·첫 줄이 채워진 편지 쓰기 화면(가입 없이 버튼 한 번).
 */
export const CHALLENGE_START = "2026-12-09"; // 1일차(한국 날짜)
export type Mission = { title: string; to: string; starter: string };
export const MISSIONS: Mission[] = [
  { title: "엄마에게 한 통", to: "엄마", starter: "엄마, 오늘 문득 생각나서 편지 써요. 잘 지내죠?" },
  { title: "10년 전 친구에게", to: "오랜 친구", starter: "잘 지내? 갑자기 네 생각이 나서 편지 써." },
  { title: "밥 안 챙겨 먹는 친구에게", to: "자취하는 친구", starter: "밥은 먹고 다니냐? 답장은 카톡 말고 새로 해라 🕊" },
  { title: "제일 멀리 사는 사람에게", to: "멀리 사는 친구", starter: "이 편지 나르느라 새가 고생 좀 했다. 고맙다고 해 줘 ㅋㅋ" },
  { title: "걸어서 10분 친구에게 굳이 새로", to: "동네 친구", starter: "걸어가도 10분인데 굳이 새로 보냄 ㅋㅋ 올 때 붕어빵 사 와" },
  { title: "늦게 답하면 커피 사기 내기", to: "친구", starter: "이거 도착하면 바로 답장해. 늦게 오는 쪽이 커피 사기 ☕" },
  { title: "택배 기다리는 친구에게", to: "친구", starter: "네 택배보다 이 편지가 먼저 도착할걸? 내기할래 📦" },
  { title: "밤에 안 자는 친구에게", to: "야행성 친구", starter: "안 자고 있지? 이 편지는 밤새 날아간다 🌙" },
  { title: "아빠에게 한 통", to: "아빠", starter: "아빠, 말로는 쑥스러워서 편지로 써요." },
  { title: "할머니·할아버지께", to: "할머니", starter: "할머니, 건강하시죠? 많이 보고 싶어요." },
  { title: "학창 시절 단짝에게", to: "단짝", starter: "우리 매점 가던 거 기억나? 그때가 그립다." },
  { title: "비 오는 날 편지 🌧", to: "친구", starter: "비 오면 새가 좀 늦대. 그래도 꼭 간다 🌧" },
  { title: "형제자매 놀리는 편지", to: "동생", starter: "어릴 때 내 과자 몰래 먹은 거 아직 안 잊었다 ㅋㅋ" },
  { title: "미안했던 사람에게", to: "그 사람", starter: "그때 미안했어. 늦었지만 꼭 말하고 싶었어." },
  { title: "도착 시각 맞히기 편지", to: "친구", starter: "이 편지 몇 시에 도착할지 맞혀 봐. 맞히면 밥 산다 🎯" },
  { title: "크리스마스 카드 🎄", to: "고마운 사람", starter: "메리 크리스마스! 올해도 곁에 있어 줘서 고마워 🎄" },
  { title: "크리스마스에 생각나는 사람에게", to: "그 사람", starter: "크리스마스라 그런지 네 생각이 나더라." },
  { title: "멀리 떠난 친구에게", to: "친구", starter: "거기까지 새가 날아간다. 잘 지내고 있지? 보고 싶다" },
  { title: "오래 못 본 사촌에게", to: "사촌", starter: "명절 말고 그냥 연락해 보고 싶었어. 잘 지내지?" },
  { title: "오늘 제일 먼저 떠오른 사람에게", to: "그 사람", starter: "그냥 오늘 네가 제일 먼저 떠올랐어." },
  { title: "고마운 선생님께", to: "선생님", starter: "선생님, 그때 해 주신 말 아직 기억하고 있어요." },
  { title: "한 해 고마웠던 사람에게", to: "고마운 사람", starter: "올 한 해 정말 고마웠어요. 덕분에 버텼어요." },
  { title: "올해 마지막 편지", to: "소중한 사람", starter: "올해 마지막 편지는 너에게 보내고 싶었어." },
  { title: "새해 첫 편지 🎍", to: "보고 싶은 사람", starter: "새해 복 많이 받아. 올해는 꼭 얼굴 보자!" },
  { title: "새해 다짐 같이 할 친구에게", to: "친구", starter: "올해 같이 지킬 다짐 하나 정하자. 답장으로 알려 줘!" },
  { title: "자주 못 보는 가족에게", to: "가족", starter: "자주 못 봐서 미안해. 늘 생각하고 있어." },
  { title: "나를 웃게 해 준 사람에게", to: "그 사람", starter: "덕분에 많이 웃었어. 고마워." },
  { title: "같이 일하는 사람에게", to: "동료", starter: "같이 일해서 든든해요. 늘 고마워요." },
  { title: "다시 연락하고 싶은 사람에게", to: "그 사람", starter: "오랜만이야. 다시 연락하고 싶었어." },
  { title: "챌린지 같이 할 친구 끌어들이기", to: "친구", starter: "30일 동안 편지 쓴 사람 여기 있다. 너도 해 봐 ㅋㅋ 🕊" },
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
