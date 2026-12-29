// One local race day, shared by the driving station and its read-only screen.
(() => {
  'use strict';

  const key = 'runshift.league.v1';
  const counter = n => Number.isSafeInteger(n) && n >= 0;
  const pad = n => String(n).padStart(2, '0');
  function today() {
    const d = new Date();
    return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-');
  }

  function tag(name, round) {
    const text = typeof name === 'string' ? name.replace(/[^a-z0-9]/gi, '').slice(0, 3) : '';
    return text ? text.toUpperCase().padEnd(3, '0') : 'R' + pad((round % 1296).toString(36).toUpperCase());
  }

  function row(result, round, name) {
    const { time, green, gold, hits, falls, done, progress } = result || {};
    if (!counter(round) || !round || typeof name !== 'string' || !/^[A-Z0-9]{3}$/.test(name) ||
        !Number.isFinite(time) || time <= 0 || time > 48 || Math.round(time * 100) / 100 !== time ||
        ![green, gold, hits, falls].every(counter) || green > 2 || gold > 2 ||
        typeof done !== 'boolean' || !Number.isFinite(progress) || progress < 0 || progress > 1) return null;
    const entry = { round, name, time, green, gold, hits, falls, done, progress };
    // A winning run changes the rival for the next driver, not the one just raced.
    const { target, opponent, rivalProgress } = result;
    if (Number.isFinite(target) && target > 0 && target <= 37) entry.target = target;
    if (typeof opponent === 'string' && /^(07|[a-z0-9]{3})$/i.test(opponent)) {
      entry.opponent = opponent.toUpperCase();
    }
    if (Number.isFinite(rivalProgress) && rivalProgress >= 0 && rivalProgress <= 1) {
      entry.rivalProgress = rivalProgress;
    }
    return entry;
  }

  function validTrace(trace, time) {
    // Convert to hundredths first: e.g. 32.1 / .1 can miss a frame boundary.
    const frames = Math.ceil(Math.round(time * 100) / 10) + 1;
    if (!Array.isArray(trace) || trace.length !== frames) return false;
    for (const pair of trace) {
      if (!Array.isArray(pair) || pair.length !== 2 ||
          !Number.isFinite(pair[0]) || !Number.isFinite(pair[1])) return false;
    }
    return true;
  }

  function standings(date, count, last, entries, ghost) {
    const rows = entries.filter(r => r?.done && r.round <= count)
      .sort((a, b) => a.time - b.time || a.round - b.round)
      .filter((r, i, all) => all.findIndex(other => other.round === r.round) === i)
      .slice(0, 5);
    const first = rows[0];
    const champion = first && first.time < 37 && ghost?.round === first.round &&
      validTrace(ghost.trace, first.time) ? { ...first, trace: ghost.trace } : null;
    return { date, rows, last, count, champion };
  }

  function restore(raw, date) {
    let data;
    try { data = JSON.parse(raw); } catch { /* Ignore a damaged snapshot. */ }
    if (data?.date !== date || !counter(data.count) || !Array.isArray(data.rows) || data.rows.length > 5) {
      return standings(date, 0, null, [], null);
    }
    const rows = data.rows.map(r => row(r, r?.round, r?.name));
    const last = data.last?.round === data.count ? row(data.last, data.count, data.last.name) : null;
    return standings(date, data.count, last, rows, data.champion);
  }

  function create(storage) {
    let memory = null;
    function read() {
      if (storage) {
        try { memory = storage.getItem(key); } catch { storage = null; }
      }
      return { ...restore(memory, today()), persistent: !!storage };
    }

    function record(result, name) {
      const previous = read();
      const round = previous.count + 1;
      const last = row(result, round, tag(name, round));
      if (!last) return previous;
      const first = previous.rows[0];
      const ghost = last.done && (!first || last.time < first.time)
        ? { round, trace: result.trace } : previous.champion;
      const next = standings(previous.date, round, last, [...previous.rows, last], ghost);
      // Commit standings and ghost together. Quota failures keep the new run in memory.
      memory = JSON.stringify(next);
      if (storage) {
        try { storage.setItem(key, memory); } catch { storage = null; }
      }
      return { ...next, persistent: !!storage };
    }
    return { read, record };
  }

  const league = { key, create, tag };
  if (typeof window !== 'undefined') window.RunLeague = league;
  if (typeof module !== 'undefined' && module.exports) module.exports = league;
})();
