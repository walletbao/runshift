// Coast fly-by and race feedback. All effects follow the race clock, including pause.
(() => {
  'use strict';
  const turn = Math.PI * 2;
  const clamp = n => Math.max(0, Math.min(1, n));
  const cream = '#fff8da', gold = '#ffbd29', lime = '#b0ff49', ink = '#31213a';
  function poly(c, color, ...p) {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i+1]);
    c.fill();
  }
  function oval(c, color, x, y, w, h) {
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, turn);
    c.fillStyle = color;
    c.fill();
  }

  function airship(c, time) {
    // Checker fins, a command-prompt insignia and a suspended broadcast gondola.
    const red = '#c64036';
    c.rotate(-.055 + .014*Math.cos(time*.8));
    for (const d of [-1,1]) {
      poly(c, ink, -57,0,-109,d*45,-132,d*46,-119,0);
      poly(c, red, -61,0,-110,d*42,-129,d*43,-117,0);
      c.fillStyle = cream;
      for (let i=0; i<3; i++) c.fillRect(-123+6*(i%2), d*(23+i*6),6,d*6);
    }
    poly(c, ink, -43,26,52,27,40,50,-21,50);
    poly(c, '#e9704b', -25,35,46,32,39,46,-19,46);
    c.fillStyle = ink;
    for (let i=0; i<5; i++) c.fillRect(-14+i*11,37,8,6);
    oval(c, '#ffede995', -44,39,2,6+6*Math.abs(Math.cos(time*18)));
    const hull = c.createLinearGradient(0,-40,0,40);
    hull.addColorStop(0, '#fffed1');
    hull.addColorStop(.38, '#ffa352');
    hull.addColorStop(.55, '#ff683b');
    hull.addColorStop(.56, '#dc4545');
    hull.addColorStop(.92, '#76384f');
    oval(c, ink, 0,0,111,40);
    oval(c, hull, 0,0,109,38);
    oval(c, '#fff8c7', 14,-32,39,2);
    poly(c, cream, -128,-2,-43,-8,-55,-1,-124,3);
    poly(c, ink, -129,-1,-68,2,-120,6);
    poly(c, cream, -65,-17,55,-20,32,19,-39,21);
    poly(c, ink, -56,-15,51,-18,30,16,-37,18);
    poly(c, cream, -26,-9,-17,-9,-7,0,-20,11,-29,11,-16,0);
    poly(c, cream, -6,5,16,5,13,10,-9,10);
    oval(c, cream, 105,-5,1.8,3);
  }

  function flypast(c, progress) {
    for (let i=-1; i<=1; i++) {
      c.save();
      c.translate(1860*progress-65-106*Math.abs(i), 352-progress*110+i*(35+66*progress));
      c.rotate(-.06+i*.035);
      const smoke = c.createLinearGradient(-510,0,-25,0);
      smoke.addColorStop(0,'#ffe0b300');
      smoke.addColorStop(1,['#fffde9','#ff683f','#a3e7ff'][i+1]);
      poly(c, smoke, -25,-2,-510,-18,-510,14,-25,2);
      poly(c, ink, -34,-3,-38,-15,-30,-15,-21,-5,10,-5,36,0,21,4,-36,4);
      poly(c, cream, -27,-4,9,-4,28,-1,-23,-1);
      poly(c, '#e14b33', -30,-5,-36,-14,-31,-14,-20,-5);
      poly(c, ink, -6,1,-21,15,-10,15,10,1);
      poly(c, cream, -19,13,-16,10,-5,10,-10,13);
      c.restore();
    }
  }

  function scenery(c, s) {
    const p = s.x/s.finish;
    c.save();
    c.globalAlpha = .76;
    if (p<.53) {
      c.translate(1340-p*2850, 302+Math.sin(s.elapsed*1.2)*10+(s.road-538)*.21);
      airship(c,s.elapsed);
    } else if (p>.66) {
      flypast(c,(p-.66)/.34);
    }
    c.restore();
  }

  // The shock stays attached to the contact point as the car pulls ahead.
  function shock(c, color, t) {
    c.save();
    c.globalAlpha = (1-t)**2;
    const span = 44+214*t;
    oval(c, color, 0,0,span,8+26*t);
    oval(c, cream, 0,0,span*.89,5+15*t);
    for (let i=-4; i<=4; i++) {
      const d = i*.32;
      const x = span*Math.sin(d), y = -(span*.61)*Math.cos(d)*(i%2 ? .55 : 1);
      poly(c, color, -14,0,x,y,14,0);
      poly(c, cream, -7,0,x*.84,y*.84,7,0);
    }
    c.restore();
  }

  function slipstream(c, s, color, power) {
    c.save();
    c.translate(s.X,s.road-s.height);
    c.rotate(-s.angle);
    c.globalAlpha = power;
    const length = 79+Math.sin(s.elapsed*39)*15;
    const flame = c.createLinearGradient(-240,0,-106,0);
    flame.addColorStop(0,'#ffec9500');
    flame.addColorStop(.83,color);
    flame.addColorStop(1,cream);
    poly(c, flame, -94,-51,-130-length,-51,-142,-40,-284,-32,-161,-26,-207,-14,-92,-15);
    poly(c, cream, -100,-42,-102-length,-32,-100,-22);
    for (let i=0; i<9; i++) {
      const f = (i*.719+s.elapsed*1.37)%1;
      const x = -127-f*435, y = -38+(i%2?-1:1)*(14+i*2+f*27);
      c.globalAlpha = power*(1-f);
      poly(c, i%3?color:cream,x-43,y,x,y-2,x+10,y,x,y+2);
    }
    c.restore();
  }

  function lead(c, t) {
    c.save();
    c.globalAlpha = clamp((1-t)*4);
    c.translate(0,-t*35);
    const size = Math.min(1,t*9);
    c.scale(size,size);
    poly(c, ink,-39,-20,-14,-8,0,-29,14,-8,39,-20,29,18,-29,18);
    poly(c, gold,-33,-13,-13,-3,0,-23,13,-3,33,-13,26,13,-26,13);
    poly(c, cream,-33,-13,-13,-3,0,-23,13,-3,33,-13,8,4,-8,4);
    poly(c, '#ff431a',0,-10,6,-3,0,4,-6,-3);
    c.restore();
  }

  function paste(c, t) {
    c.save();
    for (let i=0; i<16; i++) {
      const u = clamp((t-i*.022)*1.55);
      const size = Math.ceil(4+11*(1-u));
      const d = Math.cos(i*2.4);
      c.globalAlpha = (1-u)*clamp(u*7);
      c.fillStyle = i%4 ? gold : cream;
      c.fillRect(-86-u*(180+98*Math.sin(i)), -38+u*(38+60*d), size, size);
    }
    c.restore();
  }

  function shatter(c, x, road, t, turbo) {
    const spread = turbo ? 1.55 : 1;
    for (let i=0; i<8; i++) {
      const row = Math.floor(i/2), side = i%2 ? -1 : 1;
      const dx = side*(18+t*spread*(85+62*Math.sin(i*3.6))) + (turbo ? 173 : 11)*t;
      const dy = (row*68-201-54*Math.cos(i*2.3))*t*spread + 284*t*t;
      c.save();
      c.globalAlpha = clamp((1-t)*2.4);
      c.translate(x+dx,road-246+row*70+dy);
      c.rotate(side*t*(3+row));
      c.scale(side*(1-t*.56),1-t*.56);
      poly(c, '#a51223', -24,-30,17,-35,17,35,-23,32,-11,1);
      poly(c, '#ff3431', -20,-27,16,-31,16,5,-16,21,-7,0);
      poly(c, turbo ? gold : '#ffa38b', -24,-30,17,-35,17,-28,-16,-22,-11,1);
      c.restore();
    }
  }

  function rush(c, s, color, power) {
    c.save();
    for (let i=0;i<20;i++) {
      const f = (i*.674+s.elapsed*(1.2+i*.026))%1;
      const x = (i%2 ? 1690 : 349)-450*f;
      const y = 247+(i*193)%542;
      c.globalAlpha = power*.56*Math.sin(f*Math.PI);
      poly(c, i%3?cream:color,x,y,x-97-i*5,y+(y-480)*.048,x-46,y+4+(y-480)*.011);
    }
    c.restore();
  }

  function confetti(c, p) {
    const colors = [cream, gold, '#f84943', '#60f6ff', ink];
    for (let i=0;i<68;i++) {
      const f = Math.max(0,p-(i%9)*.032);
      const x = 1110+(i%2 ? 1:-1)*f*(100+i*11);
      const y = 561-f*(670+410*Math.sin(i*47)**2)+f*f*704;
      c.save();
      c.translate(x,y);
      c.rotate(i+f*8);
      c.fillStyle = colors[i%colors.length];
      c.fillRect(-6,-4,12,8*Math.cos(i+f*19));
      c.restore();
    }
  }

  window.RaceFX = () => {
    let previous, hit, wall, passed = -10, pasted = -10;
    function trail(c, s) {
      if (!s.running) return;
      const now = s.elapsed, y = s.road-s.height;
      if (previous) {
        const start = s.mode==='jump' && previous.mode!=='jump';
        const splash = previous.height>=-95 && s.height < -95;
        if (s.mode==='launch' && previous.mode!=='launch') pasted = now;
        if (s.broken>previous.broken) wall = { time:now, x:s.x+126, turbo:s.skyBoost>0 };
        if (start || splash || s.boost>previous.boost || s.skyBoost>previous.skyBoost) {
          const color = splash?'#34cfff':s.skyBoost>0||s.patched?gold:start?'#ff6625':lime;
          hit = { time:now, x:s.x, h:s.height, color };
        }
        if (s.x>s.rival && previous.x<=previous.rival && now>1) passed = now;
      }
      previous = s;
      if (wall && now-wall.time<.56) {
        shatter(c,s.X+wall.x-s.x,s.road,(now-wall.time)/.56,wall.turbo);
      }
      if (now-pasted<.55) {
        c.save();
        c.translate(s.X,y);
        paste(c,(now-pasted)/.55);
        c.restore();
      }
      if (hit && now-hit.time<.4) {
        c.save();
        c.translate(s.X+hit.x-s.x,s.road-hit.h);
        shock(c,hit.color,(now-hit.time)/.4);
        c.restore();
      }
      if (now-passed < 1.03 && s.mode!=='drop') {
        c.save();
        c.translate(s.X-140,y-105);
        lead(c,(now-passed)/1.03);
        c.restore();
      }
      const boost = Math.max(s.boost, s.skyBoost);
      if (boost>0 && !s.ended && s.speed>140) {
        slipstream(c,s,s.skyBoost>0 ? gold : lime,clamp(boost*4));
      }
    }
    function overlay(c, s) {
      const boost = Math.max(s.boost, s.skyBoost);
      if (!s.ended && s.speed>140 && boost>0) rush(c,s,s.skyBoost>0 ? gold : lime,clamp(boost*4));
      if (s.finish-s.x<315 && s.x>s.rival) confetti(c,1-(s.finish-s.x)/315);
    }
    return { scenery, trail, overlay };
  };
})();

