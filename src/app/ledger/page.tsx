"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { AccountEntry } from "@/lib/types";
import { currentThaiFiscalYear, formatBaht, formatThaiShortDate } from "@/lib/thai";

type LedgerRow = {
  id: string;
  entryDate: string;
  docNo: string | null;
  description: string;
  accountNo: string | null;
  received: string;
  added: string;
  committed: string;
  reserved: string;
  withdrawn: string;
  balance: number;
};

type AmountKey = "received" | "added" | "committed" | "reserved" | "withdrawn";
const AMOUNT_COLS: { key: AmountKey; label: string }[] = [
  { key: "received", label: "รับ" },
  { key: "added", label: "เพิ่ม" },
  { key: "committed", label: "ผูกพัน" },
  { key: "reserved", label: "กันไว้เบิก" },
  { key: "withdrawn", label: "เบิก" },
];

type Line = { description: string; accountNo: string; received: string; added: string; committed: string; reserved: string; withdrawn: string };
const emptyLine = (): Line => ({ description: "", accountNo: "", received: "", added: "", committed: "", reserved: "", withdrawn: "" });
const today = () => new Date().toISOString().slice(0, 10);
const money = (v: string | number) => (Number(v) === 0 ? "" : formatBaht(Number(v)));

// สมุดคุมงบประมาณ: กรอกรายการ (วันเดียวหลายรายการได้) รหัสบัญชีเติมให้อัตโนมัติ คงเหลือ = รับ - เบิก
export default function LedgerPage() {
  const [fiscalYear, setFiscalYear] = useState(currentThaiFiscalYear());
  const [rows, setRows] = useState<LedgerRow[]>([]);
  const [entries, setEntries] = useState<AccountEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState(today());
  const [docNo, setDocNo] = useState("");
  const [lines, setLines] = useState<Line[]>([emptyLine()]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/ledger?fiscalYear=${fiscalYear}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "โหลดข้อมูลไม่สำเร็จ");
      setRows(json.data ?? []);
    } catch (e) {
      setRows([]);
      setError(e instanceof Error ? e.message : "โหลดข้อมูลไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }, [fiscalYear]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    fetch("/api/account-entries")
      .then((r) => r.json().catch(() => ({})))
      .then((json) => setEntries(json.data ?? []))
      .catch(() => setEntries([]));
  }, []);

  const byName = useMemo(() => new Map(entries.map((e) => [e.name.trim(), e.accountNo])), [entries]);

  const setLine = (i: number, patch: Partial<Line>) =>
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));

  // พิมพ์ชื่อรายการ → ถ้าตรงกับ "รายการในหัวข้อ" จะเติมรหัสบัญชีให้อัตโนมัติ
  const onDescription = (i: number, description: string) => {
    const match = byName.get(description.trim());
    setLine(i, { description, accountNo: match ?? "" });
  };

  const draftBalance = useMemo(() => {
    const last = rows.length ? rows[rows.length - 1].balance : 0;
    return lines.reduce((b, l) => b + (Number(l.received) || 0) - (Number(l.withdrawn) || 0), last);
  }, [rows, lines]);

  const submit = async () => {
    const filled = lines.filter((l) => l.description.trim() || AMOUNT_COLS.some((c) => Number(l[c.key])));
    if (filled.length === 0) {
      setError("กรุณากรอกรายการอย่างน้อย 1 บรรทัด");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/ledger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entryDate: date, docNo, items: filled }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "บันทึกไม่สำเร็จ (ตรวจว่า migrate ฐานข้อมูลแล้ว)");
      setLines([emptyLine()]);
      setDocNo("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (r: LedgerRow) => {
    if (!confirm(`ลบรายการ "${r.description}" ?`)) return;
    const res = await fetch(`/api/ledger/${r.id}`, { method: "DELETE" });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json.error || "ลบไม่สำเร็จ");
      return;
    }
    load();
  };

  const totals = useMemo(() => {
    const t = { received: 0, added: 0, committed: 0, reserved: 0, withdrawn: 0 };
    rows.forEach((r) => AMOUNT_COLS.forEach((c) => (t[c.key] += Number(r[c.key]))));
    return t;
  }, [rows]);

  const inp = "w-full text-sm rounded border border-line px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-brass-500";
  const num = `${inp} text-right`;

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-lg font-semibold text-navy-900">สมุดคุมงบประมาณ</h2>
          <p className="text-sm text-navy-500">กรอกรายการรับ / เพิ่ม / ผูกพัน / กันไว้เบิก / เบิก — ยอดคงเหลือ = รับ − เบิก (สะสม)</p>
        </div>
        <label className="text-sm text-navy-700">
          ปีงบประมาณ{" "}
          <input
            type="number"
            value={fiscalYear}
            onChange={(e) => setFiscalYear(Number(e.target.value))}
            className="w-24 rounded border border-line px-2 py-1 text-sm"
          />
        </label>
      </div>

      {error && <p className="text-sm text-bad bg-red-50 border border-bad/20 rounded px-3 py-2">{error}</p>}

      <div className="bg-white rounded-md border border-line p-4">
        <p className="text-sm font-medium text-navy-900 mb-3">เพิ่มรายการ</p>
        <div className="grid grid-cols-2 gap-3 max-w-md mb-3">
          <div>
            <label className="block text-xs text-navy-500 mb-1">วัน/เดือน/ปี</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inp} />
          </div>
          <div>
            <label className="block text-xs text-navy-500 mb-1">เลขที่เอกสาร</label>
            <input type="text" value={docNo} onChange={(e) => setDocNo(e.target.value)} className={inp} />
          </div>
        </div>

        <datalist id="entry-names">
          {entries.map((e) => (
            <option key={e.id} value={e.name} label={e.accountNo} />
          ))}
        </datalist>

        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[900px]">
            <thead>
              <tr className="text-left text-xs text-navy-500">
                <th className="px-1 py-1 font-medium w-64">รายการ</th>
                <th className="px-1 py-1 font-medium w-28">รหัสบัญชี</th>
                {AMOUNT_COLS.map((c) => (
                  <th key={c.key} className="px-1 py-1 font-medium text-right">{c.label}</th>
                ))}
                <th className="w-8"></th>
              </tr>
            </thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={i}>
                  <td className="px-1 py-1">
                    <input
                      list="entry-names"
                      value={l.description}
                      onChange={(e) => onDescription(i, e.target.value)}
                      placeholder="พิมพ์ชื่อรายการ"
                      className={inp}
                    />
                  </td>
                  <td className="px-1 py-1">
                    <input
                      value={l.accountNo}
                      onChange={(e) => setLine(i, { accountNo: e.target.value.replace(/\D/g, "").slice(0, 9) })}
                      placeholder="อัตโนมัติ"
                      className={`${inp} font-mono`}
                    />
                  </td>
                  {AMOUNT_COLS.map((c) => (
                    <td key={c.key} className="px-1 py-1">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={l[c.key]}
                        onChange={(e) => setLine(i, { [c.key]: e.target.value })}
                        className={num}
                      />
                    </td>
                  ))}
                  <td className="px-1 py-1 text-center">
                    {lines.length > 1 && (
                      <button onClick={() => setLines((p) => p.filter((_, x) => x !== i))} className="text-bad text-xs">
                        ✕
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center gap-3 mt-3">
          <button onClick={() => setLines((p) => [...p, emptyLine()])} className="text-sm text-navy-700 border border-line rounded px-3 py-1.5 hover:bg-navy-50">
            + เพิ่มบรรทัด (วันเดียวกัน)
          </button>
          <button onClick={submit} disabled={saving} className="rounded bg-navy-900 text-white text-sm px-4 py-1.5 hover:bg-navy-700 disabled:opacity-50">
            {saving ? "กำลังบันทึก..." : "บันทึกรายการ"}
          </button>
          <span className="text-xs text-navy-500">คงเหลือหลังบันทึก: {formatBaht(draftBalance)}</span>
        </div>
      </div>

      <div className="bg-white rounded-md border border-line overflow-x-auto">
        <table className="w-full text-sm min-w-[1000px]">
          <thead>
            <tr className="bg-navy-50 text-left text-xs text-navy-500">
              <th className="px-3 py-2 font-medium">วัน/เดือน/ปี</th>
              <th className="px-3 py-2 font-medium">เลขที่เอกสาร</th>
              <th className="px-3 py-2 font-medium">รายการ</th>
              <th className="px-3 py-2 font-medium">รหัสบัญชี</th>
              {AMOUNT_COLS.map((c) => (
                <th key={c.key} className="px-3 py-2 font-medium text-right">{c.label}</th>
              ))}
              <th className="px-3 py-2 font-medium text-right">คงเหลือ</th>
              <th className="w-12"></th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={11} className="px-3 py-4 text-navy-300">กำลังโหลด...</td></tr>
            )}
            {!loading && rows.length === 0 && (
              <tr><td colSpan={11} className="px-3 py-4 text-navy-300">ยังไม่มีรายการในปีงบประมาณ {fiscalYear}</td></tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-line">
                <td className="px-3 py-2 whitespace-nowrap">{formatThaiShortDate(r.entryDate)}</td>
                <td className="px-3 py-2">{r.docNo ?? ""}</td>
                <td className="px-3 py-2">{r.description}</td>
                <td className="px-3 py-2 font-mono text-xs">{r.accountNo ?? ""}</td>
                {AMOUNT_COLS.map((c) => (
                  <td key={c.key} className="px-3 py-2 text-right tabular-nums">{money(r[c.key])}</td>
                ))}
                <td className="px-3 py-2 text-right tabular-nums font-medium">{formatBaht(r.balance)}</td>
                <td className="px-3 py-2 text-right">
                  <button onClick={() => remove(r)} className="text-bad text-xs hover:underline">ลบ</button>
                </td>
              </tr>
            ))}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr className="border-t-2 border-line bg-navy-50 font-medium">
                <td colSpan={4} className="px-3 py-2 text-right">รวม</td>
                {AMOUNT_COLS.map((c) => (
                  <td key={c.key} className="px-3 py-2 text-right tabular-nums">{formatBaht(totals[c.key])}</td>
                ))}
                <td className="px-3 py-2 text-right tabular-nums">{formatBaht(rows[rows.length - 1].balance)}</td>
                <td></td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
