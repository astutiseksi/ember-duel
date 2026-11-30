// EMBER DUEL — keyboard input. One Keyboard instance tracks every key; each
// player gets a mapping onto it. `held` answers "is it down right now" and
// `pressed` answers "did it go down since the last logic tick" (edge trigger,
// consumed by the game loop once per tick so menus do not double-fire).

export const P1_KEYS = {
  left: 'KeyA',
  right: 'KeyD',
  up: 'KeyW',
  down: 'KeyS',
  light: 'KeyF',
  heavy: 'KeyG',
};

export const P2_KEYS = {
  left: 'ArrowLeft',
  right: 'ArrowRight',
  up: 'ArrowUp',
  down: 'ArrowDown',
  light: 'Comma',
  heavy: 'Period',
};

export class Keyboard {
  constructor(target) {
    this.down = new Set();
    this.edges = new Set();
    target.addEventListener('keydown', (ev) => {
      if (ev.repeat) return;
      this.down.add(ev.code);
      this.edges.add(ev.code);
      // Keep the page from scrolling on the arrow keys / space while playing.
      if (ev.code.startsWith('Arrow') || ev.code === 'Space') ev.preventDefault();
    });
    target.addEventListener('keyup', (ev) => {
      this.down.delete(ev.code);
    });
    target.addEventListener('blur', () => {
      this.down.clear();
    });
  }

  held(code) {
    return this.down.has(code);
  }

  pressed(code) {
    return this.edges.has(code);
  }

  /** Read one player's controls as a plain intent object for this tick. */
  intent(map) {
    return {
      left: this.held(map.left),
      right: this.held(map.right),
      up: this.pressed(map.up),
      down: this.held(map.down),
      light: this.pressed(map.light),
      heavy: this.pressed(map.heavy),
    };
  }

  /** Call once at the end of each logic tick to clear the edge triggers. */
  endTick() {
    this.edges.clear();
  }
}
