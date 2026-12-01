const levels = [
  {
    name: '桌边练跳',
    hint: '← → 跑动，↑ 或空格跳跃。腾空后再按一次可以二段跳。',
    platforms: [[0, 310, 320], [423, 310, 377], [330, 246, 68]],
    spikes: [[155, 286, 42, 24], [545, 286, 48, 24], [655, 286, 31, 24]],
    traps: [],
  },
  {
    name: '会弹的刺',
    hint: '注意地板上的细缝。靠近后，尖刺可能突然弹出来。',
    platforms: [[0, 310, 340], [465, 310, 335], [366, 242, 72]],
    spikes: [[104, 286, 33, 24], [592, 286, 43, 24]],
    traps: [
      { trigger: 223, x: 251, y: 310, w: 55, h: 28, rise: 260, delay: .14 },
      { trigger: 534, x: 555, y: 310, w: 32, h: 28, rise: 240, delay: .12 },
    ],
  },
  {
    name: '窗沿伏击',
    hint: '有刺会朝你飞来。留一次二段跳，给自己一点反应时间。',
    platforms: [[0, 310, 271], [407, 310, 393], [310, 244, 65], [531, 219, 87]],
    spikes: [[122, 286, 48, 24], [488, 286, 36, 24], [660, 286, 47, 24]],
    traps: [
      { trigger: 204, x: 383, y: 263, w: 29, h: 26, speed: -375, delay: .26 },
      { trigger: 570, x: 625, y: 310, w: 35, h: 28, rise: 280, delay: .17 },
    ],
  },
];

const canvas = document.querySelector('#board');
const ctx = canvas.getContext('2d');
const levelLabel = document.querySelector('#level');
const hint = document.querySelector('#hint');
const status = document.querySelector('#status');
const restart = document.querySelector('#restart');
const buttons = [...document.querySelectorAll('[data-key]')];
const keys = new Set();
const pointers = new Map();
const width = 20;
const height = 24;
const runSpeed = 275;
const airSpeed = 220;
const gravity = 1600;
const step = 1 / 120;
const exit = { x: 749, y: 255, w: 29, h: 55 };
let levelIndex = 0;
let player;
let traps;
let finished = false;
let deaths = 0;
let jumpQueued = false;
let sceneTime = 0;
let facing = 1;
const particles = [];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function burst(x, y, color, count) {
  if (reducedMotion.matches) return;
  for (let index = 0; index < count; index += 1) {
    const angle = Math.PI * (index + .5) / count;
    particles.push({ x, y, vx: Math.cos(angle) * 105, vy: -Math.sin(angle) * 110, life: .34, color });
  }
}

function reset(message = '') {
  const level = levels[levelIndex];
  player = { x: 34, y: 310 - height, vy: 0, jumps: 0, grounded: true };
  traps = level.traps.map(trap => ({ ...trap, age: null, xNow: trap.x, yNow: trap.y }));
  jumpQueued = false;
  levelLabel.textContent = `第 ${levelIndex + 1} / ${levels.length} 关 · ${level.name}`;
  hint.textContent = level.hint;
  status.textContent = message || `抵达亮着的门 · 失误 ${deaths} 次`;
  restart.textContent = finished ? '再玩一次' : '重开本关';
  buttons.forEach(button => { button.disabled = finished; });
}

function overlaps(x, y, w, h) {
  return player.x + width - 3 > x && player.x + 3 < x + w &&
    player.y + height - 2 > y && player.y + 2 < y + h;
}

function hitsSpike(x, y, w, h) {
  return overlaps(x + 4, y + 6, w - 8, h - 6);
}

function inputIsDown(action) {
  return keys.has(action) || [...pointers.values()].includes(action);
}

function advance() {
  if (finished) return;
  const level = levels[levelIndex];
  const direction = Number(inputIsDown('right')) - Number(inputIsDown('left'));
  if (direction) facing = direction;
  if (jumpQueued && player.jumps < 2) {
    burst(player.x + width / 2, player.y + height, player.jumps ? '#b9d5ff' : '#ffe3a2', 6);
    player.vy = player.jumps === 0 ? -425 : -402;
    player.jumps += 1;
    player.grounded = false;
  }
  jumpQueued = false;
  const speed = player.grounded ? runSpeed : airSpeed;
  player.x = Math.max(0, Math.min(canvas.width - width, player.x + direction * speed * step));

  const previousBottom = player.y + height;
  const wasGrounded = player.grounded;
  player.vy += gravity * step;
  player.y += player.vy * step;
  player.grounded = false;
  if (player.vy >= 0) {
    for (const [x, y, w] of level.platforms) {
      if (previousBottom <= y && player.y + height >= y && player.x + width > x && player.x < x + w) {
        player.y = y - height;
        player.vy = 0;
        player.jumps = 0;
        player.grounded = true;
        if (!wasGrounded) burst(player.x + width / 2, y, '#e0b68d', 4);
        break;
      }
    }
  }
  if (wasGrounded && !player.grounded) player.jumps = Math.max(1, player.jumps);

  for (const trap of traps) {
    if (trap.age === null && player.x + width / 2 >= trap.trigger) trap.age = 0;
    if (trap.age === null) continue;
    trap.age += step;
    const elapsed = Math.max(0, trap.age - trap.delay);
    trap.xNow = trap.x + (trap.speed ?? 0) * elapsed;
    trap.yNow = trap.y - Math.min(trap.h, (trap.rise ?? 0) * elapsed);
  }

  const hitTrap = traps.some(trap =>
    trap.age !== null && trap.age >= trap.delay &&
    hitsSpike(trap.xNow, trap.yNow, trap.w, trap.h));
  if (player.y > canvas.height + 24 || level.spikes.some(spike => hitsSpike(...spike)) || hitTrap) {
    burst(player.x + width / 2, player.y + height / 2, '#ffad9f', 10);
    deaths += 1;
    keys.clear();
    pointers.clear();
    reset(`回到本关起点 · 失误 ${deaths} 次`);
    return;
  }

  if (overlaps(exit.x, exit.y, exit.w, exit.h)) {
    keys.clear();
    pointers.clear();
    if (levelIndex < levels.length - 1) {
      levelIndex += 1;
      reset('过关！下一关准备好了。');
    } else {
      finished = true;
      status.textContent = `三关全部通过！共失误 ${deaths} 次。`;
      restart.textContent = '再玩一次';
      buttons.forEach(button => { button.disabled = true; });
    }
  }
}

function paintSpike(x, y, w, h, color) {
  ctx.fillStyle = color;
  const count = Math.max(1, Math.round(w / 19));
  for (let index = 0; index < count; index += 1) {
    const left = x + index * w / count;
    const base = w / count;
    ctx.beginPath();
    ctx.moveTo(left, y + h);
    ctx.lineTo(left + base / 2, y);
    ctx.lineTo(left + base, y + h);
    ctx.fill();
    ctx.fillStyle = '#fff2cb';
    ctx.fillRect(Math.round(left + base / 2), Math.round(y + h * .43), 2, Math.max(0, Math.round(h * .24)));
    ctx.fillStyle = color;
  }
}

const palettes = [
  { wall: '#322936', sky: '#f2b38a', horizon: '#926680', hills: '#714b62', wood: '#754858', cap: '#dbab83', edge: '#4c3544' },
  { wall: '#30263c', sky: '#ad8abe', horizon: '#5d557f', hills: '#4a3e68', wood: '#5f466a', cap: '#c894ae', edge: '#41344f' },
  { wall: '#23273e', sky: '#677fb2', horizon: '#383d69', hills: '#303455', wood: '#454d73', cap: '#a5b1d1', edge: '#30354d' },
];

function rect(color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function drawRoom(palette) {
  rect(palette.wall, 0, 0, 800, 350);
  rect('#201e30', 109, 20, 582, 235);
  for (let band = 0; band < 8; band += 1) {
    ctx.fillStyle = band < 4 ? palette.sky : palette.horizon;
    ctx.globalAlpha = band < 4 ? 1 - band * .1 : .55 + band * .05;
    ctx.fillRect(121, 31 + band * 26, 558, 26);
  }
  ctx.globalAlpha = 1;
  rect(levelIndex === 0 ? '#ffe6a6' : '#efe4e7', 511, 53, 37, 37);
  for (let index = 0; index < 16; index += 1) {
    const x = 123 + index * 34;
    const y = 154 + (index * 19 % 47);
    rect(palette.hills, x, y, 34, 239 - y);
    if (levelIndex > 0) rect('#ffce93', x + 8, y + 11, 3, 3);
  }
  for (let index = 0; index < 12; index += 1) {
    const light = reducedMotion.matches ? 1 : .7 + Math.sin(sceneTime * 2 + index) * .26;
    ctx.globalAlpha = light;
    rect('#fff0cd', 141 + (index * 73 % 512), 43 + (index * 17 % 79), 2, 2);
  }
  ctx.globalAlpha = 1;
  rect('#382e43', 396, 31, 8, 214);
  rect('#382e43', 121, 137, 558, 6);
  rect('#876171', 99, 239, 604, 8);
  for (let index = 0; index < 4; index += 1) {
    rect(palette.hills, 28 + index * 12, 252 - index * 6, 9, 58 + index * 6);
    rect(palette.cap, 30 + index * 12, 259 - index * 6, 5, 2);
  }
}

function draw() {
  const palette = palettes[levelIndex];
  drawRoom(palette);

  const level = levels[levelIndex];
  for (const [x, y, w] of level.platforms) {
    rect(palette.edge, x, y + 7, w, 15);
    rect(palette.wood, x, y + 3, w, 12);
    rect(palette.cap, x, y, w, 3);
    for (let grain = x + 11; grain < x + w - 20; grain += 27) {
      rect(palette.edge, grain, y + 9, 15, 2);
    }
  }
  rect('#6e5956', exit.x - 3, exit.y - 3, exit.w + 6, exit.h + 3);
  rect('#d4c487', exit.x, exit.y, exit.w, exit.h);
  rect('#4f766a', exit.x + 4, exit.y + 4, exit.w - 8, exit.h - 4);
  rect('#ffeb9d', exit.x + 8, exit.y + 29, 4, 4);
  rect('#ffeb9d', exit.x + 12, exit.y - 10, 5, 4);

  level.spikes.forEach(spike => paintSpike(...spike, '#ffaaa9'));
  for (const trap of traps) {
    if (trap.age !== null && trap.age >= trap.delay) {
      const visibleHeight = trap.rise ? trap.y - trap.yNow : trap.h;
      paintSpike(trap.xNow, trap.yNow, trap.w, visibleHeight, '#ffa176');
    } else {
      ctx.fillStyle = trap.age === null ? '#806679' : '#ffd080';
      ctx.fillRect(trap.x, trap.y - 2, trap.w, 3);
    }
  }

  for (const particle of particles) {
    ctx.globalAlpha = particle.life / .34;
    rect(particle.color, particle.x, particle.y, 3, 3);
  }
  ctx.globalAlpha = 1;
  const { x, y } = player;
  rect('#513549', x + 2, y + 3, width - 4, height - 3);
  rect('#ad6d61', x, y + 4, width, height - 7);
  rect('#ffdb92', x + 2, y + 1, width - 4, height - 8);
  rect('#fff0ba', x + 4, y + 2, width - 8, 2);
  rect('#372843', x + 6 + facing, y + 7, 2, 4);
  rect('#372843', x + 12 + facing, y + 7, 2, 4);
  rect('#e88f86', x + 4, y + 12, 3, 2);
  rect('#e88f86', x + 13, y + 12, 3, 2);
}

const bindings = new Map([['ArrowLeft', 'left'], ['ArrowRight', 'right'], ['ArrowUp', 'jump'], ['Space', 'jump']]);
document.addEventListener('keydown', event => {
  const action = bindings.get(event.code);
  if (!action || event.altKey || event.ctrlKey || event.metaKey ||
      (event.code === 'Space' && event.target instanceof HTMLButtonElement)) return;
  event.preventDefault();
  if (action === 'jump') {
    if (!event.repeat) jumpQueued = true;
  } else {
    keys.add(action);
  }
});
document.addEventListener('keyup', event => keys.delete(bindings.get(event.code)));
window.addEventListener('blur', () => {
  keys.clear();
  pointers.clear();
  jumpQueued = false;
});
for (const button of buttons) {
  const action = button.dataset.key;
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    button.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, action);
    if (action === 'jump') jumpQueued = true;
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, event => pointers.delete(event.pointerId));
  }
  button.addEventListener('click', event => {
    if (event.detail === 0 && action === 'jump') jumpQueued = true;
  });
}
restart.addEventListener('click', () => {
  if (finished) {
    levelIndex = 0;
    deaths = 0;
    finished = false;
  }
  reset();
});

let previousTime;
let accumulated = 0;
function frame(time) {
  if (previousTime !== undefined) accumulated += Math.min((time - previousTime) / 1000, .05);
  previousTime = time;
  while (accumulated >= step) {
    advance();
    sceneTime += step;
    for (let index = particles.length - 1; index >= 0; index -= 1) {
      const particle = particles[index];
      particle.life -= step;
      particle.x += particle.vx * step;
      particle.y += particle.vy * step;
      particle.vy += 420 * step;
      if (particle.life <= 0) particles.splice(index, 1);
    }
    accumulated -= step;
  }
  draw();
  requestAnimationFrame(frame);
}
reset();
requestAnimationFrame(frame);
