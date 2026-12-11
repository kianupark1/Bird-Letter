"use client";
import { useEffect, useState } from "react";
import BirdIcon from "@/components/BirdIcon";
import { getBird, isNight, pickableBirds, usableBird } from "@/lib/birds";
import { formatMinutes } from "@/lib/geo";
import { MAX_LETTER_CHARS } from "@/lib/limits";
import { readTrialDraft, saveTrialDraft } from "@/lib/trialDraft";
import { birdFun } from "../../core/fun";
import { CHALLENGE_DAYS, missionOf } from "../../core/challenge";
import { STORE } from "@/lib/release";
import { playUrl } from "../../core/storeLinks";

/**
 * 첫 화면의 "가입 없이 편지 먼저 써 보기"(2026-11-24). 서버에 아무것도 보내지 않고 이 폰에만 담아 둬요.
 * [새에게 맡기기]를 누르면 onReady → 가입 버튼이 나오고, 가입하면 편지 쓰기 화면에 그대로 채워져요.
 */
export default function TrialLetter({ onReady, onBack, presetTo, replyId, invitedBy, mission }: { onReady: () => void; onBack: () => void; /** 답장이면 받는 사람이 정해져 있어요 */ presetTo?: string; replyId?: string; /** 친구의 "같이 하자" 링크로 왔으면 그 친구 이름 */ invitedBy?: string; /** 30일 편지 챌린지 미션 번호 */ mission?: number }) {
  // 2026-12-07 대표님 "처음 온 사람이 무조건 머무르게": 쓰기 화면까지 와서 한 글자도 안 쓰고 나가는 사람이 대부분(하루 20명 중 0~3명만 씀)
  // → 받는 사람·첫 줄을 미리 채워 두어 버튼 한 번이면 새가 출발. 칩을 누르면 바꾸고, 직접 고쳐 써도 돼요
  const [to, setTo] = useState(presetTo ?? invitedBy ?? "오랜 친구");
  const [message, setMessage] = useState(presetTo ? "고마워. 편지 잘 받았어. 기다린 만큼 더 반가웠어." : invitedBy ? "같이 하자길래 나도 보내 본다 🕊 잘 지내지?" : "요즘 잘 지내? 문득 보고 싶어서 편지 써.");
  // 초대 링크 이름이 늦게 들어와도(화면을 먼저 그린 뒤) 받는 사람·첫 줄을 맞춰요
  const ms = mission ? missionOf(mission) : null;
  useEffect(() => { if (ms && !presetTo && !invitedBy) { setTo(ms.to); setMessage(ms.starter); } }, [ms, presetTo, invitedBy]);
  useEffect(() => { if (invitedBy && !presetTo) { setTo(invitedBy); setMessage("같이 하자길래 나도 보내 본다 🕊 잘 지내지?"); } }, [invitedBy, presetTo]);
  const [birdId, setBirdId] = useState("pigeon");
  // 2026-12-01 대표님: 새는 한 줄에 다 보이게, 매·밤 부엉이는 "가입 혜택"으로 보여 주기(가입은 보낼 때 어차피 1초)
  const night = isNight(Date.now());
  const birds = night ? pickableBirds() : [...pickableBirds(), getBird("owl")];
  const PERK = new Set(["hawk", "owl"]);
  useEffect(() => {
    const d = readTrialDraft();
    if (d && (d.replyId ?? "") === (replyId ?? "")) { if (!presetTo) setTo(d.to); setMessage(d.message); setBirdId(usableBird(d.birdId)); }
  }, [presetTo, replyId]);
  const ok = message.trim().length > 0;
  // 2026-12-01 대표님 "홍보 영상처럼 재미있게, 처음 쓰는 사람이 안 나가게": 비둘기 요원 + 눌러서 바로 채우는 한 줄
  const STARTERS: [string, string][] = [
    ["🥺 보고 싶어", "요즘 잘 지내? 문득 보고 싶어서 편지 써."],
    ["🙏 미안해", "그때 말 못 한 거, 미안해. 카톡으로는 너무 가벼울 것 같아서 편지로 보내."],
    ["💛 고마워", "늘 고마워. 말로는 잘 못 해서 편지로 전해."],
    ["👋 잘 지내?", "잘 지내? 오랜만이야. 갑자기 네 생각이 나서."],
  ];
  const WHO = ["엄마", "아빠", "오랜 친구", "헤어진 그 사람", "멀리 사는 친구"];
  const bird = birds.find((b) => b.id === birdId) ?? birds[0];

  return (
    <main className="start trial">
      {presetTo
        ? <button type="button" className="trial-back" onClick={onBack} aria-label="뒤로">‹</button>
        : <button type="button" className="trial-login" onClick={onBack}>이미 가입했어요 · 로그인</button>}
      <div className="trial-hero">
        <img src="/agent-pigeon.webp" alt="선글라스 낀 비둘기 요원이 편지를 받는 장면" />
        <div className="trial-hero-cap"><b>🕶 비둘기 요원 대기 중</b><br />편지 한 통이면 실제 거리만큼 날아가 전해요</div>
      </div>
      {ms && !presetTo && !invitedBy && <p className="trial-invited">📮 <b>30일 편지 챌린지 · {mission}일차</b><br />오늘의 미션: <b>{ms.title}</b> · 받는 사람·첫 줄은 채워 뒀어요, 고쳐 써도 좋아요{mission! < CHALLENGE_DAYS ? " · 내일 미션은 내일 공개!" : " · 마지막 날!"}</p>}
      {invitedBy && !presetTo && <p className="trial-invited">💌 <b>{invitedBy}</b>님이 &ldquo;새편지 같이 하자&rdquo;고 보냈어요<br />아래 편지 그대로 버튼만 누르면 {invitedBy}님에게 날아가요</p>}
      <h1 className="trial-h">{presetTo ? `${presetTo}님에게 답장 ✉️` : invitedBy ? `${invitedBy}님에게 답장 ✉️` : "누구에게 쓸까요? ✉️"}</h1>
      <p className="trial-sub">{presetTo ? "가입 없이 먼저 써 보세요. 보낼 때만 1초 가입이에요." : "가입 없이 써서 바로 보낼 수 있어요."}</p>

      {!presetTo && <>
        <label className="trial-lbl" htmlFor="trial-to">받는 사람</label>
        <input id="trial-to" className="field trial-to" value={to} onChange={(e) => setTo(e.target.value.slice(0, 20))} placeholder="예: 엄마, 오랜 친구" autoComplete="off" />
        {!invitedBy && <div className="trial-chips" aria-label="받는 사람 빨리 고르기">{WHO.map((w) => <button key={w} type="button" className={to === w ? "on" : ""} onClick={() => setTo(w)}>{w}</button>)}</div>}
      </>}

      <label className="trial-lbl" htmlFor="trial-msg">편지 <span className="trial-note">(눌러서 첫 줄 채우기)</span></label>
      <div className="trial-chips" aria-label="첫 줄 빨리 쓰기">{STARTERS.map(([k, v]) => <button key={k} type="button" className={message === v ? "on" : ""} onClick={() => setMessage((m) => (!m.trim() || STARTERS.some(([, x]) => x === m) ? v : `${m.trimEnd()}\n${v}`))}>{k}</button>)}</div>
      <textarea id="trial-msg" className="field trial-msg" value={message} maxLength={MAX_LETTER_CHARS}
        onChange={(e) => setMessage(e.target.value)} placeholder={"요즘 잘 지내?\n문득 생각나서 편지 써."} />

      <div className="trial-lbl">편지를 물고 갈 새 <span className="trial-note">(서울→부산이면)</span></div>
      <div className="trial-birds" role="radiogroup" aria-label="새 고르기">
        {birds.map((b) => (
          <button key={b.id} type="button" role="radio" aria-checked={b.id === birdId} disabled={b.id === "owl" && !night} className={`trial-bird${b.id === birdId ? " on" : ""}`} onClick={() => setBirdId(b.id)}>
            {PERK.has(b.id) && <i className="perk">🎁 가입 혜택</i>}
            <BirdIcon id={b.id} size={40} />
            <b>{b.name}</b>
            <span>{b.id === "owl" && !night ? "밤 7시~" : formatMinutes(b.minutesSeoulBusan)}</span>
          </button>
        ))}
      </div>
      <p className="trial-wait"><b>{bird.name}</b> · {birdFun(bird.id)}<br />🌧 비가 오면 늦고, 🌲 가끔 나무에 걸려도… 편지는 반드시 도착해요</p>
      {PERK.has(bird.id) && <p className="trial-perk">🎁 <b>{bird.name}</b>는 가입하면 쓸 수 있는 새예요. 보낼 때 1초 가입이면 바로 출동해요!</p>}
      {ok && <p className="trial-mission">📁 미션: <b>{(presetTo || to.trim() || "그 사람")}</b>에게 편지를 전하라 · {bird.name} 요원 출동 준비 완료</p>}

      {/* 2026-12-10 써 보기 9 → 맡기기 3: "엄마에게 어떻게 가지?"가 막힌다고 보고(가정), 버튼 아래에 전해지는 길을 한 줄로 */}
      <div className="trial-go-bar">
      <button type="button" className="sbtn trial-go" disabled={!ok}
        onClick={() => { saveTrialDraft({ to: to.trim(), message, birdId, ...(replyId ? { replyId } : {}) }); onReady(); }}>
        🕊 {presetTo ? "답장 맡기기" : `${to.trim() || "그 사람"}에게 ${bird.name} 보내기`}
      </button>
      {!ok ? <p className="trial-fine">한 줄만 써도 괜찮아요</p> : <p className="trial-fine">누르면 편지 링크가 생겨요 → 카톡으로 그 사람에게 전하면 끝 · 고쳐 써도 좋아요</p>}
      </div>
      {/* 2026-12-08: 소개 페이지를 건너뛰고 바로 여기로 오니, 앱으로 받고 싶은 사람 길은 맨 아래 작게 */}
      {!presetTo && (
        <p className="trial-apps">📲 앱으로: <a href={STORE.iosUrl}>앱스토어</a>{STORE.android && <> · <a href={playUrl("trial")}>구글 플레이</a></>} · <a href="/welcome?about=1">새편지가 뭐예요?</a></p>
      )}
    </main>
  );
}
