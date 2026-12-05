#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/bd51810d757a975df406b211ec807be9519836e73bed356a4ce14bd7129ffd0b/contract';
import endContract from '../../snapshots/bd51810d757a975df406b211ec807be9519836e73bed356a4ce14bd7129ffd0b/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/cad24b1f3011973c1311fefdb07f59ba7c6f096f244645741943cf96921ac84b/contract';
import startContract from '../../snapshots/cad24b1f3011973c1311fefdb07f59ba7c6f096f244645741943cf96921ac84b/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'LedgerEntry',
        columns: [
          col('accountNo', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('added', 'numeric(15,2)', {
            notNull: true,
            default: lit('0.00'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 15, scale: 2 } },
          }),
          col('committed', 'numeric(15,2)', {
            notNull: true,
            default: lit('0.00'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 15, scale: 2 } },
          }),
          col('createdAt', 'timestamp(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('docNo', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('entryDate', 'timestamp(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamp-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('received', 'numeric(15,2)', {
            notNull: true,
            default: lit('0.00'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 15, scale: 2 } },
          }),
          col('reserved', 'numeric(15,2)', {
            notNull: true,
            default: lit('0.00'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 15, scale: 2 } },
          }),
          col('withdrawn', 'numeric(15,2)', {
            notNull: true,
            default: lit('0.00'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 15, scale: 2 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LedgerEntry',
        index: 'LedgerEntry_entryDate_idx',
        columns: ['entryDate'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
