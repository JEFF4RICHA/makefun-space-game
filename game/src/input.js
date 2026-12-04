// Keyboard and mouse: arrows/WASD to fly, Space to scan, E to chart,
// click a world to plot a course to it, P pause, R restart, M mute.
export function createInput() {
  return {
    keys: new Set(),
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
    pressed: new Set(), // keys pressed since last read, for one-shot actions
  };
}

export function attachInput(input, canvas) {
  const down = (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (!input.keys.has(event.key)) input.pressed.add(event.key);
    input.keys.add(event.key);
  };
  const up = (event) => input.keys.delete(event.key);
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  });
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.clickX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouse.clickY = ((event.clientY - rect.top) / rect.height) * canvas.height;
    input.mouse.clicked = true;
  });
  window.addEventListener('blur', () => input.keys.clear());
}

export function keyDown(input, ...keys) {
  return keys.some((k) => input.keys.has(k));
}

/** True once for a key pressed since the last frame; consumes it. */
export function keyPressed(input, ...keys) {
  for (const k of keys) {
    if (input.pressed.has(k)) {
      input.pressed.delete(k);
      return true;
    }
  }
  return false;
}

/** True once for a mouse click since the last frame; consumes it. */
export function mouseClicked(input) {
  if (!input.mouse.clicked) return null;
  input.mouse.clicked = false;
  return { x: input.mouse.clickX, y: input.mouse.clickY };
}

/** Drop all one-shot presses (call at the end of each frame). */
export function endFrame(input) {
  input.pressed.clear();
}
