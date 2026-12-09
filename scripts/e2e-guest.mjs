// 처음 온 사람(폰)이 광고 링크로 들어와 가입 없이 첫 편지를 보내는 흐름을 공개 사이트에서 실제로 시험해요(2026-12-08).
// node scripts/e2e-guest.mjs [주소]  — 매일 사이트 점검(daily-health.yml)에서 돌아요.
// 흐름 숫자(저녁 7시 보고)가 부풀지 않게 이 브라우저는 단계 세기를 미리 "오늘 셈"으로 막아 둬요. 시험 편지는 받는 사람 "자동 시험"으로 하루 1통 남아요.
import { mkdirSync, existsSync } from "node:fs";
import puppeteer from "puppeteer-core";

const BASE = (process.argv[2] ?? "https://bird-letter.vercel.app").replace(/\/$/, "");
const CHROME = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/opt/pw-browsers/chromium",
  "C:/Program Files/Google/Chrome/Application/chrome.exe"].find(existsSync);
if (!CHROME) throw new Error("Chrome을 찾을 수 없어요");
mkdirSync("qa-output", { recursive: true });

let pass = 0, fail = 0;
const ok = (label, cond, detail = "") => { if (cond) { pass++; console.log("  ✓ " + label); } else { fail++; console.log("  ✗ " + label + (detail ? "  → " + detail : "")); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const text = (p) => p.evaluate(() => document.body.innerText);
async function waitText(p, needle, ms = 25000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if ((await text(p)).includes(needle)) return true; await sleep(400); }
  return false;
}
async function clickText(p, needle) {
  return p.evaluate((n) => { const b = [...document.querySelectorAll("button,a")].find((x) => x.innerText.includes(n) && !x.disabled); if (b) { b.click(); return true; } return false; }, needle);
}

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage();
await page.setUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36");
await page.setViewport({ width: 412, height: 915, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
await page.evaluateOnNewDocument(() => {
  const d = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  for (const s of ["welcome_view", "welcome_try", "start_view", "trial_open", "trial_auto", "trial_ready", "guest_sent", "letter_sent", "link_share", "invite_share", "kakao_share", "join_click", "join_fail", "link_open"]) localStorage.setItem("saepyeonji.funnel." + s, d);
});
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
try {
  console.log("[1] 광고 링크(/welcome)를 폰으로 열면 바로 편지 쓰기");
  await page.goto(`${BASE}/welcome`, { waitUntil: "networkidle2", timeout: 45000 });
  await sleep(2500);
  ok("편지 쓰기 화면으로 넘어감", page.url().includes("try=1"), page.url());
  ok("받는 사람·첫 줄이 미리 채워짐", await waitText(page, "보내기"));
  await page.evaluate(() => { const i = document.getElementById("trial-to"); if (i) { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set; set.call(i, "자동 시험"); i.dispatchEvent(new Event("input", { bubbles: true })); } });
  await sleep(300);

  console.log("[2] 맡기기 → 가입 없이 지금 보내기");
  ok("[보내기] 누름", await page.evaluate(() => { const b = document.querySelector(".trial-go-bar .trial-go"); if (b && !b.disabled) { b.click(); return true; } return false; }));
  ok("가입 없이 보내기 버튼이 보임", await waitText(page, "가입 없이 지금 보내기"));
  await clickText(page, "가입 없이 지금 보내기");
  ok("새가 날아오름(편지 저장됨)", await waitText(page, "날아올랐어요", 30000), (await text(page)).slice(0, 200));
  ok("받는 사람에게 링크 보내기 버튼이 맨 위", await waitText(page, "링크 보내기", 5000));
  await page.screenshot({ path: "qa-output/guest-sent.png" });

  console.log("[3] 날아가는 모습 보기(편지 링크)");
  const href = await page.evaluate(() => [...document.querySelectorAll("a")].find((a) => a.innerText.includes("날아가는 모습"))?.getAttribute("href"));
  ok("편지 링크가 있음", !!href && href.includes("/letter"), href ?? "");
  if (href) {
    // 링크 미리보기 그림(카톡에 붙였을 때 보이는 카드)
    const og = await fetch(`${BASE}/api/og/letter/${href.split("/").pop()}`).catch(() => null);
    ok("링크 미리보기 그림이 만들어짐", !!og && og.ok && (og.headers.get("content-type") ?? "").includes("image/png"), og ? `${og.status} ${og.headers.get("content-type")}` : "요청 실패");
    await page.goto(`${BASE}${href}`, { waitUntil: "networkidle2", timeout: 45000 });
    ok("편지 화면이 열림", await waitText(page, "자동 시험", 25000), (await text(page)).slice(0, 200));
  }
} catch (e) { ok("중간에 멈추지 않음", false, String(e)); await page.screenshot({ path: "qa-output/guest-fail.png" }).catch(() => {}); }
ok("화면 스크립트 오류 없음", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
console.log(`\n결과: 통과 ${pass} / 실패 ${fail}`);
process.exit(fail ? 1 : 0);
