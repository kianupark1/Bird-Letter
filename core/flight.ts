/**
 * 비행 계획: 새 속도(그날 컨디션 ±15%)로 걸리는 시간 + 아주 드문 "길 잃음/나무 걸림" 사고.
 *
 * 사고는 보낼 때 편지 ID와 새 종류로 정해져요(같은 ID면 누가 계산해도 같은 결과).
 * 그래서 서버에 따로 저장하는 값이 없고, 보낸 사람·받는 사람의 화면이 항상 같은 이야기를 보여줘요.
 * 사고가 나면 그만큼 도착 시각(arriveAt)이 늦어질 뿐이고, 편지는 사라지지 않아요.
 */
import { getBird, type MishapKind } from "./birds";
import { MIN_FLIGHT_MIN, REST_FACTOR } from "./geo";
import { weatherFactor, type Weather } from "./weather";

/** 이 시각 이후에 보낸 편지부터 사고 규칙을 적용해요(그전에 보낸 시험 편지는 옛 계산 그대로) */
export const MISHAP_SINCE = Date.parse("2026-10-08T00:00:00+09:00");
/** 이 시각 뒤에 보낸 편지부터 모든 새가 약 10통에 1번 사고(2026-12-01 대표님: "비·나무 걸림 확률 약 10%로") */
export const MISHAP10_SINCE = Date.parse("2026-12-01T12:00:00+09:00");
/** 그전 편지는 새마다 예전 확률 그대로(이미 도착 시각에 반영돼 있어서 바꾸면 화면이 어긋나요) */
const LEGACY_ONE_IN: Record<string, number> = { hawk: 100, swallow: 60, pigeon: 80, magpie: 50, bungbungi: 50, sparrow: 60, owl: 70, crane: 100 };

/** 이 시각 이후에 보낸 편지부터 새의 그날 컨디션(바람·기운)에 따라 속도가 조금 달라져요 */
export const SPEED_VARY_SINCE = Date.parse("2026-10-15T00:00:00+09:00");
/** 속도 변동 폭: 평소 속도의 ±15% */
export const SPEED_VARY = 0.15;
/** 이 시각 뒤에 보낸 편지부터 쉬어 가며 날아요(더 오래 걸림) */
export const SLOW_SINCE = Date.parse("2026-10-17T06:00:00+09:00");
/** 이 시각 뒤에 보낸 편지부터 새마다 다른 성격(core/birds.ts rest·minMin)으로 날아요 */
export const TIER_SINCE = Date.parse("2026-10-17T21:00:00+09:00");
/** 이 시각 뒤에 보낸 편지부터 진짜 새 속도 그대로(쉬는 배수 없음) + 새마다 최소 시간(core/birds.ts realMin) */
export const REAL_SINCE = Date.parse("2026-11-01T22:30:00+09:00");

/** 길 잃음·나무 걸림이 편지를 붙잡아 두는 시간: 원래 비행 시간의 25%~75% */
export const DELAY_RANGE = [0.25, 0.75] as const;
/** 사고가 나는 지점: 경로의 20%~80% 사이 */
export const AT_RANGE = [0.2, 0.8] as const;

export type Mishap = { kind: MishapKind; /** 경로 진행률(0~1) */ at: number; /** 원래 비행 시간에 대한 지연 비율 */ delayFrac: number };

function hash32(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 이 편지에 사고가 있는지. 없으면 null */
export function rollMishap(letterId: string, birdId: string, sentAt: number): Mishap | null {
  if (sentAt < MISHAP_SINCE) return null;
  const r = rng(hash32(`${letterId}|${birdId}|mishap`));
  const oneIn = sentAt >= MISHAP10_SINCE ? getBird(birdId).mishapOneIn : LEGACY_ONE_IN[birdId] ?? getBird(birdId).mishapOneIn;
  if (r() * oneIn >= 1) return null;
  return {
    kind: r() < 0.5 ? "lost" : "tree",
    at: AT_RANGE[0] + r() * (AT_RANGE[1] - AT_RANGE[0]),
    delayFrac: DELAY_RANGE[0] + r() * (DELAY_RANGE[1] - DELAY_RANGE[0]),
  };
}

/**
 * 이 편지를 나르는 새의 그날 컨디션: 1±15%(1보다 크면 빨리, 작으면 천천히).
 * 편지 ID로 정해져서 보낸 사람·받는 사람 화면이 같고, 서버에 따로 저장하는 값이 없어요.
 * 도착 시각(arriveAt)에 이미 반영돼서 기록된 뒤에는 바뀌지 않아요.
 */
export function speedFactor(letterId: string, birdId: string, sentAt: number) {
  if (sentAt < SPEED_VARY_SINCE) return 1;
  const r = rng(hash32(`${letterId}|${birdId}|speed`));
  return 1 + (r() * 2 - 1) * SPEED_VARY;
}

/** 사고 때문에 늘어나는 비율(없으면 0) */
export const extraFrac = (m: Mishap | null) => (m ? m.delayFrac : 0);

/** 보낼 때 쓰는 전체 비행 시간(분, 소수 포함). speed는 테스트 배속(평소 1), weather는 보낼 때 비·눈이면(core/weather.ts) 더 오래 */
export function totalMinutes(letterId: string, birdId: string, km: number, sentAt: number, speed = 1, weather?: Weather | null) {
  const cruise = (km / (getBird(birdId).kmh * speedFactor(letterId, birdId, sentAt))) * 60;
  // 쉬어 가며 날기(core/geo.ts REST_FACTOR·MIN_FLIGHT_MIN): SLOW_SINCE 뒤에 보낸 편지부터
  // 새마다 다른 성격(TIER_SINCE 뒤): 매는 몇 분, 비둘기는 한 시간쯤, 까치는 아무리 가까워도 하루
  const b = getBird(birdId);
  const base = (sentAt >= REAL_SINCE ? Math.max(b.realMin, cruise) : sentAt >= TIER_SINCE ? Math.max(b.minMin, cruise * b.rest) : sentAt >= SLOW_SINCE ? Math.max(MIN_FLIGHT_MIN, cruise * REST_FACTOR) : cruise) / speed;
  return base * weatherFactor(weather) * (1 + extraFrac(rollMishap(letterId, birdId, sentAt)));
}

export type Plan = {
  mishap: Mishap | null;
  /** 사고가 없었을 때 걸리는 시간(ms) */
  baseMs: number;
  /** 보낸 시각부터 도착까지 전체(ms) */
  totalMs: number;
  /** 멈춰 있는 구간(보낸 시각 기준 ms). 사고가 없으면 null */
  stall: { from: number; to: number } | null;
};

/** 보낸 시각·도착 시각·편지 ID로 비행 계획을 세워요 */
export function planFor(letterId: string, birdId: string, sentAt: number, arriveAt: number): Plan {
  const totalMs = Math.max(1, arriveAt - sentAt);
  const mishap = rollMishap(letterId, birdId, sentAt);
  const baseMs = totalMs / (1 + extraFrac(mishap));
  const stall = mishap ? { from: mishap.at * baseMs, to: mishap.at * baseMs + mishap.delayFrac * baseMs } : null;
  return { mishap, baseMs, totalMs, stall };
}

/** 지금까지 흐른 시간(ms)에서 경로 진행률과 멈춤 여부 */
export function progressAt(plan: Plan, elapsedMs: number) {
  const done = elapsedMs >= plan.totalMs;
  if (done) return { p: 1, stalled: false, done: true };
  const e = Math.max(0, elapsedMs);
  if (!plan.stall || e < plan.stall.from) return { p: Math.min(1, e / plan.baseMs), stalled: false, done: false };
  if (e < plan.stall.to) return { p: plan.mishap!.at, stalled: true, done: false };
  return { p: Math.min(1, (e - (plan.stall.to - plan.stall.from)) / plan.baseMs), stalled: false, done: false };
}

/** 경로의 f(0~1) 지점을 지나는 시각이 보낸 시각으로부터 몇 ms 뒤인지 */
export function elapsedAtFraction(plan: Plan, f: number) {
  const base = f * plan.baseMs;
  if (!plan.stall || f <= plan.mishap!.at) return base;
  return base + (plan.stall.to - plan.stall.from);
}

/** 사고 안내 문구(화면·알림이 같이 써요) */
export function mishapMessage(kind: MishapKind, birdName: string) {
  return kind === "tree"
    ? { title: `${birdName}가 나무에 걸렸어요!`, body: "가지에서 빠져나오는 중이에요. 조금 늦어지지만 편지는 꼭 도착해요." }
    : { title: `${birdName}가 길을 잃었어요!`, body: "길을 다시 찾는 중이에요. 조금 늦어지지만 편지는 꼭 도착해요." };
}
