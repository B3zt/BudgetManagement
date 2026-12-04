import { NextResponse } from "next/server";
import { getDb } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// GET /api/health - ตรวจการเชื่อมต่อฐานข้อมูล และแสดงข้อความ error จริง (ไม่แสดงรหัสผ่าน)
export async function GET() {
  const hasUrl = Boolean(process.env["DATABASE_URL"] ?? process.env["POSTGRES_URL"]);
  try {
    const db = getDb();
    const rows = await db.orm.public.ChartOfAccount.aggregate((a) => ({ total: a.count() }));
    return NextResponse.json({ ok: true, hasDatabaseUrl: hasUrl, chartOfAccounts: rows.total });
  } catch (err) {
    const e = err as Error & { cause?: unknown };
    return NextResponse.json(
      {
        ok: false,
        hasDatabaseUrl: hasUrl,
        error: e?.message ?? String(err),
        cause: e?.cause instanceof Error ? e.cause.message : undefined,
      },
      { status: 500 }
    );
  }
}
