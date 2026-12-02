// Keyboard input: arrows/WASD thrust and steer, B burst, O orbit lock,
// G drop well, R instant restart. Every key answers in the same frame.
// The well is on G (for gravity) so W stays free as WASD thrust-up.

export function createInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    burst: false,
    orbit: false,
    well: false,
    restart: false,
  };
}

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  KeyB: 'burst',
  KeyO: 'orbit',
  KeyG: 'well',
  KeyR: 'restart',
};

export function bindInput(input, target) {
  const down = (event) => {
    const field = KEYMAP[event.code];
    if (!field) return;
    input[field] = true;
    if (event.code.startsWith('Arrow')) event.preventDefault();
  };
  const up = (event) => {
    const field = KEYMAP[event.code];
    if (!field) return;
    input[field] = false;
  };
  target.addEventListener('keydown', down);
  target.addEventListener('keyup', up);
  return () => {
    target.removeEventListener('keydown', down);
    target.removeEventListener('keyup', up);
  };
}

// One-frame edge triggers: burst, orbit lock, well, restart fire once per
// press, not once per held frame.
export function edgeTriggers(input) {
  const fired = {
    burst: input.burst,
    orbit: input.orbit,
    well: input.well,
    restart: input.restart,
  };
  input.burst = false;
  input.orbit = false;
  input.well = false;
  input.restart = false;
  return fired;
}
