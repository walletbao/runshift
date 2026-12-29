'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// No pixels or game internals are exposed to the driver.
function canvas() {
  const noop = () => {};
  const ctx = {
    createLinearGradient: () => ({ addColorStop: noop }),
    measureText: s => ({ width: String(s).length * 12 })
  };
  for (const key of [
    'arc', 'beginPath', 'clip', 'drawImage', 'ellipse', 'fill', 'fillRect', 'fillText',
    'lineTo', 'moveTo', 'rect', 'restore', 'rotate', 'save', 'scale', 'setLineDash',
    'stroke', 'strokeRect', 'transform', 'translate'
  ]) ctx[key] = noop;
  return { getContext: () => ctx };
}

function loadRace() {
  const page = vm.createContext({ Games: {}, document: { createElement: canvas } });
  page.window = page;
  for (const file of ['clipboard.js', 'effects.js', 'race.js']) {
    const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    vm.runInContext(source, page, { filename: file });
  }
  return page.Games.race;
}

function start(race, champion = null) {
  const sounds = [], feed = [], results = [];
  const game = race({
    champion, images: { car: {}, coast: {} }, cursor() {},
    sound(name) { sounds.push(name); },
    live(stats) { feed.push(structuredClone(stats)); },
    finish(result) { results.push(structuredClone(result)); }
  });
  const ctx = canvas().getContext('2d');
  game.draw(ctx);
  game.start();
  return { game, ctx, sounds, feed, results };
}

// One beat per half-second, on an exact frame boundary at each test rate.
function idle() {}
function alternate(game, beat) {
  if (beat % 2 === 0) {
    game.key(beat % 4 ? 'ArrowRight' : 'ArrowLeft', false);
    game.key(beat % 4 ? 'ArrowLeft' : 'ArrowRight', true);
  }
  if (beat % 5 === 0) {
    game.key('Space', true);
    game.key('Space', false);
  }
}
function sweep(game, beat) {
  game.move(800 + 790 * Math.sin(beat), 450);
  game.key('Space', true);
  game.key('Space', false);
}
function strayClicks(game, beat) {
  // Simulate leaving the canvas while the pointer is captured.
  for (let i = 0; i < 3; i++) game.down(beat % 2 ? 1800 : -100, beat % 2 ? 1200 : -100);
  game.key('Unknown', true);
}

function checkStats(stats) {
  for (const key of ['green', 'gold', 'hits', 'falls']) {
    assert.ok(Number.isInteger(stats[key]) && stats[key] >= 0, key);
  }
  for (const key of ['progress', 'rivalProgress']) {
    assert.ok(Number.isFinite(stats[key]) && stats[key] >= 0 && stats[key] <= 1, key);
  }
}

function play(race, driver, fps, champion) {
  const { game, ctx, sounds, feed, results } = start(race, champion);
  let frames = 0;
  while (!results.length && frames < fps * 60) {
    if (frames % (fps / 2) === 0) driver(game, frames * 2 / fps);
    game.update(1 / fps);
    if (frames % fps === 0) game.draw(ctx);
    frames++;
  }
  game.draw(ctx);
  for (let i = 0; i < fps; i++) game.update(1 / fps);
  assert.equal(results.length, 1, 'each run must settle exactly once');
  const result = results[0];
  checkStats(result);
  const cents = Math.round(result.time * 100);
  assert.ok(cents > 0 && result.time === cents / 100);
  assert.ok(Math.abs(frames / fps - result.time) <= 1 / fps + .01, 'clock drift');
  assert.equal(result.done, result.progress === 1);
  assert.equal(result.trace.length, Math.ceil(cents / 10) + 1);
  assert.ok(result.trace.every(pair => Array.isArray(pair) && pair.length === 2 && pair.every(Number.isFinite)));
  assert.equal(feed.length, Math.floor(cents / 10));
  feed.forEach((stats, i) => {
    assert.equal(stats.time, (i + 1) / 10, 'missing or duplicate board update');
    checkStats(stats);
  });
  assert.ok(sounds.includes('go'));
  assert.equal(sounds.at(-1), !result.done ? 'miss' : result.time < (champion?.time ?? 37) ? 'cheer' : 'finish');
  return { result, feed };
}

test('blind inputs give identical centiseconds, counters and traces across frame rates', () => {
  const race = loadRace();
  const outcomes = new Set();
  for (const driver of [idle, alternate, sweep, strayClicks]) {
    const reference = play(race, driver, 60);
    outcomes.add(reference.result.done);
    for (const fps of [20, 30, 144]) {
      const replay = play(race, driver, fps);
      assert.deepEqual(replay, reference, driver.name + ' at ' + fps + ' FPS');
    }
  }
  assert.equal(outcomes.size, 2, 'exercise both a finish and a timeout');
});

test('replacing a run mid-race resets input, timers and the replay buffer', () => {
  const race = loadRace();
  const reference = play(race, alternate, 60);
  const abandoned = start(race);
  for (let i = 0; i < 360; i++) {
    if (i % 30 === 0) sweep(abandoned.game, i / 30);
    abandoned.game.update(1 / 60);
  }
  const count = abandoned.feed.length;
  assert.ok(count > 0);
  assert.deepEqual(play(race, alternate, 60), reference);
  assert.equal(abandoned.feed.length, count);
  assert.equal(abandoned.results.length, 0);
});

test('a previous ghost changes rival progress but never steers or speeds up the player', () => {
  const race = loadRace();
  const previous = play(race, alternate, 60).result;
  assert.ok(previous.done);
  // A synthetic fast opponent: resample whole, opaque frames from a real run.
  // No course positions are consulted and no leaderboard data is written.
  const time = 32;
  const trace = Array.from({ length: time * 10 + 1 }, (_, i) =>
    previous.trace[Math.round(i * (previous.trace.length - 1) / (time * 10))]);
  const champion = { name: 'SIM', round: 1, time, trace };
  const saved = structuredClone(champion);
  const baseline = play(race, idle, 30);
  const challenged = play(race, idle, 144, champion);
  assert.deepEqual({ ...challenged.result, rivalProgress: baseline.result.rivalProgress }, baseline.result);
  assert.notDeepEqual(challenged.feed.map(s => s.rivalProgress), baseline.feed.map(s => s.rivalProgress));
  assert.equal(challenged.feed[time * 10 - 1].rivalProgress, 1);
  assert.deepEqual(champion, saved);
});
