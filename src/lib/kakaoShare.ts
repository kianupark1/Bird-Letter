"use client";
import { KAKAO_JS_KEY } from "@/lib/kakaoKeys";
import { letterHref } from "./target";
import { STORE } from "./release";

/**
 * 카카오링크로 "카카오톡으로 보내기". 링크를 그냥 붙여넣으면 카카오톡 안 브라우저가 앱 열기를 막는 경우가 있어서,
 * 메시지 버튼에 앱 실행 정보를 담는 카카오링크를 대표 공유 방법으로 쓴다(docs/카톡-앱열기.md).
 * 카카오 개발자 콘솔의 JavaScript 키(공개되는 값)를 NEXT_PUBLIC_KAKAO_JS_KEY 로 넣어야 켜진다.
 */
const KEY = KAKAO_JS_KEY;
const SDK = "https://t1.kakaocdn.net/kakao_js_sdk/2.7.2/kakao.min.js";

export const KAKAO_SHARE_READY = Boolean(KEY);

type KakaoSdk = {
  isInitialized(): boolean;
  init(key: string): void;
  Share: { sendDefault(o: unknown): void };
};

function load(): Promise<KakaoSdk> {
  const w = window as unknown as { Kakao?: KakaoSdk };
  if (w.Kakao) return Promise.resolve(w.Kakao);
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SDK;
    s.async = true;
    s.onload = () => (w.Kakao ? resolve(w.Kakao) : reject(new Error("kakao")));
    s.onerror = () => reject(new Error("kakao"));
    document.head.appendChild(s);
  });
}

/**
 * 앱이 없는 사람에게 "편지가 날아오고 있다"고 카카오톡으로 알려요(2026-11-12 대표님: "앱 안 깐 사람에게 보내고 카톡으로 알림, 궁금하면 깔아서 보게").
 * 궁금증(누가·지금 날아오는 중·내용은 앱에서) + 버튼 한 개(편지 받기 → 카카오로 받기 → 앱 받기)
 */
export async function shareToKakao(letterId: string, birdName: string, fromName?: string, leftText?: string, arrived?: boolean): Promise<boolean> {
  if (!KEY) return false;
  try {
    const k = await load();
    if (!k.isInitialized()) k.init(KEY);
    const url = `${location.origin}${letterHref(letterId)}`;
    const link = {
      mobileWebUrl: url,
      webUrl: url,
      iosExecutionParams: { letter: letterId },
      androidExecutionParams: { letter: letterId },
    };
    k.Share.sendDefault({
      objectType: "feed",
      content: {
        // 도착한 뒤 한 번 더 알릴 때(2026-11-16 성장 ②: 받는 사람이 링크를 잊지 않게)
        title: arrived ? (fromName ? `💌 ${fromName}님이 보낸 편지가 도착했어요` : "💌 당신에게 편지가 도착했어요") : fromName ? `💌 ${fromName}님이 당신에게 편지를 보냈어요` : "💌 당신에게 편지가 날아오고 있어요",
        description: arrived ? `${birdName}가 먼 길을 날아와 편지를 내려놓았어요 🕊\n지금 열어 볼 수 있어요` : `지금 ${birdName}가 날아오는 중 🕊${leftText ? ` · ${leftText}` : ""}\n무슨 내용일까요? 도착하면 바로 열어 볼 수 있어요`,
        // 2026-12-09: 편지마다 "OO님이 보낸 편지 · 도착까지 2시간 13분" 그림(보낼 때 시각으로 새로 그려요)
        imageUrl: `${location.origin}/api/og/letter/${letterId}?t=${Math.floor(Date.now() / 60000)}`,
        imageWidth: 1200, imageHeight: 630,
        link,
      },
      buttons: [{ title: arrived ? "💌 편지 열기" : "💌 편지 받기", link }],
    });
    return true;
  } catch {
    return false;
  }
}

/** 친구 초대를 카카오톡으로 보내기(카카오톡 안의 친구 고르는 화면이 열려요). 받은 친구는 링크를 눌러 로그인하면 자동으로 친구가 돼요 */
export async function shareInviteToKakao(code: string, inviterName: string): Promise<boolean> {
  if (!KEY) return false;
  try {
    const k = await load();
    if (!k.isInitialized()) k.init(KEY);
    const url = `${location.origin}/invite?c=${encodeURIComponent(code)}`;
    const link = { mobileWebUrl: url, webUrl: url, iosExecutionParams: { invite: code }, androidExecutionParams: { invite: code } };
    k.Share.sendDefault({
      objectType: "feed",
      content: {
        title: `💌 ${inviterName}님이 편지를 주고받고 싶대요`,
        description: "카톡으로는 어려운 말도, 새가 천천히 전해 주면 한결 부드러워져요 🕊\n🎁 친구가 되면 둘 다 새 옷 '우체부 모자'를 받아요",
        imageUrl: `${location.origin}/og.png`,
        link,
      },
      buttons: [{ title: STORE.android || STORE.iosUrl ? "친구 되고 앱 받기" : "친구 되기", link }],
    });
    return true;
  } catch {
    return false;
  }
}
