import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import type { Contract } from "@/prisma/contract";
import contractJson from "@/prisma/contract.json";
import service from "../../service.mjs";

// ฐานข้อมูลมี 2 ทางเชื่อมต่อ:
// 1) มีตัวแปร DATABASE_URL (หรือ POSTGRES_URL) — เช่น Vercel + Prisma Postgres หรือรันในเครื่อง: ต่อตรงด้วย URL นี้
// 2) ไม่มี — รันบน Prisma Cloud: ใช้ client จาก service declaration (service.load)
// ห้ามเรียก getDb ที่ module scope เพราะ next build import ทุก route โดยไม่มี runtime environment
type Db = ReturnType<typeof createDirectClient>;

function createDirectClient(url: string) {
  return postgres({ contract: contractFromJson<Contract>(contractJson), url });
}

let direct: Db | null = null;

export function getDb(): ReturnType<typeof service.load>["db"]["client"] {
  const url = process.env["DATABASE_URL"] ?? process.env["POSTGRES_URL"];
  if (url) {
    direct ??= createDirectClient(url);
    return direct as unknown as ReturnType<typeof service.load>["db"]["client"];
  }
  const { db } = service.load();
  return db.client;
}
