import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/prisma";
import { isValidAccountNo } from "@/lib/accountUtils";

export const dynamic = "force-dynamic";

// PUT - แก้ไขรายการบัญชี (รหัสบัญชี / ชื่อ / GFMIS / หมายเหตุ)
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  const db = getDb();
  const body = await req.json();
  const { accountNo, name, gfmisCode, note } = body;

  const existing = await db.orm.public.AccountEntry.first({ id: params.id });
  if (!existing) {
    return NextResponse.json({ error: "ไม่พบรายการนี้" }, { status: 404 });
  }

  let accountNoValue: string | undefined;
  if (accountNo !== undefined) {
    accountNoValue = String(accountNo).trim();
    if (!isValidAccountNo(accountNoValue)) {
      return NextResponse.json({ error: "รหัสบัญชีต้องเป็นตัวเลข 9 หลัก" }, { status: 400 });
    }
    if (accountNoValue !== existing.accountNo) {
      const dup = await db.orm.public.AccountEntry.where({ accountNo: accountNoValue }).first();
      if (dup) {
        return NextResponse.json({ error: `รหัสบัญชี ${accountNoValue} มีอยู่แล้วในระบบ` }, { status: 409 });
      }
    }
  }
  if (name !== undefined && !String(name).trim()) {
    return NextResponse.json({ error: "กรุณาระบุชื่อบัญชี" }, { status: 400 });
  }

  let gfmisData: { gfmisCode: string | null; gfmisName: string | null } | null = null;
  if (gfmisCode !== undefined) {
    if (!String(gfmisCode ?? "").trim()) {
      gfmisData = { gfmisCode: null, gfmisName: null };
    } else {
      const gfmis = await db.orm.public.GfmisAccount.where({ code: String(gfmisCode).trim() }).first();
      if (!gfmis) {
        return NextResponse.json({ error: `ไม่พบรหัส GFMIS ${gfmisCode} ในตารางอ้างอิง` }, { status: 400 });
      }
      gfmisData = { gfmisCode: gfmis.code, gfmisName: gfmis.name };
    }
  }

  const updated = await db.orm.public.AccountEntry.where({ id: params.id }).update({
    ...(accountNoValue !== undefined && { accountNo: accountNoValue }),
    ...(name !== undefined && { name: String(name).trim() }),
    ...(gfmisData ?? {}),
    ...(note !== undefined && { note: note?.trim() || null }),
  });
  return NextResponse.json({ data: updated });
}

// DELETE - ลบรายการบัญชี
export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const db = getDb();
  const existing = await db.orm.public.AccountEntry.first({ id: params.id });
  if (!existing) {
    return NextResponse.json({ error: "ไม่พบรายการนี้" }, { status: 404 });
  }
  await db.orm.public.AccountEntry.where({ id: params.id }).delete();
  return NextResponse.json({ success: true });
}
