import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// DELETE /api/ledger/:id - ลบรายการสมุดคุม (ยอดคงเหลือคำนวณใหม่อัตโนมัติ)
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const db = getDb();
    const found = await db.orm.public.LedgerEntry.first({ id: params.id });
    if (!found) return NextResponse.json({ error: "ไม่พบรายการ" }, { status: 404 });
    await db.orm.public.LedgerEntry.where({ id: params.id }).delete();
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error)?.message ?? String(err) }, { status: 500 });
  }
}
