import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { readLetterMeta } from "@/lib/serverLetter";
import { previewCard } from "../../../../../../core/letterPreview";

/**
 * 편지 링크 미리보기 그림(1200×630, 2026-12-09): "OO님이 보낸 편지 · 도착까지 2시간 13분 · 서울 → 부산" + 날아오는 새.
 * 편지 내용·받는 사람 이름은 넣지 않아요(도착 뒤 받는 사람이 열어요). 못 읽으면 기본 그림 문구.
 */
export const runtime = "nodejs";
const FONT = join(process.cwd(), "node_modules/pretendard/dist/public/static/alternative/Pretendard-Bold.ttf");
let font: Buffer | null = null;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  font ??= await readFile(FONT);
  const now = Date.now();
  // 내 컴퓨터에서 그림 모양만 볼 때(OG_DEMO=1, 서버 열쇠 없음): 가짜 편지 겉정보
  const meta = (await readLetterMeta(id)) ?? (process.env.OG_DEMO === "1" ? { fromName: "민준", birdId: "pigeon", routeId: "seoul-busan", sentAt: now, arriveAt: now + (2 * 3600 + 13 * 60) * 1000 } : null);
  const c = previewCard(meta, now);
  // 새 그림은 미리 만들어 둔 PNG(public/og-birds, 5종). 빠진 새·예전 새는 비둘기
  const birdId = ["pigeon", "magpie", "hawk", "sparrow", "owl"].includes(c.birdId) ? c.birdId : "pigeon";
  const bird = `${new URL(req.url).origin}/og-birds/${birdId}.png`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#FBF3E4", fontFamily: "P", color: "#2A2118", padding: "56px 64px" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1 }}>
          <div style={{ display: "flex", fontSize: 30, color: "#C1481F" }}>새편지 · 실제 거리만큼 날아오는 편지</div>
          <div style={{ display: "flex", fontSize: 64, marginTop: 18, lineHeight: 1.2 }}>{c.head}</div>
          <div style={{ display: "flex", fontSize: 78, marginTop: 16, color: "#1E3A5C" }}>{c.big}</div>
          {c.route ? <div style={{ display: "flex", fontSize: 34, marginTop: 18, color: "#6B5A45" }}>{c.route}</div> : null}
          <div style={{ display: "flex", marginTop: 28, fontSize: 32, color: "#fff", background: "#C1481F", borderRadius: 40, padding: "14px 30px", alignSelf: "flex-start" }}>{c.foot}</div>
        </div>
        <div style={{ display: "flex", width: 330, alignItems: "center", justifyContent: "center", position: "relative" }}>
          <svg width="330" height="330" viewBox="0 0 330 330" style={{ position: "absolute" }}>
            <path d="M20 300 Q165 20 310 300" fill="none" stroke="#C1481F" strokeWidth="6" strokeDasharray="10 16" strokeLinecap="round" />
          </svg>
          <img src={bird} width={260} height={260} />
        </div>
      </div>
    ),
    { width: 1200, height: 630, fonts: [{ name: "P", data: font, weight: 700 }], headers: { "Cache-Control": "public, max-age=300, s-maxage=300" } },
  );
}
