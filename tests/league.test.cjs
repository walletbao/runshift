'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { key, create, tag } = require('../league.js');

function store() {
  const data = new Map();
  return {
    getItem: k => data.get(k) ?? null,
    setItem: (k, value) => data.set(k, String(value))
  };
}

function finish(time) {
  const frames = Math.ceil(Math.round(time * 100) / 10) + 1;
  const trace = Array.from({ length: frames }, (_, i) => [i, i % 3]);
  return { time, done: true, progress: 1, green: 2, gold: 1, hits: 1, falls: 0, trace };
}
const timeout = { ...finish(48), done: false, progress: .88 };

test('top five finishers only; earlier ties win, timeouts still advance the round', () => {
  const league = create(null);
  for (const time of [41, 34, 31, 31, 34, 36, 34, 32]) league.record(finish(time));
  const day = league.record(timeout);
  assert.deepEqual(day.rows.map(r => r.round), [3, 4, 8, 2, 5]);
  assert.equal(day.count, 9);
  assert.equal(day.last.done, false);
  assert.equal(day.last.name, 'R09');
  assert.equal(day.champion.round, 3);
  assert.equal(day.persistent, false);
  assert.ok([...day.rows, day.last].every(r => !('trace' in r)));
});

test('the rival switches only below 37.00 and follows the original leader on ties', () => {
  const storage = store(), driver = create(storage), screen = create(storage);
  assert.equal(screen.read().count, 0);
  assert.equal(driver.record(finish(37), 'win').champion, null);
  const run = finish(36.99);
  const day = driver.record(run, ' a-b c ');
  assert.equal(day.champion.name, 'ABC');
  assert.equal(day.champion.trace.length, 371);
  assert.equal(day.persistent, true);
  assert.deepEqual(screen.read(), day);
  run.trace[0][0] = -1;
  const tied = driver.record(run, 'NEW');
  assert.equal(tied.champion.name, 'ABC');
  assert.equal(tied.champion.trace[0][0], 0);
  const faster = driver.record(finish(32.1), 'q21');
  assert.equal(faster.champion.trace.length, 322);
  assert.equal(faster.champion.name, 'Q21');
  assert.deepEqual(create(storage).read(), faster);
});

test('refresh preserves the actual opponent even when a new champion takes over', () => {
  const storage = store(), driver = create(storage);
  driver.record({ ...finish(33), target: 37, opponent: '07', rivalProgress: .9 }, 'ace');
  const race = { ...finish(32), target: 33, opponent: tag('ace', 1), rivalProgress: .98 };
  driver.record(race, '');
  const { last, rows, champion } = create(storage).read();
  assert.equal(last.name, tag('', 2));
  assert.equal(champion.name, last.name);
  assert.equal(last.target, 33);
  assert.equal(last.opponent, 'ACE');
  assert.equal(last.rivalProgress, .98);
  assert.equal(rows[1].opponent, '07');
  const bad = driver.record({ ...timeout, target: -1, opponent: '!!', rivalProgress: 1.1 });
  assert.ok(!('opponent' in bad.last || 'target' in bad.last || 'rivalProgress' in bad.last));
  assert.equal(bad.count, 3);
});

test('local midnight resets the day on both screens even without a reload', t => {
  const RealDate = Date;
  let clock = new RealDate(2026, 11, 31, 23, 59);
  t.mock.method(global, 'Date', function () { return clock; });
  const storage = store(), driver = create(storage), screen = create(storage);
  assert.equal(driver.record(finish(33)).date, '2026-12-31');
  clock = new RealDate(2027, 0, 1, 0, 1);
  assert.deepEqual(screen.read(), {
    date: '2027-01-01', rows: [], last: null, count: 0, champion: null, persistent: true
  });
  assert.equal(driver.record(timeout).last.round, 1);
  assert.equal(screen.read().champion, null);
});

test('unavailable storage and a failed write preserve the current in-memory race day', () => {
  const denied = create({ getItem() { throw new Error('denied'); } });
  assert.equal(denied.record(finish(34)).persistent, false);
  assert.equal(denied.read().last.time, 34);
  const storage = store(), driver = create(storage);
  driver.record(finish(35));
  storage.setItem = () => { throw new Error('quota'); };
  const next = driver.record(finish(32));
  assert.equal(next.persistent, false);
  assert.deepEqual(driver.read(), next);
  assert.equal(create(storage).read().champion.time, 35);
  assert.equal(driver.record(timeout).count, 3);
});

test('corrupt data is isolated and invalid runs cannot poison the next round', () => {
  const storage = store(), driver = create(storage);
  storage.setItem(key, '{bad');
  assert.equal(driver.read().count, 0);
  driver.record(finish(35));
  driver.record(finish(32));
  const broken = JSON.parse(storage.getItem(key));
  broken.rows[1].name = '<script>';
  broken.champion.trace[2] = null;
  storage.setItem(key, JSON.stringify(broken));
  const day = driver.read();
  assert.equal(day.champion, null);
  assert.deepEqual(day.rows.map(r => r.time), [32]);
  for (const invalid of [null, { time: 2 }, { ...timeout, time: NaN }, { ...timeout, progress: 2 }]) {
    assert.deepEqual(driver.record(invalid), day);
  }
  assert.equal(driver.record(finish(31)).champion.time, 31);
  const short = finish(30.01);
  short.trace.pop();
  const next = driver.record(short);
  assert.equal(next.rows[0].time, 30.01);
  assert.equal(next.champion, null);
});
