"use client";
import { useState } from "react";
import BirdIcon from "@/components/BirdIcon";
import { track } from "@/lib/funnel";
import { INVITE_IDEAS, INVITE_WHO, inviteShareText, inviteUrl, withRang } from "../../core/inviteImagine";

/**
 * 친구 초대(2026-12-08 대표님: "누구나 친구를 초대하고 싶게, 친구와 하는 자신의 모습을 상상하게, 무엇보다 쓰기 쉽게").
 * 누구랑(칩) · 어떻게(칩)를 고르면 "나 ⇄ 친구" 사이를 새가 오가는 그림과 한 줄이 바로 바뀌어요 → 버튼 한 번에 폰 공유.
 * 받은 친구는 링크를 누르면 나에게 쓰는 편지가 미리 채워진 화면이 열려요(가입 없이 버튼 한 번에 답장).
 */
export default function InviteImagine({ from, primary = true, onMsg }: { from?: string; primary?: boolean; onMsg?: (m: string) => void }) {
  const [who, setWho] = useState<string>(INVITE_WHO[0]);
  const [idea, setIdea] = useState(INVITE_IDEAS[0]);
  const me = from?.trim() || "나";
  const share = async () => {
    track("invite_share");
    const text = inviteShareText(me === "나" ? "" : me, who, idea);
    const url = inviteUrl(location.origin, me === "나" ? "" : me);
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    if (nav.share) { try { await nav.share({ title: "새편지 같이 하자 🕊", text, url }); return; } catch (e) { if ((e as Error).name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); onMsg?.("초대 글을 복사했어요. 카톡에 붙여 넣어 보내 주세요."); } catch { onMsg?.(url); }
  };
  return (
    <div className="imagine">
      <b className="im-h">💭 {withRang(who)} 이렇게 주고받는 거예요</b>
      <div className="im-scene" aria-hidden>
        <span className="im-me">{me}</span>
        <svg viewBox="0 0 200 60" className="im-arc"><path d="M10 50 Q100 -10 190 50" fill="none" stroke="var(--dahong, #C1481F)" strokeWidth="2.5" strokeDasharray="4 6" strokeLinecap="round" /></svg>
        <span className="im-bird"><BirdIcon id="pigeon" size={34} letter /></span>
        <span className="im-you">{who}</span>
      </div>
      <p className="im-line">{idea.line(me === "나" ? "내" : `${me}의`, who)}</p>
      <div className="trial-chips" aria-label="누구랑">{INVITE_WHO.map((w) => <button key={w} type="button" className={w === who ? "on" : ""} onClick={() => setWho(w)}>{w}</button>)}</div>
      <div className="trial-chips" aria-label="어떻게">{INVITE_IDEAS.map((x) => <button key={x.key} type="button" className={x.key === idea.key ? "on" : ""} onClick={() => setIdea(x)}>{x.label}</button>)}</div>
      <button type="button" className={primary ? "sbtn trial-go" : "cta ghost"} onClick={share}>💌 {who}에게 &ldquo;같이 하자&rdquo; 보내기</button>
      <span className="im-note">친구는 링크만 누르면 나에게 쓰는 편지가 준비돼 있어요 · 가입 없이 바로</span>
    </div>
  );
}
