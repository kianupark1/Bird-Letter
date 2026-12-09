"use client";
import { quickPosition } from "@/lib/fastGeo";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { BIRDS, getBird, mishapShort, mishapText, pickableBirds, usableBird } from "@/lib/birds";
import { getRoute, routeIdOf } from "@/lib/routes";
import { getPlace } from "../../../core/places";
import { locate as findDistrict } from "../../../core/districts";
import { formatMinutes, travelMinutes } from "@/lib/geo";
import { useLetters } from "@/lib/letters";
import { useProfile } from "@/lib/settings";
import { listFriends, type Friend } from "@/lib/firebase/friends";
import { ensureUser, firebaseEnabled } from "@/lib/firebase/client";
import { getMeta } from "@/lib/firebase/remote";
import Link from "next/link";
import JourneyMap from "@/components/JourneyMap";
import PlaceField from "@/components/PlaceField";
import BirdIcon from "@/components/BirdIcon";
import { IS_TOSS, letterHref } from "@/lib/target";
import { roomHref } from "@/lib/room";
import { isUnnamed, unnamedLabel } from "../../../core/threads";
import { birdFx } from "@/lib/chirp";
import { suggestNames } from "../../../core/nameSearch";
import { withIGa } from "@/lib/korean";
import { contactPickerSupported, pickContact, smsHref } from "@/lib/contactInvite";
import { MAX_LETTER_CHARS, MAX_PHOTOS } from "@/lib/limits";
import { compressPhoto } from "@/lib/photo";
import { clearTrialDraft, readTrialDraft } from "@/lib/trialDraft";
import { KAKAO_SHARE_READY, shareToKakao } from "@/lib/kakaoShare";
import { track } from "@/lib/funnel";
import InviteImagine from "@/components/InviteImagine";
import { birdFun } from "../../../core/fun";
import { useAutoHome } from "@/lib/autoHome";
import { announceSent } from "@/components/PushAsk";
import { MAX_SCHEDULE_DAYS, dateTimeText, fromInputValue, toInputValue, validateDepart } from "../../../core/schedule";

export default function Send() {
  return (
    <Suspense fallback={<main className="app" />}>
      <SendForm />
    </Suspense>
  );
}

function SendForm() {
  const router = useRouter();
  const { add, letters, received } = useLetters();
  const { profile, ready: profileReady, update } = useProfile();
  // ?bird=bungbungi 처럼 새를 미리 골라서 들어올 수 있음
  const params = useSearchParams();
  const preset = params.get("bird");
  // 주소 끝에 ?test=1을 붙이면 600배 빠르게 날아가요(직접 써 보는 시험용, 실제 새 속도라 60배로는 너무 오래 걸려요)
  const speed = !IS_TOSS && params.get("test") ? 600 : 1;
  const [step, setStep] = useState(1);
  const [to, setTo] = useState("");
  const [fromId, setFromId] = useState("seoul");
  const [toId, setToId] = useState("busan");
  const [touched, setTouched] = useState(false);
  const [birdId, setBirdId] = useState(BIRDS.some((b) => b.id === preset) ? (preset as string) : "pigeon");
  const [message, setMessage] = useState("");
  const [geoMsg, setGeoMsg] = useState("");
  // 사진(폴라로이드)과 예약 발송
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoMsg, setPhotoMsg] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [mode, setMode] = useState<"now" | "later">("now");
  const [departInput, setDepartInput] = useState("");
  // 친구에게 앱 안에서 바로 보내기(친구 목록에서 고르면 받는 사람이 정해져요)
  const [friends, setFriends] = useState<Friend[]>([]);
  const [toUid, setToUid] = useState<string | undefined>();
  // 앱을 안 쓰는 사람에게: 전화번호(선택)는 보낸 뒤 문자 앱을 여는 데만 쓰고 저장하지 않아요
  const [tel, setTel] = useState("");
  const [canPick, setCanPick] = useState(false);
  useEffect(() => setCanPick(contactPickerSupported()), []);
  // 이름을 치면 아는 사람(친구·예전에 편지를 주고받은 사람) 중 가까운 이름만 아래에 보여 줘요
  const [nameFocus, setNameFocus] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const [contactHint, setContactHint] = useState(false);
  // [📱 연락처] 한 번에: 안드로이드는 연락처 창이 바로 열리고, 아이폰(웹은 연락처를 직접 열 수 없음)은 이름 칸을 열어 키보드 위 "자동 완성 연락처"를 바로 누를 수 있게 해요
  const openContacts = async () => {
    if (canPick) { const c = await pickContact(); if (c) { setTel(c.tel); if (c.name) setTo(c.name); setToUid(undefined); } return; }
    nameRef.current?.focus();
    setContactHint(true);
  };
  const known = [
    ...friends.filter((f) => !isUnnamed(f.name)).map((f) => ({ name: f.name, friend: f as Friend | undefined })),
    ...letters.map((l) => ({ name: l.to, friend: undefined as Friend | undefined })),
    ...received.map((m) => ({ name: m.fromName, friend: undefined as Friend | undefined })),
  ];
  const sugg = nameFocus && to.trim() && !toUid ? suggestNames(known, to).filter((x) => x.name !== to.trim()) : [];
  const [sent, setSent] = useState<{ id: string; uid?: string; to: string } | null>(null);
  // 대화방에서 "OO에게 편지 쓰기"를 누르고 오면 받는 사람이 정해져 있어요(?to=<친구 uid> 또는 ?name=<이름>)
  const presetFriend = params.get("friend") ?? params.get("to");
  const presetName = params.get("name");
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    if (presetName && !presetFriend) { setTo(presetName); setLocked(true); }
  }, [presetName, presetFriend]);
  useEffect(() => {
    if (IS_TOSS || !firebaseEnabled) return;
    listFriends().then((f) => {
      setFriends(f);
      const hit = presetFriend ? f.find((x) => x.uid === presetFriend) : undefined;
      if (hit) { setTo(hit.name); setToUid(hit.uid); setLocked(true); }
    }).catch(() => {});
  }, [presetFriend]);
  const pickFriend = (f: Friend) => { setTo(f.name); setToUid(f.uid); setReplyTo(undefined); };
  // 답장: 받은 편지(?reply=편지ID)의 보낸 사람에게, 보낸 곳과 받는 곳을 거꾸로 해서 써요
  const replyId = params.get("reply");
  const [replyTo, setReplyTo] = useState<string | undefined>();
  const [replyName, setReplyName] = useState("");
  useEffect(() => {
    if (IS_TOSS || !firebaseEnabled || !replyId) return;
    let off = false;
    (async () => {
      const meta = await getMeta(replyId);
      const user = await ensureUser();
      if (off || !meta || meta.recipientUid !== user.uid) return;
      setTo(meta.fromName || "보낸 사람"); setToUid(meta.fromUid); setReplyTo(meta.id); setReplyName(meta.fromName || "보낸 사람");
      const [a, b] = meta.routeId.split("-");
      if (getPlace(a) && getPlace(b) && a !== b) { setTouched(true); setFromId(b); setToId(a); }
    })();
    return () => { off = true; };
  }, [replyId]);

  // 첫 화면에서 가입 없이 써 둔 편지(src/lib/trialDraft.ts)를 그대로 채워요. 한 번 채우면 지워요
  useEffect(() => {
    const d = readTrialDraft();
    if (!d) return;
    track("trial_join");
    if (d.to && !presetFriend && !presetName) setTo(d.to);
    setMessage((cur) => cur || d.message);
    setBirdId(usableBird(d.birdId));
    clearTrialDraft();
  }, [presetFriend, presetName]);

  // 이전에 정해 둔 "내가 있는 곳"을 보내는 곳 기본값으로
  useEffect(() => {
    if (!profileReady || touched) return;
    setFromId(profile.homePlace);
    setToId((cur) => (cur === profile.homePlace ? (profile.homePlace === "busan" ? "seoul" : "busan") : cur));
  }, [profileReady, profile.homePlace, touched]);

  const same = fromId === toId;
  const route = getRoute(same ? "seoul-busan" : routeIdOf(fromId, toId));
  const bird = getBird(birdId);
  const minutes = Math.max(1, travelMinutes(bird, route.km) / speed);
  const whenText = speed > 1 ? `테스트 속도로 약 ${Math.max(1, Math.round(minutes * 60))}초` : `${formatMinutes(Math.max(1, Math.round(minutes)))}`;

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const departMs = mode === "later" ? fromInputValue(departInput) : null;
  const departError = mode === "later" ? validateDepart(departMs, Date.now()) : null;
  const startMs = mode === "later" && departMs ? departMs : Date.now();
  const pickMode = (m: "now" | "later") => {
    setMode(m);
    if (m === "later" && !departInput) {
      const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); // 기본값: 내일 오전 9시
      setDepartInput(toInputValue(d.getTime()));
    }
  };
  const addPhotos = async (files: FileList | null) => {
    if (!files || !files.length) return;
    setPhotoMsg(""); setPhotoBusy(true);
    const next = [...photos];
    for (const f of Array.from(files)) {
      if (next.length >= MAX_PHOTOS) { setPhotoMsg(`사진은 최대 ${MAX_PHOTOS}장까지 담을 수 있어요.`); break; }
      try { next.push(await compressPhoto(f)); }
      catch (e) { setPhotoMsg((e as Error).message === "not-image" ? "사진 파일만 담을 수 있어요." : "이 사진은 줄이지 못했어요. 다른 사진을 골라 주세요."); }
    }
    setPhotos(next); setPhotoBusy(false);
  };

  const auto = useAutoHome(profile, update, profileReady && !IS_TOSS && !replyId);
  const pickFrom = (id: string) => { setTouched(true); setFromId(id); update({ homePlace: id }); setGeoMsg(""); };
  const pickTo = (id: string) => { setTouched(true); setToId(id); };
  const swap = () => { setTouched(true); setFromId(toId); setToId(fromId); };

  // "내 위치로": 가까운 지역만 골라요. 좌표는 저장하거나 서버로 보내지 않아요.
  const locate = () => {
    if (!navigator.geolocation) return setGeoMsg("이 기기에서는 위치를 알 수 없어요. 직접 골라 주세요.");
    setGeoMsg("위치를 찾는 중이에요...");
    quickPosition().then(
      (pos) => {
        const here = findDistrict(pos.lat, pos.lng); // 구까지만 알아내고 좌표는 저장하지 않아요
        pickFrom(here.place.id);
        update({ homeLabel: here.label });
        setGeoMsg(here.label === here.place.name ? `${here.label} 근처에 있는 것으로 정했어요.` : `${here.label}에 있는 것 같아요. ${here.place.name}에서 출발해요.`);
      },
      () => setGeoMsg("위치를 찾지 못했어요. 직접 골라 주세요."),
    );
  };

  const send = async () => {
    if (departError) { setError(departError); return; }
    setBusy(true);
    setError("");
    try {
      // 이름만 적었어도 같은 이름의 친구가 있으면 그 친구에게 바로 보내요(같은 사람이 둘로 갈라지지 않게)
      const uid = toUid ?? friends.find((f) => f.name === to.trim())?.uid;
      const id = await add({
        to: to.trim(), toUid: uid, routeId: routeIdOf(fromId, toId), birdId: usableBird(birdId), message: message.trim(), fromName: profile.nickname, speed,
        photos: photos.length ? photos : undefined, departAt: mode === "later" && departMs ? departMs : undefined, replyTo,
      });
      birdFx("depart", profile.chirp);
      track("letter_sent");
      announceSent();
      // 앱을 쓰는 친구가 아니면(이름만 적었으면) 문자로 "편지가 날아가요" 알릴 수 있게 한 번 물어봐요
      if (!uid && !IS_TOSS && !replyTo && firebaseEnabled) { setSent({ id, to: to.trim() }); setBusy(false); return; }
      router.push(IS_TOSS ? letterHref(id) : roomHref({ uid, name: to.trim() })); // 보낸 뒤에는 그 사람과의 대화방으로
    } catch {
      setError(photos.length || mode === "later" ? "편지를 보내지 못했어요. 인터넷 연결을 확인해 주세요. 사진·예약은 서버 설정이 끝나야 보낼 수 있어요." : "편지를 보내지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.");
      setBusy(false);
    }
  };

  if (sent) {
    const url = `${typeof location !== "undefined" ? location.origin : ""}${letterHref(sent.id)}`;
    const b = getBird(birdId);
    const body = `${profile.nickname ? `${profile.nickname}님이` : "누군가"} ${sent.to}에게 새 편지를 보냈어요 🕊\n${withIGa(b.name)} ${route.title} ${route.km}km를 날아가는 중이에요. 도착하면 여기서 열어 볼 수 있어요:\n${url}`;
    return (
      <main className="app">
        <div className="sentcard">
          <BirdIcon id={birdId} size={96} letter />
          <h1>{withIGa(b.name)} 날아올랐어요!</h1>
          <p className="sub">{withIGa(sent.to)} 앱이 없어도 괜찮아요. 카카오톡으로 링크를 보내 주세요.<br />링크를 누르면 날아오는 모습을 보고, 도착하면 바로 열어 볼 수 있어요.</p>
          {/* 2026-11-24: 받는 사람에게 카카오톡으로 바로(가장 많이 쓰는 길), 문자는 그다음 */}
          {KAKAO_SHARE_READY && (
            <button type="button" className="cta big kakaoshare" onClick={async () => { track("kakao_share"); if (!(await shareToKakao(sent.id, b.name, profile.nickname || undefined))) setError("카카오톡을 열지 못했어요. 아래 ‘알림 글 복사하기’로 보내 주세요."); }}>💬 카카오톡으로 보내기</button>
          )}
          <a className={KAKAO_SHARE_READY ? "cta ghost" : "cta big"} href={smsHref(tel, body)}>✉️ 문자로 알려 주기</a>
          <button type="button" className="cta ghost" onClick={async () => { try { await navigator.clipboard.writeText(body); setError("알림 글을 복사했어요. 카카오톡 등에 붙여 넣어 보내세요."); } catch { setError("복사하지 못했어요."); } }}>📋 알림 글 복사하기(카카오톡용)</button>
          {error && <div className="small" role="status">{error}</div>}
          {/* 2026-12-08 대표님 "친구를 초대하고 싶게, 같이 하는 모습을 상상하게" */}
          <InviteImagine from={profile.nickname} primary={false} onMsg={setError} />
          {/* 2026-12-07 초대 보상: 보낸 직후 한 번 더 퍼지게 */}
          <Link href="/friends" className="invite-nudge">🎁 친구 초대하면 둘 다 새 옷 &lsquo;우체부 모자&rsquo; ›</Link>
          <button type="button" className="linkbtn" onClick={() => router.push(roomHref({ uid: sent.uid, name: sent.to }))}>건너뛰고 대화방으로 ›</button>
        </div>
      </main>
    );
  }

  return (
    <main className="app">
      <header className="sendhead">
        {step === 1 ? <Link href={locked && toUid ? `/room?u=${encodeURIComponent(toUid)}` : "/"} className="roomback" aria-label="뒤로">‹</Link> : <button type="button" className="roomback" aria-label="이전" onClick={() => setStep(step - 1)}>‹</button>}
        <h1>{locked && to ? `${to}에게 쓰는 편지` : "편지 쓰기"}</h1>
      </header>
      <div className="steps" aria-label={`3단계 중 ${step}단계`}>
        {[1, 2, 3].map((n) => <i key={n} className={n <= step ? "on" : ""} />)}
      </div>

      {step === 1 && (
        <>
          <p className="sub">누구에게, 어디로 보낼까요?</p>
          {replyTo && <div className="small" role="status" style={{ marginTop: 0, marginBottom: 8 }}>↩ {replyName}님이 보낸 편지에 답장해요. 보낸 곳과 받는 곳을 바꿔 두었어요.</div>}
          {!IS_TOSS && firebaseEnabled && !replyTo && !locked && (
            <div className="friendpick">
              <div className="lab">친구에게 바로 보내기</div>
              <div className="chips">
                {friends.map((f) => (
                  <button key={f.uid} type="button" className="chip" aria-pressed={toUid === f.uid} onClick={() => pickFriend(f)}>{isUnnamed(f.name) ? unnamedLabel(friends.filter((x) => isUnnamed(x.name)).indexOf(f) + 1) : f.name}</button>
                ))}
                <Link href="/friends" className="chip">＋ 친구 추가</Link>
              </div>
              {friends.length === 0 && <div className="small" style={{ marginTop: 6 }}>친구를 연결하면 링크 없이 친구의 새편지함으로 바로 날아가요.</div>}
            </div>
          )}
          {/* 이름·전화번호를 한 묶음(form)으로 둬야 아이폰 "자동 완성 연락처"로 고른 사람의 이름과 번호가 함께 들어가요 */}
          <form className="toform" autoComplete="on" onSubmit={(e) => e.preventDefault()}>
          {!locked && (
            <div className="namebox">
              <div className="namerow">
                <input ref={nameRef} className="field" name="name" placeholder="받는 사람 이름" autoComplete="name" value={to}
                  onFocus={() => setNameFocus(true)} onBlur={() => { setTimeout(() => setNameFocus(false), 150); setContactHint(false); }}
                  onChange={(e) => { setTo(e.target.value); setToUid(undefined); setReplyTo(undefined); setContactHint(false); }} />
                {!IS_TOSS && !replyTo && <button type="button" className="chip contactbtn" onMouseDown={(e) => e.preventDefault()} onClick={openContacts}>📱 연락처</button>}
              </div>
              {contactHint && <div className="contacthint" role="status">⬇ 키보드 바로 위 <b>‘자동 완성 연락처’</b>를 누르면 연락처가 열려요. 고르면 이름·번호가 같이 들어가요.</div>}
              {sugg.length > 0 && (
                <ul className="namesug" role="listbox" aria-label="비슷한 이름">
                  {sugg.map((x) => (
                    <li key={x.name}>
                      <button type="button" role="option" aria-selected={false} onMouseDown={(e) => e.preventDefault()}
                        onClick={() => { if (x.friend) pickFriend(x.friend); else { setTo(x.name); setToUid(undefined); } setNameFocus(false); }}>
                        <b>{x.name}</b>{x.friend && <small>친구 · 앱으로 바로</small>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {!locked && !toUid && !replyTo && !IS_TOSS && (
            <div className="telrow">
              <input className="field" name="tel" type="tel" inputMode="tel" autoComplete="tel" placeholder="전화번호(선택) · 문자로 알려 줘요" value={tel} onChange={(e) => setTel(e.target.value)} aria-label="받는 사람 전화번호(선택)" />
            </div>
          )}
          </form>
          {!locked && !toUid && !replyTo && !IS_TOSS && <div className="small" style={{ marginTop: -4, marginBottom: 10 }}>앱이 없는 사람에게도 보낼 수 있어요. 보낸 뒤 문자로 편지가 날아간다고 알려 주면, 링크로 받아 볼 수 있어요. 전화번호는 문자 앱을 여는 데만 쓰고 저장하지 않아요.</div>}

          <div className="placerow">
            <PlaceField id="from-place" label="내가 있는 곳" value={fromId} onChange={pickFrom} />
            {!IS_TOSS && <button type="button" className="chip locate" onClick={locate}>내 위치로</button>}
          </div>
          {geoMsg && <div className="small" role="status" style={{ marginTop: 0, marginBottom: 8 }}>{geoMsg}</div>}
          {auto.suggest ? (
        <div className="autohome" role="status">
          <span>📍 지금 <b>{auto.suggest.label}</b> 근처에 계신 것 같아요. 출발하는 곳을 바꿀까요?{auto.fromName ? ` (지금: ${auto.fromName})` : ""}</span>
          <span className="autohome-btns"><button type="button" className="chip on" onClick={auto.accept}>바꾸기</button><button type="button" className="chip" onClick={auto.dismiss}>그대로</button></span>
        </div>
      ) : auto.note ? <div className="small" role="status">{auto.note}</div> : null}
          <button type="button" className="swap" onClick={swap} aria-label="보내는 곳과 받는 곳 바꾸기">⇅ 서로 바꾸기</button>
          <PlaceField id="to-place" label="받는 사람이 있는 곳" value={toId} onChange={pickTo} />

          <div className="sendmap"><JourneyMap route={route} p={0} birdId={birdId} /></div>
          <p className="sub" style={{ marginTop: 12 }}>
            {same
              ? "보내는 곳과 받는 곳이 같아요. 받는 곳을 바꿔 주세요."
              : `${getPlace(fromId)?.name} ${route.points[0].name} → ${getPlace(toId)?.name} ${route.points[route.points.length - 1].name} · ${route.km}km`}
          </p>
          {!IS_TOSS && <p className="small" style={{ marginTop: -8 }}>‘내 위치로’는 구 단위까지만 찾아요. 정확한 위치는 저장하지 않아요.</p>}
          <div className="dock">
            <button className="cta" disabled={!to.trim() || same} onClick={() => setStep(2)}>다음: 새 고르기</button>
          </div>
        </>
      )}

      {step === 2 && (
        <>
          <p className="sub big">어떤 새로 보낼까요?<br /><span>{to}에게 · {route.title} · {route.km}km</span></p>
          {[...pickableBirds()].reverse().map((b, bi) => (
            <button key={b.id} className={`card wrapfoot birdpick bp${bi % 6}`} aria-pressed={b.id === birdId} onClick={() => setBirdId(b.id)}>
              <div className="row">
                <BirdIcon id={b.id} size={78} />
                <div>
                  <div><span className="name">{b.name}</span></div>
                  <div className="kmh">시속 {b.kmh}km</div>
                  <div className="bfun">{birdFun(b.id)}</div>
                </div>
              </div>
              <div className="time">{formatMinutes(Math.max(1, travelMinutes(b, route.km)))}</div>
              <div className="risk">{mishapShort(b)}</div>
            </button>
          ))}
          <div className="dock">
            <button className="cta big" onClick={() => setStep(3)}>이 새로 보낼게요</button>
          </div>
        </>
      )}

      {step === 3 && (
        <>
          <div className="carrier">
            <BirdIcon id={birdId} size={96} letter />
            <div className="carrier-text">
              <div className="to">{to}에게</div>
              <div className="path">{getPlace(fromId)?.name} → {getPlace(toId)?.name}</div>
              <div className="when">
                {mode === "later" && departMs ? (
                  <>{dateTimeText(departMs)}에 출발해서 {whenText} 뒤 <span className="nb">({dateTimeText(departMs + minutes * 60000)} 예정)</span>에 도착해요</>
                ) : (
                  <>
                    {bird.name}가 {whenText} 뒤에 도착해요
                    {" "}<span className="nb">({new Date(Date.now() + minutes * 60000).toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" })} 예정)</span>
                  </>
                )}
              </div>
            </div>
          </div>
          <p className="small" style={{ margin: 0 }}>
            {bird.name}는 시속 약 {bird.kmh}km로 날아요. {mishapText(bird)}. 편지는 사라지지 않고 꼭 도착해요.
          </p>
          <textarea
            className="field letterbox"
            placeholder="마음을 적어 보세요. 짧아도, 길어도 괜찮아요."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            aria-label="편지 내용"
          />
          <div className="small">
            {message.length.toLocaleString("ko-KR")}자
            {message.length > MAX_LETTER_CHARS && ` · 한 통에는 ${MAX_LETTER_CHARS.toLocaleString("ko-KR")}자까지 담을 수 있어요. 나눠서 보내 주세요.`}
          </div>

          <div className="photobar">
            {photos.length > 0 && (
              <div className="thumbs" aria-label="담은 사진">
                {photos.map((src, i) => (
                  <div key={i} className="thumb" style={{ ["--tilt" as string]: `${[-3, 2, -1.5][i % 3]}deg` }}>
                    <img src={src} alt={`담은 사진 ${i + 1}`} />
                    <button type="button" aria-label={`사진 ${i + 1} 빼기`} onClick={() => setPhotos((p) => p.filter((_, k) => k !== i))}>×</button>
                  </div>
                ))}
              </div>
            )}
            <label className="addphoto" style={{ display: "grid", placeItems: "center", cursor: photos.length >= MAX_PHOTOS || photoBusy ? "default" : "pointer", opacity: photos.length >= MAX_PHOTOS ? 0.5 : 1 }}>
              {photoBusy ? "사진을 줄이는 중..." : photos.length >= MAX_PHOTOS ? `사진 ${MAX_PHOTOS}장을 모두 담았어요` : `📷 폴라로이드 사진 담기 (${photos.length}/${MAX_PHOTOS})`}
              <input id="photo-input" className="sr-file" type="file" accept="image/*" multiple disabled={photos.length >= MAX_PHOTOS || photoBusy}
                onChange={(e) => { void addPhotos(e.target.files); e.target.value = ""; }} />
            </label>
            <div className="small" style={{ margin: 0 }}>사진은 폴라로이드로 돌돌 말려서 날아가요. 촬영 위치 같은 정보는 지우고 보내요.</div>
            {photoMsg && <div className="small" role="status" style={{ margin: 0, color: "var(--dahong)", opacity: 1 }}>{photoMsg}</div>}
          </div>

          <div className="schedule">
            <b>언제 출발할까요?</b>
            <div className="modes">
              <button type="button" aria-pressed={mode === "now"} onClick={() => pickMode("now")}>지금 바로 출발</button>
              <button type="button" aria-pressed={mode === "later"} onClick={() => pickMode("later")}>정한 때에 출발</button>
            </div>
            {mode === "later" && (
              <>
                <input id="depart-at" type="datetime-local" value={departInput} onChange={(e) => setDepartInput(e.target.value)}
                  min={toInputValue(Date.now() + 2 * 60000)} max={toInputValue(Date.now() + (MAX_SCHEDULE_DAYS - 1) * 24 * 3600 * 1000)} aria-label="출발할 날짜와 시각" />
                <div className="hint">
                  {departError ? departError : `${dateTimeText(startMs)}에 새가 출발해요. 출발하기 전까지는 받는 사람에게 보이지 않아요(깜짝 선물). 출발 전에는 취소할 수 있어요.`}
                </div>
              </>
            )}
          </div>

          {error && <div className="small" role="alert" style={{ color: "var(--dahong)", opacity: 1 }}>{error}</div>}
          <div className="dock">
            <button className="cta" disabled={!message.trim() || busy || photoBusy || message.length > MAX_LETTER_CHARS || !!departError} onClick={send}>{busy ? "보내는 중..." : mode === "later" ? "예약하고 보내기" : `${bird.name}로 보내기`}</button>
          </div>
        </>
      )}
    </main>
  );
}
