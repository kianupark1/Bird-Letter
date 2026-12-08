/**
 * 도착까지 남은 시간 카운트다운 글자(2026-12-08 대표님 "남은 시간이 카운트다운으로 되면 더 재밌을 것 같다").
 * "02:13:45"처럼 초까지, 하루가 넘으면 "1일 02:13:45". 다 지나면 "00:00:00".
 */
export function countdownText(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d ? `${d}일 ` : ""}${p(h)}:${p(m)}:${p(x)}`;
}
