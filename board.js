// The spectator window renders snapshots only. The driver owns the clock and results.
(() => {
  'use strict';
  const paceTime = 37;
  const clamp = n => Math.max(0, Math.min(n, 1));
  const two = n => String(n).padStart(2,'0');
  const clock = t => t.toFixed(2).padStart(5,'0');
  const dateFormat = new Intl.DateTimeFormat('en-GB', {day:'2-digit', month:'short', year:'numeric'});
  let panel, seats;

  const lane = id => `
    <div class="lane lane-${id}">
      <b id="${id}-name"></b>
      <div class="road" aria-hidden="true">
        <div class="rail" id="${id}-rail"><div class="car"></div></div>
      </div>
      <span id="${id}-percent"></span>
    </div>`;

  window.mountBoard = () => {
    if (panel?.isConnected) return;
    panel = document.createElement('main');
    panel.id = 'spectator';
    panel.innerHTML = `
      <header>
        <h1><img src="mark.svg" alt="">RUN<span>SHIFT</span></h1>
        <div class="subtitle">Works on My Machine!</div>
        <div class="stripes"></div>
        <time id="board-date"></time>
      </header>
      <div class="broadcast">
        <section class="race" aria-label="Race monitor">
          <div class="coast">
            <div class="hero-car car"></div>
            <div class="status"><span id="state"></span><span id="round"></span></div>
            <h2 id="board-driver"></h2>
            <div class="timer"><b id="elapsed"></b><small>s</small></div>
          </div>
          <div class="chase">
            <div class="split">
              <strong id="verdict"></strong>
              <div><span id="rival-title"></span><b id="board-target"></b></div>
            </div>
            ${lane('player')}
            ${lane('rival')}
          </div>
          <dl class="stats">
            <div><dt>Green pads</dt><dd class="green"><b id="green"></b><small>/ 2</small></dd></div>
            <div><dt>Gold pads</dt><dd class="gold"><b id="gold"></b><small>/ 2</small></dd></div>
            <div><dt>Wall hits</dt><dd id="hits"></dd></div>
            <div><dt>Falls</dt><dd id="falls"></dd></div>
          </dl>
        </section>
        <section class="leaders" aria-label="Local leaderboard">
          <h2>Today's <span>Top 5</span></h2>
          <div class="columns"><span>Pos</span><span>Driver</span><span>Run</span><span>Time</span></div>
          <ol>${Array.from({length:5}, (_, i) => `
            <li><span class="rank">${two(i+1)}</span><strong></strong><span></span><b></b></li>
          `).join('')}</ol>
          <div class="local">Local board <span>Finishers only</span></div>
        </section>
      </div>`;
    document.body.append(panel);
    seats = panel.querySelectorAll('li');
    window.paintBoard({});
  };

  function set(node, value) {
    if (node.textContent !== String(value)) node.textContent = value;
  }
  function write(id, value) {
    set(document.getElementById(id), value);
  }
  function place(id, name, progress) {
    const p = clamp(progress) * 100;
    write(id+'-name', name);
    write(id+'-percent', (p < 100 ? Math.floor(p) : 100) + '%');
    document.getElementById(id+'-rail').style.setProperty('--position', p+'%');
  }

  window.paintBoard = ({date, rows = [], last, live}) => {
    const run = live || last;
    const current = live ? (live.paused ? 'Paused' : 'Live') : last ? 'Last run' : 'Standby';
    const leader = rows.find(row => row.round !== run?.round && row.time < paceTime);
    const target = run?.target || leader?.time || paceTime;
    const opponent = run?.opponent || (target < paceTime ? leader?.name : null) || '07';
    const elapsed = run?.time || 0;
    const distance = run?.done ? 1 : clamp(run?.progress || 0);
    // Older snapshots carry the pace time but not the replay's position.
    const rival = clamp(run?.rivalProgress ?? elapsed/target);
    const gap = Math.round(100 * (elapsed - target));
    const rank = rows.findIndex(row => row.round === last?.round);
    const state = live ? (live.paused ? 'paused' : 'live') : last ? 'result' : 'ready';
    if (panel.dataset.state !== state) panel.dataset.state = state;
    if (date && panel.dataset.date !== date) {
      panel.dataset.date = date;
      write('board-date', dateFormat.format(new Date(date+'T12:00:00')));
    }
    write('state', current);
    write('round', run ? '#' + two(run.round) : '');
    write('board-driver', run?.name || 'Ready');
    write('elapsed', clock(elapsed));
    write('rival-title', opponent === '07' ? 'Pace 07' : 'Champ ' + opponent);
    write('board-target', clock(target)+' s');
    let verdict = 'On the grid';
    let ahead = null;
    if (live) {
      const split = distance - rival;
      if (Math.abs(split) >= .001) ahead = split > 0;
      verdict = ahead === null ? 'Side by side' : ahead ? 'Leading' : 'Trailing';
    } else if (last) {
      if (!last.done) verdict = 'Did not finish';
      else if (!gap) verdict = 'Matched pace';
      else {
        ahead = gap < 0;
        verdict = (Math.abs(gap)/100).toFixed(2) + 's ' + (ahead ? 'faster' : 'slower');
      }
    }
    write('verdict', verdict);
    document.getElementById('verdict').className = ahead == null ? '' : ahead ? 'ahead' : 'behind';
    place('player', run?.name || '09', distance);
    place('rival', opponent, rival);
    for (const key of ['green','gold','hits','falls']) write(key, run?.[key] || 0);
    seats.forEach((seat, i) => {
      const row = rows[i];
      const [,name,round,time] = seat.children;
      seat.classList.toggle('empty', !row);
      seat.classList.toggle('latest', !live && i === rank);
      set(name, row?.name || '—');
      set(round, row ? '#' + two(row.round) : '—');
      set(time, row ? clock(row.time)+' s' : '--.--');
    });
  };
})();
