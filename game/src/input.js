// Keyboard and mouse input: P1/P2 key maps, edge detection (just-pressed),
// and clickable menu buttons hit-tested against the canvas.

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_MODE = 'mode';

const P1_KEYS = {
  left: ['KeyA'],
  right: ['KeyD'],
  jump: ['KeyW'],
  block: ['KeyS'],
  jab: ['KeyF'],
  kick: ['KeyG'],
  special: ['KeyH'],
};

const P2_KEYS = {
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  jump: ['ArrowUp'],
  block: ['ArrowDown'],
  jab: ['KeyK'],
  kick: ['KeyL'],
  special: ['Semicolon', 'Period'],
};

export function createInput(canvas) {
  const down = new Set();
  const pressed = new Set();
  let click = null;
  let clickConsumed = false;

  function onKeyDown(event) {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(event.code);
    down.add(event.code);
  }
  function onKeyUp(event) {
    down.delete(event.code);
  }
  function onMouseDown(event) {
    const rect = canvas.getBoundingClientRect();
    click = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
    clickConsumed = false;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);

  function held(keys) {
    return keys.some((code) => down.has(code));
  }
  function justPressed(keys) {
    return keys.some((code) => pressed.has(code));
  }

  return {
    player(playerIndex) {
      const map = playerIndex === 0 ? P1_KEYS : P2_KEYS;
      return {
        left: held(map.left),
        right: held(map.right),
        jump: justPressed(map.jump),
        block: held(map.block),
        jab: justPressed(map.jab),
        kick: justPressed(map.kick),
        special: justPressed(map.special),
      };
    },
    confirmPressed() {
      return justPressed(['Enter', 'Space', 'NumpadEnter']);
    },
    keyJustPressed(code) {
      return pressed.has(code);
    },
    pausePressed() {
      return justPressed(['KeyP', 'Escape']);
    },
    modePressed() {
      return justPressed(['KeyM']);
    },
    /** Returns the latest click (logical canvas coords) once, then clears it. */
    takeClick() {
      if (click === null || clickConsumed) return null;
      clickConsumed = true;
      const point = click;
      click = null;
      return point;
    },
    endFrame() {
      pressed.clear();
    },
  };
}
