import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const AMOUNT_FIELDS = ["received", "added", "committed", "reserved", "withdrawn"] as const;

// ปีงบประมาณ พ.ศ. Y เริ่ม 1 ต.ค. (ค.ศ. Y-544) ถึง 30 ก.ย. (ค.ศ. Y-543)
function fiscalRange(fy: number) {
  return { start: new Date(Date.UTC(fy - 544, 9, 1)), end: new Date(Date.UTC(fy - 543, 9, 1)) };
}

function parseAmount(v: unknown): number | null {
  if (v === undefined || v === null || v === "") return 0;
  const n = Number(String(v).replace(/,/g, ""));
  return isNaN(n) || n < 0 ? null : n;
}

// GET /api/ledger?fiscalYear=2569 - ทุกรายการในปีงบ เรียงตามวัน พร้อมยอดคงเหลือสะสม (รับ - เบิก)
export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    const fy = Number(new URL(req.url).searchParams.get("fiscalYear"));
    if (!fy) return NextResponse.json({ error: "กรุณาระบุปีงบประมาณ (fiscalYear)" }, { status: 400 });
    const { start, end } = fiscalRange(fy);
    const rows = await db.orm.public.LedgerEntry
      .where((m) => m.entryDate.gte(start))
      .where((m) => m.entryDate.lt(end))
      .orderBy((m) => m.entryDate.asc())
      .orderBy((m) => m.createdAt.asc())
      .all();
    let balance = 0;
    const data = rows.map((r) => {
      balance = Math.round((balance + Number(r.received) - Number(r.withdrawn)) * 100) / 100;
      return { ...r, balance };
    });
    return NextResponse.json({ data, total: data.length });
  } catch (err) {
    return NextResponse.json(
      { error: `อ่านฐานข้อมูลไม่ได้ (ตรวจว่า migrate แล้ว): ${(err as Error)?.message ?? err}` },
      { status: 500 }
    );
  }
}

// POST { entryDate, docNo, items: [{description, accountNo?, received, added, committed, reserved, withdrawn}] }
// วันเดียวกันกรอกได้หลายรายการ — ถ้าไม่ใส่ accountNo จะหาจากชื่อรายการที่ตรงกับ "รายการในหัวข้อ" ให้อัตโนมัติ
export async function POST(req: NextRequest) {
  try {
    const db = getDb();
    const body = await req.json();
    const date = new Date(body.entryDate);
    if (!body.entryDate || isNaN(date.getTime())) {
      return NextResponse.json({ error: "วันที่ไม่ถูกต้อง" }, { status: 400 });
    }
    const items = Array.isArray(body.items) ? body.items : [];
    if (items.length === 0) return NextResponse.json({ error: "ไม่มีรายการ" }, { status: 400 });

    const accounts = await db.orm.public.AccountEntry.all();
    const byName = new Map(accounts.map((a) => [a.name.trim(), a.accountNo]));

    const prepared = [];
    for (const [i, it] of items.entries()) {
      const description = String(it.description ?? "").trim();
      if (!description) return NextResponse.json({ error: `บรรทัดที่ ${i + 1}: กรุณาระบุรายการ` }, { status: 400 });
      const amounts: Record<string, string> = {};
      for (const f of AMOUNT_FIELDS) {
        const n = parseAmount(it[f]);
        if (n === null) return NextResponse.json({ error: `บรรทัดที่ ${i + 1}: จำนวนเงินไม่ถูกต้อง` }, { status: 400 });
        amounts[f] = n.toFixed(2);
      }
      const typed = String(it.accountNo ?? "").trim();
      if (typed && !/^\d{9}$/.test(typed)) {
        return NextResponse.json({ error: `บรรทัดที่ ${i + 1}: รหัสบัญชีต้องเป็นตัวเลข 9 หลัก` }, { status: 400 });
      }
      prepared.push({
        entryDate: date,
        docNo: String(body.docNo ?? "").trim() || null,
        description,
        accountNo: typed || byName.get(description) || null,
        ...amounts,
      });
    }

    const created = [];
    for (const p of prepared) created.push(await db.orm.public.LedgerEntry.create(p));
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error)?.message ?? String(err) }, { status: 500 });
  }
}
