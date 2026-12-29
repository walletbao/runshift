// RUNSHIFT. The movable Run window is also the collision mask.
(() => {
  'use strict';

  const W = 1600, H = 900, X = 618, HALF = 370, NOSE = X+106;
  const SPEED = 340, GRAVITY = 256, SLOPE = .49, LENGTH = 620;
  const FINISH = 12900, TARGET = 37, LIMIT = 48;
  const HZ = 120, STEP = 1/HZ;
  const gaps = [
    { start: -240, end: 14, wall: 345 },
    { start: 1140, end: 1570, wall: 1990 },
    { start: 6000, end: 6500, wall: 6890 },
    { start: 11100, end: 11560, wall: 11960 }
  ];
  const ramps = [
    { start: 2780, from: 672, to: 996, height: 151 },
    { start: 8250, from: 607, to: 888, height: 119 }
  ];
  const ink = '#14132bf5', cyan = '#47fbff', gold = '#ffda4d', lime = '#b5ff60';
  const font = '"Segoe UI Variable Text", "Segoe UI", "PingFang SC", "Noto Sans SC", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif';
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const clock = t => '00:' + t.toFixed(2).padStart(5, '0');
  function trace(c, points) {
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  }
  function poly(c, color, ...points) {
    trace(c, points);
    c.fillStyle = color;
    c.fill();
  }
  function line(c, color, width, ...points) {
    trace(c, points);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  function box(c, color, x, y, w, h) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  function disc(c, color, x, y, r) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  }
  function cut(c, x, y, w, h) {
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
  }
  function text(c, str, x, y, size, color = 'white', align = 'center', face = font) {
    c.font = 'bold ' + size + 'px ' + face;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.fillText(str, x, y);
  }
  function sign(c, x, y, w, h, color = ink) {
    poly(c, color, x+20,y, x+w,y, x+w-20,y+h, x,y+h);
  }
  function arrows(c, x, y, col) {
    for (let i = 0; i < 3; i++, x += 26) {
      poly(c, col, x,y-14, x+12,y-14, x+25,y, x+12,y+14, x,y+14, x+13,y);
    }
  }
  function checker(c, x, y, size) {
    for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++)
      box(c, (i+j)%2 ? '#fffceb' : ink, x+i*size, y+j*size, size+.2, size+.2);
  }
  function sparksColor(i) { return ['#fffaf0','#ffaf21','#ff5540'][i%3]; }
  function arcHeight(h, vy, t) { return h + vy*t - .5*GRAVITY*t*t; }
  // Solve the descending intersection with the high lane, not a jump trigger.
  function landing(r, d, speed) {
    const vy = SLOPE * speed;
    const delta = vy*vy + 2*GRAVITY*(d*SLOPE-r.height);
    return delta < 0 ? -1 : d + speed*(vy + Math.sqrt(delta))/GRAVITY;
  }
  function onPad(r, d) { return d >= r.from && d <= r.to; }

  // A static drafting-paper texture. All structural elements move in world space.
  function blueprint() {
    const layer = document.createElement('canvas');
    layer.width = 2048; layer.height = 720;
    const c = layer.getContext('2d');
    const g = c.createLinearGradient(0, 0, 0, 650);
    g.addColorStop(0, '#001451'); g.addColorStop(.58, '#0039ba'); g.addColorStop(1, '#001340');
    box(c,g,0,0,2048,720);
    for (let i = 0; i <= 2048; i+=22) {
      const color = i%110 ? '#42b5ff50' : '#42b5ff9c';
      line(c,color,1,i,0,i,720);
      if (i<720) line(c,color,1,0,i,2048,i);
    }
    const edge = '#58dafe92';
    for (let i = 0; i < 41; i++) {
      const x = i*52;
      const y = 239 + 77*Math.sin(i*.37) + 19*Math.cos(i*1.2);
      line(c,edge,2,x,y,x+49,y,x+59,y+48,x+65,590);
      line(c,edge,1,x,y,x-26,565,x-2,575);
      if (i%5 === 0) {
        const h = y-98;
        line(c,edge,2,x,y,x+8,h,x+16,y);
        for (let a = 0; a<3; a++) {
          const angle = 2.094*a+i;
          line(c,edge,3,x+8,h,x+8+51*Math.cos(angle),h+51*Math.sin(angle));
        }
      } else if (i%4 === 0) {
        line(c,edge,2,x,y,x,y-44,x+36,y-44,x+36,y);
        for (let j=0;j<4;j++) line(c,edge,1,x,y-10*j,x+36,y-10*j);
      }
    }
    return layer;
  }
  let grid;

  window.Games.race = api => {
    grid ||= blueprint();
    const patch = window.createRacePatch(api), fx = window.RaceFX();
    const rivalRun = api.champion;
    const champ = rivalRun?.time>0 && rivalRun.time<TARGET && rivalRun.trace?.length>1 ? rivalRun : null;
    const target = champ ? champ.time : TARGET;
    const opponent = champ ? 'GHOST ' + champ.name + ' / #' + champ.round : '#07 PACE';
    const samples = [[0,0]];
    let ticks = 0, pending = 0, ahead = false;
    const sky = [
      { a: 6020, b: 6420, h: 142, done: null },
      { a: 11120, b: 11450, h: 160, done: null }
    ];
    const parts = [], broken = new Set();
    let x = 0, speed = 58, height = 0, vy = 0, angle = 0, elapsed = 0;
    let mode = 'road', ramp, falling, rescue, stall = 0, boost = 0, shake = 0;
    let frame = 703, aim = frame, running = false, ended = false;
    let engine = 0, hits = 0, falls = 0, boosts = 0, road = 538;
    let caption = '', life = 0, color, lastTone = '', landingPoint, launchX, launchH;
    let copyLength = 0, pasted, patched = false, skyHit = 0, turbo = 0;
    const sx = world => X + world - x;
    const covers = pos => Math.abs(frame - pos) <= HALF;
    function say(message, tint, seconds) {
      caption = message; color = tint; life = seconds;
    }
    function burst(hue, count = 18, at = x, base = height) {
      for (let i = 0; i<count; i++) {
        parts.push({ x:at, h:base, v:500*Math.random()-255, u:Math.random()*480-75,
          life:.16+Math.random()*.4, color:hue||sparksColor(i) });
      }
    }
    function rivalAt(t) {
      if (!champ) return {pos: FINISH*Math.min(t/target,1), h:0, tilt:0};
      const points = champ.trace;
      if (t>=target) return {pos:FINISH, h:points[points.length-1][1], tilt:0};
      const i = Math.min(Math.floor(t*10),points.length-2);
      const [ax,ah] = points[i], [bx,bh] = points[i+1];
      // The last segment ends at the recorded hundredth, not the next tenth.
      const blend = clamp((t-i/10)/Math.min(.1,target-i/10),0,1);
      const tilt = bx>ax ? clamp(Math.atan2(bh-ah,bx-ax),-.64,.51) : 0;
      return {pos:ax+(bx-ax)*blend, h:ah+(bh-ah)*blend, tilt};
    }
    function stats() {
      return {time:elapsed,progress:x/FINISH,rivalProgress:clamp(rivalAt(elapsed).pos/FINISH,0,1),
        green:boosts,gold:skyHit,hits,falls};
    }
    function sample() {
      return [Math.round(x*10)/10, Math.round(height*10)/10];
    }
    function finish(prevX,prevH) {
      ended = true;
      api.cursor('auto');
      const done = x >= FINISH;
      if (done) {
        const overshoot = (x-FINISH)/(x-prevX);
        elapsed -= STEP*overshoot;
        height += (prevH-height)*overshoot;
        x = FINISH;
      }
      // Use the displayed hundredths for both the winner and the replay.
      const cents = Math.round(elapsed*100+1e-8);
      elapsed = cents/100;
      const last = Math.ceil(cents/10);
      const due = last===samples.length && cents%10===0;
      samples[last] = sample();
      if (due) api.live?.(stats());
      api.sound(!done ? 'miss' : elapsed<target ? 'cheer' : 'finish');
      api.finish({...stats(),done,trace:samples});
    }
    // A paste freezes a ramp and its entry speed. The preview and the
    // actual flight intersect the same one-way platforms on descent.
    function planPaste() {
      const start = x, lip = start+copyLength, h = copyLength*SLOPE;
      const v = Math.max(SPEED,speed), u = v*SLOPE;
      function at(level) {
        const delta = u*u+2*GRAVITY*(h-level);
        return delta < 0 ? Infinity : lip+v*(u+Math.sqrt(delta))/GRAVITY;
      }
      let pad = null, end = at(0);
      for (const lane of sky) {
        const cross = at(lane.h);
        if (!lane.done && cross >= lane.a && cross <= lane.b) {
          pad = lane; end = cross; break;
        }
      }
      return {start,lip,h,v,u,pad,end};
    }
    function flightH(p, pos) {
      return pos < p.lip ? (pos-p.start)*SLOPE : arcHeight(p.h,p.u,(pos-p.lip)/p.v);
    }
    function projection(p) {
      const points = [];
      for (let pos=x; pos<p.end; pos+=30) points.push([pos,flightH(p,pos)]);
      points.push([p.end,p.pad ? p.pad.h : 0]);
      return points;
    }
    function canPaste() {
      return running && !ended && stall <= 0 && mode==='road' && patch.has();
    }
    function paste() {
      if (!canPaste() || !patch.paste()) return;
      pasted = planPaste();
      speed = pasted.v;
      patched = true; mode = 'launch'; life = 0;
      api.cursor('none'); api.sound('paste');
      burst(gold,25);
    }
    function ridePaste() {
      const p = pasted;
      if (x >= p.end) {
        patched = false; vy = 0;
        if (p.pad) {
          const pad = p.pad;
          const precision = 1-Math.abs(2*p.end-pad.a-pad.b)/(pad.b-pad.a);
          pad.done = 'hit'; skyHit++; mode = 'sky'; height = pad.h;
          turbo = 1.65+precision*.42; shake = .16;
          burst(gold,54); api.sound('turbo');
          say(precision>.75 ? 'Perfect! Smash through the wall' : 'Gold boost! Smash the wall',gold,1.38);
        } else {
          mode = 'road'; height = 0; shake = .09;
          burst(null); api.sound('snap',.85);
        }
        return 0;
      }
      height = flightH(p,x);
      if (x < p.lip) return Math.atan(SLOPE);
      if (mode==='launch') {
        mode = 'jump'; launchX = p.lip; launchH = p.h;
        burst(gold,18); api.sound('whoosh',1.18);
      }
      vy = p.u-GRAVITY*(x-p.lip)/p.v;
      return Math.atan2(vy,speed)*.71;
    }
    function checkWalls() {
      if (!covers(NOSE) || height>=284) return;
      for (const g of gaps) {
        // Once the nose clears a wall, opening the window cannot snag the rear.
        const a = x+NOSE-X;
        if (a<g.wall || a>g.wall+76 || broken.has(g)) continue;
        broken.add(g);
        if (turbo>0) {
          shake = .14;
          burst(gold,42,a,120); burst(null,44,a,43);
          api.sound('shatter');
          say('Wall break!',gold,.73);
        } else {
          if (patched) { patched = false; mode = 'down'; vy = 0; }
          stall = .73; speed = 40; shake = .38; hits++;
          burst(null,48,a,47);
          api.sound('thud');
          say('Crash! Slide left before red', '#ffab89',1.2);
        }
      }
    }
    function drive(dt) {
      if (stall > 0) {
        stall -= dt;
        if (stall <= 0 && falling) {
          x = falling.start-243;
          rescue = falling;
          speed = 128; height = vy = angle = 0; mode = 'road'; falling = null;
        }
        return;
      }
      boost = Math.max(0,boost-dt);
      turbo = Math.max(0,turbo-dt);
      const vmax = turbo>0 ? 680 : boost>0 ? 538 : SPEED;
      if (!patched) speed += clamp(vmax-speed, -590*dt, (turbo>0 ? 900 : x<480 ? 107 : 274)*dt);
      x += speed*dt;
      for (const lane of sky) if (!lane.done && x>lane.b) lane.done='miss';
      let tilt = 0;
      if (mode === 'road') {
        const g = gaps.find(g => x > g.start+53 && x < g.end-53);
        if (g && g!==rescue && !covers(X)) {
          mode = 'drop'; falling = g;
        }
        const r = ramps.find(r => x >= r.start && x < r.start+30);
        if (r && covers(X)) { ramp = r; mode = 'slope'; }
      }
      if (patched) {
        tilt = ridePaste();
      } else if (mode === 'sky') {
        if (x > pasted.pad.b) { mode = 'down'; vy = 0; }
      } else if (mode === 'drop') {
        height -= (vy + 900*dt)*dt;
        vy += 1800*dt;
        if (height > -43 && (covers(X) || x>=falling.end-53)) {
          mode = 'road'; falling = null; vy = height = 0;
          burst(cyan); api.sound('snap');
        } else if (height < -310) {
          stall = .56; speed = 0; falls++; shake = .2;
          api.sound('miss');
          say('Splash! Rescue bridge deployed', '#ffb38c', 1.3);
        }
        tilt = -.6;
      } else if (mode === 'slope') {
        const d = Math.min(LENGTH, x-ramp.start);
        height = SLOPE*d;
        tilt = Math.atan(SLOPE);
        if (!covers(X) || d>=LENGTH) {
          mode = 'jump';
          launchX = x; launchH = height;
          landingPoint = landing(ramp,d,speed);
          vy = speed*SLOPE;
          copyLength = clamp(d,240,390);
          patch.copy(copyLength);
          api.cursor('default'); api.sound('copy'); api.sound('whoosh');
          burst(gold,24);
        }
      } else if (mode === 'pad') {
        if (x-ramp.start > ramp.to) { mode = 'down'; vy = 0; }
      } else if (mode === 'jump' || mode === 'down') {
        const prev = height;
        height = arcHeight(height,vy,dt);
        vy -= GRAVITY*dt;
        tilt = Math.atan2(vy, speed)*.71;
        if (mode === 'jump' && onPad(ramp,x-ramp.start) && prev >= ramp.height && height <= ramp.height) {
          mode = 'pad'; height = ramp.height; vy = 0;
          const dist = (x-ramp.start-ramp.from)/(ramp.to-ramp.from);
          const precision = 1-Math.abs(2*dist-1);
          boosts++; boost = 1.56+precision*.68; shake = .12;
          say(precision>.75 ? 'Perfect boost! Ramp copied' : 'Boost! Ramp copied',lime,1.2);
          api.sound('hit');
          burst(lime,36);
        } else if (height <= 0) {
          height = vy = 0;
          mode = 'road'; tilt = 0; shake = .09;
          burst(null); api.sound('snap',.85);
        }
      }
      checkWalls();
      angle += (tilt-angle)*(1-Math.exp(-22*dt));
    }
    function update(dt) {
      if (!running || ended) return;
      pending += dt;
      while (pending+1e-10>=STEP) {
        const step = STEP, prevX = x, prevH = height;
        pending -= step;
        elapsed = ++ticks/HZ;
        life -= step;
        shake = Math.max(0, shake-step);
        frame += clamp((aim-frame)*(1-Math.exp(-28*step)),-3550*step,3550*step);
        drive(step);
        const inJump = patched || ramps.some((r,i)=>x>r.start-640 && x<sky[i].b+280);
        road += ((inJump ? 696 : 538)-road)*(1-Math.exp(-3.5*step));
        for (let i=parts.length-1; i>=0; i--) {
          const p=parts[i];
          p.life-=step; p.x+=p.v*step; p.h+=p.u*step; p.u-=1040*step;
          if (p.life<=0) parts.splice(i,1);
        }
        if (x>=FINISH || elapsed>=LIMIT) { finish(prevX,prevH); return; }
        if (ticks%(HZ/10)===0) {
          samples.push(sample());
          api.live?.(stats());
        }
        const leading = x>rivalAt(elapsed).pos;
        if (leading && !ahead && elapsed>1) api.sound('pass');
        ahead = leading;
      }
      if (engine <= elapsed) {
        if (!stall) api.sound('engine', speed/SPEED);
        engine=elapsed+.18;
      }
    }

    function coast(c) {
      c.drawImage(api.images.coast, -206*x/FINISH,-88+(road-538)*.21,1810,1019);
      const sea = 543+(road-538)*.21;
      for (let i=0;i<37;i++) {
        const x1 = ((i*379 + 3200 - x*.038) % 1670)-50;
        box(c,'#ffe6ae91',x1,sea+68+i*8+Math.sin(elapsed+i)*3,25+16*Math.sin(i+elapsed*2),1.6);
      }
      for (let i=0;i<3;i++) {
        const px=1332+i*54-x*.026;
        const py=153+29*Math.sin(i*5+elapsed*.7);
        const flap=10*Math.cos(6*elapsed+i);
        line(c,'#ffefc9',3,px-17,py-flap,px,py,px+10,py-7);
      }
    }
    function track(c, a, b) {
      if (a >= b) return;
      c.save();
      cut(c,a,0,b-a,H);
      for (let px=a+126;px<b;px+=416) {
        box(c,'#70565b',px-40,road+52,80,480);
        box(c,'#bf866d',px-36,road+52,47,480);
        for (let j=0;j<4;j++) {
          line(c,'#64475889',3,px-36,road+154+j*87,px+40,road+154+j*87);
          poly(c,'#f7ceb0',px-39+j*20,road+141,px-25+j*20,road+141,px-12+j*20,road+117,px-26+j*20,road+117);
        }
        poly(c,'#312437',px-108,road+56,px+108,road+56,px+48,road+105,px-50,road+105);
      }
      for (let px=a;px<b;px+=88) {
        box(c,'#3e2532',px,road-51,10,51);
        box(c,'#ffbc97',px,road-51,4,51);
      }
      box(c,'#492435',a,road-49,b-a,8);
      box(c,'#ffbf91',a,road-49,b-a,3);
      for (let px=a+70;px<b-116;px+=466) {
        sign(c,px,road-48,139,40,'#db421a'); arrows(c,px+30,road-28,'#fffad3');
      }
      const cement = c.createLinearGradient(0,road,0,road+82);
      cement.addColorStop(0,'#ffcf94');cement.addColorStop(.13,'#a06f61');
      cement.addColorStop(.9,'#604d59');cement.addColorStop(1,'#201b32');
      box(c,cement,a,road,b-a,82);
      box(c,'#ffefc2',a,road,b-a,5);
      for (let px=a;px<b;px+=129) {
        line(c,'#523743',2,px,road+13,px,road+76);
        box(c,'#34273e',px,road-4,53,8);
        disc(c,'#543741',px+12,road+24,3);
        disc(c,'#543741',px+12,road+63,3);
      }
      box(c,'#33253c',a,road+57,b-a,2);
      c.restore();
    }
    function realRoad(c) {
      let a = sx(-1300);
      for (const g of gaps) {
        const b = sx(g.start);
        if (b>-200) track(c,a,Math.min(b,1810));
        a=sx(g.end);
        if (a>W) break;
      }
      if (a<=W) track(c,a,W+130);
      for (const g of gaps) {
        const l=sx(g.start), r=sx(g.end);
        if (r<0 || l>W) continue;
        if (g===rescue) {
          truss(c,l,road,r,road);
          for (let px=l+45; px<r-100; px+=122) arrows(c,px,road+47,gold);
        }
        c.setLineDash([12,10]);
        line(c,cyan,4,l,road,r,road);
        c.setLineDash([]);
        for (const edge of [l,r]) {
          const p=edge===l?edge-47:edge;
          box(c,ink,p,road,47,80);
          for (let j=0;j<3;j++) line(c,'#ffac28',11,p+3,road+22+j*23,p+43,road+4+j*23);
        }
      }
    }
    function truss(c,x1,y1,x2,y2) {
      const length=Math.hypot(x2-x1,y2-y1);
      c.save(); c.translate(x1,y1); c.rotate(Math.atan2(y2-y1,x2-x1));
      cut(c,0,0,length,115);
      box(c,'#032d9c73',0,0,length,94);
      for(let i=0; i<length; i+=110) {
        line(c,'#087dca',12,i,10,i+55,84,i+110,10);
        line(c,cyan,5,i,10,i+55,84,i+110,10);
        box(c,cyan,i+43,75,24,17);
        disc(c,'#114990',i+56,83,3);
      }
      for(const h of [0,84]) {
        box(c,cyan,0,h,length,12); box(c,'#0eb8fc',0,h+9,length,6);
        box(c,'#bbffff',0,h,length,2);
      }
      c.restore();
    }
    function wall(c,g) {
      const a=sx(g.wall);
      if (a+76<NOSE || a>W || broken.has(g)) return;
      c.save();
      c.shadowColor='#ff2133'; c.shadowBlur=15;
      box(c,'#ff1e24',a,road-284,76,284);
      c.shadowBlur=0;
      cut(c,a,road-284,76,284);
      for(let i=0;i<7;i++) line(c,'#96021b',20,a-4,road+37-i*54,a+80,road-41-i*54);
      line(c,'#ff9978',4,a,road,a,road-284,a+76,road-284,a+76,road);
      poly(c,'white',a+38,road-188,a+7,road-131,a+69,road-131);
      poly(c,'#fb1d09',a+38,road-180,a+14,road-135,a+62,road-135);
      text(c,'!',a+38,road-149,30);
      c.restore();
    }
    function local(c) {
      const a=frame-HALF, b=frame+HALF, y=165, bottom=road+177;
      c.save();
      cut(c,a,y,b-a,bottom-y);
      c.globalAlpha=.91;
      c.drawImage(grid,a-((x*.09+a+440)%1210),y);
      c.globalAlpha=1;
      // Project the real deck through the blueprint. The cyan bridge only
      // becomes indispensable over the unfilled stretches of sea.
      let edge=a;
      for(const g of gaps) {
        if (sx(g.end)<=a || sx(g.start)>b) continue;
        box(c,'#ff9d7b40',edge,road,Math.max(0,sx(g.start)-edge),82);
        edge=sx(g.end);
      }
      box(c,'#ff9d7b40',edge,road,b-edge,82);
      let left=a;
      for(const r of ramps) {
        const first=sx(r.start), end=first+LENGTH;
        if (first>b || end<a) continue;
        if (first>left) truss(c,left,road,first,road);
        const z=road-LENGTH*SLOPE;
        truss(c,first,road,end,z);
        line(c,cyan,11,first-2,road+89,first+41,road+81);
        line(c,cyan,6,first,road+11,first+29,road+83);
        const marker=r===ramps[0]?230:172;
        line(c,gold,15,first+marker,road-marker*SLOPE,first+marker+160,road-(marker+160)*SLOPE);
        left=end;
      }
      if (left<b) truss(c,left,road,b,road);
      for (const g of gaps) {
        if(sx(g.end)<a-40 || sx(g.start)>b+40) continue;
        for (const pos of [sx(g.start)-34,sx(g.end)]) {
          box(c,ink,pos,road+5,34,79);
          for (let j=0;j<3;j++) line(c,'#ffac28',10,pos+3,road+22+j*23,pos+31,road+7+j*23);
        }
      }
      for (const g of gaps) wall(c,g);
      c.restore();
      box(c,'#070f37',a,y-45,b-a,45);
      c.lineWidth=5; c.strokeStyle=cyan;
      c.strokeRect(a,y-45,b-a,bottom-y+45);
      line(c,cyan,2,a,y,b,y);
      const label=Math.max(a+20,24);
      poly(c,'#fff',label,y-33,label+17,y-22,label,y-11);
      text(c,'Run : Local',label+29,y-20,25,'white','left','Consolas, monospace');
      line(c,'white',3,b-116,y-12,b-96,y-12);
      c.strokeStyle='white'; c.lineWidth=3;
      c.strokeRect(b-78,y-32,22,20);
      line(c,'white',3,b-40,y-33,b-18,y-11); line(c,'white',3,b-18,y-33,b-40,y-11);
      const mx=Math.max(label+225,frame);
      c.save();c.translate(mx,y-22);
      trace(c,[0,0,0,45,11,35,20,55,31,49,21,30,38,30,0,0]);
      c.fillStyle='white'; c.fill(); c.strokeStyle='#101022'; c.lineWidth=4;c.stroke();
      c.restore();
      if (!running) {
        // The first gesture acts on the window, not on the car.
        const mid = frame-24;
        sign(c,mid-151,y+53,302,58,cyan);
        text(c,'←  DRAG WINDOW',mid,y+82,28,ink);
        line(c,lime,4,NOSE,road+17,NOSE,road+69);
        poly(c,lime,NOSE,road+9,NOSE-14,road+29,NOSE+14,road+29);
      }
    }

    function gate(c,px,py,tint) {
      if (px<0 || px>W) return;
      const top=py-72;
      c.save();
      c.setLineDash([8,6]);
      line(c,ink,7,px,top,px,py);
      line(c,tint,4,px,top,px,py);
      c.restore();
      poly(c,tint,px-12,top-7,px+12,top-7,px,top+7);
    }
    function jumpLine(c,r) {
      const a=sx(r.start);
      if (a>W || a+r.to<-100) return;
      const x1=a+r.from, x2=a+r.to, y=road-r.height;
      c.save();
      if (a+LENGTH>X && (mode==='slope'||x<r.start)) {
        c.setLineDash([11,10]);
        line(c,'#fafff4ab',3,a,road,a+LENGTH,road-LENGTH*SLOPE);
        c.setLineDash([]);
        const marker=r===ramps[0]?230:172;
        const active = x>r.start+marker && x<r.start+marker+177;
        c.shadowColor=gold; c.shadowBlur=active?24:9;
        line(c,gold,14,a+marker,road-marker*SLOPE,a+marker+145,road-(marker+145)*SLOPE);
        if (active) line(c,'#fffcd8',6+3*Math.sin(elapsed*15),a+marker,road-marker*SLOPE,a+marker+145,road-(marker+145)*SLOPE);
        if(a+marker>X-190) gate(c,a+marker,road-marker*SLOPE,gold);
      }
      poly(c,'#151c28',x1,y,x2,y,x2-33,y+54,x1+32,y+54);
      poly(c,'#53574d',x1+8,y+13,x2-8,y+13,x2-34,y+48,x1+33,y+48);
      c.shadowColor=lime; c.shadowBlur=14;
      box(c,lime,x1,y,x2-x1,8); box(c,'#fcffe7',x1,y,x2-x1,3);
      box(c,lime,(x1+x2)/2-24,y-7,48,9);
      arrows(c,(x1+x2)/2-37,y+29,lime);
      if (r===ramp && (mode==='slope'||mode==='jump')) {
        const v=mode==='slope' ? speed*SLOPE : vy;
        const good=mode==='slope' && onPad(r,landing(r,x-r.start,speed));
        for (let t=.26;t<2.2;t+=.095) {
          const h=arcHeight(height,v,t);
          if (h<0) break;
          disc(c,good?lime:'#fff6b9',X+speed*t,road-h,5);
          if (h<r.height && v-GRAVITY*t<=0 && onPad(r,x-r.start+speed*t)) break;
        }
      }
      c.restore();
    }
    function pastedRamp(c) {
      if (!pasted || sx(pasted.lip)<-20) return;
      const a = sx(pasted.start), b = sx(pasted.lip), y = road-pasted.h;
      c.save();
      poly(c,'#291837d8',a,road,b,y,b,road);
      for (let px=a+50; px<b; px+=39) {
        const h = (px-a)*SLOPE;
        line(c,'#ce671c',9,px-13,road,px,road-h+9);
        line(c,gold,3,px-10,road,px+3,road-h+9);
      }
      line(c,ink,20,a,road,b,y,b,road,a,road);
      line(c,'#f99619',12,a,road,b,y,b,road,a,road);
      line(c,gold,7,a,road-5,b,y-5);
      line(c,'#fff8df',3,a,road-8,b,y-8);
      c.translate(b-70,road-53); c.rotate(-Math.atan(SLOPE));
      sign(c,-63,-22,126,44,ink); arrows(c,-37,0,gold);
      c.restore();
    }
    function jumpTrail(c) {
      const tEnd = (x-launchX)/speed;
      if (tEnd<=0) return;
      const t0=Math.max(0,tEnd-1);
      const px=X-speed*tEnd;
      const g=c.createLinearGradient(px+speed*t0,0,X,0);
      g.addColorStop(0,'#ff412100'); g.addColorStop(.5,'#ffa045'); g.addColorStop(1,'#ffffee');
      c.save();
      c.shadowBlur=9; c.shadowColor='#ff3412';
      for(let j=0; j<3; j++) {
        c.beginPath();
        for (let i=0;i<=24;i++) {
          const t=t0+(tEnd-t0)*i/24;
          c.lineTo(px+t*speed,road-arcHeight(launchH,speed*SLOPE,t)-j*9-14);
        }
        c.lineWidth=j===1?5:2;
        c.strokeStyle=g; c.stroke();
      }
      c.restore();
    }
    function vehicle(c,px,py,rotation,rival) {
      c.save();
      c.translate(px,py); c.rotate(-rotation);
      const w=rival?185:235;
      if (!rival && ['road','pad','slope','launch','sky'].includes(mode)) {
        c.beginPath();c.ellipse(0,4,114,7,0,0,2*Math.PI);
        c.fillStyle='#11091c7f'; c.fill();
      }
      if (!rival && (speed>120 || !running) && !ended && stall<=0 && mode!=='jump') {
        const n=turbo>0?488:boost>0?415:266;
        const g=c.createLinearGradient(-n-95,0,-95,0);
        g.addColorStop(0,'#fe433300');g.addColorStop(.8,turbo>0?gold:boost>0?'#6ffc78':'#ff5033');g.addColorStop(1,'#fffcd3');
        c.shadowColor=turbo>0?gold:boost>0?lime:'#ff3318'; c.shadowBlur=12;
        for (let i=0;i<4;i++) {
          const y=-18-i*8;
          poly(c,g,-105,y-3,-n-95+38*(1+Math.sin(i+elapsed*20)),y,-105,y+2);
        }
        c.shadowBlur=0;
      }
      if (rival) {
        c.drawImage(api.images.car,129,591,1289,402,-w/2,-58,w,58);
      } else {
        c.drawImage(api.images.car,136,79,1225,423,-w/2,-81,w,81);
        for (const [cx,cy] of [[448,388],[1074,381]]) {
          c.save();
          c.translate((cx-136)/1225*w-w/2,(cy-79)/423*81-81);
          c.beginPath(); c.arc(0,0,17,0,2*Math.PI); c.clip();
          c.rotate(x/21);
          c.drawImage(api.images.car,cx-94,cy-94,188,188,-18,-18,36,36);
          c.restore();
        }
      }
      c.restore();
    }
    // Keep the action in peripheral view above the car, off the racing line.
    function actionCue(c,label,cmd,tint) {
      const dir = cmd==='←' ? -1 : cmd==='→' ? 1 : 0;
      c.save();
      c.font='bold 28px '+font;
      const width=Math.ceil(c.measureText(label).width)+(dir?100:68);
      const y=clamp(road-height-158,245,road-115);
      c.translate(X+dir*(37+10*Math.sin(elapsed*10)),y);
      c.shadowColor=tint; c.shadowBlur=dir?8:16;
      sign(c,-width/2,-29,width,58,ink);
      c.shadowBlur=0;
      sign(c,4-width/2,-25,width-8,50,tint);
      text(c,label,-dir*19,0,28,ink);
      if (dir) {
        c.scale(dir,1);
        const tip=width/2-17;
        poly(c,ink,tip,0,tip-19,-17,tip-19,-6,tip-37,-6,tip-37,6,tip-19,6,tip-19,17);
      }
      c.restore();
    }
    function hud(c,plan,rival) {
      sign(c,5,14,351,69);
      sign(c,1225,14,366,69); sign(c,1191,14,31,69); sign(c,1170,14,26,69);
      disc(c,'white',56,51,21); disc(c,ink,56,51,17);
      box(c,'white',49,22,14,5); box(c,'white',54,26,4,24); disc(c,'white',56,51,4);
      c.save(); c.transform(1,0,-.17,1,8,0);
      text(c,clock(elapsed),211,51,48,elapsed>LIMIT-5?'#ff9c82':'#fff','center','Consolas, monospace');
      text(c,Math.round(speed*126/SPEED).toString(),1404,52,57,turbo>0?gold:boost>0?lime:'white','right');
      text(c,'km/h',1422,56,33,'white','left');
      c.restore();
      line(c,ink,16,483,49,1100,49); line(c,'#fff3db',8,483,49,1100,49);
      for (const i of [0,...ramps.map(r=>r.start)]) {
        disc(c,ink,483+603*i/FINISH,49,13);
        disc(c,'#fff8ea',483+603*i/FINISH,49,7);
      }
      for (const lane of sky) {
        const cx=483+603*(lane.a+lane.b)*.5/FINISH;
        poly(c,ink,cx-15,49,cx,34,cx+15,49,cx,64);
        poly(c,lane.done==='hit'?lime:lane.done?'#817793':gold,cx-10,49,cx,39,cx+10,49,cx,59);
      }
      const opp=483+603*clamp(rival/FINISH,0,1);
      poly(c,'#843be6',opp-13,76,opp,55,opp+13,76);
      const p=483+603*x/FINISH;
      disc(c,ink,p,49,17);disc(c,'white',p,49,13);disc(c,'#ff6f0e',p,49,10);
      c.save();c.translate(1104,21); c.transform(1,0,-.33,1,0,0);
      checker(c,0,0,9); box(c,ink,-6,0,7,60); c.restore();
      const name=opponent+'  '+target.toFixed(2)+'s';
      const lead=Math.round((x-rival)*35/SPEED);
      const atFinish=ended && x>=FINISH;
      const delta=atFinish ? (elapsed>target?'+':'')+(elapsed-target).toFixed(2)+'s' :
        lead===0?'EVEN':(lead>0?'+':'')+lead+' m';
      c.font='bold 21px Consolas, monospace';
      const half=Math.ceil((c.measureText(name).width+c.measureText(delta).width+78)/2);
      sign(c,800-half,77,half*2,34);
      text(c,name,825-half,94,21,'#dfc6ff','left','Consolas, monospace');
      const ahead=atFinish ? elapsed<=target : lead>=0;
      text(c,delta,775+half,94,21,ahead?lime:'#ffc29d','right','Consolas, monospace');
      const [msg,col,cmd,label] = hint(plan);
      if (label) actionCue(c,label,cmd,col);
      c.font='bold 30px '+font;
      const width=c.measureText(msg).width+119, left=(W-width)/2;
      sign(c,left,808,width,71);
      text(c,msg,left+79,843,30,col,'left');
      text(c,cmd,left+48,843,39,col);
      if (running && cmd!==lastTone && (cmd==='←'||cmd==='→')) api.sound('tick',cmd==='←'?.89:1.21);
      lastTone=cmd;
    }
    function nextGap() {
      return gaps.find(g=>!broken.has(g) && sx(g.wall)+76>=NOSE && g.start-x<=1020);
    }
    function hint(plan) {
      if (!running) return ['Slide left until the nose of the car is outside','#fff9ee','←'];
      if (ended) return [x<FINISH?'Time up':elapsed===target?'Dead heat':elapsed<target?'You beat '+opponent:opponent+' wins',elapsed<target?lime:gold,'⚑'];
      if (plan?.pad) return ['Green! Press SPACE to paste',lime,'↗','SPACE'];
      if (life>0) return [caption,color,'!'];
      if (patched) {
        if (pasted.pad) return covers(NOSE)?['Gold pad locked',gold,'✓']:['Slide right for a wall break',gold,'→','SMASH'];
        const gap=gaps.find(g=>pasted.end>g.start && pasted.end<g.end);
        if (gap) return covers(X)?['Bridge ready',cyan,'✓']:['Catch the car with the window',cyan,'→','BRIDGE'];
        return ['Missed the gold pad',gold,'↗'];
      }
      if (turbo>0) return ['Gold boost!',gold,'»'];
      if (plan && sky.some(p=>p.a>x && p.a-x<1900 && plan.end<p.b+100)) {
        return ['Wait for green, then press SPACE',gold,'↗'];
      }
      if (mode==='jump') {
        if (landingPoint<ramp.from) return ['Short! Cut later next time',gold,'↗'];
        if (landingPoint>ramp.to) return ['Long! Cut earlier next time',gold,'↗'];
        return ['Ramp copied! Boost ahead',lime,'↗'];
      }
      const g=nextGap();
      if (g) {
        if (g!==rescue && (x<g.end-52 || mode==='drop')) return covers(X)?['Keep the car inside across the gap',cyan,'✓']:['Slide right to build a bridge',cyan,'→','BRIDGE'];
        return !covers(NOSE) ? ['Hold here until the wall passes',lime,'✓']:['Slide the window left to hide the wall','#ffcc86','←','DODGE'];
      }
      for (const r of ramps) {
        const d=x-r.start;
        if (d < -1010 || d > 1540) continue;
        if (d < 30 || mode==='slope') {
          if (d>(r===ramps[0]?230:172)) return ['Slide left to cut and copy!',gold,'←','CUT'];
          return covers(X)?['Slide left when you hit gold',gold,'↗']:['Slide right to climb the ramp',gold,'→','CLIMB'];
        }
        if (d<r.to && mode==='road') return ['Missed ramp! Slide right earlier','#fff8dd','↗'];
      }
      return [x>FINISH-1000?'Final stretch!':'Beat '+opponent+' in '+target.toFixed(2)+'s','white','»'];
    }
    function draw(c) {
      const plan = canPaste() ? planPaste() : null;
      const preview = plan ? projection(plan) : patched ? projection(pasted) : null;
      const ghost = rivalAt(elapsed), rival = ghost.pos;
      const fs = {x,X,road,speed,height,angle,elapsed,mode,boost,running,ended,finish:FINISH,rival,broken:broken.size,
        skyBoost:turbo,patched,frame,canPaste:!!plan,preview,sky,skyHit};
      c.save();
      if (shake>0 && !ended) c.translate(0,Math.sin(elapsed*86)*shake*18);
      coast(c);
      fx.scenery(c,fs);
      realRoad(c);
      if (!ended) local(c);
      for (const r of ramps) jumpLine(c,r);
      patch.draw(c,fs);
      pastedRamp(c);
      const next = nextGap();
      for (const g of gaps) {
        if (g===next && running && !ended && !patched && !turbo && !plan?.pad && life<=0) {
          if (g!==rescue && (x<g.end-52 || mode==='drop')) {
            const left=sx(g.start), right=sx(g.end);
            c.save();
            c.setLineDash([14,9]);
            c.strokeStyle=cyan; c.lineWidth=4;
            c.strokeRect(left,road-7,right-left,95);
            c.restore();
            if (!covers(X)) {
              const cx=clamp((left+right)/2,X+180,W-132);
              sign(c,cx-119,road+17,238,48);
              text(c,'BRIDGE  →',cx,road+41,27,cyan);
            }
          } else if (!covers(NOSE)) {
            line(c,lime,7,frame+HALF,road-144,frame+HALF,road+57);
          } else if (g.start>0 && x<g.end+153) {
            gate(c,sx(g.end),road,lime);
          }
        }
        const p=sx(g.wall);
        if (p+76<NOSE || p>W || broken.has(g) || covers(p+38)) continue;
        c.save(); c.setLineDash([9,7]);
        c.strokeStyle='#fff9cb'; c.lineWidth=4;
        c.strokeRect(p,road-284,76,284);
        c.restore();
      }
      const finish=sx(FINISH);
      if (finish<W) {
        box(c,ink,finish,158,10,road-158);
        checker(c,finish,158,23);
        line(c,'#fff8ed',9,finish,road+6,finish,road+82);
      }
      if (running && elapsed<target && sx(rival)>-110 && sx(rival)<W+110) {
        c.save();
        let fade=(Math.abs(x-rival)+Math.abs(height-ghost.h)-50)/180;
        // The pace ghost runs its own lap. Fade it behind incompatible geometry.
        if (!champ) for (const g of gaps) {
          fade=Math.min(fade,(Math.max(g.start-rival,rival-g.end)-48)/107);
          if (!broken.has(g) && covers(sx(g.wall+38))) {
            fade=Math.min(fade,(Math.abs(rival-g.wall-38)-116)/120);
          }
        }
        c.globalAlpha=clamp(fade,0,.94);
        vehicle(c,sx(rival),road-ghost.h,ghost.tilt,true);
        if (champ && fade>.45) {
          const gx=sx(rival), gy=road-ghost.h-122;
          sign(c,gx-69,gy-17,138,34,'#301659');
          text(c,champ.name,gx,gy,23,'#eedfff');
          poly(c,'#bd94ff',gx-10,gy+17,gx+10,gy+17,gx,gy+29);
        }
        c.restore();
      }
      if (mode==='jump') jumpTrail(c);
      fx.trail(c,fs);
      vehicle(c,X,road-height,angle,false);
      for (const p of parts) {
        const xx=sx(p.x), yy=road-p.h;
        line(c,p.color,3,xx,yy,xx-12,yy+6);
      }
      c.restore();
      fx.overlay(c,fs);
      hud(c,plan,rival);
      if (!ended) patch.hud(c,fs);
    }
    function pointer(px,py) {
      if (!running || ended) return;
      aim = clamp(px,80,875);
      api.cursor(canPaste() && patch.hit(px,py) ? 'pointer' : patch.has() ? 'default' : 'none');
    }
    return {
      start() { running=true; api.cursor('none'); api.sound('go'); },
      down(px,py) {
        if (patch.hit(px,py)) paste();
        else pointer(px,py);
      },
      move: pointer,
      key(code,pressed) {
        if (!pressed) return;
        if (code==='Space') paste();
        if (code==='ArrowLeft'||code==='KeyA') aim=80;
        if (code==='ArrowRight'||code==='KeyD') aim=736;
      },
      update, draw
    };
  };
})();
