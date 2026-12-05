"use client";

import { useEffect, useState } from "react";
import type { AccountEntry, GfmisAccount } from "@/lib/types";

interface EntryForm {
  id: string | null;
  accountNo: string;
  name: string;
  gfmisCode: string;
  note: string;
}

const emptyForm = (): EntryForm => ({ id: null, accountNo: "", name: "", gfmisCode: "", note: "" });

// รายการบัญชีภายใต้หัวข้อ — หนึ่งหัวข้อ (ระดับใดก็ได้) มีหลายรายการ เช่น หัวข้อ 1.1.1.1 มี 110101100 เงินสด
export default function AccountEntries({ accountId, accountCode }: { accountId: string; accountCode: string }) {
  const [entries, setEntries] = useState<AccountEntry[]>([]);
  const [gfmisList, setGfmisList] = useState<GfmisAccount[]>([]);
  const [form, setForm] = useState<EntryForm>(emptyForm());
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setOpen(false);
    setForm(emptyForm());
    setError(null);
    fetch(`/api/account-entries?accountId=${accountId}`)
      .then(async (r) => {
        const json = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(json.error || "โหลดรายการไม่สำเร็จ (ตรวจว่า migrate ฐานข้อมูลแล้ว)");
        setEntries(json.data ?? []);
      })
      .catch((e) => {
        setEntries([]);
        setError(e instanceof Error ? e.message : "โหลดรายการไม่สำเร็จ");
      });
  }, [accountId]);

  useEffect(() => {
    fetch("/api/gfmis")
      .then((r) => r.json().catch(() => ({})))
      .then((json) => setGfmisList(json.data ?? []))
      .catch(() => setGfmisList([]));
  }, []);

  const noError = form.accountNo !== "" && !/^\d{9}$/.test(form.accountNo) ? "ต้องเป็นตัวเลข 9 หลัก" : null;

  const startEdit = (e: AccountEntry) => {
    setError(null);
    setForm({ id: e.id, accountNo: e.accountNo, name: e.name, gfmisCode: e.gfmisCode ?? "", note: e.note ?? "" });
    setOpen(true);
  };

  const submit = async () => {
    if (!/^\d{9}$/.test(form.accountNo)) {
      setError("รหัสบัญชีต้องเป็นตัวเลข 9 หลัก");
      return;
    }
    if (!form.name.trim()) {
      setError("กรุณาระบุชื่อบัญชี");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const payload = { accountNo: form.accountNo, name: form.name, gfmisCode: form.gfmisCode, note: form.note };
      const res = await fetch(form.id ? `/api/account-entries/${form.id}` : "/api/account-entries", {
        method: form.id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form.id ? payload : { ...payload, accountId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "บันทึกไม่สำเร็จ (ตรวจว่า migrate ฐานข้อมูลแล้ว)");
      const saved: AccountEntry = json.data;
      setEntries((prev) =>
        (form.id ? prev.map((x) => (x.id === saved.id ? saved : x)) : [...prev, saved]).sort((a, b) =>
          a.accountNo.localeCompare(b.accountNo)
        )
      );
      setForm(emptyForm());
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "เกิดข้อผิดพลาด");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (e: AccountEntry) => {
    if (!confirm(`ลบรายการ ${e.accountNo} ${e.name} ?`)) return;
    const res = await fetch(`/api/account-entries/${e.id}`, { method: "DELETE" });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      alert(json.error ?? "ลบไม่สำเร็จ");
      return;
    }
    setEntries((prev) => prev.filter((x) => x.id !== e.id));
  };

  const inputCls = "w-full text-sm rounded border border-line px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-brass-500";

  return (
    <div className="bg-white rounded-md border border-line overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-line">
        <h4 className="text-sm font-medium text-navy-900">
          รายการในหัวข้อที่ {accountCode} <span className="text-navy-500 font-normal">({entries.length} รายการ)</span>
        </h4>
        {!open && (
          <button
            onClick={() => {
              setForm(emptyForm());
              setError(null);
              setOpen(true);
            }}
            className="rounded bg-navy-900 text-white text-xs font-medium px-3 py-1.5 hover:bg-navy-700"
          >
            + เพิ่มรายการ
          </button>
        )}
      </div>

      {entries.length > 0 && (
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-navy-50 text-left text-xs text-navy-500">
              <th className="px-4 py-2 font-medium w-14">ลำดับ</th>
              <th className="px-4 py-2 font-medium">รหัสบัญชี</th>
              <th className="px-4 py-2 font-medium">ชื่อบัญชี</th>
              <th className="px-4 py-2 font-medium">ชื่อบัญชีตามรหัส GFMIS</th>
              <th className="px-4 py-2 font-medium">หมายเหตุ</th>
              <th className="px-4 py-2 w-24"></th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e, i) => (
              <tr key={e.id} className="border-t border-line align-top">
                <td className="px-4 py-2 text-xs text-navy-500">{i + 1}</td>
                <td className="px-4 py-2 font-mono text-xs text-navy-700">{e.accountNo}</td>
                <td className="px-4 py-2">{e.name}</td>
                <td className="px-4 py-2 text-navy-700">
                  {e.gfmisName ? (
                    <>
                      {e.gfmisName} <span className="font-mono text-[10px] text-navy-500">({e.gfmisCode})</span>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-4 py-2 text-navy-700">{e.note || "—"}</td>
                <td className="px-4 py-2 text-right whitespace-nowrap text-xs">
                  <button onClick={() => startEdit(e)} className="text-navy-500 hover:text-navy-900 mr-3">
                    แก้ไข
                  </button>
                  <button onClick={() => remove(e)} className="text-bad hover:underline">
                    ลบ
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {entries.length === 0 && !open && (
        <p className="px-4 py-4 text-sm text-navy-300">ยังไม่มีรายการในหัวข้อนี้</p>
      )}

      {open && (
        <div className="border-t border-line bg-navy-50/40 px-4 py-4">
          <p className="text-xs font-medium text-navy-700 mb-3">{form.id ? "แก้ไขรายการ" : "เพิ่มรายการใหม่"}</p>
          {error && <p className="text-sm text-bad bg-red-50 border border-bad/20 rounded px-3 py-2 mb-3">{error}</p>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-navy-500 mb-1">รหัสบัญชี (ตัวเลข 9 หลัก) *</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={9}
                value={form.accountNo}
                onChange={(e) => setForm({ ...form, accountNo: e.target.value.replace(/\D/g, "").slice(0, 9) })}
                placeholder="เช่น 110101100"
                className={`${inputCls} font-mono`}
              />
              {noError && <p className="text-xs text-bad mt-1">{noError}</p>}
            </div>
            <div>
              <label className="block text-xs text-navy-500 mb-1">ชื่อบัญชี *</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="เช่น เงินสด"
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs text-navy-500 mb-1">ชื่อบัญชีตามรหัส GFMIS</label>
              <select
                value={form.gfmisCode}
                onChange={(e) => setForm({ ...form, gfmisCode: e.target.value })}
                className={inputCls}
              >
                <option value="">— ไม่ระบุ —</option>
                {gfmisList.map((g) => (
                  <option key={g.id} value={g.code}>
                    {g.name} ({g.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-navy-500 mb-1">หมายเหตุ</label>
              <input
                type="text"
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>
          <div className="flex gap-2 mt-3">
            <button
              onClick={submit}
              disabled={saving}
              className="rounded bg-navy-900 text-white text-sm px-4 py-1.5 hover:bg-navy-700 disabled:opacity-50"
            >
              {form.id ? "บันทึกการแก้ไข" : "เพิ่มรายการ"}
            </button>
            <button
              onClick={() => {
                setOpen(false);
                setForm(emptyForm());
                setError(null);
              }}
              className="text-sm text-navy-500 px-2 py-1.5"
            >
              ยกเลิก
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
