import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { Store } from '../server/store';

const tmpFile = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'snackpot-save-')), 'db.json');

test('zlúčené zápisy: zmeny sa zapíšu najneskôr pri close() a po reštarte nič nechýba', async () => {
  const file = tmpFile();
  process.env.SAVE_DELAY_MS = '60000'; // časovač by nestihol – musí to zachrániť close()
  const s = new Store(file);
  for (let i = 0; i < 50; i++) s.user(`00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
  assert.ok(!fs.existsSync(file), 'pred close() sa ešte nič nezapísalo (zápisy sú zlúčené)');
  await s.close();
  delete process.env.SAVE_DELAY_MS;
  const again = new Store(file);
  assert.equal(Object.keys(JSON.parse(fs.readFileSync(file, 'utf8')).users).length, 50);
  assert.equal(again.user('00000000-0000-4000-8000-000000000049').wallet, 0);
  assert.deepEqual(fs.readdirSync(path.dirname(file)).filter((f) => f.endsWith('.tmp')), [], 'nezostali dočasné súbory');
});

test('zlúčené zápisy: časovač zapíše sám aj bez close()', async () => {
  const file = tmpFile();
  process.env.SAVE_DELAY_MS = '30';
  const s = new Store(file);
  s.user('00000000-0000-4000-8000-000000000001');
  delete process.env.SAVE_DELAY_MS;
  await new Promise((r) => setTimeout(r, 200));
  await s.flush();
  assert.ok(JSON.parse(fs.readFileSync(file, 'utf8')).users['00000000-0000-4000-8000-000000000001']);
});

test('proces skončí bez close() → údaje sa dopíšu pri exit', () => {
  const file = tmpFile();
  const code = `import { Store } from ${JSON.stringify(path.resolve(import.meta.dirname, '../server/store.ts'))};
    const s = new Store(${JSON.stringify(file)});
    process.once('exit', () => s.flushSyncOnExit());
    s.user('00000000-0000-4000-8000-000000000007');
    process.exit(0);`;
  const r = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', code], { env: { ...process.env, SAVE_DELAY_MS: '60000' }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(JSON.parse(fs.readFileSync(file, 'utf8')).users['00000000-0000-4000-8000-000000000007']);
});

test('indexy v pamäti: rebríček, týždenné XP a objednávky sedia aj po zlúčení zariadení', () => {
  const file = tmpFile();
  const s = new Store(file);
  const A = '00000000-0000-4000-8000-00000000000a';
  const B = '00000000-0000-4000-8000-00000000000b';
  s.openChest(A);
  const wk = s.leaderboard(A).week;
  const xpA = s.weekXp(A, wk);
  assert.ok(xpA > 0);
  const now = new Date().toISOString();
  s.addOrder({ id: 'o1', venueId: 'demo-4', table: '5', userId: A, items: [], total: 5, note: '', status: 'new', createdAt: now, updatedAt: now } as never);
  assert.equal(s.ordersOfUser(A).length, 1);
  assert.equal(s.openOrdersOfUser(A).length, 1);
  // A sa zlúči do B (napr. prihlásenie na druhom zariadení)
  s.mergeUser(A, B);
  assert.equal(s.weekXp(B, wk), xpA);
  assert.equal(s.weekXp(A, wk), 0);
  assert.equal(s.ordersOfUser(B).length, 1);
  assert.equal(s.ordersOfUser(A).length, 0);
  assert.equal(s.leaderboard(B).top.find((r) => r.me)?.xp, xpA);
  // po reštarte (indexy sa postavia zo súboru) to isté
  const again = new Store(file);
  assert.equal(again.weekXp(B, wk), xpA);
  assert.equal(again.ordersOfUser(B).length, 1);
});
