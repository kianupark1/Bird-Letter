"use client";
import { track } from "@/lib/funnel";
import { reportError } from "@/lib/reportError";
import { openAppOrStore } from "@/lib/openApp";
import Link from "next/link";
import { useEffect, useState } from "react";
import JourneyMap from "@/components/JourneyMap";
import { getBird, mishapText } from "@/lib/birds";
import { elapsedAtFraction, mishapMessage } from "@/lib/flight";
import { weatherFlying } from "../../core/weather";
import { getRoute, routePosition } from "@/lib/routes";
import { formatMinutes } from "@/lib/geo";
import Countdown from "@/components/Countdown";
import { announceReceived, letterProgress, markOpened, useLetters, useNow, type Letter } from "@/lib/letters";
import { withEulReul, withIGa } from "@/lib/korean";
import { ensureUser } from "@/lib/firebase/client";
import { befriendSender } from "@/lib/firebase/friends";
import { rememberSender } from "@/lib/linkSenders";
import { readProfile } from "@/lib/settings";
import * as remote from "@/lib/firebase/remote";
import { IS_TOSS, letterHref } from "@/lib/target";
import BirdIcon from "@/components/BirdIcon";
import LetterReveal from "@/components/Unroll";
import { savePolaroid } from "@/lib/photo";
import { dateTimeText, isScheduled, whenText } from "../../core/schedule";
import InstallCard from "@/components/InstallCard";
import PhoneLogin from "@/components/PhoneLogin";
import { PHONE_LOGIN_READY } from "@/lib/firebase/phone";
import { KAKAO_SHARE_READY, shareToKakao } from "@/lib/kakaoShare";
import { KAKAO_LOGIN_READY, startKakaoLogin } from "@/lib/firebase/kakao";
import { NAVER_LOGIN_READY, startNaverLogin } from "@/lib/firebase/naver";
import { linkAccount, type LoginKind } from "@/lib/firebase/link";
import { STORE } from "@/lib/release";
import { storeFor, type StoreBtn } from "../../core/storeLinks";
import { WELCOME_FROM } from "../../core/welcome";
import TrialLetter from "@/components/TrialLetter";
import { readTrialDraft } from "@/lib/trialDraft";

const clock = (ms: number) => whenText(ms); // 오늘이 아니면 "내일"·날짜까지

/** 링크로 들어온 받는 사람의 화면에 필요한 정보 */
type Incoming = { state: "loading" } | { state: "missing" } | { state: "ok"; meta: remote.Meta; /** 로그인 전(임시 계정)에 연 사람 */ guest: boolean };

/** 편지 화면 본문. 웹은 /letter/[id], 토스는 /letter?id= 가 이 컴포넌트를 불러 쓴다. */
export default function LetterView({ id }: { id: string }) {
  const { letters, ready, backend, fastForward, cancel } = useLetters();
  const now = useNow(5000);
  const [demo, setDemo] = useState(false);
  const [incoming, setIncoming] = useState<Incoming>({ state: "loading" });
  const [body, setBody] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [loginTick, setLoginTick] = useState(0); // 구글·애플로 받은 뒤 다시 확인
  // 가입 없이 답장 먼저 쓰기(2026-11-24 대표님 "셋 다 해"): off → write(답장 쓰기) → ready(1초 가입하면 바로 날아가요)
  const [replyStage, setReplyStage] = useState<"off" | "write" | "ready">("off");
  useEffect(() => { if (readTrialDraft()?.replyId === id) setReplyStage("ready"); }, [id]);
  const [phoneOn, setPhoneOn] = useState(false); // 문자로 받기(휴대폰 번호 인증) 시트
  const [busy, setBusy] = useState<LoginKind | null>(null);
  const [store, setStore] = useState<StoreBtn | null>(null);
  const [webRead, setWebRead] = useState(false); // 받은 뒤 "앱 없이 여기서 읽기"를 눌렀는지
  useEffect(() => { if (!IS_TOSS) setStore(storeFor(navigator.userAgent, STORE, "letter")); }, []);
  const mine = letters.find((l) => l.id === id);

  // 주소 끝에 ?demo=1을 붙였을 때만 "빨리 감기"를 보여준다(일반 사용자에게는 숨김, 내 폰 저장 상태에서만 동작)
  useEffect(() => {
    setDemo(!IS_TOSS && new URLSearchParams(window.location.search).has("demo"));
  }, []);

  // 내가 보낸 편지가 아니면, 링크로 받은 편지로 보고 서버에서 불러온다.
  // 날아오는 모습과 (도착 뒤) 내용은 로그인 없이도 보여요. "받는 사람"으로 등록은 로그인한 계정으로만 해요:
  // 임시 계정으로 등록하면 나중에 앱을 깔고 카카오로 로그인했을 때 그 편지가 편지함에 없어서요(카카오페이 송금 받기와 같은 방식).
  useEffect(() => {
    if (!ready || backend !== "firebase" || mine) return;
    let off = false;
    (async () => {
      // 서버가 늦거나 잠깐 끊기면 "불러오는 중"에서 멈추지 않게 몇 번 더 시도해요(2026-11-17)
      let meta: remote.Meta | null = null;
      for (let n = 0; ; n++) {
        try { meta = await remote.getMeta(id); break; } catch (e) { if (off) return; if (n >= 3) { reportError(e, "letter-meta"); return setIncoming({ state: "missing" }); } await new Promise((r) => setTimeout(r, [1000, 2500, 5000][n])); }
      }
      if (off) return;
      if (!meta) return setIncoming({ state: "missing" });
      let user: Awaited<ReturnType<typeof ensureUser>>;
      try { user = await ensureUser(); } catch { if (!off) setIncoming({ state: "ok", meta, guest: true }); return; }
      const guest = user.isAnonymous;
      if (meta.fromUid !== user.uid && !meta.recipientUid) {
        const sender = { uid: meta.fromUid, name: meta.fromName };
        // 로그인 전이면 기억만 해 두고, 로그인하면(이 화면이든 나중에 홈이든) 내 편지함으로 받고 보낸 사람과 친구가 돼요
        if (guest) rememberSender(user.uid, sender, id);
        else {
          try {
            await remote.claim(id);
            meta.recipientUid = user.uid;
            announceReceived(meta);
            const me = readProfile();
            void befriendSender(sender, me.nickname, me.avatarBird || undefined, me.photo).catch(() => {});
          } catch {}
        }
      }
      if (guest && meta.fromUid !== user.uid) track("link_open");
      if (!off) setIncoming({ state: "ok", meta, guest: guest && meta.fromUid !== user.uid });
    })();
    return () => {
      off = true;
    };
  }, [ready, backend, mine, id, loginTick]);

  const meta = incoming.state === "ok" ? incoming.meta : null;
  const view: (Letter & { fromName?: string; fromUid?: string }) | null = mine
    ? mine
    : meta
      ? { id: meta.id, to: meta.toName, routeId: meta.routeId, birdId: meta.birdId, message: body ?? "", sentAt: meta.sentAt, arriveAt: meta.arriveAt, fromName: meta.fromName, fromUid: meta.fromUid, ...(meta.weather ? { weather: meta.weather } : {}) }
      : null;
  const isRecipient = !mine && !!meta;
  const guest = incoming.state === "ok" && incoming.guest;
  const mineNow = isRecipient && !guest && !!meta?.recipientUid; // 로그인해서 내 편지함으로 받은 편지
  const arrivedNow = view ? letterProgress(view, now).done : false;
  // 앱이 없는 사람이 링크로 받은 편지는 내용을 "새편지 앱에서" 열게 해요(2026-11-12 대표님: "궁금하면 깔아서 보게끔").
  // 날아오는 모습·도착은 누구나 보고, 내용은 ①로그인(카카오로 받기 = 내 편지함에 들어감) ②앱 받기 순서. 어르신용으로 "앱 없이 여기서 읽기"도 남겨 둠.
  // 앱 안·컴퓨터(스토어 버튼 없음)에서는 로그인만 하면 바로 열려요
  // 2026-11-16 성장 ③(대표님 "가자"): 도착한 편지는 가입 없이 바로 읽고, 답장할 때 카카오로 가입해요(가입부터 하라고 하면 많이 떠나요)
  const lockForApp = isRecipient && !IS_TOSS && ((guest && !arrivedNow) || (!guest && !!store && !webRead));
  // 써 둔 답장을 들고 가입해서 돌아오면(내 편지함에 받아진 뒤) 답장 화면으로 가서 그대로 채워요
  useEffect(() => {
    if (!mineNow || readTrialDraft()?.replyId !== id) return;
    track("reply_join");
    window.location.assign(`/send?reply=${encodeURIComponent(id)}&draft=1`);
  }, [mineNow, id]);

  // 받는 사람은 도착 시각이 지난 뒤에만 서버가 내용을 줌
  useEffect(() => {
    if (!isRecipient || !arrivedNow || body !== null) return;
    let off = false;
    const get = (n: number) => remote.getBody(id).then((m) => {
      if (off) return;
      if (m !== null) setBody(m);
      else if (n < 3) setTimeout(() => get(n + 1), [1500, 3000, 6000][n]); // 막 도착한 편지는 서버 시계가 조금 늦을 수 있어요
    }).catch(() => { if (!off && n < 3) setTimeout(() => get(n + 1), 2000); });
    get(0);
    return () => { off = true; };
  }, [isRecipient, arrivedNow, body, id]);

  // 받는 사람이 도착한 편지를 열어 보면 목록의 "새 편지" 표시를 꺼요
  useEffect(() => {
    if (isRecipient && arrivedNow) markOpened(id);
  }, [isRecipient, arrivedNow, id]);

  // 사진: 내 폰 저장이면 편지에 들어 있고, 서버면 도착한 뒤(보낸 사람은 언제든) 불러와요
  useEffect(() => {
    if (!view || !arrivedNow) return;
    if (mine?.photos?.length) { setPhotos(mine.photos); return; }
    if (backend !== "firebase") return;
    let off = false;
    remote.getPhotos(id).then((p) => { if (!off) setPhotos(p); });
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrivedNow, backend, id, mine?.photos]);

  if (!ready || (!mine && backend === "firebase" && incoming.state === "loading"))
    return (
      <main className="app">
        <div className="empty" role="status">편지를 불러오는 중이에요...</div>
      </main>
    );
  if (!view)
    return (
      <main className="app">
        <div className="empty">편지를 찾을 수 없어요.<br />아직 출발하지 않은 예약 편지라면, 출발한 뒤에 볼 수 있어요.</div>
        {!IS_TOSS && <Link href="/" className="ghost">홈으로</Link>}
      </main>
    );

  const bird = getBird(view.birdId);
  const route = getRoute(view.routeId);
  const pr = letterProgress(view, now);
  const pos = routePosition(route, pr.p);
  const nextIdx = pos.nextIdx;
  const arriveAt = view.arriveAt ?? view.sentAt + pr.total * 60000;
  const dest = route.to.name;
  // 다음 지점까지: 멈춰 있는 중이면 멈춤이 풀리는 시각부터, 아니면 지금부터 계산
  const nextAt = pos.next ? view.sentAt + elapsedAtFraction(pr.plan, route.fractions[pos.nextIdx]) : 0;
  const nextMin = pos.next ? Math.max(1, Math.ceil((nextAt - now) / 60000)) : 0;
  const mishap = pr.mishap;
  const mishapDone = !!mishap && !pr.stalled && pr.p > mishap.at;
  const mishapMsg = mishap ? mishapMessage(mishap.kind, bird.name) : null;

  // 예약한 편지: 출발하기 전에는 두루마리가 말려 있고, 취소할 수 있어요(받는 사람에게는 보이지 않아요)
  if (mine && isScheduled(mine.sentAt, now)) {
    const dep = mine.sentAt;
    const doCancel = async () => {
      try { await cancel(mine.id); window.location.assign("/"); }
      catch { setNotice("예약을 취소하지 못했어요. 잠시 후 다시 시도해 주세요."); setConfirmCancel(false); }
    };
    return (
      <main className="app">
        <h1>{mine.to}에게 보낼 편지</h1>
        <p className="sub"><BirdIcon id={bird.id} size={24} className="inline" /> {bird.name} · {route.title} · {route.km}km</p>
        <div className="sched-card">
          <BirdIcon id={bird.id} size={96} letter className="bob" />
          <div className="when">{dateTimeText(dep)}에 출발해요</div>
          <div className="small">{dateTimeText(arriveAt)}쯤 도착할 예정이에요.</div>
          <div className="small">출발하기 전까지는 받는 사람에게 보이지 않아요. 새가 날아갈 때까지 조금만 기다려 주세요.</div>
        </div>
        <div className={`scrollwrap`}>
          <div className="unroll" aria-hidden><div className="u-rod" /><div className="u-body" /><div className="u-rod" /></div>
        </div>
        {mine.photos && mine.photos.length > 0 && <div className="small" style={{ textAlign: "center" }}>폴라로이드 사진 {mine.photos.length}장이 함께 말려 있어요.</div>}
        {!confirmCancel ? (
          <button className="ghost" onClick={() => setConfirmCancel(true)}>예약 취소하기</button>
        ) : (
          <div className="sched-card">
            <div className="small">예약을 취소하면 편지가 지워져요. 되돌릴 수 없어요.</div>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="cta" style={{ flex: 1 }} onClick={doCancel}>취소할게요</button>
              <button className="ghost" style={{ flex: 1 }} onClick={() => setConfirmCancel(false)}>그대로 둘게요</button>
            </div>
          </div>
        )}
        {notice && <div className="small" role="status" style={{ textAlign: "center" }}>{notice}</div>}
        {!IS_TOSS && <Link href="/" className="ghost">홈으로</Link>}
      </main>
    );
  }

  const share = async () => {
    // 토스 빌드의 공유 링크 방식(intoss://)은 아직 정하지 않았다(확인 필요). 지금은 웹 초대 링크 형식을 그대로 둔다.
    const url = `${location.origin}${letterHref(view.id)}`;
    try {
      if (KAKAO_SHARE_READY && (await shareToKakao(view.id, bird.name))) return; // 카카오링크가 앱 열기에 가장 확실함
      if (navigator.share) await navigator.share({ title: "새 편지가 날아가고 있어요", text: `${bird.name}가 편지를 물고 날아가고 있어요.`, url });
      else {
        await navigator.clipboard.writeText(url);
        setNotice("링크를 복사했어요. 받는 사람에게 붙여넣어 보내 주세요.");
      }
    } catch {}
  };
  // 받는 사람: 로그인 한 번으로 내 편지함에 받기(카카오는 카카오 화면에 갔다가 이 편지로 돌아와요)
  const receive = async (kind: LoginKind) => {
    if (kind === "kakao") { startKakaoLogin(letterHref(id)); return; }
    if (kind === "naver") { startNaverLogin(letterHref(id)); return; }
    setBusy(kind);
    const r = await linkAccount(kind);
    setBusy(null);
    if (r.ok) setLoginTick((t) => t + 1);
    else setNotice(r.message);
  };
  const report = async () => {
    if (!window.confirm("이 편지를 신고할까요? 운영자가 확인해요.")) return;
    try {
      await remote.reportLetter(view.id, "사용자 신고");
      setNotice("신고가 접수됐어요.");
    } catch {
      setNotice("신고하지 못했어요. 잠시 후 다시 시도해 주세요.");
    }
  };
  const block = async () => {
    if (!view.fromUid || !window.confirm("이 사람을 차단할까요? 앞으로 이 사람의 편지는 받은 편지함에 보이지 않아요.")) return;
    try {
      await remote.blockSender(view.fromUid);
      setNotice("차단했어요.");
    } catch {
      setNotice("차단하지 못했어요. 잠시 후 다시 시도해 주세요.");
    }
  };

  const recvCard = isRecipient && guest && !IS_TOSS ? (
        <div className="recvcard">
          {/* 2026-12-02 대표님: 받는 사람은 앱 없이도 보지만, 편하게 쓰려면 앱으로(폰이면 앱 받기가 맨 위) */}
          {store && replyStage !== "ready" && (
            <div className="recv-app">
              <b>📲 {pr.done ? "답장은 앱에서 더 편해요" : "앱으로 받으면 도착할 때 알려 줘요"}</b>
              <span>도착 알림 · 답장 · 내 편지함이 카톡처럼 한곳에 모여요. 무료예요.<br />카카오로 받아 두면 앱에서도 이 편지가 그대로 있어요.</span>
              {/* 먼저 받아 둬야(내 편지함) 앱을 깔아도 편지가 안 사라져요 → 받은 뒤 아래 [앱에서 편지 열기] 카드가 떠요 */}
              <button type="button" className="sbtn kakao" onClick={() => { track("recv_app"); void receive("kakao"); }} disabled={busy !== null || !KAKAO_LOGIN_READY}>
                <span aria-hidden>💬</span> 카카오로 받고 앱으로 열기
              </button>
            </div>
          )}
          {pr.done && replyStage === "off" && (
            <button type="button" className={store ? "ghost" : "sbtn trial-go"} onClick={() => { track("reply_open"); setReplyStage("write"); }}>↩ {store ? "앱 없이 여기서 답장 써 보기" : "가입 없이 답장 먼저 쓰기"}</button>
          )}
          <b>{pr.done && replyStage === "ready" ? "✉️ 답장이 준비됐어요! 1초 가입하면 바로 날아가요" : pr.done ? `💌 ${view.fromName || "보낸 사람"}님에게 답장하고 싶다면` : `💌 ${withIGa(view.fromName || "누군가")} 보낸 편지가 날아오고 있어요`}</b>
          <span>{pr.done && replyStage === "ready" ? "쓴 답장은 그대로 남아요 · 이 편지도 내 편지함에 들어가요" : pr.done ? "카카오 버튼 한 번이면 가입 끝이에요. 이 편지가 내 편지함에 들어가고, 나도 새에게 답장을 맡길 수 있어요." : "도착하면 여기서 바로 열어 볼 수 있어요. 카카오로 받아 두면 내 편지함에 들어가고, 도착할 때 알림도 와요."}</span>
          <button type="button" className="sbtn kakao" onClick={() => void receive("kakao")} disabled={busy !== null || !KAKAO_LOGIN_READY}>
            <span aria-hidden>💬</span> {pr.done && replyStage === "ready" ? "카카오로 1초 가입하고 답장 날리기" : pr.done ? "카카오로 가입하고 답장하기" : "카카오로 받아 두기"}
          </button>
          <div className="recv-more">
            {NAVER_LOGIN_READY && <button type="button" className="linkbtn" onClick={() => void receive("naver")} disabled={busy !== null}>네이버로 받기</button>}
            <button type="button" className="linkbtn" onClick={() => void receive("google")} disabled={busy !== null}>{busy === "google" ? "여는 중…" : "구글로 받기"}</button>
            <button type="button" className="linkbtn" onClick={() => void receive("apple")} disabled={busy !== null}>{busy === "apple" ? "여는 중…" : "애플로 받기"}</button>
            {PHONE_LOGIN_READY && <button type="button" className="linkbtn" onClick={() => setPhoneOn(true)} disabled={busy !== null}>문자로 받기</button>}
          </div>
          {/* 2026-12-08 대표님 "유료는 나중에, 사람부터": 받은 사람도 가입 없이 바로 자기 편지를 보내 보게(받은 사람 → 보내는 사람).
              12/8 저녁 숫자: 받은 링크 열기 38 → 나도 보내기 3 → 편지를 다 읽은 뒤에는 눈에 띄는 큰 버튼으로 */}
          {replyStage !== "ready" && (
            <a href="/?try=1" className={`recv-send ${pr.done ? "sbtn trial-go" : "cta ghost"}`} onClick={() => track("recv_send")}>🕊 {pr.done ? "나도 누군가에게 편지 보내 보기" : "기다리는 동안, 나도 한 통 보내 보기"} <small>가입 없이</small></a>
          )}
          {phoneOn && <PhoneLogin title="문자로 받기" onClose={() => setPhoneOn(false)} onDone={() => { setPhoneOn(false); setLoginTick((t) => t + 1); }} />}
        </div>
  ) : null;

  if (replyStage === "write" && guest && view) {
    return <TrialLetter presetTo={view.fromName || "보낸 사람"} replyId={id}
      onBack={() => setReplyStage("off")} onReady={() => { track("reply_ready"); setReplyStage("ready"); window.scrollTo(0, 0); }} />;
  }

  return (
    <main className="app">
      <h1>{isRecipient ? `${withIGa(view.fromName || "누군가")} 보낸 편지` : `${view.to}에게 가는 편지`}</h1>
      <p className="sub"><BirdIcon id={bird.id} size={24} className="inline" /> {bird.name} · {route.title} · {route.km}km</p>

      <JourneyMap route={route} p={pr.p} birdId={bird.id} fx />

      {!pr.done && recvCard}
      {mineNow && store && !webRead && (
        <div className="recvcard">
          <b>내 편지함에 받았어요 💌</b>
          <span>{pr.done ? "이제 새편지 앱에서 열어 보세요. " : ""}앱을 받아 <b>같은 계정(카카오)</b>으로 시작하면 이 편지가 그대로 있어요.{pr.done ? "" : " 도착하면 알림도 와요."}</span>
          <a href={store.url} className="cta big" onClick={(e) => openAppOrStore(e, store.url)}>📲 앱에서 편지 열기</a>
          {pr.done && <button type="button" className="linkbtn" onClick={() => setWebRead(true)}>앱 없이 여기서 읽기</button>}
        </div>
      )}

      {!pr.done && (
        <>
        <div className="where" role="status" aria-live="polite">
          <BirdIcon id={bird.id} size={56} letter className="bob" />
          <div>
            {pr.stalled && mishapMsg ? (
              <>
                <div className="now">{mishapMsg.title}</div>
                <div className="next">{mishapMsg.body}</div>
              </>
            ) : (
              <>
                <div className="now">{pr.p <= 0.001 ? `${route.points[0].name}에서 막 출발했어요` : `지금 ${withEulReul(pos.passed.name)} 지나는 중`}</div>
                {pos.next && <div className="next">다음 {pos.next.name}까지 약 {formatMinutes(nextMin)}</div>}
              </>
            )}
          </div>
        </div>
        {view?.weather && !pr.stalled && (
          <div className="small" style={{ textAlign: "center" }}>{weatherFlying(view.weather, bird.name)} · 편지는 꼭 도착해요</div>
        )}
        {mishapDone && mishapMsg && (
          <div className="small" style={{ textAlign: "center" }}>
            {mishap!.kind === "tree" ? "가는 길에 나무에 걸렸다가 빠져나왔어요." : "가는 길에 길을 잃었다가 다시 찾았어요."}
          </div>
        )}
        </>
      )}

      {pr.done ? (
        <>
          <div className={`arrived ${bird.id === "magpie" ? "special" : ""}`}>
            {bird.id === "magpie" && (
              <div className="confetti" aria-hidden>
                {[4, 12, 20, 80, 88, 96, 8, 92].map((left, n) => (
                  <i key={n} className={n % 2 ? "petal" : "spark"} style={{ left: `${left}%`, animationDelay: `${n * 0.3}s` }} />
                ))}
              </div>
            )}
            <div className="bubble" style={{ display: "inline-block" }}>짹짹! {bird.id === "magpie" ? "반가운 소식이에요!" : "편지가 도착했어요!"}</div>
            <div className="big landing"><BirdIcon id={bird.id} size={112} letter /></div>
            <h2 style={{ margin: "10px 0 0", opacity: 1 }}>
              {bird.id === "magpie" ? "반가운 소식이 도착했어요!" : "편지가 도착했어요!"}
            </h2>
            <div className="small">
              {bird.id === "magpie"
                ? `까치가 ${dest}에서 반갑게 울었어요. 아침 까치가 울면 반가운 손님이 온다더니!`
                : `${bird.name}가 ${dest}에 내려앉았어요.`}
            </div>
          </div>
          {lockForApp ? (
            <div className="applock" role="note">
              <div className="applock-env" aria-hidden>💌</div>
              <b>편지가 봉투 안에 있어요</b>
              <span>{guest ? "위의 ‘카카오로 받고 열기’를 누르면 내 편지함에 들어가요" : "새편지 앱에서 열어 보세요"}</span>
            </div>
          ) : (
          <LetterReveal
            message={view.message}
            photos={photos}
            caption={`${bird.name}가 물고 온 사진`}
            sub={`${route.title} · ${dateTimeText(arriveAt)}`}
            loading={isRecipient}
            onSave={async (src) => {
              try {
                const r = await savePolaroid(src, `${bird.name}가 물고 온 사진`, `${route.title} · ${dateTimeText(arriveAt)}`);
                setNotice(r === "downloaded" ? "폴라로이드를 저장했어요. 내려받은 파일을 확인해 주세요." : "저장 창에서 '이미지 저장'을 눌러 주세요.");
              } catch { setNotice("저장하지 못했어요. 잠시 후 다시 시도해 주세요."); }
            }}
          />
          )}
        </>
      ) : (
        <>
          <div className="eta">
            <div className="top">
              <span>도착까지</span>
              <b><Countdown to={arriveAt} /></b>
            </div>
            <div className="progress"><i style={{ width: `${pr.p * 100}%` }} /></div>
            <div className="meta">{clock(arriveAt)} 도착 예정 · {Math.round(pr.p * 100)}% 날아왔어요</div>
            <div className="meta">{bird.name}는 시속 약 {bird.kmh}km로 날아요 · {mishapText(bird)}</div>
          </div>
          <ol className="timeline" aria-label="지나는 곳과 예상 시각">
            {route.points.map((pt, i) => {
              const passed = i <= pos.passedIdx && pr.p > 0.001 || i === 0;
              const at = view.sentAt + elapsedAtFraction(pr.plan, route.fractions[i]);
              const isLast = i === route.points.length - 1;
              const label = i === 0 ? `출발 ${clock(at)}` : isLast ? `도착 예정 ${clock(at)}` : passed ? `지남 ✓ ${clock(at)}` : `예상 ${clock(at)}`;
              return (
                <li key={`${pt.name}-${i}`} className={passed ? "passed" : i === nextIdx ? "next" : ""}>
                  <span className="tdot" aria-hidden />
                  <span>{(i === 0 || isLast) && pt.sub ? `${pt.sub} ${pt.name}` : pt.name}</span>
                  <span className="t">{label}</span>
                </li>
              );
            })}
          </ol>
          {isRecipient && <div className="small" style={{ textAlign: "center" }}>편지는 도착 시각이 지나야 열려요.</div>}
          {demo && backend === "local" && (
            <button className="linkbtn" onClick={() => fastForward(view.id, Math.max(5, Math.ceil(pr.total / 4)))}>
              데모: 시간 빨리 감기
            </button>
          )}
        </>
      )}

      {pr.done && recvCard}
      {/* 스토어에 앱이 나오면 "앱 받기" 하나만(홈 화면 추가와 둘이면 헷갈려요). 그 전에는 홈 화면 추가가 앱 대신이에요 */}
      {!store && <InstallCard />}

      {backend === "firebase" && !isRecipient && !mine?.toUid && (
        <button className="ghost" onClick={share}>{KAKAO_SHARE_READY ? "카카오톡으로 보내기" : "받는 사람에게 링크 보내기"}</button>
      )}
      {mine?.toUid && <div className="small" style={{ textAlign: "center" }}>친구의 새편지함으로 바로 날아가고 있어요.</div>}
      {isRecipient && !guest && pr.done && backend === "firebase" && !IS_TOSS && view.fromUid !== WELCOME_FROM && (
        <Link href={`/send?reply=${view.id}`} className="cta">↩ 답장하기</Link>
      )}
      {isRecipient && view.fromUid !== WELCOME_FROM && (
        <div style={{ display: "flex", gap: 8 }}>
          <button className="ghost" onClick={report}>신고하기</button>
          <button className="ghost" onClick={block}>이 사람 차단</button>
        </div>
      )}
      {notice && <div className="small" role="status" style={{ textAlign: "center" }}>{notice}</div>}
      {!IS_TOSS && <Link href="/" className="ghost">홈으로</Link>}
    </main>
  );
}
