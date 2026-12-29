// One-slot ramp clipboard. The race supplies the same ballistic path it drives.
(() => {
  'use strict';

  const ink = '#15142d', gold = '#ffda4d', lime = '#b5ff60', cyan = '#47fbff';
  const font = '"Segoe UI Variable Text", "Segoe UI", Arial, sans-serif';
  const left = 1248, top = 106, width = 342, height = 104;
  const fullSpan = 390, fullRise = fullSpan * .49;

  function plate(c, color, ...p) {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i+1]);
    c.fill();
  }
  function rect(c, color, x, y, w, h) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function label(c, text, x, y, size, color, maxWidth = 204) {
    c.font = 'bold ' + size + 'px ' + font;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.fillText(text, x, y, maxWidth);
  }

  // The preview terminates at the first descending contact, including a miss on the road.
  function target(s) {
    const end = s.preview?.at(-1);
    return end && s.sky.find(p => !p.done && end[0] >= p.a && end[0] <= p.b && Math.abs(end[1]-p.h) < 1);
  }
  function platform(c, x, y, w, done, locked, time) {
    const lit = locked || done === 'hit';
    const rim = lit ? lime : gold;
    c.save();
    c.translate(x, y);
    if (done === 'miss') c.globalAlpha *= .46;

    // Paired hover jets leave the road below visually open.
    for (const px of [w*.21, w*.79]) {
      const tail = 81 + 6*Math.sin(time*22+px);
      plate(c, rim+'79', px-17,54, px+17,54, px+8,tail, px,tail+11, px-10,tail);
      plate(c, '#fffbd2', px-12,54, px+12,54, px,tail-4);
      plate(c, ink, px-29,39, px+29,39, px+20,61, px-20,61);
      rect(c, rim, px-17,54,34,3);
    }
    plate(c, ink, 0,0, w,0, w,28, w-30,51, 30,51, 0,28);
    plate(c, '#ab561e', 5,13, w-5,13, w-5,25, w-32,46, 32,46, 5,25);
    plate(c, '#ff9c28', 5,14, w-5,14, w-5,23, w-26,32, 26,32, 5,23);
    plate(c, ink, w/2-95,9, w/2+95,9, w/2+72,49, w/2-72,49);
    for (let i = 0; i < 5; i++) {
      const u = w/2 - 64 + i*26;
      const col = (Math.floor(time*12)%5) === i ? '#fffce2' : rim;
      plate(c, col, u,16, u+12,16, u+24,29, u+12,42, u,42, u+12,29);
    }
    for (const px of [19, w-29]) rect(c, '#fff2a8', px,18,10,5);
    c.shadowColor = rim;
    c.shadowBlur = lit ? 18 : 8;
    rect(c, rim, 2,0,w-4,10);
    rect(c, '#fffce5', 5,0,w-10,4);
    // Middle quarter is the race's precision bonus.
    plate(c, ink, w*.375-7,5, w*.375-1,-9, w*.625+1,-9, w*.625+7,5);
    plate(c, '#fffce5', w*.375,4, w*.375+4,-5, w*.625-4,-5, w*.625,4);
    c.restore();
  }
  function path(c, s, locked) {
    const tint = locked ? lime : gold;
    c.save();
    c.lineCap = 'round';
    c.setLineDash([.1,24]);
    c.lineDashOffset = -s.elapsed*88;
    c.beginPath();
    for (const [x,h] of s.preview) c.lineTo(s.X+x-s.x, s.road-h);
    c.lineWidth = 12; c.strokeStyle = '#171432ae'; c.stroke();
    c.lineWidth = 8; c.strokeStyle = tint; c.stroke();
    c.setLineDash([]);
    const [end,h] = s.preview.at(-1);
    const x = s.X+end-s.x;
    // A boosted jump can extend beyond the visible world.
    if (locked && x > 1572) {
      c.translate(1595,s.road-h);
      plate(c, ink, -160,-23, -24,-23, 0,0, -24,23, -160,23);
      plate(c, lime, -40,-15, -26,-15, -10,0, -26,15, -40,15, -24,0);
      label(c,'GOLD PAD',-101,0,20,gold,106);
      c.restore();
      return;
    }
    c.translate(x, s.road-h);
    const r = 26 + 4*Math.sin(s.elapsed*11);
    c.beginPath();
    c.ellipse(0,0,r,r*.31,0,0,2*Math.PI);
    c.lineWidth = 9; c.strokeStyle = ink; c.stroke();
    c.lineWidth = 5; c.strokeStyle = tint; c.stroke();
    if (locked && s.canPaste) {
      plate(c, ink, -21,-r-28, 0,-r-19, 21,-r-28, 21,-r-9, 0,-r+6, -21,-r-9);
      plate(c, lime, -17,-r-22, 0,-r-14, 17,-r-22, 17,-r-11, 0,-r, -17,-r-11);
    }
    c.restore();
  }
  function draw(c, s) {
    const aim = target(s);
    for (const p of s.sky) {
      const x = s.X+p.a-s.x, w = p.b-p.a;
      if (x+w < -24 || x > 1624) continue;
      const over = s.patched && !p.done && p!==aim && s.preview?.at(-1)?.[0] > p.b;
      platform(c, x, s.road-p.h, w, over ? 'miss' : p.done, p===aim, s.elapsed);
    }
    if (s.preview?.length > 1) path(c, s, !!aim);
  }

  function clipboard(c, color, fraction, locked) {
    // The blue outline fills as the car climbs; the saved span stays gold.
    c.lineWidth = 4;
    c.strokeStyle = color;
    c.strokeRect(33,24,64,61);
    rect(c, color, 49,17,32,14);
    rect(c, locked ? lime : ink, 56,21,18,5);
    const x = 40, y = 75;
    for (let i = 0; i < 6; i++) rect(c, color+'80', x+i*9, y-i*5-3, 5, 3);
    if (fraction <= 0) return;
    const w = 50 * Math.min(1, fraction);
    plate(c, locked ? ink : '#49344a', x,y, x+w,y-.56*w, x+w,y);
    for (let i = 10; i < w; i+=10) {
      plate(c, color, x+i-6,y, x+i-2,y, x+i+2,y-.56*i, x+i-2,y-.56*i);
    }
    plate(c, color, x,y-3, x+w,y-.56*w-3, x+w,y-.56*w+2, x,y+2);
    rect(c, color, x,y-1,w,4);
  }

  function pasteKey(c, locked) {
    const fg = locked ? ink : gold;
    rect(c, fg, 114,56,78,31);
    rect(c, locked ? '#544f65' : '#ec911c', 114,85,78,4);
    label(c,'SPACE',153,71,19,locked ? 'white' : ink,70);
    label(c,'or click / tap',255,71,19,locked ? ink : 'white',115);
  }

  window.createRacePatch = () => {
    let loaded = false, span = 0;
    function hud(c, s) {
      const copying = s.mode === 'slope';
      const ready = loaded && s.canPaste;
      const pad = target(s);
      const locked = ready && pad;
      const boosted = s.mode === 'sky' || s.skyBoost > 0;
      const launched = s.mode === 'launch' || (s.mode === 'jump' && s.patched);
      const done = s.sky.every(p => p.done);
      const accent = loaded || boosted || launched ? gold : cyan;
      const fg = locked ? ink : copying ? cyan : accent;
      let title = 'AUTO-COPY', hint = 'Ride a blue ramp';
      if (copying) {
        title = 'COPYING';
        hint = 'Slide left at gold';
      } else if (ready) {
        title = locked ? 'PASTE NOW' : done ? 'PASTE RAMP' : 'PASTE ON GREEN';
      } else if (loaded) {
        title = 'RAMP COPIED';
        hint = 'Paste on the road';
      } else if (boosted) {
        title = 'WALL BREAK';
        hint = 'Gold pads  ' + s.skyHit + ' / ' + s.sky.length;
      } else if (launched) {
        title = 'RAMP PASTED';
        hint = pad ? 'Gold pad locked' : 'Watch the landing';
      } else if (done) {
        title = 'GOLD PADS';
        hint = s.skyHit + ' / ' + s.sky.length + ' hit';
      }
      c.save();
      c.translate(left,top);
      plate(c, ink, 20,0, width,0, width-20,height, 0,height);
      plate(c, locked ? lime : '#242342', 23,4, width-5,4, width-23,height-4, 5,height-4);
      plate(c, locked ? lime : fg, 20,0, 28,0, 8,height, 0,height);
      if (boosted || launched) {
        for (let i=0;i<3;i++) {
          const x = 34+i*20;
          const color = Math.floor(s.elapsed*9)%3 === i ? 'white' : gold;
          plate(c, color, x,35, x+9,35, x+23,52, x+9,69, x,69, x+14,52);
        }
      } else {
        clipboard(c, fg, copying ? s.height/fullRise : loaded ? span : 0, locked);
      }
      const size = locked ? 31 : title === 'PASTE ON GREEN' ? 24 : 28;
      label(c,title,211,33,size,locked ? ink : 'white');
      if (ready) pasteKey(c,locked);
      else label(c,hint,211,70,21,fg);
      c.restore();
    }
    return {
      copy(length = fullSpan) {
        loaded = true;
        span = length / fullSpan;
      },
      paste() {
        if (!loaded) return false;
        loaded = false;
        return true;
      },
      has: () => loaded,
      hit: (x,y) => x >= left && x <= left+width && y >= top && y <= top+height,
      draw, hud
    };
  };
})();

