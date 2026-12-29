(() => {
  'use strict';
  const ui = id => document.getElementById(id);
  const audio = window.ArcadeAudio;
  const {create, key, tag} = window.RunLeague;
  let storage = null;
  try { storage = window.localStorage; } catch { /* Private session: in-memory results. */ }
  const league = create(storage);
  const feed = typeof BroadcastChannel === 'function' ? new BroadcastChannel('runshift.race.v1') : null;
  const send = data => feed?.postMessage(data);
  const boardOnly = new URLSearchParams(location.search).get('board') === '1';

  if (boardOnly) {
    ui('station').remove();
    document.querySelector('link[href="style.css"]').disabled = true;
    ui('boardStyles').media = 'all';
    document.title = 'RUNSHIFT / Live timing';
    window.mountBoard();
    let day = league.read(), live = null, contact = 0;
    const draw = () => window.paintBoard({...day, live});
    if (feed) feed.onmessage = ({data}) => {
      if (data.type !== 'state') return;
      contact = Date.now();
      if (data.day) day = data.day;
      live = data.live;
      draw();
    };
    window.addEventListener('storage', event => {
      if (event.key !== key) return;
      day = league.read();
      live = null;
      draw();
    });
    setInterval(() => {
      if (live && Date.now() - contact > 4000) live = null;
      const local = league.read();
      if (local.date !== day.date && !live) day = local;
      draw();
    }, 1500);
    send({type:'hello'});
    draw();
    return;
  }

  const canvas = ui('race'), ctx = canvas.getContext('2d',{alpha:false});
  const driver = ui('driver'), button = ui('action');
  const images = {};
  let game, phase = 'loading', lastFrame = 0, muted = false, day, active, live = null;
  let ticket = 0, deadline = 0, interacted = false, launchPointer = 0;
  const sound = (name, pitch) => { if (!muted) audio.play('race', name, pitch); };
  const unlock = () => { if (!muted) audio.unlock(); };
  const tell = (id, value) => { ui(id).textContent = value; };
  const broadcast = () => send({type:'state', day, live});
  if (feed) feed.onmessage = ({data}) => { if (data.type === 'hello' && day) broadcast(); };
  window.addEventListener('pagehide', () => send({type:'state', live:null}));
  function progress(stats) {
    live = {...active, ...stats, paused:phase === 'paused'};
    send({type:'state',live});
  }
  function message(text) {
    ui('message').hidden = !text;
    tell('message',text);
  }
  function controls(mode, title, label, tip) {
    phase = mode;
    button.disabled = mode === 'loading';
    driver.disabled = mode !== 'ready';
    tell('action',title);
    tell('call',label);
    tell('tip',tip);
  }
  function draw() {
    ctx.save();
    try { game.draw(ctx); } finally { ctx.restore(); }
  }
  function failed(error) {
    audio.stop();
    live = null;
    broadcast();
    canvas.style.cursor = 'default';
    controls('error','Reload track','Track unavailable','Press R or use the button to retry.');
    message('Could not load this run.');
    console.error(error);
  }
  async function prepare() {
    const current = ++ticket;
    audio.stop();
    live = null;
    day = league.read();
    broadcast();
    ui('result').hidden = true;
    driver.value = '';
    driver.placeholder = tag('',day.count+1);
    canvas.style.cursor = 'pointer';
    controls('loading','Loading','Move the window, not the car.','Drag or use the arrow keys.');
    message('Loading the coast…');
    try {
      await Promise.all(['car','coast'].map(async name => {
        if (images[name]) return;
        const asset = new Image();
        asset.src = 'assets/' + name + '.png';
        await asset.decode();
        images[name] = asset;
      }));
      if (current !== ticket) return;
      const champion = day.champion;
      active = {round:day.count+1, target:champion?.time ?? 37, opponent:champion?.name ?? '07'};
      tell('target',champion ? 'GHOST / ' + champion.name : 'PACE CAR 07');
      tell('goal',active.target.toFixed(2)+'s');
      game = window.Games.race({
        images, sound, champion, finish, live:progress,
        cursor:style => { canvas.style.cursor = style; }
      });
      controls('ready','Start race','Move the window, not the car.',
        'Left hides walls. Right builds bridges. Drag or use ← →.');
      message('');
      draw();
    } catch (error) {
      if (current === ticket) failed(error);
    }
  }
  function reset() {
    prepare().catch(failed);
  }
  function start() {
    if (phase !== 'ready') return;
    unlock();
    active.name = tag(driver.value,active.round);
    driver.value = active.name;
    canvas.focus({preventScroll:true});
    interacted = false;
    lastFrame = performance.now();
    game.start();
    controls('racing','Pause','Pull left on the gold stripe to copy a ramp.',
      'When the clipboard turns green, press Space or tap it to paste.');
    progress({time:0,progress:0,green:0,gold:0,hits:0,falls:0,rivalProgress:0});
  }
  function finish(result) {
    if (phase !== 'racing') return;
    const {time, done, green, gold, hits, falls} = result;
    const gap = Math.round((time-active.target)*100);
    const win = done && gap < 0;
    if (interacted) day = league.record({...result,...active},active.name);
    live = null;
    broadcast();
    canvas.style.cursor = 'default';
    const record = interacted && day.champion?.round === active.round;
    const place = day.rows.findIndex(row => row.round === active.round);
    const rank = place < 0 ? '' : '   /   #'+(place+1)+' TODAY';
    tell('badge',interacted ? active.name+'   /   RUN '+active.round+rank : 'INACTIVE   /   NOT RANKED');
    tell('resultTitle',record ? 'NEW GHOST!' : !done ? 'TIME UP' : win ? 'YOU WIN' : gap === 0 ? 'DEAD HEAT' : 'FINISH');
    tell('time',done ? time.toFixed(2)+'s' : Math.floor(result.progress*100)+'%');
    tell('delta',done ? (gap>0?'+':'')+(gap/100).toFixed(2)+'s vs '+active.opponent : '48s limit');
    tell('detail','Green '+green+'/2   ·   Gold '+gold+'/2   ·   Hits '+hits+'   ·   Falls '+falls);
    const coach = falls ? 'Slide right before a gap. Keep the bridge under your car.' :
      hits ? 'Pull left until the car’s nose clears the blue window.' :
      green < 2 ? 'Pull left on the stripe to land on green.' :
      gold < 2 ? 'Wait for the clipboard to turn green before pasting.' :
      'Both shortcuts! Aim for the middle of each landing pad.';
    tell('next',record ? 'Your run is the car the next driver has to beat.' : coach);
    ui('result').style.setProperty('--accent',win ? '#b5ff60' : '#ffd563');
    ui('result').hidden = false;
    controls('result','Next driver','Next driver in 10s',day.persistent ?
      'Local leaderboard updated. Press R to reset now.' : 'Memory only. Results disappear when this window closes.');
    if (!interacted) tell('tip','Move the window to earn a place on the board.');
    deadline = Date.now()+10000;
  }
  function pause() {
    if (phase !== 'racing') return;
    audio.stop();
    controls('paused','Resume','Paused','Resume or press R for a fresh start.');
    message('Paused   /   Press Space to resume');
    canvas.style.cursor = 'default';
    deadline = Date.now()+30000;
    progress({...live,paused:true});
  }
  function resume() {
    unlock();
    lastFrame = performance.now();
    canvas.focus({preventScroll:true});
    controls('racing','Pause','Pull left on gold. Paste on green.','Use the window to edit the road.');
    message('');
    progress({...live,paused:false});
  }
  setInterval(() => {
    if (phase === 'result' || phase === 'paused') {
      const seconds = Math.ceil((deadline-Date.now())/1000);
      if (seconds <= 0) { reset(); return; }
      tell('call',phase === 'result' ? 'Next driver in '+seconds+'s' : 'Paused · reset in '+seconds+'s');
      if (phase === 'paused') broadcast();
    } else if (phase === 'ready' && day.date !== league.read().date) reset();
  },1000);
  function frame(now) {
    if (phase === 'racing') {
      try {
        game.update(Math.min(.25,Math.max(0,(now-lastFrame)/1000)));
        lastFrame = now;
        draw();
      } catch (error) { failed(error); }
    }
    requestAnimationFrame(frame);
  }
  function point(e) {
    const box = canvas.getBoundingClientRect();
    return [(e.clientX-box.left)*1600/box.width,(e.clientY-box.top)*900/box.height];
  }
  canvas.addEventListener('pointerdown',e => {
    if (!e.isPrimary || e.button || !['ready','racing'].includes(phase)) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    const [x,y] = point(e);
    if (phase === 'ready') {
      launchPointer = x;
      start();
      interacted = x < 500;
    } else interacted = true;
    game.down(x,y);
  });
  canvas.addEventListener('pointermove',e => {
    if (e.isPrimary && phase === 'racing') {
      const [x,y] = point(e);
      if (Math.abs(x-launchPointer)>50) interacted = true;
      game.move(x,y);
    }
  });
  canvas.addEventListener('pointercancel',pause);
  canvas.addEventListener('contextmenu',e => e.preventDefault());
  function action() {
    if (phase === 'ready') start();
    else if (phase === 'racing') pause();
    else if (phase === 'paused') resume();
    else reset();
  }
  button.onclick = action;
  ui('reset').onclick = reset;
  driver.addEventListener('input',() => { driver.value = driver.value.replace(/[^0-9A-Za-z]/g,'').toUpperCase(); });
  ui('sound').onclick = () => {
    muted = !muted;
    audio.setMuted(muted);
    ui('waves').setAttribute('d',muted ? 'M16 9l6 6m-6 0 6-6' : 'M16 8q4 4 0 8m3-11q7 7 0 14');
    ui('sound').title = muted ? 'Enable audio' : 'Mute audio';
    ui('sound').setAttribute('aria-label',ui('sound').title);
    if (!muted) { unlock(); sound('tap'); }
  };
  ui('expand').hidden = !document.fullscreenEnabled;
  ui('expand').onclick = async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch { ui('expand').hidden = true; }
  };
  document.addEventListener('keydown',e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target === driver) {
      if (e.code === 'Enter') start();
      if (e.code === 'Escape') driver.blur();
      return;
    }
    if (e.code === 'Space' && e.target.matches('button:focus-visible')) return;
    if (!['Space','ArrowLeft','ArrowRight','KeyA','KeyD','KeyR','KeyF','KeyP','Escape'].includes(e.code)) return;
    e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'KeyR') reset();
    else if (e.code === 'KeyF') ui('expand').click();
    else if (e.code === 'KeyP' || e.code === 'Escape') {
      if (phase === 'paused') resume(); else pause();
    } else if (phase === 'paused' || phase === 'result') action();
    else {
      start();
      if (phase !== 'racing') return;
      if (e.code !== 'Space') interacted = true;
      game.key(e.code,true);
    }
  });
  window.addEventListener('blur',pause);
  document.addEventListener('visibilitychange',() => { if (document.hidden) pause(); });
  reset();
  requestAnimationFrame(frame);
})();
