"use client";
import { useEffect, useState } from "react";
import { countdownText } from "../../core/countdown";

/** 도착까지 1초씩 줄어드는 카운트다운(이 글자만 매초 다시 그려요, 지도는 그대로) */
export default function Countdown({ to, className = "countdown" }: { to: number; className?: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  // 서버 그림과 첫 화면이 어긋나지 않게, 처음엔 빈칸 대신 지금 시각으로 바로 채워요
  const left = to - (now ?? Date.now());
  return <span className={className} role="timer" aria-live="off" suppressHydrationWarning>{countdownText(left)}</span>;
}
