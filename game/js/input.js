// Keyboard and mouse: thrust, brake, actions, and click-to-fly autopilot.
// Keys are read as a held set; the game polls them every frame.
export function makeInput(canvas, hooks) {
  const keys = new Set();
  const state = {
    left: false, right: false, up: false, down: false, brake: false,
    clickX: 0, clickY: 0, clicked: false,
  };

  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    Space: 'brake',
  };

  function refresh() {
    state.left = keys.has('left');
    state.right = keys.has('right');
    state.up = keys.has('up');
    state.down = keys.has('down');
    state.brake = keys.has('brake');
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') e.preventDefault();
    const mapped = KEYMAP[e.code];
    if (mapped) { keys.add(mapped); refresh(); return; }
    if (e.repeat) return;
    if (e.code === 'KeyE') hooks.onAction();
    if (e.code === 'KeyQ') hooks.onBearing();
    if (e.code === 'KeyP') hooks.onPause();
    if (e.code === 'KeyM') hooks.onMute();
    if (e.code === 'Enter') hooks.onConfirm();
  });
  window.addEventListener('keyup', (e) => {
    const mapped = KEYMAP[e.code];
    if (mapped) { keys.delete(mapped); refresh(); }
  });
  window.addEventListener('blur', () => { keys.clear(); refresh(); });

  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    state.clickX = (e.clientX - rect.left) * scaleX;
    state.clickY = (e.clientY - rect.top) * scaleY;
    state.clicked = true;
    hooks.onClick(state.clickX, state.clickY);
  });

  return state;
}
