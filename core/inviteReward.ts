/**
 * 초대 보상(2026-12-07 대표님 "처음 온 사람이 오래 머물고 친구 초대하게", 재무 검토 → 법무 정리 → 대표 승인).
 * 친구 코드·초대 링크로 친구가 되면 둘 다 새 옷 '우체부 모자'를 무료로 받아요(돈·확률 없음, 모습만, 시간·사고 그대로).
 * 받은 표시는 친구 문서의 via: "invite"(맺을 때 둘 다에게 적힘)로 판단 — 서버 저장 따로 없음.
 */
export const INVITE_REWARD = "postman";
export const FREE_OUTFITS = ["flower"]; // 가입 선물

/** 내가 가진 옷: 가입 선물 + 초대로 맺은 친구가 한 명이라도 있으면 초대 보상 */
export function ownedOutfits(friends: { via?: string }[]): string[] {
  return [...FREE_OUTFITS, ...(friends.some((f) => f.via === "invite") ? [INVITE_REWARD] : [])];
}

/** 입은 옷 중 가진 것만 남겨요(초대 친구를 지우는 등으로 못 쓰게 된 옷은 벗김) */
export const wearable = (wear: string[] | undefined, owned: string[]) => (wear ?? []).filter((w) => owned.includes(w)).slice(0, 4);
