const levels = [
  {
    name: '固定尖刺',
    hint: '用方向键或屏幕按钮跳一格，避开尖刺，抵达绿色出口。',
    map: [
      '......E',
      '.^^^.^^',
      '...^...',
      '^^.^.^.',
      '...^.^.',
      '.^...^.',
      'S..^...',
    ],
  },
  {
    name: '伸缩尖刺',
    hint: '虚线格是预警，下一跳会冒刺。每跳一步，陷阱就切换一次。',
    map: [
      '^.....E',
      '^.^^^.^',
      '...1..^',
      '.^^.^.^',
      '.0..^..',
      '.^^.^..',
      'S.0....',
    ],
  },
  {
    name: '感应陷阱',
    hint: '踩下圆形踏板后，菱形格会冒刺。你可以绕过踏板，或趁尖刺缩回通过另一条路。',
    map: [
      '....2.E',
      '.^^^^.^',
      '..!....',
      '.^^.^^.',
      '...P!2.',
      '.^^.^^.',
      'S..1...',
    ],
  },
];

const directions = new Map([
  ['ArrowUp', [0, -1]],
  ['ArrowDown', [0, 1]],
  ['ArrowLeft', [-1, 0]],
  ['ArrowRight', [1, 0]],
]);
const board = document.querySelector('#board');
const levelLabel = document.querySelector('#level');
const hint = document.querySelector('#hint');
const status = document.querySelector('#status');
const restart = document.querySelector('#restart');
const controls = document.querySelectorAll('[data-direction]');
let levelIndex = 0;
let position;
let turn;
let armed;
let finished;

function hazard(tile, tick, platePressed) {
  if (tile === '^' || (tile === '!' && platePressed)) return 'spike';
  if (!'012'.includes(tile)) return '';
  const phase = (tick + Number(tile)) % 3;
  if (phase === 2) return 'spike';
  if (phase === 1) return 'warning';
  return '';
}

function render() {
  const level = levels[levelIndex];
  levelLabel.textContent = `第 ${levelIndex + 1} / ${levels.length} 关 · ${level.name}`;
  hint.textContent = level.hint;
  const tiles = level.map.flatMap((row, y) => [...row].map((tile, x) => {
    const cell = document.createElement('div');
    const state = hazard(tile, turn, armed);
    cell.className = 'tile';
    if (state) cell.classList.add(state);
    if (tile === 'E') cell.classList.add('exit');
    if (state === 'spike') cell.textContent = '▲';
    else if (state === 'warning') cell.textContent = '△';
    else if (tile === 'E') cell.textContent = '✦';
    else if (tile === 'P') cell.textContent = '◉';
    else if (tile === '!') cell.textContent = '◇';
    if (x === position[0] && y === position[1]) {
      const player = document.createElement('span');
      player.className = 'player';
      player.textContent = '•ᴗ•';
      cell.append(player);
    }
    return cell;
  }));
  board.replaceChildren(...tiles);
  board.setAttribute('aria-label', `游戏地图，当前位置第 ${position[1] + 1} 行第 ${position[0] + 1} 列`);
  controls.forEach(button => { button.disabled = finished; });
  restart.textContent = finished ? '再玩一次' : '重开本关';
}

function reset(message = '到达带星星的绿色出口。') {
  const map = levels[levelIndex].map;
  const row = map.findIndex(line => line.includes('S'));
  position = [map[row].indexOf('S'), row];
  turn = 0;
  armed = false;
  finished = false;
  status.textContent = message;
  render();
}

function jump(direction) {
  if (finished) return;
  const [dx, dy] = directions.get(direction);
  const x = position[0] + dx;
  const y = position[1] + dy;
  const tile = levels[levelIndex].map[y]?.[x];
  if (!tile) return;

  turn += 1;
  const pressedPlate = tile === 'P' && !armed;
  if (pressedPlate) armed = true;
  if (hazard(tile, turn, armed) === 'spike') {
    reset('碰到尖刺了，回到本关起点。');
    return;
  }

  position = [x, y];
  if (tile === 'E') {
    if (levelIndex < levels.length - 1) {
      levelIndex += 1;
      reset('过关！进入下一关。');
      return;
    }
    finished = true;
    status.textContent = '三关全部通过！';
  } else {
    status.textContent = pressedPlate ? '踏板触发，菱形格已冒刺。' : '';
  }
  render();
}

document.addEventListener('keydown', event => {
  if (!directions.has(event.key) || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  if (!event.repeat) jump(event.key);
});
controls.forEach(button => {
  button.addEventListener('click', () => jump(button.dataset.direction));
});
restart.addEventListener('click', () => {
  if (finished) levelIndex = 0;
  reset();
});
reset();
