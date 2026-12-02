import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCommandReply, planActions } from '../server/commands';
import type { MenuItem } from '../server/orders';

const menu: MenuItem[] = [
  { id: 'b1', venueId: 'v', category: 'Getränke', name: 'Bier 0,5 l', price: 4.5, available: true, sort: 0 },
  { id: 'k1', venueId: 'v', category: 'Desserts', name: 'Kaiserschmarrn', price: 9.5, available: true, sort: 1 }
];

test('príkaz: zmena ceny, nedostupnosť, nová položka a zmazanie s náhľadom', () => {
  const plan = planActions([
    { type: 'update', id: 'b1', price: 4.7 },
    { type: 'update', id: 'k1', available: false },
    { type: 'add', name: 'Radler 0,5 l', category: 'Getränke', price: '4,20' },
    { type: 'delete', id: 'k1' }
  ], menu, 'v');
  assert.equal(plan.length, 4);
  assert.deepEqual(plan[0].before?.price, 4.5);
  assert.deepEqual(plan[0].after?.price, 4.7);
  assert.equal(plan[1].after?.available, false);
  assert.equal(plan[plan.length - 1].action.type, 'delete');
});

test('príkaz: vymyslené id, nezmysly a zmeny bez účinku sa zahodia', () => {
  const plan = planActions([
    { type: 'update', id: 'neexistuje', price: 1 },
    { type: 'update', id: 'b1', price: -5 },
    { type: 'update', id: 'b1', price: 4.5 },
    { type: 'update', id: 'b1', available: 'nie' },
    { type: 'add', name: 'Bez ceny', category: 'X' },
    { type: 'drop_table' },
    null
  ], menu, 'v');
  assert.deepEqual(plan, []);
  assert.deepEqual(planActions('x', menu, 'v'), []);
});

test('odpoveď modelu: otázka mimo menu sa označí na odoslanie tímu', () => {
  const r = parseCommandReply('{"actions":[],"reply":"Môžete to poslať tímu.","notMenu":true}');
  assert.equal(r.notMenu, true);
  assert.equal(parseCommandReply('blabla').notMenu, false);
});
