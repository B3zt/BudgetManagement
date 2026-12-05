import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/prisma";
import { isValidAccountNo } from "@/lib/accountUtils";

export const dynamic = "force-dynamic";

// GET /api/account-entries?accountId=... - รายการบัญชีภายใต้หัวข้อ (ไม่ระบุ accountId = ทั้งหมด)
export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    const accountId = new URL(req.url).searchParams.get("accountId");
    const base = db.orm.public.AccountEntry;
    const items = await (accountId ? base.where({ accountId }) : base).orderBy((m) => m.accountNo.asc()).all();
    return NextResponse.json({ data: items, total: items.length });
  } catch (err) {
    return NextResponse.json(
      { error: `อ่านฐานข้อมูลไม่ได้ (ตรวจว่า migrate แล้ว): ${(err as Error)?.message ?? err}` },
      { status: 500 }
    );
  }
}

// POST - เพิ่มรายการบัญชีภายใต้หัวข้อ (ระดับใดก็ได้)
export async function POST(req: NextRequest) {
  const db = getDb();
  const body = await req.json();
  const accountId = String(body.accountId ?? "");
  const accountNo = String(body.accountNo ?? "").trim();
  const name = String(body.name ?? "").trim();
  const gfmisCode = String(body.gfmisCode ?? "").trim();

  if (!accountId) {
    return NextResponse.json({ error: "ไม่ระบุหัวข้อ" }, { status: 400 });
  }
  if (!isValidAccountNo(accountNo)) {
    return NextResponse.json({ error: "รหัสบัญชีต้องเป็นตัวเลข 9 หลัก" }, { status: 400 });
  }
  if (!name) {
    return NextResponse.json({ error: "กรุณาระบุชื่อบัญชี" }, { status: 400 });
  }

  const account = await db.orm.public.ChartOfAccount.first({ id: accountId });
  if (!account) {
    return NextResponse.json({ error: "ไม่พบหัวข้อนี้" }, { status: 404 });
  }
  const dup = await db.orm.public.AccountEntry.where({ accountNo }).first();
  if (dup) {
    return NextResponse.json({ error: `รหัสบัญชี ${accountNo} มีอยู่แล้วในระบบ` }, { status: 409 });
  }

  let gfmis: { code: string; name: string } | null = null;
  if (gfmisCode) {
    gfmis = await db.orm.public.GfmisAccount.where({ code: gfmisCode }).first();
    if (!gfmis) {
      return NextResponse.json({ error: `ไม่พบรหัส GFMIS ${gfmisCode} ในตารางอ้างอิง` }, { status: 400 });
    }
  }

  const created = await db.orm.public.AccountEntry.create({
    accountId,
    accountNo,
    name,
    gfmisCode: gfmis?.code ?? null,
    gfmisName: gfmis?.name ?? null,
    note: body.note?.trim() || null,
  });
  return NextResponse.json({ data: created }, { status: 201 });
}
