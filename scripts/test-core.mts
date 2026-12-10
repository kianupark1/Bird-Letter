// 핵심 계산 단위 시험: npm run test:core
// 한국어 조사, 하버사인 거리, 새별 도착 시간 계산이 의도대로인지 확인합니다.
import { readFileSync, existsSync } from "node:fs";
import { withIGa, withEulReul, withEuro } from "../core/korean.ts";
import { haversineKm, travelMinutes, cruiseMinutes, formatMinutes } from "../core/geo.ts";
import { BIRDS } from "../core/birds.ts";
import { ROUTES, getRoute, routePosition, makeRoute } from "../core/routes.ts";
import { PLACES, nearestPlace, getPlace } from "../core/places.ts";
import { searchPlaces, choseong } from "../core/placeSearch.ts";
import { validateDepart, isScheduled, toInputValue, fromInputValue, dateTimeText, whenText, MAX_SCHEDULE_DAYS } from "../core/schedule.ts";
import { MAX_PHOTOS, MAX_PHOTO_CHARS } from "../core/limits.ts";
import { MAX_LETTER_CHARS } from "../core/limits.ts";
import { validateSchedule, dedupKey, subKey, MAX_AHEAD_MS } from "../core/pushPayload.ts";
import { generateKeyPairSync, createVerify, createSign } from "node:crypto";
import { createCustomToken, createAccessAssertion, verifyFirebaseIdToken, parseServiceAccount, verifyGithubOidc } from "../core/serverAuth.ts";
import { loginWithKakao, loginWithSocial, type KakaoDeps } from "../core/kakaoLogin.ts";

let pass = 0, fail = 0;
const eq = (label: string, got: unknown, want: unknown) => {
  if (got === want) { pass++; } else { fail++; console.log(`  ✗ ${label}: ${got} (기대: ${want})`); }
};
const near = (label: string, got: number, want: number, tol: number) => {
  if (Math.abs(got - want) <= tol) { pass++; } else { fail++; console.log(`  ✗ ${label}: ${got.toFixed(1)} (기대: ${want}±${tol})`); }
};

// 조사: 받침 있으면 이, 없으면 가
for (const [n, want] of [["지민", "지민이"], ["민수", "민수가"], ["수진", "수진이"], ["엄마", "엄마가"], ["누군가", "누군가가"], ["정훈", "정훈이"], ["Tom", "Tom가"], ["", "가"]]) {
  eq(`조사 ${n}`, withIGa(n), want);
}

for (const [n, want] of [["한라산", "한라산을"], ["오동도", "오동도를"], ["83타워", "83타워를"], ["추암 촛대바위", "추암 촛대바위를"], ["울릉도", "울릉도를"], ["소양강", "소양강을"]]) {
  eq(`목적격 ${n}`, withEulReul(n), want);
}

// 방향 조사: 받침 없거나 ㄹ이면 로, 그 밖은 으로
for (const [n, want] of [["부산", "부산으로"], ["제주", "제주로"], ["서울", "서울로"], ["한라산", "한라산으로"], ["광안대교", "광안대교로"], ["63빌딩", "63빌딩으로"], ["N서울타워", "N서울타워로"]]) {
  eq(`방향 ${n}`, withEuro(n), want);
}

// 하버사인: 남대문→도착지 직선거리가 노선에 적힌 거리와 비슷해야 함
const [busan, jeju, dokdo] = ROUTES;
const dist = (r: typeof busan) => haversineKm(r.points[0].lat, r.points[0].lng, r.points[r.points.length - 1].lat, r.points[r.points.length - 1].lng);
near("서울→부산 직선거리(km)", dist(busan), busan.km, 15);
near("서울→제주 직선거리(km)", dist(jeju), jeju.km, 40);
near("서울→독도 직선거리(km)", dist(dokdo), dokdo.km, 40);

// 도착 시간: 실제 비행 속도(시속)로 계산한 서울-부산 시간(분), 거리에 비례
const base: Record<string, number> = { hawk: 217, swallow: 488, pigeon: 300, magpie: 557, sparrow: 696, owl: 433, bungbungi: 325, crane: 355 };
for (const b of BIRDS) eq(`${b.name} 부산 순항 분`, cruiseMinutes(b, 325), base[b.id]);
for (const b of BIRDS) eq(`${b.name} 부산은 진짜 새 속도 그대로`, travelMinutes(b, 325), Math.round(Math.max(b.realMin, (325 / b.kmh) * 60)));
eq("고를 수 있는 새는 참새·까치·부엉이·비둘기·매 5종(부엉이는 밤에만)", BIRDS.map((b) => b.id).sort().join(","), "hawk,magpie,owl,pigeon,sparrow");
{
  const { totalMinutes, REAL_SINCE, TIER_SINCE } = await import("../core/flight.ts");
  const { getBird: gb } = await import("../core/birds.ts");
  // 사고·컨디션을 빼고 비교하려고 가까운 곳(최소 시간)으로 봐요
  eq("새 규칙 뒤 편지: 까치 가까운 곳 2시간", Math.round(totalMinutes("zz-real", "magpie", 1, REAL_SINCE + 1000) / 60 * 10) / 10 >= 2, true);
  eq("예전 편지는 예전 규칙 그대로(까치 하루)", totalMinutes("zz-old", "magpie", 1, TIER_SINCE + 1000) >= 1440, true);
  eq("빠진 새도 예전 편지 그림용으로 찾을 수 있음", gb("crane").name, "두루미");
}
{
  const g = (id: string) => BIRDS.find((b) => b.id === id)!;
  eq("가까운 곳: 매는 30분", travelMinutes(g("hawk"), 4), 30);
  eq("가까운 곳: 비둘기는 1시간", travelMinutes(g("pigeon"), 4), 60);
  eq("가까운 곳: 까치는 2시간", travelMinutes(g("magpie"), 4), 120);
  eq("가까운 곳: 참새는 3시간", travelMinutes(g("sparrow"), 4), 180);
  eq("가까운 곳은 새마다 모두 다름", new Set(BIRDS.map((b) => travelMinutes(b, 4))).size, BIRDS.length);
  eq("서울-부산도 매가 가장 빠르고 참새가 가장 느림", [...BIRDS].sort((a, b) => travelMinutes(a, 325) - travelMinutes(b, 325)).map((b) => b.id).join(","), "hawk,pigeon,owl,magpie,sparrow");
}
{ const { BIRDS_SLOW_TO_FAST: SF } = await import("../core/birds.ts"); eq("빠른 순서: 매·비둘기·부엉이·까치·참새", [...SF].reverse().map((b) => b.id).join(","), "hawk,pigeon,owl,magpie,sparrow"); }
eq("하루 넘으면 일로 표시", formatMinutes(1440 + 7 * 60 + 5), "1일 7시간");
eq("딱 하루", formatMinutes(1440), "1일");
eq("매 제주(452km) 순항 분", cruiseMinutes(BIRDS[0], 452), 301);
eq("까치 제주(452km) 순항 분", cruiseMinutes(BIRDS.find((b) => b.id === "magpie")!, 452), 775);
eq("새 5종", BIRDS.length, 5);
eq("노선 3개", ROUTES.length, 3);


// 지역·랜드마크: id는 "-"가 없고 중복이 없어야 함(노선 id가 "출발-도착")
eq("지역 id에 '-' 없음", PLACES.every((p) => !p.id.includes("-")), true);
eq("지역 id 중복 없음", new Set(PLACES.map((p) => p.id)).size, PLACES.length);
eq("지역 좌표가 한반도 안", PLACES.every((p) => p.lat > 33 && p.lat < 38.7 && p.lng > 124.5 && p.lng < 132), true);
eq("가까운 지역: 대전역 근처 → 대전", nearestPlace(36.332, 127.434).id, "daejeon");
eq("가까운 지역: 해운대 → 부산", nearestPlace(35.1587, 129.1604).id, "busan");
eq("가까운 지역: 성산 → 서귀포 또는 제주", ["jeju", "seogwipo"].includes(nearestPlace(33.45, 126.92).id), true);

// 노선 자동 생성: 어떤 두 지역을 골라도 시작·끝이 맞고, 지점 비율이 순서대로 0→1이어야 함
let routesOk = true, count = 0;
for (const a of PLACES) for (const b of PLACES) {
  if (a.id === b.id) continue;
  const r = makeRoute(a, b); count++;
  const f = r.fractions;
  if (r.id !== `${a.id}-${b.id}` || r.points.length < 2 || f[0] !== 0 || Math.abs(f[f.length - 1] - 1) > 1e-9 || f.some((v, i) => i && v < f[i - 1])) routesOk = false;
  if (r.points[0].name !== a.landmark.name || r.points[r.points.length - 1].name !== b.landmark.name) routesOk = false;
  if (r.points.length > 6) routesOk = false; // 출발+도착+경유지 최대 4
}
eq(`모든 지역 쌍(${count}개) 노선이 올바름`, routesOk, true);
eq("먼 노선은 경유지가 2곳 이상", getRoute("jeju-sokcho").points.length >= 4, true);
eq("가까운 노선은 경유지가 없어도 됨(수원→서울)", getRoute("suwon-seoul").points.length >= 2, true);
eq("알 수 없는 노선 id는 서울→부산", getRoute("nowhere-xx").id, "seoul-busan");
eq("같은 곳 노선 id는 서울→부산", getRoute("seoul-seoul").id, "seoul-busan");
eq("예전 노선 id 거리 유지(서울→제주)", getRoute("seoul-jeju").km, 452);
{
  const r = getRoute("seoul-busan");
  const start = routePosition(r, 0), mid = routePosition(r, 0.5), end = routePosition(r, 1);
  eq("진행률 0 → 출발지", start.passed.name, "남대문");
  eq("진행률 100% → 도착지", end.passed.name, "광안대교");
  eq("진행률 100%에는 다음 지점 없음", end.next, null);
  eq("진행률 50% → 다음 지점이 있음", !!mid.next, true);
  eq("진행률 50% 위치는 위도가 출발~도착 사이", mid.lat < r.points[0].lat && mid.lat > r.points[r.points.length - 1].lat, true);
}
eq("편지 글자 수 한도는 10만 자", MAX_LETTER_CHARS, 100000);
eq("getPlace 서울", getPlace("seoul")?.landmark.name, "남대문");
// 예약 발송: 출발 시각 확인과 표시
{
  const now = Date.UTC(2026, 9, 13, 3, 0, 0);
  eq("예약: 비워 두면 안내", validateDepart(null, now) !== null, true);
  eq("예약: 30초 뒤는 안 됨", validateDepart(now + 30_000, now) !== null, true);
  eq("예약: 2분 뒤는 됨", validateDepart(now + 120_000, now), null);
  eq("예약: 30일 뒤는 됨", validateDepart(now + 30 * 86400_000, now), null);
  eq("예약: 366일 뒤는 안 됨", validateDepart(now + 366 * 86400_000, now) !== null, true);
  eq("예약: 최대 일수는 366(서버 규칙과 같음)", MAX_SCHEDULE_DAYS, 366);
  eq("예약 중 판정: 출발이 미래", isScheduled(now + 1, now), true);
  eq("예약 중 판정: 출발이 지났으면 아님", isScheduled(now - 1, now), false);
  const v = toInputValue(new Date(2026, 11, 25, 9, 5).getTime());
  eq("입력칸 값 만들기", v, "2026-12-25T09:05");
  eq("입력칸 값 읽기(되돌리기)", fromInputValue(v), new Date(2026, 11, 25, 9, 5).getTime());
  eq("입력칸 값이 이상하면 null", fromInputValue("내일"), null);
  eq("날짜 표시(오전)", dateTimeText(new Date(2026, 11, 25, 9, 5).getTime()), "12월 25일 오전 9:05");
  eq("날짜 표시(낮 12시는 오후 12)", dateTimeText(new Date(2026, 0, 2, 12, 0).getTime()), "1월 2일 오후 12:00");
  eq("날짜 표시(자정은 오전 12)", dateTimeText(new Date(2026, 0, 2, 0, 7).getTime()), "1월 2일 오전 12:07");
}
eq("사진은 최대 3장", MAX_PHOTOS, 3);
eq("사진 한 장은 450000자까지(서버 규칙과 같음)", MAX_PHOTO_CHARS, 450000);
eq("초성 뽑기", choseong("송파구"), "ㅅㅍㄱ");
eq("검색: 송 → 송파구가 맨 앞", searchPlaces(PLACES, "송")[0]?.id, "songpa");
eq("검색: ㅅㅍ → 송파구", searchPlaces(PLACES, "ㅅㅍ")[0]?.id, "songpa");
eq("검색: 강남 → 강남구", searchPlaces(PLACES, "강남")[0]?.id, "gangnam");
eq("검색: 경복 → 종로구(경복궁)", searchPlaces(PLACES, "경복")[0]?.id, "jongno");
eq("검색: 서울 → 서울 25곳 모두", searchPlaces(PLACES, "서울", 99).filter((p) => p.region === "서울").length, 25);
eq("검색: 부 → 부산이 앞쪽", searchPlaces(PLACES, "부").slice(0, 4).some((p) => p.id === "busan"), true);
eq("검색: 빈 검색어는 빈 목록", searchPlaces(PLACES, "  ").length, 0);
eq("검색: 없는 이름", searchPlaces(PLACES, "뷁뷁").length, 0);
eq("서울 25개 구", PLACES.filter((p) => p.region === "서울").length, 25);
eq("서울 구마다 랜드마크가 다름", new Set(PLACES.filter((p) => p.region === "서울").map((p) => p.landmark.name)).size, 25);
eq("랜드마크 이름 중복 없음", new Set(PLACES.map((p) => p.landmark.name)).size, PLACES.length);
eq("코엑스 근처 → 서울 강남구", nearestPlace(37.5126, 127.0590).id, "gangnam");
eq("서울 안 노선(강남→종로)은 가까워서 경유지 후보가 있음", getRoute("gangnam-jongno").km < 20, true);
eq("먼 노선 경유지에 서울 구 랜드마크 없음", getRoute("busan-sokcho").points.every((q) => !PLACES.some((p) => p.minor && p.landmark.name === q.name && q.name !== "") ), true);

// 푸시 예약 요청 검사: 올바른 건 통과, 위험한 건 거절
{
  const now = 1_800_000_000_000;
  const good = () => ({
    subscription: { endpoint: "https://fcm.googleapis.com/fcm/send/abc123", keys: { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" } },
    payload: { title: "엄마에게 보낸 편지가 도착했어요!", body: "까치가 제주에 내려앉았어요", url: "/letter/abcDEF123", tag: "l-abc-a" },
    at: now + 60_000,
  });
  const bad = (mut: (g: any) => void) => { const g: any = good(); mut(g); return validateSchedule(g, now).ok; };
  eq("푸시 예약: 올바른 요청 통과", validateSchedule(good(), now).ok, true);
  eq("푸시 예약: 홈(/)으로 열리는 시험 알림 통과", bad((g) => (g.payload.url = "/")), true);
  eq("푸시 예약: //외부주소 거절", bad((g) => (g.payload.url = "//evil.example")), false);
  eq("푸시 예약: 토스 앱 편지 주소(?id=)도 통과", bad((g) => (g.payload.url = "/letter?id=abc123")) , true);
  eq("푸시 예약: 모질라·애플 알림 서버 통과", validateSchedule({ ...good(), subscription: { ...good().subscription, endpoint: "https://updates.push.services.mozilla.com/wpush/v2/x" } }, now).ok && validateSchedule({ ...good(), subscription: { ...good().subscription, endpoint: "https://web.push.apple.com/Qx" } }, now).ok, true);
  eq("푸시 예약: 아무 사이트 주소는 거절", bad((g) => (g.subscription.endpoint = "https://evil.example.com/x")), false);
  eq("푸시 예약: http 주소는 거절", bad((g) => (g.subscription.endpoint = "http://fcm.googleapis.com/x")), false);
  eq("푸시 예약: 비슷한 가짜 도메인 거절", bad((g) => (g.subscription.endpoint = "https://fcm.googleapis.com.evil.com/x")), false);
  eq("푸시 예약: 다른 사이트로 열리는 주소 거절", bad((g) => (g.payload.url = "https://evil.example.com/letter/a")), false);
  eq("푸시 예약: 편지 주소가 아닌 경로 거절", bad((g) => (g.payload.url = "/settings")), false);
  eq("푸시 예약: 이미 지난 시각 거절", bad((g) => (g.at = now - 3_600_000)), false);
  eq("푸시 예약: 8일 넘게 먼 시각 거절", bad((g) => (g.at = now + MAX_AHEAD_MS + 1000)), false);
  eq("푸시 예약: 제목이 너무 길면 거절", bad((g) => (g.payload.title = "가".repeat(81))), false);
  eq("푸시 예약: 구독 키가 없으면 거절", bad((g) => delete g.subscription.keys), false);
  eq("푸시 예약: 숫자 아닌 시각 거절", bad((g) => (g.at = "내일")), false);
  eq("푸시 예약: 빈 요청 거절", validateSchedule(null, now).ok, false);
  eq("중복 방지 값: 같은 입력은 같은 값", dedupKey("https://fcm.googleapis.com/x", "t1"), dedupKey("https://fcm.googleapis.com/x", "t1"));
  eq("중복 방지 값: 다른 구독은 다른 값", dedupKey("https://fcm.googleapis.com/x", "t1") !== dedupKey("https://fcm.googleapis.com/y", "t1"), true);
  // 스토어 앱(안드로이드) 기기 토큰
  const tok = "dQw4w9WgXcQ:APA91bH-abc_DEF0123456789xyz";
  const app = (v: unknown) => validateSchedule({ ...good(), subscription: { fcm: v } }, now);
  eq("앱 알림: 기기 토큰 통과", app(tok).ok, true);
  eq("앱 알림: 통과한 값에는 토큰만 남음", JSON.stringify((app(tok) as any).value.subscription), JSON.stringify({ fcm: tok }));
  eq("앱 알림: 너무 짧은 토큰 거절", app("abc").ok, false);
  eq("앱 알림: 이상한 글자(공백·슬래시) 거절", app("abc def/ghi:jklmnopqrstuvwxyz").ok, false);
  eq("앱 알림: 숫자 토큰 거절(웹 구독으로 보고 주소 없음)", app(123).ok, false);
  eq("중복 방지 값: 앱 토큰과 웹 구독이 섞이지 않음", subKey({ fcm: tok }) !== subKey(good().subscription), true);
}

// 표시
eq("125분 표시", formatMinutes(125), "2시간 5분");
eq("40분 표시", formatMinutes(40), "40분");
eq("60분 표시", formatMinutes(60), "1시간");

// 길 잃음·나무 걸림 사고(core/flight.ts)
import { MISHAP_SINCE, SPEED_VARY_SINCE, speedFactor, elapsedAtFraction, planFor, progressAt, rollMishap, totalMinutes } from "../core/flight.ts";
const { MISHAP10_SINCE } = await import("../core/flight.ts");
const after = MISHAP_SINCE + 3600_000;
const after10 = MISHAP10_SINCE + 3600_000; // 2026-12-01부터 모든 새 약 10통에 1번
eq("같은 ID는 항상 같은 결과", JSON.stringify(rollMishap("abc123", "magpie", after)), JSON.stringify(rollMishap("abc123", "magpie", after)));
eq("기준일 전에 보낸 편지는 사고 없음", (() => { for (let i = 0; i < 3000; i++) if (rollMishap(`x${i}`, "magpie", MISHAP_SINCE - 1)) return false; return true; })(), true);
for (const b of BIRDS) {
  const N = 40000;
  let hit = 0;
  for (let i = 0; i < N; i++) if (rollMishap(`id${i}`, b.id, after10)) hit++;
  near(`${b.name} 사고율(1/${b.mishapOneIn})`, hit / N, 1 / b.mishapOneIn, 0.35 / b.mishapOneIn);
}
// 사고가 난 편지 하나를 찾아 시간표가 앞뒤 맞는지 확인
let sample = "";
for (let i = 0; i < 100000 && !sample; i++) if (rollMishap(`m${i}`, "magpie", after)) sample = `m${i}`;
const mm = rollMishap(sample, "magpie", after)!;
eq("사고 지점 20~80%", mm.at >= 0.2 && mm.at <= 0.8, true);
eq("지연 25~75%", mm.delayFrac >= 0.25 && mm.delayFrac <= 0.75, true);
const km = 325, tot = totalMinutes(sample, "magpie", km, after);
const baseMin = (km / 35) * 60;
near("사고가 나면 전체 시간이 늘어남", tot, baseMin * (1 + mm.delayFrac), 0.001);
const plan = planFor(sample, "magpie", after, after + tot * 60000);
near("원래 비행 시간 복원", plan.baseMs / 60000, baseMin, 0.001);
const stallMid = (plan.stall!.from + plan.stall!.to) / 2;
eq("멈춰 있는 동안 진행률 고정", progressAt(plan, stallMid).p, mm.at);
eq("멈춰 있는 동안 stalled", progressAt(plan, stallMid).stalled, true);
near("멈춤 직전과 직후 진행률이 이어짐", progressAt(plan, plan.stall!.from - 1).p, progressAt(plan, plan.stall!.to + 1).p, 0.001);
eq("도착 시각에 완료", progressAt(plan, plan.totalMs).done, true);
near("사고 지점 이후 지점은 멈춤만큼 늦게 지남", elapsedAtFraction(plan, 0.95) - 0.95 * plan.baseMs, plan.stall!.to - plan.stall!.from, 1);
near("사고 지점 이전 지점은 그대로", elapsedAtFraction(plan, 0.1), 0.1 * plan.baseMs, 1);
// 사고 없는 편지는 선형
let clean = "";
for (let i = 0; i < 100 && !clean; i++) if (!rollMishap(`c${i}`, "hawk", after)) clean = `c${i}`;
const cp = planFor(clean, "hawk", after, after + 3600_000);
eq("사고 없으면 중간 진행률 50%", progressAt(cp, 1800_000).p, 0.5);

// 속도 변동 ±15%
{
  const t = SPEED_VARY_SINCE + 3600_000;
  let lo = 9, hi = 0, sum = 0; const N = 20000;
  for (let i = 0; i < N; i++) { const f = speedFactor(`sv${i}`, "pigeon", t); lo = Math.min(lo, f); hi = Math.max(hi, f); sum += f; }
  eq("속도 변동은 0.85~1.15 안", lo >= 0.85 && hi <= 1.15, true);
  eq("속도 변동이 실제로 퍼져 있음", lo < 0.87 && hi > 1.13, true);
  near("속도 변동 평균은 1", sum / N, 1, 0.01);
  eq("같은 ID는 같은 컨디션", speedFactor("zz", "hawk", t), speedFactor("zz", "hawk", t));
  eq("기준일 전 편지는 변동 없음", speedFactor("zz", "hawk", SPEED_VARY_SINCE - 1), 1);
  let id = ""; for (let i = 0; i < 1000 && !id; i++) if (!rollMishap(`q${i}`, "hawk", t)) id = `q${i}`;
  const f = speedFactor(id, "hawk", t);
  near("변동이 도착 시간에 반영", totalMinutes(id, "hawk", 325, t), ((325 / (90 * f)) * 60), 0.001);
  const pl = planFor(id, "hawk", t, t + totalMinutes(id, "hawk", 325, t) * 60000);
  eq("변동 있어도 중간 진행률 50%", progressAt(pl, pl.totalMs / 2).p, 0.5);
}

// 사람별 대화방 묶기(core/threads.ts)
import { buildThreads, keyForName, keyForUid, keyFromParams, initialOf, avatarTone, avatarBirdFor, AVATAR_BIRDS } from "../core/threads.ts";
{
  const friends = [{ uid: "f1", name: "지민" }, { uid: "f2", name: "가온" }, { uid: "f3", name: "현우" }];
  const sent = [
    { id: "s1", to: "지민", toUid: "f1", sentAt: 100 },
    { id: "s2", to: "엄마", sentAt: 300 },
    { id: "s3", to: "지민", toUid: "f1", sentAt: 500 },
  ];
  const recv = [{ id: "r1", fromUid: "f1", fromName: "지민이", sentAt: 400 }, { id: "r2", fromUid: "x9", fromName: "낯선이", sentAt: 50 }];
  const t = buildThreads(sent, recv, friends);
  eq("지민 편지 3통이 한 방에 모임", t.find((x) => x.key === keyForUid("f1"))!.entries.length, 3);
  eq("지민 방의 최신 편지가 맨 앞", t.find((x) => x.key === keyForUid("f1"))!.entries[0].item.id, "s3");
  eq("친구 이름이 있으면 그 이름", t.find((x) => x.key === keyForUid("f1"))!.name, "지민");
  eq("이름만 아는 받는 사람은 이름으로 묶임", t.some((x) => x.key === keyForName("엄마")), true);
  eq("친구 아닌 보낸 사람도 방이 생김", t.find((x) => x.key === keyForUid("x9"))!.name, "낯선이");
  eq("편지 없는 친구도 빈 방으로 나옴", t.find((x) => x.key === keyForUid("f3"))!.entries.length, 0);
  eq("최근 편지가 있는 방이 앞", t[0].key, keyForUid("f1"));
  eq("편지 없는 친구는 이름순으로 맨 뒤", t.slice(-2).map((x) => x.name).join(","), "가온,현우");
  const t2 = buildThreads([{ id: "n1", to: "가온", sentAt: 10 }, { id: "n2", to: "가온", toUid: "f2", sentAt: 20 }], [], friends);
  eq("이름만 적은 편지도 같은 이름의 친구와 한 방", t2.filter((x) => x.name === "가온").length, 1);
  eq("합쳐진 방에 편지 2통", t2.find((x) => x.key === keyForUid("f2"))!.entries.length, 2);
  { // 2026-11-13 대표님: "펜팔이랑 친구가 겹치면 하나로 합쳐지던데, 따로 나뉘어야 함"
    const pf = [{ uid: "so", name: "Sono" }];
    const ps = [{ id: "a", to: "Sono", toUid: "so", sentAt: 10 }, { id: "b", to: "부산 사는 매", toUid: "so", sentAt: 20, penpal: true }];
    const pr = [{ id: "c", fromUid: "so", fromName: "서울 사는 까치", sentAt: 30, penpal: true }];
    const tt = buildThreads(ps, pr, pf);
    eq("친구 방엔 친구 편지만", tt.find((x) => x.key === keyForUid("so"))!.entries.map((e) => e.item.id).join(), "a");
    const pp = tt.find((x) => x.key === "p:so")!;
    eq("펜팔 방은 따로", pp.entries.map((e) => e.item.id).join(), "c,b");
    eq("펜팔 방 이름은 펜팔 이름", pp.name, "서울 사는 까치");
    eq("친구 방 이름은 친구 이름 그대로", tt.find((x) => x.key === keyForUid("so"))!.name, "Sono");
    eq("펜팔 방 주소", keyFromParams(null, null, "so"), "p:so");
    const { backfillPenpal: bf } = await import("../core/penpal.ts");
    eq("가입자는 펜팔 명단에(받기 켬)", bf({ avatarBird: "sparrow", homePlace: "busan" })?.open, true);
    eq("펜팔 이름 자동", bf({ avatarBird: "sparrow", homePlace: "busan" })?.name, "부산 사는 참새");
    eq("받기를 끈 사람은 안 넣음", bf({ penpalOff: true }), null);
    eq("예전 꺼짐 값(penpalRecv=false)은 무시하고 넣음", bf({ penpalRecv: false } as never)?.open, true);
    eq("정보가 없으면 서울 까치", bf(null)?.name, "서울 사는 까치");
  }
  // 2026-11-09: 친구가 바꾼 이름이 저절로 따라와요(합칠 때 적은 이름은 밀림), 내가 ✎로 직접 바꾼 이름만 앞서요
  const fr = [{ uid: "k1", name: "석영(카톡)" }];
  const one = [{ id: "m1", to: "석영이", toUid: "k1", sentAt: 5 }];
  eq("친구가 바꾼 이름이 합칠 때 적은 이름보다 먼저", buildThreads(one, [], fr, { nick: { k1: "석영이" } }).find((x) => x.key === keyForUid("k1"))!.name, "석영(카톡)");
  eq("내가 직접 바꾼 이름은 그대로", buildThreads(one, [], fr, { nick: { k1: "자기" }, pin: { k1: "1" } }).find((x) => x.key === keyForUid("k1"))!.name, "자기");
  {
    // 펜팔 이름이 같아도(서울 사는 까치) 다른 사람이면 방을 합치지 않아요 — 보낸 펜팔·받은 펜팔이 각자 방에 그대로
    const pf = [{ uid: "fr", name: "서울 사는 까치" }];
    const ps = [{ id: "ps1", to: "서울 사는 까치", toUid: "pp1", sentAt: 30, penpal: true }];
    const pr = [{ id: "pr1", fromUid: "pp2", fromName: "서울 사는 까치", sentAt: 40, penpal: true }];
    const pt = buildThreads(ps, pr, pf);
    eq("보낸 펜팔은 받는 사람 방에", pt.find((x) => x.key === "p:pp1")?.entries.length, 1);
    eq("받은 펜팔은 보낸 사람 방에", pt.find((x) => x.key === "p:pp2")?.entries.length, 1);
  }
  eq("주소 값에서 구분값", keyFromParams("abc", null), "u:abc");
  eq("주소 값(이름)", keyFromParams(null, "엄마"), "n:엄마");
  eq("주소 값 없음", keyFromParams(null, null), null);
  eq("첫 글자", initialOf("지민"), "지");
  eq("같은 이름은 같은 색", avatarTone("지민"), avatarTone("지민"));
  eq("같은 이름은 같은 새 얼굴", avatarBirdFor("지민"), avatarBirdFor("지민"));
  eq("고른 새가 있으면 그 새", avatarBirdFor("지민", "magpie"), "magpie");
  eq("엉뚱한 값이면 이름으로 정함", (AVATAR_BIRDS as readonly string[]).includes(avatarBirdFor("지민", "dragon")), true);
  const kinds = new Set(["엄마", "지민", "현우", "할머니", "서연", "민수", "아빠", "수진", "하늘", "도윤"].map((n) => avatarBirdFor(n)));
  eq("이름마다 새 얼굴이 고르게 흩어짐(10명 중 3종 모두)", kinds.size >= 3, true);
}

// 구 단위 위치(core/districts.ts)
import { locate, DISTRICT_MAX_KM } from "../core/districts.ts";
{
  eq("해운대 근처는 부산 해운대구", locate(35.163, 129.165).label, "부산 해운대구");
  eq("강남 근처는 서울 강남구", locate(37.517, 127.047).label, "서울 강남구");
  eq("대전 유성은 대전 유성구", locate(36.362, 127.356).label, "대전 유성구");
  eq("구를 알 수 없는 곳(제주 바다)은 가까운 지역 이름", locate(33.4, 126.5).label.includes("구"), false);
  eq("출발 지역도 함께 돌려줌", typeof locate(35.163, 129.165).place.id, "string");
  eq("구 판정 거리 기준", DISTRICT_MAX_KM, 12);
}
// 랭킹 계산(core/rank.ts)
import { myStats, rankOf, myPlace } from "../core/rank.ts";
{
  eq("내 기록: 합과 가장 먼 한 통", JSON.stringify(myStats([325, 452, 0, 120])), JSON.stringify({ km: 897, maxKm: 452, count: 3 }));
  eq("편지가 없으면 0", JSON.stringify(myStats([])), JSON.stringify({ km: 0, maxKm: 0, count: 0 }));
  const es = [
    { uid: "a", name: "나", me: true, stats: { km: 1980, maxKm: 430, count: 5 } },
    { uid: "b", name: "지민", me: false, stats: { km: 2350, maxKm: 325, count: 7 } },
    { uid: "c", name: "새친구", me: false, stats: null },
    { uid: "d", name: "현우", me: false, stats: { km: 1200, maxKm: 452, count: 3 } },
  ];
  eq("누적 거리 1위는 지민", rankOf(es, "total")[0].name, "지민");
  eq("기록 없는 친구는 맨 뒤", rankOf(es, "total").slice(-1)[0].name, "새친구");
  eq("가장 먼 한 통 1위는 현우", rankOf(es, "longest")[0].name, "현우");
  const mp = myPlace(rankOf(es, "total"), "total")!;
  eq("내 순위 2위", mp.rank, 2);
  eq("1위까지 370km", mp.gapKm, 370);
}

// ---- 서버 로그인 부품(키는 시험용으로 즉석에서 만든 것) ----
const kp = generateKeyPairSync("rsa", { modulusLength: 2048 });
const privPem = kp.privateKey.export({ type: "pkcs8", format: "pem" }).toString();
const sa = { project_id: "demo-bl", client_email: "svc@demo-bl.iam.gserviceaccount.com", private_key: privPem };
const NOW = 1_800_000_000;
const jwtParts = (t: string) => t.split(".").map((x, i) => (i < 2 ? JSON.parse(Buffer.from(x, "base64url").toString()) : x));
{
  const tok = createCustomToken(sa, "uid123", { kakao: true }, NOW);
  const [h, b, sig] = jwtParts(tok) as [any, any, string];
  eq("커스텀 토큰 alg", h.alg, "RS256");
  eq("커스텀 토큰 uid", b.uid, "uid123");
  eq("커스텀 토큰 iss", b.iss, sa.client_email);
  eq("커스텀 토큰 유효 1시간", b.exp - b.iat, 3600);
  eq("커스텀 토큰 claims", b.claims.kakao, true);
  const [hh, pp] = tok.split(".");
  eq("커스텀 토큰 서명이 맞음", createVerify("RSA-SHA256").update(`${hh}.${pp}`).verify(kp.publicKey, Buffer.from(sig, "base64url")), true);
  const as = jwtParts(createAccessAssertion(sa, "scope-x", NOW))[1] as any;
  eq("접근 요청서 scope", as.scope, "scope-x");
  eq("서비스 계정 JSON 읽기", parseServiceAccount(JSON.stringify(sa))?.project_id, "demo-bl");
  eq("서비스 계정 base64 읽기", parseServiceAccount(Buffer.from(JSON.stringify(sa)).toString("base64"))?.client_email, sa.client_email);
  eq("서비스 계정 잘못된 값은 null", parseServiceAccount("{}"), null);
  eq("서비스 계정 없음은 null", parseServiceAccount(undefined), null);
}
{
  // 폰의 ID 토큰을 흉내: 같은 키로 서명한 토큰을 같은 공개 키로 확인
  const idTok = (over: Record<string, unknown> = {}, kid = "k1") => {
    const head = Buffer.from(JSON.stringify({ alg: "RS256", kid })).toString("base64url");
    const body = Buffer.from(JSON.stringify({ aud: "demo-bl", iss: "https://securetoken.google.com/demo-bl", sub: "anon1", iat: NOW - 10, exp: NOW + 3000, ...over })).toString("base64url");
    const sig = createSign("RSA-SHA256").update(`${head}.${body}`).sign(kp.privateKey).toString("base64url");
    return `${head}.${body}.${sig}`;
  };
  const keyFor = (kid: string) => (kid === "k1" ? kp.publicKey : undefined);
  eq("ID 토큰 정상", verifyFirebaseIdToken(idTok(), "demo-bl", keyFor, NOW)?.uid, "anon1");
  eq("ID 토큰 만료", verifyFirebaseIdToken(idTok({ exp: NOW - 1 }), "demo-bl", keyFor, NOW), null);
  eq("ID 토큰 다른 프로젝트", verifyFirebaseIdToken(idTok({ aud: "other" }), "demo-bl", keyFor, NOW), null);
  eq("ID 토큰 다른 발급처", verifyFirebaseIdToken(idTok({ iss: "https://evil.example/demo-bl" }), "demo-bl", keyFor, NOW), null);
  eq("ID 토큰 모르는 키(kid)", verifyFirebaseIdToken(idTok({}, "zz"), "demo-bl", keyFor, NOW), null);
  const forged = idTok().split(".").slice(0, 2).join(".") + "." + Buffer.from("x".repeat(256)).toString("base64url");
  eq("ID 토큰 서명 위조", verifyFirebaseIdToken(forged, "demo-bl", keyFor, NOW), null);
  eq("ID 토큰 쓰레기", verifyFirebaseIdToken("a.b", "demo-bl", keyFor, NOW), null);
}
{
  // 카카오 흐름: 저장소와 카카오를 가짜로
  const store = new Map<string, string>();
  const mk = (uid: string, claims: Record<string, unknown> = {}, kakao = "12345"): KakaoDeps => ({
    kakaoUserId: async (c) => { if (c === "badcode") throw new Error("x"); return kakao; },
    verifyIdToken: async (t) => (t === "good" ? { uid, claims } : null),
    claimAccount: async (k, u) => { if (store.has(k)) return false; store.set(k, u); return true; },
    accountUid: async (k) => store.get(k) ?? null,
    mintToken: (u, c) => `T:${u}:${JSON.stringify(c)}`,
  });
  const r1 = await loginWithKakao({ code: "code-1", idToken: "good" }, mk("anonA"));
  eq("첫 연결은 지금 쓰던 계정 uid를 유지", r1.ok && r1.uid, "anonA");
  eq("첫 연결은 계정 바뀜 없음", r1.ok && r1.switched, false);
  eq("카카오번호가 기록됨", store.get("12345"), "anonA");
  const r2 = await loginWithKakao({ code: "code-2", idToken: "good" }, mk("anonB"));
  eq("새 폰에서 같은 카카오로 들어오면 기존 계정으로", r2.ok && r2.uid, "anonA");
  eq("새 폰은 계정 바뀜 표시", r2.ok && r2.switched, true);
  const r3 = await loginWithKakao({ code: "badcode", idToken: "good" }, mk("anonC"));
  eq("카카오 확인 실패는 401", !r3.ok && r3.status, 401);
  const r4 = await loginWithKakao({ code: "code-4", idToken: "bad" }, mk("anonC"));
  eq("가짜 Firebase 토큰은 401", !r4.ok && r4.status, 401);
  const r5 = await loginWithKakao({ code: 5, idToken: "good" }, mk("anonC"));
  eq("잘못된 요청은 400", !r5.ok && r5.status, 400);
  const r6 = await loginWithKakao({ code: "code-6", idToken: "good" }, mk("anonD", { kakaoId: "999" }, "777"));
  eq("이미 다른 카카오가 연결된 계정은 409", !r6.ok && r6.status, 409);
  const r7 = await loginWithKakao({ code: "code-7", idToken: "good" }, mk("anonE", {}, "12abc"));
  eq("카카오 번호 형식이 이상하면 거절", !r7.ok, true);
  // 네이버도 같은 흐름(번호는 영문·숫자 섞인 모양, 표시는 naver)
  const nv = await loginWithSocial("naver", { code: "code-n", idToken: "good" }, mk("anonN", {}, "AbC_d-9xYz"));
  eq("네이버: 첫 가입은 지금 계정 uid 유지", nv.ok && nv.uid, "anonN");
  eq("네이버: 표시는 naver", nv.ok && nv.customToken.includes('"naver":true') && !nv.customToken.includes("kakao"), true);
  const nv2 = await loginWithSocial("naver", { code: "code-n2", idToken: "good" }, mk("anonN2", { naverId: "other" }, "Zz9"));
  eq("네이버: 이미 다른 네이버가 연결된 계정은 409", !nv2.ok && nv2.status, 409);
  const nv3 = await loginWithSocial("naver", { code: "code-n3", idToken: "good" }, mk("anonN3", {}, "bad id!"));
  eq("네이버: 번호 모양이 이상하면 거절", !nv3.ok, true);
}


// ── 스탬프·이야기·랭킹 한도·이동 제한 ──
{
  const { allStamps, stampsFromPasses, badgesFor } = await import("../core/stamps");
  const { storiesFor, collectItems, STORY_POOL } = await import("../core/stories");
  const { canMoveHome } = await import("../core/placeMove");
  const { myStatsCapped, PER_DAY, PER_FRIEND_PER_DAY } = await import("../core/rank");
  const { getPlace } = await import("../core/places");
  const all = allStamps();
  eq("도감에 명소가 40곳 넘게 있음", all.length > 40, true);
  eq("도감 이름이 겹치지 않음", new Set(all.map((s) => s.name)).size, all.length);
  eq("출발만 해도 출발지 스탬프 1개 이상", stampsFromPasses([{ routeId: "seoul-busan", p: 0.001 }]).size >= 1, true);
  const half = stampsFromPasses([{ routeId: "seoul-busan", p: 0.5 }]).size, full = stampsFromPasses([{ routeId: "seoul-busan", p: 1 }]).size;
  eq("멀리 갈수록 스탬프가 늘어남", half < full, true);
  eq("진행률 0이면 스탬프 없음", stampsFromPasses([{ routeId: "seoul-busan", p: 0 }]).size, 0);
  eq("첫 스탬프 배지", badgesFor(stampsFromPasses([{ routeId: "seoul-busan", p: 1 }])).find((b) => b.id === "first")!.got, true);
  eq("스탬프가 없으면 배지도 없음", badgesFor(new Set()).every((b) => !b.got), true);
  eq("이야기는 같은 편지면 늘 같음", JSON.stringify(storiesFor("abc", 325)), JSON.stringify(storiesFor("abc", 325)));
  eq("멀면 이야기 3개", storiesFor("abc", 325).length, 3);
  eq("가까우면 이야기 1개", storiesFor("abc", 50).length, 1);
  eq("너무 가까우면 이야기 없음", storiesFor("abc", 10).length, 0);
  eq("이야기 진행률 범위", storiesFor("q1", 325).every((s) => s.f >= 0.15 && s.f <= 0.85), true);
  eq("한 편지 안에서 이야기가 겹치지 않음", new Set(storiesFor("q2", 325).map((s) => s.story.id)).size, 3);
  eq("이야기 종류가 10가지 이상", STORY_POOL.length >= 10, true);
  let diff = 0; for (let i = 0; i < 20; i++) if (storiesFor(`id${i}`, 325)[0].story.id !== storiesFor(`id${i + 1}`, 325)[0].story.id) diff++;
  eq("편지마다 이야기가 다양함", diff >= 10, true);
  eq("진행 전엔 주운 물건 없음", collectItems([{ id: "x", km: 325, p: 0 }]).size, 0);
  eq("도착하면 물건을 주울 수 있음", [...collectItems(Array.from({ length: 30 }, (_, i) => ({ id: `z${i}`, km: 325, p: 1 }))).values()].reduce((a, b) => a + b, 0) > 0, true);
  const seoul = getPlace("seoul")!, busan = getPlace("busan")!, gangnam = getPlace("gangnam")!;
  eq("같은 동네 근처는 언제든 이동", canMoveHome(seoul, gangnam, 0).ok, true);
  eq("서울→부산을 10분 만에는 이동 불가", canMoveHome(seoul, busan, 10 / 60).ok, false);
  eq("서울→부산 1시간 뒤엔 이동 가능(비행기·KTX)", canMoveHome(seoul, busan, 1).ok, true);
  eq("기다려야 하는 분이 계산됨", canMoveHome(seoul, busan, 0).waitMinutes > 20, true);
  const T = Date.parse("2026-10-16T10:00:00+09:00");
  const mk = (n: number, key: string, at = T) => Array.from({ length: n }, (_, i) => ({ km: 300, toKey: key, at: at + i * 1000 }));
  eq("한 사람에게는 하루 2통만 반영", myStatsCapped(mk(5, "a")).count, PER_FRIEND_PER_DAY);
  eq("여러 사람에게 보내도 하루 8통까지만", myStatsCapped([...mk(5, "a"), ...mk(5, "b"), ...mk(5, "c"), ...mk(5, "d"), ...mk(5, "e")]).count, PER_DAY);
  eq("다음 날엔 다시 반영", myStatsCapped([...mk(3, "a"), ...mk(3, "a", T + 86400000)]).count, PER_FRIEND_PER_DAY * 2);
  eq("한도 안의 거리 합", myStatsCapped(mk(2, "a")).km, 600);
  const { buildThreads: bt } = await import("../core/threads");
  const fr = [{ uid: "U1", name: "새 친구" }];
  const sentA = [{ id: "a", to: "석영이", sentAt: 1 }, { id: "b", to: "새 친구", toUid: "U1", sentAt: 2 }];
  eq("정리 전에는 둘로 나뉨", bt(sentA, [], fr).length, 2);
  const merged = bt(sentA, [], fr, { alias: { "석영이": "U1" }, nick: { U1: "석영이" } });
  eq("합치면 한 사람(uid 기준)", merged.length, 1);
  eq("합친 방 이름은 내가 정한 이름", merged[0].name, "석영이");
  eq("합친 방에 편지 2통", merged[0].entries.length, 2);
  eq("받은 편지도 내가 정한 이름으로", bt([], [{ id: "r", fromUid: "U1", fromName: "새 친구", sentAt: 3 }], fr, { nick: { U1: "석영이" } })[0].name, "석영이");
  eq("내가 정한 이름으로 적어 보낸 새 편지도 같은 방", bt([{ id: "c", to: "석영이", sentAt: 4 }], [], fr, { nick: { U1: "석영이" } }).length, 1);
  // 같은 사람의 다른 계정
  const two = [{ uid: "A1", name: "창재" }, { uid: "A2", name: "창재" }];
  eq("이름이 같은 친구 계정 둘은 한 사람", bt([], [], two).length, 1);
  eq("기본 이름(새 친구) 둘은 저절로 합치지 않음", bt([], [], [{ uid: "B1", name: "새 친구" }, { uid: "B2", name: "새 친구" }]).length, 2);
  const sameB = bt([{ id: "s1", to: "새 친구", toUid: "B1", sentAt: 5 }], [], [{ uid: "B1", name: "새 친구" }, { uid: "B2", name: "새 친구" }], { same: { B2: "B1" }, nick: { B1: "석영이" } });
  eq("직접 합친 두 계정은 한 방", sameB.length, 1);
  eq("합친 방 이름은 내가 부르는 이름", sameB[0].name, "석영이");
  eq("합친 방에 두 계정이 모두 들어 있음", (sameB[0].uids ?? []).sort().join(), "B1,B2");
  const pick = bt([{ id: "s2", to: "x", toUid: "C1", sentAt: 1 }], [{ id: "r2", fromUid: "C2", fromName: "민지", sentAt: 9 }], [{ uid: "C1", name: "민지" }, { uid: "C2", name: "민지" }]);
  eq("보낼 계정은 최근에 편지를 보내 온 계정", pick[0].uid, "C2");
  eq("합친 방 이름은 진짜 이름(기본 이름보다 우선)", bt([], [{ id: "r3", fromUid: "D1", fromName: "석영", sentAt: 1 }], [{ uid: "D1", name: "새 친구" }])[0].name, "석영");
  const { uidTag, isUnnamed } = await import("../core/threads");
  const unn = bt([], [], [{ uid: "B1", name: "새 친구" }, { uid: "B2", name: "새 친구" }]);
  eq("이름 없는 친구는 '새 친구' 대신 번호로", unn.every((t) => t.name.startsWith("이름 없는 친구 ")), true);
  eq("이름 없는 두 친구의 이름이 서로 다름", unn[0].name !== unn[1].name, true);
  eq("표는 4글자", uidTag("abc").length, 4);
  eq("같은 계정은 늘 같은 표", uidTag("kakao:123"), uidTag("kakao:123"));
  let clash = 0; const seenT = new Set<string>(); for (let i = 0; i < 300; i++) { const t = uidTag(`u${i}`); if (seenT.has(t)) clash++; seenT.add(t); }
  eq("300명 중 표 겹침이 거의 없음", clash <= 1, true);
  eq("기본 이름은 이름 없음으로 봄", isUnnamed("새 친구") && isUnnamed("이름 없는 친구 2") && !isUnnamed("석영"), true);
  eq("이름 없는 친구 번호는 늘 같음", JSON.stringify(unn.map((t) => t.name).sort()), JSON.stringify(["이름 없는 친구 1", "이름 없는 친구 2"]));
  const { journeyOf, lapsText, MILESTONES } = await import("../core/journey");
  eq("0km는 첫 목적지 0%", journeyOf(0).pct, 0);
  eq("0km 다음 목적지는 한반도", journeyOf(0).next!.id, "korea");
  eq("1,000km는 아직 한반도 못 감", journeyOf(1000).reached.length, 0);
  eq("2,000km는 한반도 끝에서 끝 달성", journeyOf(2000).reached.map((m) => m.id).join(), "korea");
  eq("지구 한 바퀴 달성", journeyOf(40075).reached.some((m) => m.id === "earth"), true);
  eq("달 다음은 화성", journeyOf(400000).next!.id, "mars");
  eq("모두 넘으면 다음 없음", journeyOf(2e8).next, null);
  eq("모두 넘으면 100%", journeyOf(2e8).pct, 100);
  eq("이정표는 거리 순서", MILESTONES.every((m, i) => i === 0 || m.km > MILESTONES[i - 1].km), true);
  eq("지구 0.5바퀴", lapsText(20037.5), "0.5바퀴");
  eq("지구 1.5바퀴", lapsText(60112), "1.5바퀴");
  eq("0바퀴", lapsText(0), "0바퀴");
}


// GitHub 자동 작업 신분증(OIDC) 확인: 우리 저장소 main만 통과
{
  const { generateKeyPairSync, createSign: cs } = await import("node:crypto");
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const now = 1_800_000_000;
  const mk = (over: Record<string, unknown> = {}, kid = "k1") => {
    const h = Buffer.from(JSON.stringify({ alg: "RS256", kid })).toString("base64url");
    const b = Buffer.from(JSON.stringify({ iss: "https://token.actions.githubusercontent.com", aud: "bird-letter-rules", repository: "kianupark1/Bird-Letter", ref: "refs/heads/main", exp: now + 300, nbf: now - 10, ...over })).toString("base64url");
    return `${h}.${b}.${cs("RSA-SHA256").update(`${h}.${b}`).sign(privateKey).toString("base64url")}`;
  };
  const key = (kid: string) => (kid === "k1" ? publicKey : undefined);
  eq("OIDC: 우리 저장소 main 통과", verifyGithubOidc(mk(), key, now), true);
  eq("OIDC: 다른 저장소 거부", verifyGithubOidc(mk({ repository: "evil/Bird-Letter" }), key, now), false);
  eq("OIDC: 다른 브랜치 거부", verifyGithubOidc(mk({ ref: "refs/heads/claude/x" }), key, now), false);
  eq("OIDC: 다른 대상 거부", verifyGithubOidc(mk({ aud: "other" }), key, now), false);
  eq("OIDC: 다른 발급처 거부", verifyGithubOidc(mk({ iss: "https://evil.example" }), key, now), false);
  eq("OIDC: 만료 거부", verifyGithubOidc(mk({ exp: now - 1 }), key, now), false);
  eq("OIDC: 모르는 열쇠 거부", verifyGithubOidc(mk({}, "zz"), key, now), false);
  const [h, b, sg] = mk().split(".");
  const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(b, "base64url").toString()), repository: "evil/x" })).toString("base64url");
  eq("OIDC: 내용 바꾼 위조 거부", verifyGithubOidc(`${h}.${forged}.${sg}`, key, now), false);
  eq("OIDC: 엉터리 글자 거부", verifyGithubOidc("abc", key, now), false);
}


// 같은 사람 찾기: 이름 없는 계정에 내가 "석영이"라고 적어 보낸 적이 있으면 "석영" 친구와 한 사람
{
  const { buildThreads: bt, nameKey: nk, visibleThreads: vt } = await import("../core/threads.ts");
  eq("이름 비교: 석영이=석영", nk("석영이"), nk("석영"));
  eq("이름 비교: 지민님=지민", nk("지민님"), "지민");
  eq("이름 비교: 두 글자는 그대로(민이)", nk("민이"), "민이");
  const fr = [{ uid: "kakao:1", name: "석영" }, { uid: "anonA", name: "" }, { uid: "anonB", name: "" }];
  const sent = [
    { id: "s1", to: "석영이", toUid: "anonA", sentAt: 100 },
    { id: "s2", to: "이름 없는 친구 2", toUid: "anonB", sentAt: 200 },
    { id: "s3", to: "석영이", sentAt: 300 },
  ];
  const th = bt(sent, [], fr, {});
  const sy = th.find((x) => x.uids?.includes("kakao:1"))!;
  eq("이름 단서로 합침: 석영 방에 anonA 포함", sy.uids?.includes("anonA"), true);
  eq("이름만 적은 '석영이' 편지도 석영 방으로", sy.entries.some((e) => e.item.id === "s3"), true);
  eq("단서 없는 anonB는 따로(이름 없는 친구)", th.some((x) => x.uids?.includes("anonB") && x.name.startsWith("이름 없는 친구")), true);
  eq("석영 방 이름은 진짜 이름", sy.name, "석영");
  const vis = vt([{ key: "a", lastAt: 100 }, { key: "b", lastAt: 300 }], { a: "150", b: "150" });
  eq("나간 방은 숨김, 그 뒤 새 편지가 오면 다시 보임", vis.map((x) => x.key).join(), "b");
  const pp = (dirs: string[]) => ({ key: "p", lastAt: 100, entries: dirs.map((d) => ({ dir: d, item: { penpal: true } })) });
  eq("주고받은 펜팔은 넘기기를 눌렀어도 보임", vt([pp(["sent", "received"])], { p: "150" }).length, 1);
  eq("펜팔 방은 넘기기·나가기로 숨겨도 다시 보여요(2026-11-17)", vt([pp(["received"])], { p: "150" }).length, 1);
}


// 펜팔: 이름·연락처 가리기·상대 고르기
{
  const { pickPenpalFallback: pickFb, penpalName: pn, maskContacts: mk, pickPenpal: pick, cityOf: co, cityLabel: cl } = await import("../core/penpal.ts");
  eq("펜팔 이름", pn("부산", "crane"), "부산 사는 두루미");
  {
    const pool = [{ uid: "fr", region: "seoul", tags: [] }, { uid: "bad", region: "busan", tags: [] }];
    eq("새 사람이 없으면 이미 주고받은 친구에게도 감", pickFb(pool, "me", new Set(["fr", "bad"]), new Set(["bad"]), [])?.uid, "fr");
    eq("차단·넘긴 사람은 끝까지 빼요", pickFb(pool, "me", new Set(), new Set(["fr", "bad"]), []), null);
    { const p3 = [{ uid: "a", region: "seoul", tags: [] }, { uid: "b", region: "seoul", tags: [] }, { uid: "c", region: "seoul", tags: [] }];
      const last = new Map([["a", 300], ["b", 100], ["c", 200]]);
      eq("아는 사람만 있으면 가장 오래전에 보낸 사람에게", pickFb(p3, "me", new Set(["a", "b", "c"]), new Set(), [], () => 0, last)?.uid, "b");
      eq("안 보낸 사람이 있으면 그 사람 먼저", pickFb(p3, "me", new Set(["a", "b", "c"]), new Set(), [], () => 0, new Map([["a", 1], ["b", 2]]))?.uid, "c"); }
    { const N = 100 * 86_400_000, pa = [{ uid: "old", tags: [], region: "seoul", at: N - 30 * 86_400_000 }, { uid: "new", tags: [], region: "seoul", at: N - 86_400_000 }];
      eq("최근 7일 안에 온 사람에게 먼저", pickFb(pa, "me", new Set(), new Set(), [], () => 0, new Map(), N)?.uid, "new");
      eq("최근 사람을 넘겼으면 오래된 사람에게라도", pickFb(pa, "me", new Set(), new Set(["new"]), [], () => 0, new Map(), N)?.uid, "old"); }
  }
  eq("서울의 구는 서울로", co("gangnam"), "seoul");
  eq("도시는 그대로", co("suwon"), "suwon");
  eq("도시 이름", cl("seoul") + "," + cl("busan"), "서울,부산");
  const m1 = mk("제 번호는 010-1234-5678 이에요");
  eq("전화번호 가림", m1.text.includes("5678"), false); eq("가린 개수", m1.masked, 1);
  eq("붙여 쓴 번호도", mk("01012345678로 연락").text.includes("1234"), false);
  eq("이메일", mk("메일 abc@naver.com").text.includes("naver"), false);
  eq("링크", mk("https://instagram.com/xx 봐").text.includes("instagram"), false);
  eq("@아이디", mk("인스타 @bird_letter 팔로우").text.includes("bird_letter"), false);
  eq("카톡 아이디", mk("카톡 아이디: sky123").text.includes("sky123"), false);
  eq("평범한 글은 그대로", mk("오늘 날씨가 좋아서 2시에 산책했어요").text, "오늘 날씨가 좋아서 2시에 산책했어요");
  eq("평범한 글은 가린 것 없음", mk("책을 3권 읽었어요").masked, 0);
  const pool = [{ uid: "me", tags: ["book"], region: "서울" }, { uid: "a", tags: ["music"], region: "부산" }, { uid: "b", tags: ["book"], region: "대구" }, { uid: "c", tags: [], region: "제주" }];
  eq("관심사 겹치는 사람 우선", pick(pool, "me", new Set(), ["book"], () => 0)?.uid, "b");
  eq("나·넘긴 사람 제외", pick(pool, "me", new Set(["b"]), ["book"], () => 0)?.uid, "a");
  const { penpalRoute: pr } = await import("../core/penpal.ts");
  eq("펜팔 노선: 서울→부산", pr("seoul", "busan"), "seoul-busan");
  eq("펜팔 노선: 같은 도시면 다른 지역", pr("seoul", "seoul").split("-")[0] !== pr("seoul", "seoul").split("-")[1], true);
  eq("아무도 없으면 null", pick([{ uid: "me", tags: [], region: "서울" }], "me", new Set(), [], () => 0), null);
}


// 같은 이름 방 마지막 합치기: 친구 목록에 없는 계정(예: 끊은 계정)이라도 이름이 같으면 한 줄
{
  const { buildThreads: bt } = await import("../core/threads.ts");
  const th = bt([
    { id: "x1", to: "창재", toUid: "old1", sentAt: 100 },
    { id: "x2", to: "창재", toUid: "kakao:9", sentAt: 200 },
    { id: "x3", to: "창재", sentAt: 300 },
  ], [], [{ uid: "kakao:9", name: "창재" }], {});
  eq("같은 이름 창재는 한 줄", th.filter((x) => x.name === "창재").length, 1);
  eq("편지 3통 모두 한 방", th.find((x) => x.name === "창재")!.entries.length, 3);
  eq("대표는 친구 계정", th.find((x) => x.name === "창재")!.key, "u:kakao:9");
}


// 보낼 계정은 지금 친구인 계정(예전 계정에 더 최근에 보냈어도)
{
  const { buildThreads: bt } = await import("../core/threads.ts");
  const th = bt([
    { id: "y1", to: "석영이", toUid: "kakao:5", sentAt: 100 },
    { id: "y2", to: "석영이", toUid: "anonOld", sentAt: 900 },
  ], [], [{ uid: "kakao:5", name: "석영" }], {});
  const one = th.filter((x) => x.entries.length);
  eq("석영 한 줄", one.length, 1);
  eq("보낼 계정은 친구 계정", one[0].uid, "kakao:5");
}


// 쉬어 가며 날기: SLOW_SINCE 뒤 편지는 3배·최소 1시간, 그 전 편지는 그대로
{
  const { totalMinutes: tm, SLOW_SINCE: S, speedFactor: sf, rollMishap: rm } = await import("../core/flight.ts");
  const id = "slowtest01", t = S + 1000, f = sf(id, "pigeon", t), mi = rm(id, "pigeon", t);
  near("새 편지는 3배", tm(id, "pigeon", 325, t), ((325 / (65 * f)) * 60 * 3) * (1 + (mi ? mi.delayFrac : 0)), 0.001);
  eq("가까운 곳도 최소 1시간(새 성격 전)", tm("near01", "hawk", 4, t) >= 60, true);
  const { TIER_SINCE: T } = await import("../core/flight.ts");
  const nm = tm("near01", "hawk", 4, T + 1000);
  eq("새 성격 뒤: 가까운 매는 10분쯤(사고 없을 때)", nm >= 10 && nm < 20, true);
  eq("새 성격 뒤: 가까운 까치는 하루 이상", tm("near02", "magpie", 4, T + 1000) >= 1440, true);
  const old = S - 86400e3, f0 = sf(id, "pigeon", old), m0 = rm(id, "pigeon", old);
  near("예전 편지는 그대로", tm(id, "pigeon", 325, old), ((325 / (65 * f0)) * 60) * (1 + (m0 ? m0.delayFrac : 0)), 0.001);
}

// 새가 보내는 엽서: 편지 ID로 정해지고, 명소에서만, 먼 곳은 2장
{
  const { postcardsFor, collectPostcards } = await import("../core/postcards.ts");
  const a = postcardsFor("pc1", "seoul-busan");
  eq("엽서는 같은 편지면 늘 같음", JSON.stringify(a), JSON.stringify(postcardsFor("pc1", "seoul-busan")));
  eq("먼 곳(325km)은 엽서 2장", a.length, 2);
  const r = getRoute("seoul-busan");
  eq("엽서는 출발·도착이 아닌 명소에서", a.every((c) => c.place !== r.points[0].name && c.place !== r.points[r.points.length - 1].name && c.f > 0 && c.f < 1), true);
  eq("엽서 문구에 명소 이름", a.every((c) => c.text.includes(c.place) && !c.text.includes("{")), true);
  eq("진행률 순서", a[0].f <= a[1].f, true);
  eq("지나기 전에는 도감에 없음", collectPostcards([{ id: "pc1", routeId: "seoul-busan", p: 0 }]).size, 0);
  eq("도착하면 엽서 2장 모임", collectPostcards([{ id: "pc1", routeId: "seoul-busan", p: 1, birdId: "crane" }]).size, 2);
  let diff = 0; for (let i = 0; i < 20; i++) if (postcardsFor(`x${i}`, "seoul-busan")[0].text !== postcardsFor(`x${i + 1}`, "seoul-busan")[0].text) diff++;
  eq("편지마다 엽서가 달라짐", diff > 3, true);
}

// 받는 사람 이름 찾기: 한 글자·치는 중간·초성
{
  const { matchName, suggestNames, choseong } = await import("../core/nameSearch.ts");
  eq("초성 뽑기", choseong("어머니"), "ㅇㅁㄴ");
  eq("'어'만 쳐도 어머니", matchName("어머니", "어") > 0, true);
  eq("치는 중 '엄'도 어머니", matchName("어머니", "엄") > 0, true);
  eq("'엄'은 엄마도", matchName("엄마", "엄"), 1);
  eq("초성 ㅇㅁㄴ", matchName("어머니", "ㅇㅁㄴ"), 3);
  eq("안 맞으면 -1", matchName("석영이", "어"), -1);
  const list = [{ name: "아버지" }, { name: "어머니" }, { name: "어진" }, { name: "석영이" }, { name: "어머니" }];
  eq("가까운 것만·짧은 순서·같은 이름 한 번", suggestNames(list, "어").map((x) => x.name).join(","), "어진,어머니");
  eq("빈칸이면 없음", suggestNames(list, "").length, 0);
}

// 아이디 기반 한 사람: 링크로 받은 임시 계정(anonX)은 나중에 로그인한 계정의 prev로 같은 사람
{
  const { buildThreads: bt } = await import("../core/threads.ts");
  const sent = [
    { id: "a1", to: "엄마", sentAt: 100 },                       // 아직 링크를 안 연 편지(이름만)
    { id: "a2", to: "엄마", toUid: "anonX", sentAt: 200 },        // 링크를 열어 임시 계정이 받은 편지
    { id: "a3", to: "김순자", toUid: "kakao:9", sentAt: 300 },    // 로그인한 뒤 친구로 보낸 편지
  ];
  const fr = [{ uid: "kakao:9", name: "김순자", prev: ["anonX"] }];
  const th = bt(sent, [], fr, {});
  const mom = th.find((x) => x.uids?.includes("kakao:9"))!;
  eq("prev 계정은 같은 사람: 임시 계정 편지가 친구 방에", mom.entries.some((e) => e.item.id === "a2"), true);
  eq("prev 계정으로 따로 방이 생기지 않음", th.filter((x) => x.uids?.includes("anonX")).length, 1);
  eq("보낼 계정은 로그인한 친구 계정", mom.uid, "kakao:9");
  eq("아직 안 연 '엄마' 이름 편지도 같은 사람 방에", mom.entries.some((e) => e.item.id === "a1"), true);
  eq("엄마는 한 줄만", th.length, 1);
  const th2 = bt(sent, [], [], {});
  eq("친구로 잇기 전: '엄마' 이름 방과 임시 계정 방은 한 줄", th2.filter((x) => x.name === "엄마").length, 1);
}

{
  // 도착 시각 글자: 오늘이 아니면 내일·어제·날짜를 붙여요(하루 넘게 걸리는 까치가 "오후 8시"로만 보이던 문제)
  const base = new Date(2026, 9, 19, 10, 0).getTime(), at = (d: number, h: number, m = 0) => new Date(2026, 9, 19 + d, h, m).getTime();
  eq("도착 시각: 오늘은 시각만", whenText(at(0, 20, 1), base), "오후 8시 1분");
  eq("도착 시각: 내일", whenText(at(1, 4), base), "내일 오전 4시");
  eq("도착 시각: 어제", whenText(at(-1, 15, 30), base), "어제 오후 3시 30분");
  eq("도착 시각: 모레부터는 날짜", whenText(at(2, 20, 1), base), "10월 21일 오후 8:01");
}


import { countUsers, providerOf, kstMidnight, readCount, lettersCountQuery, isAdmin, adminFromEnv, dailyText } from "../core/adminStats.ts";
{
  // 운영자 숫자판: 익명은 가입자에서 빼고, 카카오(kakao:)·구글·애플을 나눠 세요
  const now = Date.UTC(2026, 9, 19, 12, 0); // 한국 21시
  const d = 86_400_000;
  const users = [
    { localId: "kakao:1", createdAt: String(now - 3600_000), lastRefreshAt: new Date(now - 600_000).toISOString() },
    { localId: "g1", createdAt: String(now - 3 * d), lastLoginAt: String(now - 3 * d), providerUserInfo: [{ providerId: "google.com" }] },
    { localId: "a1", createdAt: String(now - 10 * d), lastLoginAt: String(now - 2 * d), providerUserInfo: [{ providerId: "apple.com" }] },
    { localId: "anon1", createdAt: String(now) },
  ];
  const c = countUsers(users, now);
  eq("숫자판: 가입자(익명 제외)", c.members, 3);
  eq("숫자판: 익명", c.anonymous, 1);
  eq("숫자판: 카카오·구글·애플", [c.byProvider.kakao, c.byProvider.google, c.byProvider.apple].join(), "1,1,1");
  eq("숫자판: 오늘 가입(한국 날짜)", c.newToday, 1);
  eq("숫자판: 7일 가입", c.new7d, 2);
  eq("숫자판: 24시간·7일 들어온 사람", [c.active1d, c.active7d].join(), "1,3");
  eq("숫자판: 제공업체", providerOf({ localId: "x", email: "a@b.c" }), "other");
  eq("숫자판: 한국 자정", new Date(kstMidnight(now)).toISOString(), "2026-10-18T15:00:00.000Z");
  eq("숫자판: 개수 읽기", readCount([{ result: { aggregateFields: { n: { integerValue: "42" } } } }]), 42);
  eq("숫자판: 빈 응답은 0", readCount({}), 0);
  eq("숫자판: 기간 조건", (lettersCountQuery(0).structuredAggregationQuery.structuredQuery as { where?: unknown }).where !== undefined, true);
  eq("숫자판: 운영자 아님", isAdmin("someone"), false);
  eq("숫자판: 환경 변수 운영자", isAdmin("u9", adminFromEnv(" u8 , u9 ")), true);
}

import { storeFor, playUrl, playIntentUrl } from "../core/storeLinks.ts";
{
  const and = "Mozilla/5.0 (Linux; Android 14) Chrome/120", ios = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)";
  eq("스토어: 출시 전엔 버튼 없음", storeFor(and, { android: false, iosUrl: "" }), null);
  eq("스토어: 안드로이드 → 플레이", storeFor(and, { android: true, iosUrl: "" })?.url, playIntentUrl());
  eq("스토어: 플레이 주소에 앱 ID·초대 표시", playUrl().includes("id=com.saepyeonji.app") && playUrl().includes("utm_source%3Dinvite"), true);
  eq("스토어: 아이폰은 주소가 있을 때만", [storeFor(ios, { android: true, iosUrl: "" }), storeFor(ios, { android: false, iosUrl: "https://apps.apple.com/x" })?.url].join("|"), "|https://apps.apple.com/x");
  eq("스토어: 앱 안에서는 없음", storeFor(and + " SaePyeonjiApp/fcm", { android: true, iosUrl: "" }), null);
  eq("스토어: 컴퓨터는 없음", storeFor("Mozilla/5.0 (Windows NT 10.0)", { android: true, iosUrl: "x" }), null);
  const sm = "Mozilla/5.0 (Linux; Android 14; SM-S918N) Chrome/120";
  eq("스토어: 플레이 전 삼성 폰 → 갤럭시 스토어", storeFor(sm, { android: false, galaxy: true, iosUrl: "" })?.url, "https://galaxystore.samsung.com/detail/com.saepyeonji.app");
  eq("스토어: 플레이 전 다른 안드로이드는 없음", storeFor(and, { android: false, galaxy: true, iosUrl: "" }), null);
  eq("스토어: 플레이가 나오면 삼성 폰도 플레이", storeFor(sm, { android: true, galaxy: true, iosUrl: "" })?.url, playIntentUrl());
}

import { PENPAL_CITIES, poolIn } from "../core/penpal.ts";
{
  eq("펜팔 도시: 서울은 하나로(구 없음)", PENPAL_CITIES.filter((c) => c === "seoul").length === 1 && !PENPAL_CITIES.some((c) => c.startsWith("seoul-") || c.endsWith("-gu")), true);
  eq("펜팔 도시: 부산·제주 포함", PENPAL_CITIES.includes("busan") && PENPAL_CITIES.includes("jeju"), true);
  const pool = [{ uid: "a", region: "busan" }, { uid: "b", region: "jeju" }];
  eq("펜팔 어디로: 고른 도시만", poolIn(pool, "jeju").map((p) => p.uid).join(), "b");
  eq("펜팔 어디로: 어디든이면 모두", poolIn(pool, null).length, 2);
}

import { cleanIntro } from "../core/penpal.ts";
{
  eq("한 줄 소개: 줄바꿈·공백 정리", cleanIntro("  고양이랑\n  살아요 "), "고양이랑 살아요");
  eq("한 줄 소개: 100자까지", cleanIntro("가".repeat(150)).length, 100);
  eq("한 줄 소개: 전화번호 가림", cleanIntro("연락 010-1234-5678 주세요").includes("1234"), false);
}

import { shareText, shareHere, shareProjector } from "../core/shareCard.ts";
{
  const r = getRoute("seoul-busan");
  const base = { route: r, birdName: "두루미", p: 0.45, done: false, leftMin: 975, totalMin: 1740 };
  const fly = shareText({ ...base, mine: true, name: "엄마" });
  eq("공유 사진: 보낸 편지 알약", fly.pill, "엄마에게 가는 편지 💌");
  eq("공유 사진: 지나는 곳 강조", fly.title[0] === "지금 " && fly.title[2].endsWith("지나는 중 🕊️"), true);
  eq("공유 사진: 남은 시간", fly.foot, "도착까지 16시간 15분");
  eq("공유 사진: 노선·거리·새", fly.sub, "서울 중구 → 부산 325km · 두루미");
  eq("공유 사진: 받은 편지", shareText({ ...base, mine: false, name: "엄마" }).pill, "엄마에게서 오는 편지 💌");
  eq("공유 사진: 이름 끄면 이름 없음", shareText({ ...base, mine: true }).pill.includes("엄마"), false);
  const done = shareText({ ...base, mine: true, name: "엄마", done: true, p: 1 });
  eq("공유 사진: 도착", done.pill + "|" + done.title.join(""), "엄마에게 편지가 도착했어요 💌|325km를 날아왔어요");
  eq("공유 사진: 도착은 걸린 시간", done.sub, "두루미 · 1일 5시간 걸렸어요");
  eq("공유 사진: 길 잃음", shareText({ ...base, mine: true, stalled: "lost" }).title[2].includes("길을 찾는 중"), true);
  eq("공유 사진: 막 출발", shareHere(r, 0.02).at, "start");
  eq("공유 사진: 도착 직전", shareHere(r, 0.97).at, "end");
  const P = shareProjector(r.from, r.to);
  const [ax, ay] = P(r.from.lng, r.from.lat), [bx, by] = P(r.to.lng, r.to.lat);
  eq("공유 사진: 출발·도착이 카드 위 지도 칸 안", [ax, bx].every((x) => x >= 100 && x <= 980) && [ay, by].every((y) => y >= 300 && y <= 1260), true);
  const near = getRoute("seoul-gangnam");
  const Q = shareProjector(near.from, near.to);
  eq("공유 사진: 가까운 노선도 너무 크게 확대하지 않음", Math.abs(Q(near.from.lng, near.from.lat)[1] - Q(near.to.lng, near.to.lat)[1]) < 300, true);
}

{
  const { toE164, maskPhone } = await import("../core/phone.ts");
  eq("휴대폰: 010-1234-5678 → +821012345678", toE164("010-1234-5678"), "+821012345678");
  eq("휴대폰: 띄어쓰기·+82도 받음", toE164("+82 10 1234 5678"), "+821012345678");
  eq("휴대폰: 82로 시작해도", toE164("82-10-1234-5678"), "+821012345678");
  eq("휴대폰: 집 전화는 아님", toE164("02-123-4567"), null);
  eq("휴대폰: 너무 짧으면 아님", toE164("010-123"), null);
  eq("휴대폰: 화면엔 가운데 가림", maskPhone("+821012345678"), "010-12**-5678");
}

{
  const { previewText, PREVIEW_DEFAULT } = await import("../core/letterPreview.ts");
  const now = Date.UTC(2026, 9, 26);
  const t = previewText({ fromName: "성하", birdId: "crane", routeId: "seoul-busan" }, now);
  eq("미리보기: 보낸 사람 이름이 제목에", t.title, "💌 성하님이 편지를 보냈어요");
  eq("미리보기: 궁금증·새·노선이 설명에", t.description.startsWith("무슨 내용일까요?") && t.description.includes("두루미가 ") && t.description.includes("km를"), true);
  eq("미리보기: 예약 편지(출발 전)는 기본 문구", previewText({ fromName: "성하", departAt: now + 1000 }, now), PREVIEW_DEFAULT);
  eq("미리보기: 펜팔은 기본 문구(진짜 이름 아님)", previewText({ fromName: "서울 사는 까치", penpal: true }, now), PREVIEW_DEFAULT);
  eq("미리보기: 못 읽으면 기본 문구", previewText(null, now), PREVIEW_DEFAULT);
  eq("미리보기: 이름이 비면 기본 문구", previewText({ fromName: " " }, now), PREVIEW_DEFAULT);
}

import { fillText, storeLines, upgraded, slotOf, autoSlot, soonify, storyfy, targetsOf, igHostFor, igJpg, xText as xPost, ytMeta, SLOGAN as POST_SLOGAN, withSlogan, pollParams } from "./auto-post.mjs";
import { SLOGAN } from "../promo/store.mts";
{
  const ios = { ios: "https://apps.apple.com/kr/app/id1", android: null };
  const p = { text: "새 편지가 날아올랐어요!\n\n{{받기}}\n\n#새편지", to: ["threads"] };
  const th = ((q) => q.text + "\n" + (q.reply ?? ""))(fillText(p, "threads", ios));
  eq("홍보 글: 아이폰 먼저면 앱스토어 바로 가기 주소", th.includes("🍎 아이폰 앱 👉 https://apps.apple.com/kr/app/id1"), true);
  eq("홍보 글: 맨 위는 설치 없이 바로 써 보기(안드로이드도)", th.includes("✉️ 설치 없이 바로 써 보기 👉 https://bird-letter.vercel.app/welcome") && !th.includes("play.google"), true);
  eq("홍보 글: 인스타도 바로 가기 주소 + 프로필 링크 안내", fillText(p, "instagram", ios).text.includes("https://apps.apple.com/kr/app/id1") && fillText(p, "instagram", ios).text.includes("링크는 프로필에"), true);
  eq("홍보 글: 스레드·X에도 '링크는 프로필에'", ["threads", "x"].every((t) => ((q) => q.text + (q.reply ?? ""))(fillText(p, t, ios)).includes("링크는 프로필에")), true);
  eq("X 줄여도 '링크는 프로필에' 남음", xPost({ text: fillText(p, "x", ios).text }).includes("링크는 프로필에"), true);
  eq("홍보 글: X도 바로 가기 주소", xPost(fillText(p, "x", ios)).includes("https://apps.apple.com/kr/app/id1"), true);
  const longP = { text: "가".repeat(200) + "\n\n{{받기}}\n\n#새편지", to: ["x"] };
  const lx = xPost(fillText(longP, "x", ios));
  eq("X: 줄여도 바로 가기 주소·슬로건은 남음", lx.includes("https://apps.apple.com/kr/app/id1") && lx.includes(SLOGAN), true);
  let threw = false; try { storeLines({}, "threads"); } catch { threw = true; }
  eq("X 받기 안내: 바로 가기 주소", storeLines({ ios: "https://a", android: null }, "x"), "✉️ 설치 없이 바로 써 보기 👉 https://bird-letter.vercel.app/welcome\n🍎 아이폰 앱 👉 https://a\n🔗 링크는 프로필에도 있어요 (@saepyeonji)");
  eq("받기 안내: 갤럭시 스토어·플레이는 곧", storeLines({ ios: "https://a", android: null, galaxy: "https://g" }, "x"), "✉️ 설치 없이 바로 써 보기 👉 https://bird-letter.vercel.app/welcome\n🍎 아이폰 앱 👉 https://a\n👉 갤럭시 스토어 바로 가기 https://g\n구글 플레이는 곧 출시돼요\n🔗 링크는 프로필에도 있어요 (@saepyeonji)");
  eq("홍보 글: 스토어 주소가 없으면 올리지 않음", threw, true);
  const both = ((q) => q.text + (q.reply ?? ""))(fillText(p, "threads", { ios: "https://a", android: "https://g" }));
  eq("슬로건: 그림·영상과 글이 같은 글자", POST_SLOGAN, SLOGAN);
  eq("슬로건: 모든 글에 들어감(해시태그 위)", th.includes(`${SLOGAN}\n\n#새편지`), true);
  eq("슬로건: 인스타에도", fillText(p, "instagram", ios).text.includes(SLOGAN), true);
  eq("슬로건: 받기 자리가 없는 글에도", fillText({ text: "안녕", to: ["threads"] }, "threads", ios).text, `안녕\n\n${SLOGAN}`);
  eq("슬로건: 두 번 넣지 않음", withSlogan(`a\n\n${SLOGAN}`), `a\n\n${SLOGAN}`);
  eq("슬로건: X에도(길어서 줄여도 남음)", xPost(fillText({ text: "가".repeat(60) + "\n" + "나".repeat(60) + "\n" + "다".repeat(60) + "\n\n#새편지", to: ["x"] }, "x", ios)).includes(SLOGAN), true);
  eq("슬로건: 한 줄이 아주 길어도 온전히 남음", xPost(fillText({ text: "가".repeat(300), to: ["x"] }, "x", ios)).endsWith(SLOGAN), true);
  { const sch = JSON.parse(readFileSync(new URL("../promo/schedule.json", import.meta.url), "utf8")); const miss = sch.posts.filter((q: any) => q.image && !existsSync(new URL(`../promo/cards/${igJpg(q.image)}`, import.meta.url))).map((q: any) => q.image);
    eq("인스타용 JPG: 일정표 그림마다 있음", miss.join(","), "");
    eq("일정표: 넘겨 보는 글 카드(JPG 포함)가 다 있음", sch.posts.flatMap((q: any) => q.carousel ?? []).filter((f: string) => /\.mp4$/i.test(f) ? !existsSync(new URL(`../promo/${f}`, import.meta.url)) : (!existsSync(new URL(`../promo/cards/${f}`, import.meta.url)) || !existsSync(new URL(`../promo/cards/${igJpg(f)}`, import.meta.url)))).length, 0); // 영상 칸(첫 장 영상)은 promo/ 아래 mp4
    eq("일정표: 글만 있는 글 없음(스레드만 가는 투표·댓글 글은 빼고, 2026-12-09 챌린지)", sch.posts.filter((q: any) => !q.image && !q.video && !q.carousel?.length && !(q.to?.length && q.to.every((c: string) => c === "threads"))).length, 0); }
  eq("홍보 글: 둘 다 나오면 둘 다", both.includes("https://a") && both.includes("https://g") && !both.includes("곧"), true);
}

{
  const v = { text: "a", to: ["threads"], video: "video/saepyeonji-15s.mp4" };
  eq("업그레이드 영상: v2가 없으면 그대로", upgraded(v, () => false).video, "video/saepyeonji-15s.mp4");
  const u = upgraded(v, (r) => r === "video/v2/saepyeonji-15s.mp4");
  eq("업그레이드 영상: v2가 있으면 새 영상", u.video, "video/v2/saepyeonji-15s.mp4");
  eq("업그레이드 영상: v2 표지가 없으면 예전 표지", u.cover, "video/saepyeonji-15s-cover.png");
  eq("업그레이드 영상: v2 표지가 있으면 새 표지", upgraded(v, () => true).cover, "video/v2/saepyeonji-15s-cover.png");
  eq("하루 두 번: slot 없는 글은 낮", slotOf({ text: "a", to: ["x"] }), "noon");
  eq("하루 두 번: evening 글은 저녁", slotOf({ text: "a", to: ["x"], slot: "evening" }), "evening");
  eq("하루 세 번: night 글은 밤", slotOf({ text: "a", to: ["x"], slot: "night" }), "night");
  eq("밤 10시 지나면 밤 글", autoSlot(2205, new Set(["noon", "evening"])), "night");
  eq("밤 10시 전엔 밤 글 안 올림", autoSlot(2159, new Set(["noon", "evening"])), null);
  eq("저녁 글이 늦게 돌아도 밤엔 밤 글 먼저", autoSlot(2240, new Set(["noon"])), "night");
  eq("밤 글 뒤에도 빠진 저녁 글은 올림", autoSlot(2330, new Set(["noon", "night"])), "evening");
  eq("저녁 5시 30분 지나면 저녁 글", autoSlot(1731, new Set(["noon"])), "evening");
  eq("저녁 5시 30분 전엔 저녁 글 안 올림", autoSlot(1729, new Set(["noon"])), null);
  eq("아침 8시 30분 전엔 안 올림", autoSlot(829, new Set()), null);
  eq("빠진 아침 글도 저녁 글 뒤에 올림", autoSlot(1800, new Set(["evening"])), "noon");
  eq("새벽엔 아무것도 안 올림", autoSlot(130, new Set()), null);
  eq("스레드 낮 대화 글은 12시 30분 뒤(그날 글이 있을 때만)", autoSlot(1231, new Set(["noon"]), new Set(["noon", "talk1"])), "talk1");
  eq("스레드 대화 글이 없는 날은 그대로", autoSlot(1231, new Set(["noon"])), null);
  eq("스레드 밤 대화 글은 8시 30분 뒤, 저녁 글 다음", autoSlot(2031, new Set(["noon", "talk1"]), new Set(["talk2"])), "evening");
  eq("저녁 글 뒤 스레드 밤 대화 글", autoSlot(2031, new Set(["noon", "evening", "talk1"]), new Set(["talk2"])), "talk2");
  eq("스레드 대화 글 slot", slotOf({ slot: "talk2" }), "talk2");
  eq("스레드 오후 글은 3시 30분 뒤", autoSlot(1531, new Set(["noon", "talk1"]), new Set(["talk3"])), "talk3");
  { const st = { ios: "https://apps.apple.com/kr/app/id1" }; const q = fillText({ text: "안녕\n\n{{받기}}\n\n#새편지" }, "threads", st);
    eq("스레드 본문에 앱스토어 링크", q.text.includes("apps.apple.com"), true); eq("스레드 본문에 안드로이드 링크", q.text.includes("bird-letter.vercel.app"), true); eq("스레드 링크는 첫 문단 바로 아래", q.text.split("\n\n")[1].startsWith("✉️ 설치 없이 바로 써 보기"), true);
    eq("스레드 본문에도 슬로건", q.text.includes(POST_SLOGAN), true);
    eq("인스타는 본문에 링크 그대로", fillText({ text: "안녕\n{{받기}}" }, "instagram", st).text.includes("apps.apple.com"), true);
    eq("투표 보기 2개", JSON.parse(pollParams(["가", "나"]).poll_attachment).option_b, "나"); eq("투표 1개면 없음", pollParams(["가"]).poll_attachment, undefined); }
  const has = (rel: string) => ["cards/soon/a.png", "cards/soon/car-01.png", "video/soon/v.mp4", "video/soon/v-cover.png"].includes(rel);
  eq("안드로이드 전: 그림은 곧 출시 사본", soonify({ text: "t", to: ["x"], image: "a.png" }, null, has).image, "soon/a.png");
  eq("안드로이드 전: 넘겨 보는 글은 첫 장만", soonify({ text: "t", to: ["x"], image: "car-01.png", carousel: ["car-01.png", "car-02.png"] }, null, has).carousel.join(), "soon/car-01.png,car-02.png");
  eq("안드로이드 전: 영상도 사본·표지", JSON.stringify(soonify({ text: "t", to: ["x"], video: "video/v2/v.mp4", cover: "video/v2/v-cover.png" }, null, has)), JSON.stringify({ text: "t", to: ["x"], video: "video/soon/v.mp4", cover: "video/soon/v-cover.png" }));
  eq("영상 글도 여러 장(4:5 영상+설명 3장)", storyfy({ text: "t", to: ["x"], video: "video/soon/v.mp4" }, (r) => r === "video/card/v.mp4").carousel.join(), "video/card/v.mp4,story/how.png,story/easy.png,story/cta.png");
  eq("4:5 영상이 없으면 그대로 릴스", storyfy({ text: "t", to: ["x"], video: "video/v.mp4" }, () => false).carousel, undefined);
  eq("사본이 없으면 원래 그림", soonify({ text: "t", to: ["x"], image: "b.png" }, null, has).image, "b.png");
  eq("안드로이드 나오면 원래 그림", soonify({ text: "t", to: ["x"], image: "a.png" }, "https://play", has).image, "a.png");
  eq("집중 채널: 인스타·스레드만 남김", targetsOf({ to: ["threads", "instagram", "x", "youtube"] }, ["instagram", "threads"]).join(","), "threads,instagram");
  eq("집중 채널: 목록 없으면 전부", targetsOf({ to: ["threads", "x"] }, null).join(","), "threads,x");
  eq("인스타 열쇠: EAA면 페이스북식", igHostFor("EAAxyz", undefined), "https://graph.facebook.com");
  eq("인스타 열쇠: IGAA면 인스타식", igHostFor("IGAAxyz", undefined), "https://graph.instagram.com");
  eq("업그레이드 영상: 사진 글은 그대로", upgraded({ text: "a", to: ["x"], image: "01.png" }, () => true).image, "01.png");
}

{
  const m = ytMeta({ text: "보낸 지 12시간째, 아직 날아가는 중 🕊\n\n기다리는 시간도 편지의 일부예요.\n#새편지 #아빠 #편지" });
  eq("유튜브: 첫 줄이 제목 + #Shorts", m.snippet.title, "보낸 지 12시간째, 아직 날아가는 중 🕊 #Shorts");
  eq("유튜브: 해시태그가 태그로", m.snippet.tags.join(","), "새편지,아빠,편지");
  eq("유튜브: 심사 전엔 비공개가 기본", m.status.privacyStatus, "private");
  eq("유튜브: 제목 100자 넘지 않음", [...ytMeta({ text: "가".repeat(200) }).snippet.title].length <= 100, true);
  const sched = JSON.parse(readFileSync(new URL("../promo/schedule.json", import.meta.url), "utf8"));
  eq("일정표: 영상 글의 파일이 모두 있음", sched.posts.filter((p: any) => p.video).every((p: any) => existsSync(new URL(`../promo/${p.video}`, import.meta.url))), true);
  eq("일정표: 유튜브는 영상 글에만", sched.posts.every((p: any) => !p.to.includes("youtube") || p.video), true);
}

{
  const { storeFor, playIntentUrl, APP_ID } = await import("../core/storeLinks.ts");
  const on = { android: true, iosUrl: "https://apps.apple.com/app/id1" };
  const and = "Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 Chrome/124.0 Mobile Safari/537.36";
  const kakaoAnd = and + " KAKAOTALK 10.9.0";
  const iph = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
  const a = storeFor(and, on, "start");
  eq("스토어: 안드로이드는 플레이 스토어 앱을 바로 여는 intent", a?.url.startsWith("intent://details?id=" + APP_ID), true);
  eq("스토어: 플레이 스토어 앱 지정", a?.url.includes("package=com.android.vending"), true);
  eq("스토어: 못 열면 웹 플레이 주소로", decodeURIComponent(a!.url.split("S.browser_fallback_url=")[1].split(";")[0]).startsWith("https://play.google.com/store/apps/details?id=" + APP_ID), true);
  eq("스토어: 어디서 왔는지(utm) 넘김", decodeURIComponent(a!.url).includes("utm_source=start"), true);
  eq("스토어: 카카오톡 안 브라우저(안드로이드)도 같은 주소", storeFor(kakaoAnd, on, "start")?.url, playIntentUrl("start"));
  eq("스토어: 아이폰은 앱스토어 주소", storeFor(iph, on)?.url, on.iosUrl);
  eq("스토어: 출시 전(꺼짐)이면 없음", storeFor(and, { android: false, iosUrl: "" }), null);
  eq("스토어: 앱 안이면 없음", storeFor(and + " SaePyeonjiApp/fcm", on), null);
}

{
  const { freeLeft, needsStamp, refundable, stampBalance, kstDay, REFUND_DAYS } = await import("../core/penpalStamp.ts");
  const D = 86_400_000;
  const now = Date.UTC(2026, 10, 2, 3, 0); // 한국 11/2 정오
  eq("우표: 오늘 첫 편지 전이면 무료 5통", freeLeft([], now), 5);
  eq("우표: 오늘 4통 보냈으면 1통 남음", freeLeft([1, 2, 3, 4].map((h) => now - h * 600_000), now), 1);
  eq("우표: 오늘 5통 보냈으면 우표 필요", needsStamp([1, 2, 3, 4, 5].map((h) => now - h * 600_000), now), true);
  eq("우표: 어제 보낸 건 오늘 무료에 안 셈", needsStamp([now - D], now), false);
  eq("우표: 한국 자정 기준 날짜", kstDay(Date.UTC(2026, 10, 1, 15, 0)) === kstDay(Date.UTC(2026, 10, 2, 14, 59)), true);
  const arr = now - (REFUND_DAYS + 1) * D;
  eq("우표: 답장 없이 기한 지나면 돌려줌", refundable({ arriveAt: arr, usedStamp: true }, now), true);
  eq("우표: 기한 안에 답장 오면 안 돌려줌", refundable({ arriveAt: arr, repliedAt: arr + D, usedStamp: true }, now), false);
  eq("우표: 기한 전이면 아직 안 돌려줌", refundable({ arriveAt: now - D, usedStamp: true }, now), false);
  eq("우표: 무료 편지는 돌려줄 것 없음", refundable({ arriveAt: arr, usedStamp: false }, now), false);
  eq("우표: 이미 돌려준 건 다시 안 줌", refundable({ arriveAt: arr, usedStamp: true, refunded: true }, now), false);
  eq("우표: 남은 개수", stampBalance(5, 3, 1), 3);
}

import { welcomeMeta, welcomeRoute, welcomeText, isWelcome, WELCOME_FROM } from "../core/welcome.ts";
{
  const m = welcomeMeta({ uid: "kakao:123", start: 1000, name: "성하", home: "seoul" });
  eq("환영 편지: 1분 뒤 도착", m.arriveAt - m.sentAt, 60000);
  eq("환영 편지: 까치가 새편지에서", [m.birdId, m.fromUid, m.fromName].join(","), ["magpie", WELCOME_FROM, "새편지"].join(","));
  eq("환영 편지: ID로 알아봄", isWelcome(m.id) && !isWelcome("abc"), true);
  const [f, t] = welcomeRoute("seoul").split("-");
  eq("환영 편지: 내 동네로, 다른 곳에서", t === "seoul" && f !== "seoul", true);
  eq("환영 편지: 부산이면 부산으로", welcomeRoute("busan").endsWith("-busan"), true);
  eq("환영 편지: 이름·슬로건", welcomeText("성하").startsWith("성하님,") && welcomeText("").includes("기다림도 소통의 일부입니다."), true);
}


// ── 애플 앱 결제 영수증 확인(펜팔 우표, 2026-11-09) ── 시험 전용 인증서 scripts/fixtures/iap
{
  const { verifyAppleJws, stampsFor } = await import("../core/appleIap.ts");
  const { createPrivateKey, sign, X509Certificate, createHash } = await import("node:crypto");
  const fx = (f: string) => readFileSync(new URL(`./fixtures/iap/${f}`, import.meta.url), "utf8");
  const der = (pem: string) => new X509Certificate(pem).raw.toString("base64");
  const x5c = [der(fx("leaf.pem")), der(fx("mid.pem")), der(fx("root.pem"))];
  const rootFp = createHash("sha256").update(new X509Certificate(fx("root.pem")).raw).digest("hex");
  const b64u = (b: Buffer | string) => Buffer.from(b).toString("base64url");
  const mk = (payload: object, chain = x5c) => {
    const h = b64u(JSON.stringify({ alg: "ES256", x5c: chain })), p = b64u(JSON.stringify(payload));
    const sig = sign("sha256", Buffer.from(`${h}.${p}`), { key: createPrivateKey(fx("leaf.p8")), dsaEncoding: "ieee-p1363" });
    return `${h}.${p}.${b64u(sig)}`;
  };
  const txn = { transactionId: "100", originalTransactionId: "100", bundleId: "com.saepyeonji.app", productId: "com.saepyeonji.app.stamp3", purchaseDate: 1, quantity: 1, type: "Consumable", environment: "Production" };
  const ok = verifyAppleJws(mk(txn), { rootSha256: rootFp });
  eq("애플 결제: 올바른 서명은 통과", ok?.transactionId, "100");
  eq("애플 결제: 우표 3장 묶음", ok ? stampsFor(ok, false) : -1, 3);
  eq("애플 결제: 진짜 애플 루트가 아니면 거절", verifyAppleJws(mk(txn)), null);
  const j = mk(txn); const parts = j.split(".");
  eq("애플 결제: 내용을 고치면 거절", verifyAppleJws(`${parts[0]}.${b64u(JSON.stringify({ ...txn, quantity: 99 }))}.${parts[2]}`, { rootSha256: rootFp }), null);
  eq("애플 결제: 사슬 순서가 틀리면 거절", verifyAppleJws(mk(txn, [x5c[1], x5c[0], x5c[2]]), { rootSha256: rootFp }), null);
  const sb = verifyAppleJws(mk({ ...txn, environment: "Sandbox" }), { rootSha256: rootFp })!;
  eq("애플 결제: 시험 결제는 허용할 때만", [stampsFor(sb, false), stampsFor(sb, true)].join(","), "0,3");
  eq("애플 결제: 다른 앱 거래는 0장", stampsFor({ ...ok!, bundleId: "com.other" }, true), 0);
  eq("애플 결제: 환불된 거래는 0장", stampsFor({ ...ok!, revocationDate: 5 }, true), 0);
  eq("애플 결제: 모르는 상품은 0장", stampsFor({ ...ok!, productId: "x" }, true), 0);
}

// ── 가장자리 밀기로 뒤로(2026-11-09, 앞으로는 끔·손맛) ──
{
  const { lockDirection, shouldGoBack, paneOffset } = await import("../core/swipeNav.ts");
  const W = 390;
  eq("밀기: 오른쪽으로 먼저 움직이면 가로", lockDirection(12, 3), "h");
  eq("밀기: 세로로 먼저 움직이면 목록 내리기", lockDirection(3, 14), "v");
  eq("밀기: 왼쪽으로 움직이면 뒤로 아님", lockDirection(-12, 2), "v");
  eq("밀기: 아직 조금이면 판정 안 함", lockDirection(3, 2), null);
  eq("밀기: 화면 30% 넘게 끌면 뒤로", shouldGoBack(130, 0, W), true);
  eq("밀기: 조금 끌고 멈추면 제자리", shouldGoBack(60, 0.05, W), false);
  eq("밀기: 짧아도 빠르게 튕기면 뒤로", shouldGoBack(50, 0.6, W), true);
  eq("밀기: 끌다가 되돌리면 취소", shouldGoBack(200, -0.5, W), false);
  eq("밀기: 판은 손가락을 그대로 따라옴", paneOffset(120, true), 120);
  eq("밀기: 갈 곳 없으면(탭 첫 화면) 고무줄처럼 조금만", paneOffset(300, false), 36);
}
{
  // 카카오 가입은 익명 uid 그대로 커스텀 토큰이라 계정 정보에 표시가 없음 → kakaoAccounts 기록으로 셈(2026-11-10 '전체 가입 0명' 고침)
  const now = Date.UTC(2026, 10, 10, 9, 0);
  const social = new Map([["a1", { kind: "kakao" as const, at: now - 3600_000 }], ["a2", { kind: "naver" as const, at: now - 30 * 86_400_000 }]]);
  const c = countUsers([{ localId: "a1", createdAt: String(now - 40 * 86_400_000), lastLoginAt: String(now - 60_000) }, { localId: "a2" }, { localId: "a3" }], now, social);
  eq("숫자판: 카카오·네이버 가입도 셈", [c.members, c.byProvider.kakao, c.byProvider.naver, c.anonymous].join(), "2,1,1,1");
  eq("숫자판: 카카오 가입 시각은 연결한 때", c.newToday, 1);
}
{
  const t = dailyText({ users: { members: 45, anonymous: 3, byProvider: { kakao: 40, naver: 0, google: 3, apple: 2, other: 0 }, newToday: 4, new7d: 20, active1d: 12, active7d: 30 }, letters: { all: 210, today: 9 } });
  eq("저녁 7시 알림: 제목에 오늘 새 가입", t.title, "📊 오늘 새편지 · 새 가입 4명");
  eq("저녁 7시 알림: 들어온 사람·편지", t.body, "들어온 사람 12명 · 오늘 편지 9통\n전체 가입 45명 · 전체 편지 210통");
}
{
  const { toNameOf, campaignMessage, campaignReplyText, shouldSend, CAMPAIGN_ROUTE } = await import("../core/campaign.ts");
  eq("댓글 편지: 받는 이름은 @아이디", toNameOf("abc_1"), "@abc_1");
  eq("댓글 편지: 내용에 슬로건", campaignMessage("abc", "r1").includes(SLOGAN), true);
  eq("댓글 편지: 답글에 링크", campaignReplyText("abc", "https://x/letter/1", 60).includes("https://x/letter/1"), true);
  eq("댓글 편지: 1시간 표시", campaignReplyText("abc", "l", 60).includes("약 1시간"), true);
  const done = new Set(["u:old"]);
  eq("댓글 편지: 처음 댓글이면 보냄", shouldSend({ username: "new", id: "1" }, "saepyeonji", done), true);
  eq("댓글 편지: 이미 보낸 사람은 안 보냄", shouldSend({ username: "OLD", id: "2" }, "saepyeonji", done), false);
  eq("댓글 편지: 우리 계정 댓글은 안 보냄", shouldSend({ username: "saepyeonji", id: "3" }, "saepyeonji", done), false);
  eq("댓글 편지: 노선이 있음", getRoute(CAMPAIGN_ROUTE).km > 0, true);
}

// 비·눈 오는 날은 천천히(core/weather.ts, 2026-11-22 대표님)
{
  const W = await import("../core/weather.ts");
  const { REAL_SINCE } = await import("../core/flight.ts");
  eq("날씨: 비 코드 61 → 비", W.weatherFromCode(61), "rain");
  eq("날씨: 소나기 81 → 비", W.weatherFromCode(81), "rain");
  eq("날씨: 뇌우 95 → 비", W.weatherFromCode(95), "rain");
  eq("날씨: 눈 73 → 눈", W.weatherFromCode(73), "snow");
  eq("날씨: 맑음 0 → 없음", W.weatherFromCode(0), null);
  eq("날씨: 흐림 3 → 없음", W.weatherFromCode(3), null);
  eq("날씨: 한 곳이라도 비면 비", W.pickWeather([0, 61, 2]), "rain");
  eq("날씨: 눈이 섞이면 눈", W.pickWeather([61, 71]), "snow");
  eq("날씨: 코드 맑아도 내리는 양 있으면 비", W.pickWeather([2, 2], [0, 0.5]), "rain");
  eq("날씨: 응답(여러 지점 배열)", W.weatherFromResponse([{ current: { weather_code: 1, precipitation: 0 } }, { current: { weather_code: 63, precipitation: 1.2 } }]), "rain");
  eq("날씨: 응답(한 지점 객체)", W.weatherFromResponse({ current: { weather_code: 0, precipitation: 0 } }), null);
  eq("날씨: 망가진 응답은 맑은 날처럼", W.weatherFromResponse(null), null);
  eq("날씨: 주소는 소수 둘째 자리까지만", W.weatherUrl([{ lat: 37.56651, lng: 126.97812 }]).includes("latitude=37.57&longitude=126.98"), true);
  const t = REAL_SINCE + 86400e3 * 30, id = "rain-test-1";
  const sunny = totalMinutes(id, "pigeon", 325, t), rainy = totalMinutes(id, "pigeon", 325, t, 1, "rain"), snowy = totalMinutes(id, "pigeon", 325, t, 1, "snow");
  near("비 오는 날 1.3배 오래", rainy / sunny, 1.3, 1e-9);
  near("눈 오는 날 1.5배 오래", snowy / sunny, 1.5, 1e-9);
  eq("날씨 없으면 그대로", totalMinutes(id, "pigeon", 325, t, 1, null), sunny);
  const pl = planFor(id, "pigeon", t, t + rainy * 60000);
  eq("비 오는 편지도 끝까지 도착", progressAt(pl, rainy * 60000 + 1).done, true);
}

// 부엉이는 밤(한국 시각 19시~6시)에만 고를 수 있어요(2026-11-23 대표님)
{
  const B = await import("../core/birds.ts");
  const kst = (h: number) => Date.parse(`2026-11-23T${String(h).padStart(2, "0")}:30:00+09:00`);
  eq("부엉이: 밤 10시엔 고를 수 있음", B.pickableBirds(kst(22)).some((b) => b.id === "owl"), true);
  eq("부엉이: 새벽 3시엔 고를 수 있음", B.pickableBirds(kst(3)).some((b) => b.id === "owl"), true);
  eq("부엉이: 낮 2시엔 없음", B.pickableBirds(kst(14)).some((b) => b.id === "owl"), false);
  eq("부엉이: 저녁 7시부터", B.isNight(Date.parse("2026-11-23T19:00:00+09:00")), true);
  eq("부엉이: 새벽 6시엔 끝", B.isNight(Date.parse("2026-11-23T06:00:00+09:00")), false);
  eq("낮에 부엉이를 골라 두었으면 비둘기로", B.usableBird("owl", kst(14)), "pigeon");
  eq("밤엔 부엉이 그대로", B.usableBird("owl", kst(23)), "owl");
  eq("다른 새는 낮에도 그대로", B.usableBird("magpie", kst(14)), "magpie");
  eq("부엉이 서울→부산 약 7시간 13분", B.getBird("owl").minutesSeoulBusan, 433);
}

// 스레드 본문은 500자까지(2026-11-24 special20이 400 오류) — 스레드로 가는 모든 글
{
  const AP = await import("../scripts/auto-post.mjs");
  const sch = JSON.parse(readFileSync(new URL("../promo/schedule.json", import.meta.url), "utf8"));
  // 이미 올린 지난 글은 빼고(안드로이드 줄이 늘어도 다시 안 올라감), 오늘·앞으로 올릴 글만 봐요
  const kst = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const dOf = (q: any) => q.date ?? (typeof q.day === "number" ? new Date(Date.parse(sch.launch + "T00:00:00Z") + q.day * 864e5).toISOString().slice(0, 10) : "9999");
  const over = sch.posts.filter((q: any) => q.to?.includes("threads") && dOf(q) >= kst).map((q: any) => [q, [...AP.fillText(AP.soonify(AP.upgraded(q), sch.stores?.android), "threads").text].length]).filter(([, n]: any) => n > 500).map(([q, n]: any) => `${q.date ?? q.day} ${q.slot} ${n}`);
  eq("스레드 글은 모두 500자 이하(넘으면 threadsText)", over.join(", "), "");
  eq("threadsText가 있으면 스레드엔 그 글", AP.fillText({ text: "긴 글\n\n{{받기}}", threadsText: "짧은 글\n\n{{받기}}", to: ["threads"] }, "threads").text.startsWith("짧은 글"), true);
}
// ── 들어온 사람 흐름 세기(core/funnel.ts, 2026-11-24) ──
{
  const inv = await import("../core/inviteImagine.ts");
  eq("초대: 이랑/랑", inv.withRang("단짝") + "," + inv.withRang("엄마"), "단짝이랑,엄마랑");
  eq("초대 글: 이/가", inv.inviteShareText("민준", "단짝", inv.INVITE_IDEAS[0]).startsWith("민준이 너랑"), true);
  eq("초대 링크에 이름", inv.inviteUrl("https://x", "민준"), "https://x/?try=1&via=invite&to=%EB%AF%BC%EC%A4%80");
  const lp = await import("../core/letterPreview.ts");
  const card = lp.previewCard({ fromName: "민준", birdId: "pigeon", routeId: "seoul-busan", sentAt: 0, arriveAt: 3_600_000 * 3 }, 3_600_000 * 3 - (2 * 3600 + 13 * 60) * 1000);
  eq("미리보기 그림: 남은 시간", card.big, "도착까지 2시간 13분");
  eq("미리보기 그림: 도착 뒤", lp.previewCard({ fromName: "민준", arriveAt: 10 }, 20).big, "도착했어요! 지금 열어 봐요");
  eq("미리보기 그림: 펜팔은 기본", lp.previewCard({ fromName: "민준", penpal: true }, 0).generic, true);
  const ch = await import("../core/challenge.ts");
  eq("챌린지 30일", ch.MISSIONS.length, 30);
  eq("챌린지 날짜: 1일차·24일차(새해)", ch.dayOf("2026-12-09") + "," + ch.dateOfDay(24) + "," + ch.dayOf("2027-01-08"), "1,2027-01-01,0");
  eq("챌린지 새해 미션은 1/1", ch.missionOf(ch.dayOf("2027-01-01"))!.title.includes("새해"), true);
  const { countdownText } = await import("../core/countdown.ts");
  eq("카운트다운: 2시간 13분 45초", countdownText((2 * 3600 + 13 * 60 + 45) * 1000 + 999), "02:13:45");
  eq("카운트다운: 하루 넘으면 일", countdownText((86400 + 3600) * 1000), "1일 01:00:00");
  eq("카운트다운: 지나면 0", countdownText(-5000), "00:00:00");
  const { FUNNEL_STEPS, isFunnelStep, kstDate, funnelLine } = await import("../core/funnel.ts");
  eq("흐름 단계는 26개", FUNNEL_STEPS.length, 26);
  eq("모르는 단계는 안 받음", !isFunnelStep("hack") && !isFunnelStep(1) && isFunnelStep("trial_open"), true);
  eq("한국 날짜: UTC 15시는 다음 날", kstDate(Date.UTC(2026, 10, 24, 15, 0)) === "2026-11-25" && kstDate(Date.UTC(2026, 10, 24, 14, 59)) === "2026-11-24", true);
  const line = funnelLine({ start_view: 40, trial_open: 12, trial_ready: 6 });
  eq("흐름 한 줄: 없는 단계는 0", line.startsWith("챌린지 미션으로 옴 0 · 소개 0 → 바로 써 보기 0·카카오 시작 0·앱스토어로 0 | 첫 화면 40 → 바로 쓰기 화면 0 → 써 보기 12 → 맡기기 6 → 써 보고 가입 0·가입 없이 보냄 0 → 링크 보내기 0 → 친구에게 알리기 0 → 초대 링크로 옴 0 · 가입 누름 0 → 가입 실패 0") && line.includes("받은 링크 열기 0 → 받고 나도 보내기 0·받은 사람 앱 받기 0·답장 써 보기 0 → 답장 맡기기 0 → 답장 가입 0"), true);
  const { dailyText } = await import("../core/adminStats.ts");
  const t2 = dailyText({ users: { members: 1, anonymous: 0, byProvider: { kakao: 1, naver: 0, google: 0, apple: 0, other: 0 }, newToday: 0, new7d: 0, active1d: 1, active7d: 1 }, letters: { all: 1, today: 0 } }, line);
  eq("매일 알림에 흐름 줄", t2.body.includes("\n흐름: 챌린지 미션으로 옴 0 · 소개 0 → 바로 써 보기 0"), true);
}

{
  const { helloId, helloToName, helloText } = await import("../core/hello.ts");
  eq("만든 사람 편지 ID: 계정마다 하나·영문 숫자 10~40자", /^[A-Za-z0-9]{10,40}$/.test(helloId("abcDEF123_-xyz")) && helloId("u1") === helloId("u1") && helloId("a") !== helloId("b"), true);
  eq("만든 사람 편지 받는 이름: 없으면 새 친구, 20자까지", [helloToName(""), helloToName("  민지 "), helloToName("가".repeat(30)).length].join(), "새 친구,민지,20");
  const t = helloText("민지");
  eq("만든 사람 편지: 이름·슬로건·답장 안내", t.startsWith("민지님,") && t.includes("기다림도 소통의 일부입니다.") && t.includes("답장"), true);
  eq("만든 사람 편지: 이름 없으면 반가운 분", helloText("새 친구").startsWith("반가운 분,"), true);
}
{
  const { BIRD_FUN, birdFun, flightMood, startLine, START_LINES } = await import("../core/fun.ts");
  const { BIRDS } = await import("../core/birds.ts");
  eq("재미 한 줄: 고를 수 있는 새 모두에 성격", BIRDS.every((b) => !!BIRD_FUN[b.id]), true);
  eq("재미 한 줄: 모르는 새도 기본 문구", birdFun("zzz").length > 0, true);
  eq("지금 새가 하는 일: 같은 편지·같은 구간이면 같음", flightMood("abc", "pigeon", 0.3) === flightMood("abc", "pigeon", 0.4), true);
  eq("지금 새가 하는 일: 구간이 바뀌면 바뀜", new Set([0.1, 0.3, 0.6, 0.9].map((p) => flightMood("abc", "sparrow", p))).size > 1, true);
  eq("첫 화면 한마디: 목록 안에서", START_LINES.includes(startLine(7.9)) && START_LINES.includes(startLine(-3)), true);
}
{
  const { decideAutoHome, ASK_AGAIN_MS } = await import("../core/autoHome.ts");
  const now = 1_800_000_000_000;
  eq("위치로 동네: 정한 적 없으면 바로 정함", decideAutoHome({ homeSet: false, homePlace: "seoul", here: "busan", now }), "set");
  eq("위치로 동네: 같은 동네면 아무것도 안 함", decideAutoHome({ homeSet: true, homePlace: "busan", here: "busan", now }), "none");
  eq("위치로 동네: 바뀌면 물어봄", decideAutoHome({ homeSet: true, homePlace: "seoul", here: "busan", now }), "suggest");
  eq("위치로 동네: 그대로 누른 동네는 사흘 동안 안 물음", decideAutoHome({ homeSet: true, homePlace: "seoul", here: "busan", dismissedAt: now - 3600000, now }), "none");
  eq("위치로 동네: 사흘 지나면 다시 물음", decideAutoHome({ homeSet: true, homePlace: "seoul", here: "busan", dismissedAt: now - ASK_AGAIN_MS - 1, now }), "suggest");
}
{
  const { maskBadWords, cleanPenpalText, cleanIntro } = await import("../core/penpal.ts");
  eq("나쁜 말: 욕은 가림", maskBadWords("이 씨발 뭐야").text.includes("씨발"), false);
  eq("나쁜 말: 띄어 써도 가림", maskBadWords("씨 . 발").masked, 1);
  eq("나쁜 말: 초성도 가림", maskBadWords("ㅅㅂ 진짜").masked, 1);
  eq("나쁜 말: 시발점은 그대로", maskBadWords("여기가 시발점이야").masked, 0);
  eq("나쁜 말: 보통 글은 그대로", maskBadWords("보지 마, 자지 말고 편지 써").masked, 0);
  eq("펜팔 글: 연락처+욕 같이", cleanPenpalText("병신아 010-1234-5678").masked + cleanPenpalText("병신아 010-1234-5678").bad, 2);
  eq("한 줄 소개도 욕 가림", cleanIntro("존나 좋아").includes("존나"), false);
}
// ── 실시간 비행 중계(core/live.ts, 2026-12-07) ──
{
  const L = await import("../core/live.ts");
  const F = await import("../core/flight.ts");
  const t0 = Date.parse("2026-12-07T10:20:00+09:00");
  // 사고 나는 편지 ID와 안 나는 편지 ID를 하나씩 찾아서 둘 다 확인
  let withM = "", without = "";
  for (let i = 0; i < 400 && (!withM || !without); i++) { const id = "live" + i; const m = F.rollMishap(id, "pigeon", t0); if (m && !withM) withM = id; if (!m && !without) without = id; }
  for (const id of [withM, without]) {
    const arrive = t0 + F.totalMinutes(id, "pigeon", 325, t0, 1) * 60000;
    const ups = L.liveUpdates(id, "seoul-busan", "pigeon", t0, arrive, "https://x/letter/" + id);
    eq(`중계 댓글은 시각 순 (${id})`, ups.every((u, i) => i === 0 || ups[i - 1].at <= u.at), true);
    eq(`마지막은 도착 + 링크 (${id})`, ups.at(-1)!.key === "arrive" && ups.at(-1)!.text.includes("https://x/letter/" + id), true);
    eq(`도착 시각 = 편지 도착 시각 (${id})`, ups.at(-1)!.at, arrive);
    eq(`사고 있으면 멈춤·다시 출발 댓글 (${id})`, ups.some((u) => u.key === "stall") && ups.some((u) => u.key === "go"), id === withM);
    eq(`지나는 곳 3군데 (${id})`, ups.filter((u) => u.key.startsWith("p")).length, 3);
  }
  const root = L.liveRootText(3, "seoul-busan", "pigeon", t0, t0 + 5 * 3600e3, "https://x/letter/abc");
  eq("중계 첫 글: 첫 문단 바로 아래 링크", root.split("\n\n")[1], "https://x/letter/abc");
  eq("중계 첫 글: 슬로건", root.includes("기다림도 소통의 일부입니다."), true);
  eq("중계 첫 글: '실제 새 속도와 같다' 없음", /실제 새 속도/.test(root + L.liveMessage("seoul-busan", "pigeon")), false);
  eq("중계 첫 글: 부산으로·광주로", [root.includes("부산으로"), L.liveRootText(1, "seoul-gwangju", "pigeon", t0, t0 + 1, "l").includes("광주로")].join(","), "true,true");
  eq("중계 노선은 날마다 돌아감", [0, 1, 5].map(L.liveRouteFor).join(","), "seoul-busan,seoul-gangneung,seoul-busan");
  eq("중계는 정해 둔 노선·새만", [L.isLiveRoute("seoul-busan"), L.isLiveRoute("seoul-dokdo"), L.isLiveBird("owl")].join(","), "true,false,false");
}
// ── 초대 보상(core/inviteReward.ts, 2026-12-07) ──
{
  const R = await import("../core/inviteReward.ts");
  eq("초대 친구 없으면 꽃핀만", R.ownedOutfits([{}, {}]).join(","), "flower");
  eq("초대로 맺은 친구가 있으면 우체부 모자도", R.ownedOutfits([{}, { via: "invite" }]).join(","), "flower,postman");
  eq("못 가진 옷은 벗김", R.wearable(["postman", "flower", "crown"], ["flower"]).join(","), "flower");
}
console.log(`핵심 계산 시험: 통과 ${pass} / 실패 ${fail}`);
process.exit(fail ? 1 : 0);

