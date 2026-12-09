import { NextResponse } from "next/server";

// 30일 편지 챌린지 미션 링크(/c/7): 받는 사람·첫 줄이 채워진 편지 쓰기 화면으로(core/challenge.ts)
export async function GET(req: Request, { params }: { params: Promise<{ n: string }> }) {
  const { n } = await params;
  const d = Math.max(1, Math.min(30, Number.parseInt(n, 10) || 1));
  return NextResponse.redirect(new URL(`/?try=1&m=${d}`, req.url), 302);
}
