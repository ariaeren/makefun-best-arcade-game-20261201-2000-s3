// Reads the player's keys and mouse and turns them into one order per frame: a steer vector, and the
// two actions that fire on an edge (a flip, a purge) rather than while held. The simulation only ever
// sees this object, which is what lets an autopilot drive it in the photographed scenes.

const STEER_KEYS = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
};

/** Attaches to a target (the window by default) and returns the input reader. */
export function attachInput(target = window) {
  const down = new Set();
  const order = { steer: { x: 0, y: 0 }, flip: false, pulse: false, start: false, pause: false, restart: false, mute: false };
  let heldX = 0;
  let heldY = 0;
  const pointer = { x: 0, y: 0 };

  target.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    down.add(event.code);
    if (event.code === 'Space') order.flip = true;
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') order.pulse = true;
    if (event.code === 'Enter' || event.code === 'NumpadEnter') order.start = true;
    if (event.code === 'KeyP') order.pause = true;
    if (event.code === 'KeyR') order.restart = true;
    if (event.code === 'KeyM') order.mute = true;
    if (event.code in STEER_KEYS || event.code === 'Space') event.preventDefault();
    collect();
  });

  target.addEventListener('keyup', (event) => {
    down.delete(event.code);
    collect();
  });

  target.addEventListener('blur', () => {
    down.clear();
    heldX = 0;
    heldY = 0;
  });

  target.addEventListener('mousedown', (event) => {
    if (event.button === 0) order.flip = true;
    if (event.button === 2) order.pulse = true;
    event.preventDefault();
  });
  target.addEventListener('contextmenu', (event) => event.preventDefault());
  target.addEventListener('mousemove', (event) => {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
  });

  /** Rebuilds the held steer vector from the keys down right now. */
  function collect() {
    let x = 0;
    let y = 0;
    for (const code of down) {
      const pair = STEER_KEYS[code];
      if (!pair) continue;
      x += pair[0];
      y += pair[1];
    }
    heldX = Math.max(-1, Math.min(1, x));
    heldY = Math.max(-1, Math.min(1, y));
  }

  return {
    pointer,
    /** The frame's order: steer is held, the rest are edges cleared here. */
    take() {
      order.steer.x = heldX;
      order.steer.y = heldY;
      const snapshot = { steer: { x: heldX, y: heldY }, flip: order.flip, pulse: order.pulse, start: order.start, pause: order.pause, restart: order.restart, mute: order.mute };
      order.flip = false;
      order.pulse = false;
      order.start = false;
      order.pause = false;
      order.restart = false;
      order.mute = false;
      return snapshot;
    },
  };
}

/** An order that does nothing: the idle frame of a paused field. */
export function idleOrder() {
  return { steer: { x: 0, y: 0 }, flip: false, pulse: false, start: false, pause: false, restart: false, mute: false };
}
