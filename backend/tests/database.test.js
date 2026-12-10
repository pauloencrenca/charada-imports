import './helpers/require-test-env.js'; // sempre o primeiro import
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../src/config/db.js';

after(() => db.end());

test('migração 001 criou as tabelas base', async () => {
  const [rows] = await db.query(
    `SELECT table_name AS name FROM information_schema.tables
     WHERE table_schema = current_schema() AND table_name IN ('store_settings','admin_users','audit_logs','schema_migrations')`
  );
  assert.equal(rows.length, 4);
});
