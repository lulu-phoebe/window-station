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
const speed = 275;
const gravity = 1350;
const step = 1 / 120;
const exit = { x: 749, y: 255, w: 29, h: 55 };
let levelIndex = 0;
let player;
let traps;
let finished = false;
let deaths = 0;
let jumpQueued = false;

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
  player.x = Math.max(0, Math.min(canvas.width - width, player.x + direction * speed * step));
  if (jumpQueued && player.jumps < 2) {
    player.vy = player.jumps === 0 ? -460 : -425;
    player.jumps += 1;
    player.grounded = false;
  }
  jumpQueued = false;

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
  }
}

function draw() {
  ctx.fillStyle = '#23283a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#303952';
  ctx.fillRect(113, 35, 574, 207);
  ctx.fillStyle = '#272d41';
  ctx.fillRect(396, 35, 8, 207);
  ctx.fillRect(113, 139, 574, 7);

  const level = levels[levelIndex];
  for (const [x, y, w] of level.platforms) {
    ctx.fillStyle = '#454759';
    ctx.fillRect(x, y, w, 16);
    ctx.fillStyle = '#b79780';
    ctx.fillRect(x, y, w, 4);
  }
  ctx.fillStyle = '#a7d2a1';
  ctx.fillRect(exit.x, exit.y, exit.w, exit.h);
  ctx.fillStyle = '#3f625a';
  ctx.fillRect(exit.x + 4, exit.y + 4, exit.w - 8, exit.h - 4);
  ctx.fillStyle = '#fff1b4';
  ctx.fillRect(exit.x + 8, exit.y + 29, 4, 4);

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

  ctx.fillStyle = '#b77f63';
  ctx.fillRect(player.x, player.y + 4, width, height - 4);
  ctx.fillStyle = '#ffdb92';
  ctx.fillRect(player.x + 1, player.y, width - 2, height - 5);
  ctx.fillStyle = '#372843';
  ctx.fillRect(player.x + 5, player.y + 8, 2, 3);
  ctx.fillRect(player.x + 13, player.y + 8, 2, 3);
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
    accumulated -= step;
  }
  draw();
  requestAnimationFrame(frame);
}
reset();
requestAnimationFrame(frame);
