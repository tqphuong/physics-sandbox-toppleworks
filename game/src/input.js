// input.js — pointer and keyboard state, translated into canvas coordinates.
// The game loop polls this once per frame; clicks are edge-triggered, so the
// loop reads them and clears them.

export function createInput(canvas) {
  const input = {
    x: 0, y: 0,           // pointer position in canvas pixels
    down: false,          // pointer currently held
    clicked: false,       // a fresh press this frame (consumed by the loop)
    clickedX: 0, clickedY: 0,
    released: false,      // a fresh release this frame
    keys: new Set(),      // currently held key codes
    pressed: new Set(),   // codes pressed since the last poll (edge)
  };

  function toCanvas(e) {
    const rect = canvas.getBoundingClientRect();
    const sx = canvas.width / rect.width;
    const sy = canvas.height / rect.height;
    return { x: (e.clientX - rect.left) * sx, y: (e.clientY - rect.top) * sy };
  }

  canvas.addEventListener('pointermove', (e) => {
    const p = toCanvas(e);
    input.x = p.x; input.y = p.y;
  });
  canvas.addEventListener('pointerdown', (e) => {
    const p = toCanvas(e);
    input.x = p.x; input.y = p.y;
    input.down = true;
    input.clicked = true;
    input.clickedX = p.x; input.clickedY = p.y;
    canvas.setPointerCapture?.(e.pointerId);
  });
  const release = () => {
    if (input.down) input.released = true;
    input.down = false;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', release);

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => { input.keys.clear(); input.down = false; });

  // The loop calls this after handling the frame's input.
  input.endFrame = () => {
    input.clicked = false;
    input.released = false;
    input.pressed.clear();
  };
  return input;
}
