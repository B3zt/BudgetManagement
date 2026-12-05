#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/c6eca4a0448b1cb660fc053fccbabbbdc1b8e800148fd819f1371ccfd7916637/contract';
import startContract from '../../snapshots/c6eca4a0448b1cb660fc053fccbabbbdc1b8e800148fd819f1371ccfd7916637/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/cad24b1f3011973c1311fefdb07f59ba7c6f096f244645741943cf96921ac84b/contract';
import endContract from '../../snapshots/cad24b1f3011973c1311fefdb07f59ba7c6f096f244645741943cf96921ac84b/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropColumn({ schema: 'public', table: 'ChartOfAccount', column: 'accountNo' }),
      this.createTable({
        schema: 'public',
        table: 'AccountEntry',
        columns: [
          col('accountId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('accountNo', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('gfmisCode', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('gfmisName', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('note', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AccountEntry',
        index: 'AccountEntry_accountId_idx',
        columns: ['accountId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'AccountEntry',
        index: 'AccountEntry_accountNo_key',
        columns: ['accountNo'],
        extras: { unique: true },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'AccountEntry',
        foreignKey: {
          name: 'AccountEntry_accountId_fkey',
          columns: ['accountId'],
          references: { schema: 'public', table: 'ChartOfAccount', columns: ['id'] },
          onDelete: 'cascade',
          onUpdate: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
