"use client";
import { quickPosition } from "@/lib/fastGeo";
import { clearFastCache } from "@/lib/fastStart";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getPlace, placesByRegion } from "../../../core/places";
import { locate as findDistrict } from "../../../core/districts";
import { tryMoveHome } from "@/lib/homePlace";
import { LETTERS_KEY, SAMPLE_INBOX, useLetters } from "@/lib/letters";
import Face from "@/components/Face";
import BirdPicker from "@/components/BirdPicker";
import Wardrobe from "@/components/Wardrobe";
import { compressAvatar } from "@/lib/photo";
import { saveMyPenpal } from "@/lib/firebase/penpal";
import { myPenpalDoc } from "@/lib/penpalSync";
import { cityLabel, cityOf, penpalName } from "../../../core/penpal";
import { KAKAO_LOGIN_READY, isKakaoLinked, startKakaoLogin } from "@/lib/firebase/kakao";
import { FONT_FACES, FONT_SCALES, THEMES, useProfile, type FontScale, type Profile } from "@/lib/settings";
import * as remote from "@/lib/firebase/remote";
import { isAppPush, PUSH_CONFIGURED, sendTestPush, showLocalTest, usePushState } from "@/lib/push";
import { addToHome } from "@/lib/install";
import { playChirp } from "@/lib/chirp";
import { getBird } from "@/lib/birds";
import { IS_TOSS } from "@/lib/target";
import { signOut } from "firebase/auth";
import { auth, firebaseEnabled } from "@/lib/firebase/client";
import { isAdmin } from "../../../core/adminStats";

type NotifyKey = keyof Profile["notify"];

const NOTIFY_ROWS: { key: NotifyKey; title: string; desc: string }[] = [
  { key: "arrival", title: "도착 알림", desc: "내 편지가 도착하면 알려줘요" },
  { key: "passing", title: "출발·중간·특이사항 알림", desc: "편지가 떴을 때, 절반쯤 왔을 때, 비·눈으로 늦어지거나 나무에 걸렸을 때 알려줘요" },
  { key: "reply", title: "답장 알림", desc: "받은 편지가 도착하면 알려줘요" },
];

export default function Settings() {
  const { letters, received, backend } = useLetters();
  const { profile, ready, update } = useProfile();
  const [homeMsg, setHomeMsg] = useState("");
  const [inStoreApp, setInStoreApp] = useState(false);
  useEffect(() => setInStoreApp(!!(window as any).Capacitor?.isNativePlatform?.()), []); // eslint-disable-line @typescript-eslint/no-explicit-any
  /** 내 동네 바꾸기: 너무 빠른 이동은 막아요(거리를 일부러 늘리는 것 방지) */
  const moveHome = (id: string) => {
    const r = tryMoveHome(profile.homePlace, id);
    if (!r.ok) { setHomeMsg(r.message); return false; }
    update({ homePlace: id, homeLabel: undefined, homeSet: true }); setHomeMsg(""); return true;
  };
  const locateMe = () => {
    if (!navigator.geolocation) return setHomeMsg("이 기기에서는 위치를 알 수 없어요. 직접 골라 주세요.");
    setHomeMsg("위치를 찾는 중이에요...");
    quickPosition().then((pos) => {
      const here = findDistrict(pos.lat, pos.lng); // 구까지만, 좌표는 저장하지 않아요
      if (!moveHome(here.place.id)) return;
      update({ homeLabel: here.label, homeSet: true });
      setHomeMsg(here.label === here.place.name ? `${here.label} 근처로 정했어요.` : `${here.label}에 있는 것 같아요. ${here.place.name}에서 출발해요.`);
    }, () => setHomeMsg("위치를 찾지 못했어요. 직접 골라 주세요."));
  };
  const [msg, setMsg] = useState("");
  const [pickBird, setPickBird] = useState(false);
  const [photoMsg, setPhotoMsg] = useState("");
  const penName = profile.penpalName?.trim() || penpalName(cityLabel(cityOf(profile.homePlace)), profile.avatarBird || "magpie");
  const [kakaoLinked, setKakaoLinked] = useState(false);
  // 카카오로 들어온 계정이면 "카카오톡 이름·사진 다시 가져오기"를 보여 줘요(로그인 정보가 준비된 뒤에 확인)
  useEffect(() => { if (KAKAO_LOGIN_READY) auth().authStateReady().then(isKakaoLinked).then(setKakaoLinked).catch(() => {}); }, []);
  const [testMsg, setTestMsg] = useState("");
  const { state: push, enable: enablePush, disable: disablePush } = usePushState();

  const toggle = (key: NotifyKey) =>
    update((prev) => ({ notify: { ...prev.notify, [key]: !prev.notify[key] } }));

  // 로그아웃: 다음에 열면 처음 로그인 화면이 나와요(같은 계정으로 다시 들어오면 편지와 친구가 그대로예요)
  const logout = async () => {
    if (!window.confirm("로그아웃할까요? 같은 계정으로 다시 로그인하면 편지와 친구는 그대로예요.")) return;
    try { await signOut(auth()); } catch {}
    window.location.assign("/");
  };

  const clearLetters = async () => {
    const server = backend === "firebase";
    const ask = server
      ? "계정을 삭제할까요?\n내가 보낸 편지(사진 포함), 친구 목록, 랭킹·펜팔 기록, 내 정보와 계정이 모두 지워지고 되돌릴 수 없어요."
      : "보낸 편지를 모두 지울까요? 되돌릴 수 없어요.";
    if (!window.confirm(ask)) return;
    try {
      if (server && (await remote.deleteMyData()) === "cancelled") { setMsg("애플 확인을 취소해서 계정 삭제를 멈췄어요."); return; }
      localStorage.removeItem(LETTERS_KEY);
      if (server) clearFastCache(); // 폰에 적어 둔 편지·친구 목록도 같이 지워요(안 지우면 탈퇴 뒤 홈에 예전 편지가 잠깐 보여요)
    } catch {
      setMsg("삭제하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.");
      return;
    }
    setMsg(server ? "계정을 삭제했어요. 그동안 고마웠어요." : "보낸 편지를 모두 지웠어요.");
    setTimeout(() => window.location.assign("/"), 900);
  };

  if (!ready) return <main className="app" />;

  const initial = (profile.nickname.trim() || "새").slice(0, 1);

  return (
    <main className="app">
      <header className="sendhead"><Link href="/" className="roomback" aria-label="뒤로">‹</Link><h1 style={{ margin: 0 }}>내 정보·설정</h1></header>

      <div className="mybird">
        <label className="avatarpick" aria-label="프로필 사진 올리기">
          <Face name={profile.nickname || "새"} bird={profile.avatarBird} photo={profile.photo} size={112} />
          <span className="cam" aria-hidden>📷</span>
          <input type="file" accept="image/*" hidden onChange={async (e) => {
            const f = e.target.files?.[0]; e.target.value = "";
            if (!f) return;
            setPhotoMsg("사진을 줄이는 중…");
            try { update({ photo: await compressAvatar(f), photoFromKakao: false, photoOff: false }); setPhotoMsg("프로필 사진을 바꿨어요. 친구에게도 보여요."); }
            catch { setPhotoMsg("이 사진은 쓸 수 없어요. 다른 사진을 골라 주세요."); }
          }} />
        </label>
        {profile.photo && <button type="button" className="linkbtn" onClick={() => { update({ photo: undefined, photoFromKakao: false, photoOff: true }); setPhotoMsg("사진을 지웠어요. 내 새 얼굴이 보여요."); }}>사진 지우고 새 얼굴로</button>}
        {photoMsg && <div className="small" role="status">{photoMsg}</div>}
        {kakaoLinked && <button type="button" className="linkbtn" onClick={() => startKakaoLogin("/settings", true)}>카카오톡 이름·사진 다시 가져오기</button>}
        <input className="nick" style={{ textAlign: "center", marginTop: 8 }} aria-label="닉네임" value={profile.nickname} maxLength={12} placeholder="이름"
          onChange={(e) => update({ nickname: e.target.value })} />
        <button type="button" className="edit" onClick={() => setPickBird((v) => !v)}>
          내 새 · {getBird(profile.avatarBird || "magpie").name} ✎ {pickBird ? "닫기" : "바꾸기"}
        </button>
        {pickBird && <div style={{ display: "flex", justifyContent: "center" }}><BirdPicker value={profile.avatarBird} onChange={(id) => { update({ avatarBird: id }); setPickBird(false); }} /></div>}
      </div>

      <h2>내 새 꾸미기</h2>
      <Wardrobe bird={profile.avatarBird} wear={profile.wear} onWear={(w) => update({ wear: w })} />

      <div className="scalebox">
        <div className="name">글씨 크기</div>
        <div className="seg" role="radiogroup" aria-label="글씨 크기">
          {FONT_SCALES.map((f) => (
            <button key={f.id} type="button" role="radio" aria-checked={profile.fontScale === f.id} className={profile.fontScale === f.id ? "on" : ""}
              onClick={() => { update({ fontScale: f.id as FontScale }); setTimeout(() => window.dispatchEvent(new Event("saepyeonji:scale")), 0); }}>{f.label}</button>
          ))}
        </div>
        <div className="note">모든 화면의 글씨와 버튼이 커져요</div>
      </div>

      <div className="scalebox">
        <div className="name">화면 밝기</div>
        <div className="seg" role="radiogroup" aria-label="화면 밝기">
          {THEMES.map((t) => {
            const on = (profile.theme ?? "light") === t.id;
            return (
              <button key={t.id} type="button" role="radio" aria-checked={on} className={on ? "on" : ""}
                onClick={() => { update({ theme: t.id }); setTimeout(() => window.dispatchEvent(new Event("saepyeonji:scale")), 0); }}>{t.label}</button>
            );
          })}
        </div>
        <div className="note">기본은 밝게예요 · 어둡게는 밤에 눈이 편해요</div>
      </div>

      <div className="scalebox">
        <div className="name">글씨체</div>
        <div className="seg facepick" role="radiogroup" aria-label="글씨체">
          {FONT_FACES.map((f) => {
            const on = (profile.fontFace ?? "basic") === f.id;
            return (
              <button key={f.id} type="button" role="radio" aria-checked={on} className={on ? "on" : ""}
                style={f.family ? { fontFamily: `"${f.family}", inherit` } : undefined}
                onClick={() => { update({ fontFace: f.id }); setTimeout(() => window.dispatchEvent(new Event("saepyeonji:scale")), 0); }}>{f.label}</button>
            );
          })}
        </div>
        <div className="note">{FONT_FACES.find((f) => f.id === (profile.fontFace ?? "basic"))?.note} · 모든 화면에 바로 바뀌어요</div>
      </div>

      <div className="stats">
        <div><b>{letters.length}</b><span>보낸 편지</span></div>
        <div>
          <b>{backend === "firebase" ? received.length : SAMPLE_INBOX.length}</b>
          <span>{backend === "firebase" ? "받은 편지" : "받은 편지(예시)"}</span>
        </div>
      </div>

      <h2>내 동네</h2>
      <div className="list homecard">
        <div className="listrow" style={{ flexWrap: "wrap" }}>
          <div className="grow">
            <div className="name">{profile.homeLabel ?? getPlace(profile.homePlace)?.name ?? "서울 중구"}</div>
            <div className="note">새가 여기서 날아가고, 친구가 보내는 편지는 여기로 와요. 정확한 위치는 저장하지 않고 구 이름만 써요.</div>
          </div>
          <div className="row2b" style={{ width: "100%" }}>
            <button type="button" className="chip locate" onClick={locateMe}>📍 내 위치로 찾기</button>
            <select id="home-place" className="field" aria-label="내 동네 직접 고르기" style={{ width: "auto", margin: 0, flex: 1 }} value={profile.homePlace} onChange={(e) => moveHome(e.target.value)}>
              {placesByRegion().map((g) => (
                <optgroup key={g.region} label={g.region}>
                  {g.places.map((pl) => <option key={pl.id} value={pl.id}>{pl.name}</option>)}
                </optgroup>
              ))}
            </select>
          </div>
          {homeMsg && <div className="small" role="status" style={{ width: "100%", margin: "6px 0 0" }}>{homeMsg}</div>}
        </div>
        <div className="listrow">
          <div className="grow">
            <div className="name">친구에게 내 동네 알리기</div>
            <div className="note">켜 두면 친구가 편지를 쓸 때 받는 곳이 자동으로 정해져요. 끄면 친구가 직접 골라요.</div>
          </div>
          <button role="switch" aria-checked={profile.sharePlace !== false} aria-label="친구에게 내 동네 알리기" className="switch" onClick={() => update({ sharePlace: profile.sharePlace === false })} />
        </div>
        <div className="listrow">
          <div className="grow">
            <div className="name">전체 랭킹에 내 이름 보이기</div>
            <div className="note">가입한 모든 사람이 보는 랭킹이에요. 이름·내 새·거리만 보이고 동네·사진은 안 보여요.</div>
          </div>
          <button role="switch" aria-checked={profile.publicRank !== false} aria-label="전체 랭킹에 내 이름 보이기" className="switch" onClick={() => update({ publicRank: profile.publicRank === false })} />
        </div>
        {(
          <>
            <div className="listrow">
              <div className="grow">
                <div className="name">모르는 누군가의 랜덤 편지 받기</div>
                <div className="note">켜 두면 모르는 누군가의 펜팔 편지가 올 수 있어요. 처음 온 편지는 받을지 먼저 물어봐요(이미 주고받는 펜팔은 그대로). 펜팔 이름: {penName}</div>
              </div>
              <button role="switch" aria-checked={profile.penpalOff !== true} aria-label="랜덤 편지 받기" className="switch" onClick={() => {
                const open = profile.penpalOff === true; update({ penpalOff: !open });
                void saveMyPenpal(myPenpalDoc(profile, { open })).catch(() => {});
              }} />
            </div>
            <button type="button" className="linkbtn" onClick={() => { const v = window.prompt("펜팔 이름(진짜 이름은 쓰지 않는 게 좋아요)", penName); if (v !== null) update({ penpalName: v.trim().slice(0, 12) }); }}>✎ 펜팔 이름 바꾸기</button>
          </>
        )}
      </div>
      <Link href="/stamps" className="opt rankcard" style={{ marginTop: 8 }}>
        <span className="oic" aria-hidden style={{ background: "var(--card)" }}>🏮</span>
        <span><b>스탬프 도감</b><span>편지가 지나간 명소를 모아요</span></span>
        <span style={{ marginLeft: "auto", fontSize: 26 }} aria-hidden>›</span>
      </Link>
      <Link href="/?tour=1" className="opt rankcard" style={{ marginTop: 8 }}>
        <span className="oic" aria-hidden style={{ background: "var(--card)" }}>📖</span>
        <span><b>사용법 다시 보기</b><span>편지 보내기·새·지도·초대·펜팔을 1분 만에</span></span>
        <span style={{ marginLeft: "auto", fontSize: 26 }} aria-hidden>›</span>
      </Link>

      <h2>알림</h2>
      <div className="list">
        {NOTIFY_ROWS.map((r) => (
          <div key={r.key} className="listrow">
            <div className="grow">
              <div className="name">{r.title}</div>
              <div className="note">{r.desc}</div>
            </div>
            <button
              role="switch"
              aria-checked={profile.notify[r.key]}
              aria-label={r.title}
              className="switch"
              onClick={() => toggle(r.key)}
            />
          </div>
        ))}
        <div className="listrow">
          <div className="grow">
            <div className="name">새 소리·진동</div>
            <div className="note">편지가 출발하면 푸드덕, 도착하면 짹짹! 진동도 함께 와요(아이폰은 진동 없음). <button className="linkbtn" style={{ display: "inline", margin: "0 0 0 4px", padding: 0, minHeight: 0, opacity: 1 }} onClick={() => playChirp()}>들어보기</button></div>
          </div>
          <button
            role="switch"
            aria-checked={profile.chirp}
            aria-label="새 짹짹 소리"
            className="switch"
            onClick={() => update({ chirp: !profile.chirp })}
          />
        </div>
      </div>
      <div className="small">
        앱을 열어 둔 동안에는 귀여운 팝업으로 알려줘요.{!IS_TOSS && " 앱을 닫아도 받으려면 아래 스위치를 켜 주세요."}
      </div>
      {!IS_TOSS && (
        <div className="list">
          <div className="listrow">
            <div className="grow">
              <div className="name">앱을 닫아도 알림 받기</div>
              <div className="note">
                {push === "enabled" ? "켜져 있어요. 편지가 도착하면 폰으로 알려줘요."
                  : !PUSH_CONFIGURED ? "준비 중이에요."
                  : push === "unsupported" ? "이 기기·브라우저에서는 쓸 수 없어요."
                  : push === "needs-install" && inStoreApp ? "앱 알림은 곧 업데이트로 켜져요. 지금은 앱을 열어 두면 팝업으로 알려줘요."
                  : push === "needs-install" ? "아이폰은 ‘홈 화면에 추가’한 앱에서 켤 수 있어요."
                  : push === "denied" ? "브라우저(폰 설정)에서 알림이 막혀 있어요."
                  : "꺼 둔 사이에 도착해도 알려줘요."}
              </div>
            </div>
            {PUSH_CONFIGURED && push === "needs-install" && !inStoreApp && (
              <button className="chip" onClick={addToHome}>설치 방법</button>
            )}
            {PUSH_CONFIGURED && (push === "enabled" || push === "default") && (
              <button role="switch" aria-checked={push === "enabled"} aria-label="앱을 닫아도 알림 받기" className="switch" onClick={push === "enabled" ? disablePush : enablePush} />
            )}
          </div>
          {push === "enabled" && (
            <>
            <div className="listrow">
              <div className="grow">
                <div className="name">알림 시험하기</div>
                <div className="note">누른 뒤 <b>홈 화면으로 나가세요</b>. 12초쯤 뒤에 시험 알림이 와요.</div>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {!isAppPush() && (
                <button className="chip" onClick={async () => setTestMsg((await showLocalTest()) ? "이 폰에서 알림을 띄웠어요. 위쪽에 보이나요?" : "이 폰에서 알림을 띄우지 못했어요. 폰 설정에서 이 앱의 알림 허용을 확인해 주세요.")}>
                  이 폰에서 바로 시험
                </button>
                )}
                <button
                  className="chip"
                  onClick={async () => {
                    setTestMsg("예약하는 중이에요...");
                    const r = await sendTestPush();
                    setTestMsg(r.ok ? "예약했어요. 지금 홈 화면으로 나가세요. 12초쯤 뒤에 알림이 와요."
                      : r.reason === "server-off" ? "서버에 알림 설정이 아직 없어요(503). 개발팀에 알려 주세요."
                      : r.reason === "rejected" ? `서버가 예약을 거절했어요(오류 ${r.status}). 개발팀에 알려 주세요.`
                      : r.reason === "network" ? "인터넷 연결을 확인해 주세요."
                      : "이 폰의 알림 주소를 찾지 못했어요. 스위치를 껐다 켜 주세요.");
                  }}
                >
                  서버로 시험 알림 보내기
                </button>
              </div>
            </div>
            {testMsg && <div className="small" role="status" style={{ padding: "0 16px 12px" }}>{testMsg}</div>}
            </>
          )}
        </div>
      )}

      <h2>계정</h2>
      <div className="list">
        {firebaseEnabled && !IS_TOSS && (
          <button className="listrow action" onClick={logout}>
            <span>로그아웃</span><span aria-hidden>›</span>
          </button>
        )}
        <button className="listrow action danger" onClick={clearLetters}>
          <span>{backend === "firebase" ? "계정 삭제(탈퇴)" : "보낸 편지 모두 지우기"}</span><span aria-hidden>›</span>
        </button>
      </div>
      {msg && <div className="small" role="status">{msg}</div>}

      <h2>정보</h2>
      <div className="list">
        <Link href="/privacy" className="listrow action">
          <span>개인정보 처리방침</span><span aria-hidden>›</span>
        </Link>
        <Link href="/terms" className="listrow action">
          <span>이용약관</span><span aria-hidden>›</span>
        </Link>
        <Link href="/policy" className="listrow action">
          <span>운영정책 · 신고 처리</span><span aria-hidden>›</span>
        </Link>
        {firebaseEnabled && isAdmin(auth().currentUser?.uid ?? "") && (
          <Link href="/admin" className="listrow action">
            <span>📊 오늘의 숫자(운영자)</span><span aria-hidden>›</span>
          </Link>
        )}
        <div className="listrow"><span>버전</span><span className="note">{IS_TOSS ? "0.1.0" : "0.1.0 (테스트)"}</span></div>
        {firebaseEnabled && auth().currentUser && (
          // 문의할 때 알려 주는 계정 번호(2026-11-11: 운영자 폰 알림을 이 앱 계정에 잇느라 필요). 이름·편지 내용은 안 들어 있어요.
          <div className="listrow">
            <div className="grow"><div className="name">계정 번호 (문의할 때)</div><div className="note" style={{ wordBreak: "break-all" }}>{auth().currentUser?.uid}</div></div>
            <button className="chip" onClick={() => { void navigator.clipboard?.writeText(auth().currentUser?.uid ?? "").then(() => setTestMsg("계정 번호를 복사했어요")).catch(() => {}); }}>복사</button>
          </div>
        )}
      </div>
    </main>
  );
}
