"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { IS_TOSS } from "@/lib/target";

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const ICONS: Record<string, React.JSX.Element> = {
  home: <path {...stroke} d="M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5M10 20v-5h4v5" />,
  send: <><rect {...stroke} x="3.5" y="6" width="17" height="12" rx="2" /><path {...stroke} d="m4 7 8 6 8-6" /></>,
  friends: <><circle {...stroke} cx="9" cy="9" r="3" /><path {...stroke} d="M3.5 19c.5-3 2.6-4.5 5.5-4.5s5 1.5 5.5 4.5M16 6.5a3 3 0 0 1 0 5.5M18 14.8c1.7.5 2.7 1.9 3 4.2" /></>,
  pen: <><circle {...stroke} cx="12" cy="12" r="8.5" /><path {...stroke} d="M3.5 12h17M12 3.5c2.5 2.4 3.6 5.2 3.6 8.5s-1.1 6.1-3.6 8.5c-2.5-2.4-3.6-5.2-3.6-8.5s1.1-6.1 3.6-8.5z" /></>,
  rank: <><path {...stroke} d="M8 21h8M12 16v5M7 4h10v5a5 5 0 0 1-10 0V4z" /><path {...stroke} d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4" /></>,
  settings: <><circle {...stroke} cx="12" cy="12" r="3" /><path {...stroke} d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" /></>,
};
// 하단 메뉴는 3개(편지·친구·펜팔), 랭킹은 편지 화면 왼쪽 위 버튼(2026-11-12). 펜팔은 중요한 기능이라 따로 탭으로(2026-10-19). 내 정보·설정은 오른쪽 위 톱니바퀴(GearLink).
const TABS = [
  // 2026-12-01 대표님: 카톡처럼 친구가 맨 왼쪽, 편지가 그다음
  { href: "/friends", label: "친구", icon: "friends" },
  { href: "/", label: "편지", icon: "send" },
  { href: "/pen", label: "펜팔", icon: "pen" },
];

/**
 * 아이폰 앱(위·아래 여백을 앱이 따로 두는 화면)에서 "아래 고정" 메뉴가 화면 밑으로 밀려 안 보이던 문제(2026-11-24 대표님 실기기).
 * 실제로 보이는 화면 바닥(visualViewport)보다 메뉴가 아래에 있으면 그만큼 올려요. 이미 보이면 아무것도 안 해요.
 */
function useKeepOnScreen(ref: React.RefObject<HTMLElement | null>, on: boolean) {
  useEffect(() => {
    const el = ref.current;
    const vv = window.visualViewport;
    if (!on || !el || !vv) return;
    let lift = 0;
    const fit = () => {
      if (!el.isConnected) return;
      const r = el.getBoundingClientRect();
      const shown = vv.offsetTop + vv.height; // 지금 눈에 보이는 화면 바닥
      const over = r.bottom - shown; // 메뉴가 바닥 밑으로 나간 만큼(+)
      if (Math.abs(over) < 1) return;
      const zoom = el.offsetHeight ? r.height / el.offsetHeight : 1; // 글씨 크기(zoom) 반영
      lift = Math.max(0, lift + over / (zoom || 1));
      el.style.bottom = lift ? `${Math.round(lift)}px` : "";
    };
    const tick = () => requestAnimationFrame(fit);
    tick();
    const t = window.setTimeout(tick, 600);
    vv.addEventListener("resize", tick);
    vv.addEventListener("scroll", tick);
    window.addEventListener("orientationchange", tick);
    return () => {
      window.clearTimeout(t);
      vv.removeEventListener("resize", tick);
      vv.removeEventListener("scroll", tick);
      window.removeEventListener("orientationchange", tick);
      el.style.bottom = "";
    };
  }, [ref, on]);
}

export default function BottomNav() {
  const path = usePathname();
  const ref = useRef<HTMLElement>(null);
  const show = !IS_TOSS && TABS.some((t) => t.href === path);
  useKeepOnScreen(ref, show);
  // 토스 빌드는 토스 내비게이션 바를 쓰고, 목록 화면(탭)에서만 보여요(대화방·편지 쓰기·편지 읽기에서는 숨겨서 화면을 넓게 써요)
  if (!show) return null;
  return (
    <nav ref={ref} className="bottomnav" aria-label="메뉴">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} prefetch aria-current={path === t.href ? "page" : undefined}>
          <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden>{ICONS[t.icon]}</svg>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
