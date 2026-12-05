#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/0ce070795edd5fe0e2198bb268ac746c54de88722895165c235bec8117317fbf/contract';
import startContract from '../../snapshots/0ce070795edd5fe0e2198bb268ac746c54de88722895165c235bec8117317fbf/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/c6eca4a0448b1cb660fc053fccbabbbdc1b8e800148fd819f1371ccfd7916637/contract';
import endContract from '../../snapshots/c6eca4a0448b1cb660fc053fccbabbbdc1b8e800148fd819f1371ccfd7916637/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'ChartOfAccount',
        column: col('accountNo', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
