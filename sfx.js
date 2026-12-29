// RUNSHIFT: gesture-triggered Web Audio effects. No samples or network requests.
(() => {
  'use strict';

  let ctx, bus, noise, motor, muted = false;
  const voices = new Map();
  const last = new Map();
  const cooldown = new Map(Object.entries({
    go: .25, tap: .07, tick: .15, copy: .18, paste: .18, whoosh: .14,
    snap: .13, thud: .24, miss: .23, hit: .24, turbo: .42, shatter: .25,
    pass: .85, finish: .65, cheer: .65
  }));

  function unlock() {
    if (muted) return;
    try {
      if (!ctx) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        ctx = new Audio();
        bus = ctx.createDynamicsCompressor();
        bus.threshold.value = -15;
        bus.knee.value = 12;
        bus.ratio.value = 5;
        bus.attack.value = .003;
        bus.release.value = .12;
        bus.connect(ctx.destination);
        noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 1.5), ctx.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    } catch { /* No output device: keep the game playable. */ }
  }

  function start(source, level, time, offset) {
    voices.set(source, level);
    source.onended = () => {
      source.disconnect();
      voices.delete(source);
    };
    if (offset === undefined) source.start(time);
    else source.start(time, offset);
  }

  function stop() {
    motor = null;
    last.clear();
    if (!ctx) return;
    const t = ctx.currentTime;
    // The engine layers share a fader. Fade each fader just once, even on mute mid-attack.
    for (const level of new Set(voices.values())) {
      if (level.gain.cancelAndHoldAtTime) level.gain.cancelAndHoldAtTime(t);
      else level.gain.cancelScheduledValues(t);
      level.gain.setTargetAtTime(0, t, .004);
    }
    for (const source of voices.keys()) source.stop(t + .024);
    voices.clear();
  }

  function setMuted(value) {
    muted = Boolean(value);
    if (muted) stop();
  }

  // The exhaust and filtered road noise coast to silence if the frame loop stops.
  function engine(t, speed) {
    const rpm = 34 + 60 * speed;
    if (!motor || t >= motor.until - .02) {
      const level = ctx.createGain();
      level.gain.value = 0;
      level.connect(bus);
      const parts = [1, 2.034].map((ratio, i) => {
        const osc = ctx.createOscillator();
        osc.type = i ? 'sine' : 'triangle';
        osc.frequency.value = rpm * ratio;
        osc.connect(level);
        start(osc, level, t);
        return { osc, ratio };
      });
      const air = ctx.createBufferSource();
      air.buffer = noise;
      air.loop = true;
      const vent = ctx.createBiquadFilter();
      vent.type = 'bandpass';
      vent.Q.value = .65;
      air.connect(vent);
      vent.connect(level);
      start(air, level, t);
      motor = { level, parts, air, vent, updated: -1 };
    }
    if (t - motor.updated < .027) return;
    motor.updated = t;
    motor.until = t + .48;
    const amp = motor.level.gain;
    amp.cancelScheduledValues(t);
    amp.setTargetAtTime(.012 + .009 * speed, t, .025);
    amp.setTargetAtTime(0, t + .26, .045);
    motor.parts.forEach(({ osc, ratio }) => {
      osc.frequency.setTargetAtTime(rpm * ratio, t, .065);
      osc.stop(motor.until);
    });
    motor.vent.frequency.setTargetAtTime(180 + 850 * speed * speed, t, .09);
    motor.air.stop(motor.until);
  }

  function render(name, p) {
    const now = ctx.currentTime;
    if (name === 'engine') {
      engine(now, p);
      return;
    }
    const gap = cooldown.get(name);
    if (!gap || now - (last.get(name) ?? -Infinity) < gap) return;
    if (voices.size > 48 && name !== 'finish' && name !== 'cheer') return;
    last.set(name, now);

    // The rival crosses from the right side of the screen to the left.
    let output = bus;
    if (name === 'pass' && ctx.createStereoPanner) {
      output = ctx.createStereoPanner();
      output.pan.setValueAtTime(.65, now);
      output.pan.linearRampToValueAtTime(-.7, now + .4);
      output.connect(bus);
    }

    // Frequency sweeps on a pitched source, or on a band of noise.
    function layer(type, from, to, volume, length, delay = 0, rise = .004, bend = 0) {
      const t = now + delay;
      const level = ctx.createGain();
      const src = type ? ctx.createOscillator() : ctx.createBufferSource();
      let freq;
      if (type) {
        src.type = type;
        freq = src.frequency;
        src.connect(level);
      } else {
        src.buffer = noise;
        const band = ctx.createBiquadFilter();
        band.type = 'bandpass';
        src.connect(band);
        band.connect(level);
        freq = band.frequency;
      }
      freq.setValueAtTime(from * p, t);
      if (bend) freq.exponentialRampToValueAtTime(bend * p, t + length * .46);
      freq.exponentialRampToValueAtTime(to * p, t + length);
      const amp = level.gain;
      // Keep delayed sources silent if mute cancels their attack before playback.
      amp.value = 0;
      amp.setValueAtTime(0, t);
      amp.linearRampToValueAtTime(volume, t + rise);
      amp.linearRampToValueAtTime(volume * .64, t + length * .48 + rise * .5);
      amp.exponentialRampToValueAtTime(.0001, t + length);
      level.connect(output);
      // Avoid phase-locked bursts when several impacts use the same noise buffer.
      start(src, level, t, type ? undefined : Math.random() * (noise.duration - length));
      src.stop(t + length + .005);
    }
    const hiss = (a, b, v, d, at, rise) => layer(null, a, b, v, d, at, rise);
    const tone = (a, b, v, d, at, rise, bend) => layer('sine', a, b, v, d, at, rise, bend);
    const buzz = (a, b, v, d, at, rise, bend) => layer('triangle', a, b, v, d, at, rise, bend);

    if (name === 'tap' || name === 'tick') {
      tone(name === 'tick' ? 1070 : 520, 315, .052, .054);
      hiss(3250, 1900, .071, .039);
    } else if (name === 'go') {
      buzz(57, 192, .095, .64, 0, .027, 330);
      hiss(450, 2350, .16, .5, .03, .06);
    } else if (name === 'copy') {
      // A pair of ratchet teeth, the intake whine, then the latch.
      hiss(2700, 650, .24, .041);
      hiss(2400, 540, .21, .046, .039);
      buzz(145, 910, .092, .19, .012, .015, 255);
      hiss(3900, 720, .29, .065, .156);
      tone(318, 122, .118, .088, .157);
    } else if (name === 'paste') {
      // Reverse the intake; the stamp lands with a much heavier second click.
      hiss(3300, 560, .25, .062);
      buzz(860, 105, .089, .171);
      hiss(2350, 320, .32, .13, .069);
      tone(172, 49, .18, .24, .07);
      hiss(450, 1850, .13, .19, .095, .027);
    } else if (name === 'whoosh') {
      // The first jump shares its instant with copy. Keep space for the latch.
      const air = now - (last.get('copy') ?? -Infinity) < .06 ? .15 : .24;
      hiss(2250, 210, air, .46, 0, .054);
      buzz(321, 71, .053, .41, 0, .045);
    } else if (name === 'snap') {
      // Suspension compresses, then the rear axle settles.
      tone(191, 66, .109, .115);
      hiss(1460, 280, .19, .09);
      tone(135, 73, .067, .088, .052);
    } else if (name === 'thud') {
      tone(185, 43, .2, .22);
      hiss(1260, 145, .33, .25);
      buzz(241, 62, .069, .28, .027);
    } else if (name === 'miss') {
      hiss(2850, 460, .245, .46, 0, .029);
      buzz(680, 175, .059, .373, .01, .027, 870);
    } else if (name === 'hit') {
      // Green pad: a short boost. The gold pad adds a turbine and metal ring.
      tone(161, 63, .121, .166);
      hiss(350, 2450, .186, .34);
      buzz(83, 570, .088, .31, 0, .02);
    } else if (name === 'turbo') {
      tone(166, 44, .17, .31);
      tone(1220, 790, .043, .285, .016);
      tone(2515, 2030, .018, .147, .017);
      buzz(131, 780, .085, .638, .049, .048, 585);
      hiss(520, 2700, .22, .24, 0, .064);
      hiss(3050, 390, .195, .73, .113, .068);
    } else if (name === 'shatter') {
      // The turbo wall bursts outward; irregular shards trail the crack.
      hiss(4180, 350, .35, .115);
      tone(232, 46, .18, .28);
      hiss(840, 169, .226, .35, .02);
      for (let i = 0; i < 4; i++) {
        const t = .04 + i * .056 + Math.random() * .032;
        hiss(1900 + Math.random() * 1700, 610, .181 - i * .022, .077, t);
        tone(850 + Math.random() * 1150, 485, .036 - i * .006, .126, t);
      }
    } else if (name === 'pass') {
      // Doppler drop on the rival engine remains audible on a mono speaker.
      buzz(208, 83, .113, .49, 0, .089, 274);
      tone(465, 163, .052, .46, 0, .075, 572);
      hiss(1920, 275, .19, .465, .034, .091);
    } else if (name === 'finish' || name === 'cheer') {
      // Timing gate snaps shut on either finish. Only a win brings the stands up.
      hiss(3630, 660, .27, .085);
      tone(275, 62, .149, .168);
      hiss(2380, 590, .21, .08, .061);
      buzz(238, 64, .079, .58, .042, .063, 347);
      if (name === 'cheer') {
        hiss(460, 1240, .255, 1.22, .044, .17);
        hiss(2150, 1180, .143, 1.32, .08, .23);
        tone(1240, 1580, .015, .54, .15, .09, 1940);
        for (let i = 0; i < 7; i++) {
          hiss(1640, 910, .185, .086, .1 + i * .096 + Math.random() * .068);
        }
      }
    }
  }

  function play(game, name, pitch = 1) {
    if (game !== 'race' || !ctx || !bus || !noise || muted || ctx.state === 'closed') return;
    try {
      render(name, Math.min(2, Math.max(.4, Number.isFinite(pitch) ? pitch : 1)));
    } catch { /* Audio is optional; never interrupt the render loop. */ }
  }

  window.ArcadeAudio = { unlock, setMuted, play, stop };
})();
