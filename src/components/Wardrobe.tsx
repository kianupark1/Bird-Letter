"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CuteArt } from "@/components/CuteBird";
import { OUTFITS, OutfitArt } from "@/components/BirdOutfit";
import { INVITE_REWARD, ownedOutfits, wearable } from "../../core/inviteReward";
import { firebaseEnabled } from "@/lib/firebase/client";

/**
 * 내 새 꾸미기(2026-12-07): 가진 옷만 입혀 보기. 가입 선물 '꽃핀' + 초대로 친구가 되면 둘 다 받는 '우체부 모자'.
 * 나머지 옷은 앱 안 결제가 열리면 팔 예정이라 "곧 열려요"로만 보여요(가격 표시 없음). 모습만 바뀌고 시간·사고는 그대로.
 */
export default function Wardrobe({ bird, wear, onWear }: { bird: string; wear?: string[]; onWear: (w: string[]) => void }) {
  const [owned, setOwned] = useState<string[]>(ownedOutfits([]));
  useEffect(() => {
    if (!firebaseEnabled) return;
    let off = false;
    import("@/lib/firebase/friends").then((f) => f.listFriends({ fresh: true })).then((list) => { if (!off) setOwned(ownedOutfits(list)); }).catch(() => {});
    return () => { off = true; };
  }, []);
  const on = wearable(wear, owned);
  const slotOf = (id: string) => OUTFITS.find((o) => o.id === id)?.slot;
  const toggle = (id: string) => onWear(on.includes(id) ? on.filter((x) => x !== id) : [...on.filter((x) => slotOf(x) !== slotOf(id)), id]);
  const invite = OUTFITS.find((o) => o.id === INVITE_REWARD)!;
  const hasInvite = owned.includes(INVITE_REWARD);

  return (
    <div className="wardrobe">
      <svg viewBox="0 0 200 160" width={180} height={144} aria-label="내 새 미리보기">
        <CuteArt id={bird || "magpie"} />
        <OutfitArt items={on} />
      </svg>
      <div className="wardrobe-items">
        {OUTFITS.filter((o) => owned.includes(o.id)).map((o) => (
          <button key={o.id} type="button" className={on.includes(o.id) ? "on" : ""} onClick={() => toggle(o.id)}>
            {o.name}{o.id === INVITE_REWARD ? " 🎁" : ""}
          </button>
        ))}
      </div>
      {!hasInvite && (
        <div className="wardrobe-invite">
          <b>🎁 친구 1명 초대하면 둘 다 &lsquo;{invite.name}&rsquo;</b>
          <span>초대 링크나 친구 코드로 친구가 되면 나도, 친구도 받아요.</span>
          <Link href="/friends" className="cta">친구 초대하러 가기</Link>
        </div>
      )}
      <div className="note">다른 옷들은 곧 열려요. 옷은 모습만 바뀌고 도착 시간·사고는 그대로예요.</div>
    </div>
  );
}
