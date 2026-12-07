// Keyboard and mouse state for the human player. The rest of the game
// reads a simple snapshot: a movement vector, sprint/pass/shoot edges,
// and the pointer position for aimed passes and shots.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.down = new Set();
    this.pressedEdges = new Set();
    this.pointer = { x: 0, y: 0, inside: false };
    this.mouseDownEdge = false;
    this.rightDownEdge = false;
    this.anyKeyEdge = false;

    window.addEventListener('keydown', (event) => {
      if (!event.repeat) {
        if (!this.down.has(event.code)) this.pressedEdges.add(event.code);
        this.anyKeyEdge = true;
      }
      this.down.add(event.code);
      if (event.code.startsWith('Arrow') || event.code === 'Space') {
        event.preventDefault();
      }
    });
    window.addEventListener('keyup', (event) => {
      this.down.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.down.clear();
    });

    canvas.addEventListener('mousemove', (event) => {
      const point = this.toGamePoint(event);
      this.pointer.x = point.x;
      this.pointer.y = point.y;
      this.pointer.inside = true;
    });
    canvas.addEventListener('mouseleave', () => {
      this.pointer.inside = false;
    });
    canvas.addEventListener('mousedown', (event) => {
      const point = this.toGamePoint(event);
      this.pointer.x = point.x;
      this.pointer.y = point.y;
      if (event.button === 0) this.mouseDownEdge = true;
      if (event.button === 2) this.rightDownEdge = true;
      this.anyKeyEdge = true;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  // Convert a mouse event into the game's fixed 1280x800 coordinate
  // space, whatever size the canvas is displayed at.
  toGamePoint(event) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  moveVector() {
    let x = 0;
    let y = 0;
    if (this.down.has('KeyA') || this.down.has('ArrowLeft')) x -= 1;
    if (this.down.has('KeyD') || this.down.has('ArrowRight')) x += 1;
    if (this.down.has('KeyW') || this.down.has('ArrowUp')) y -= 1;
    if (this.down.has('KeyS') || this.down.has('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = Math.SQRT1_2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  sprintHeld() {
    return this.down.has('ShiftLeft') || this.down.has('ShiftRight');
  }

  pressed(code) {
    return this.pressedEdges.has(code);
  }

  pressedAny(codes) {
    return codes.some((code) => this.pressedEdges.has(code));
  }

  // Called once per frame after the game has consumed the snapshot, so
  // "pressed" means "went down since the previous frame".
  endFrame() {
    this.pressedEdges.clear();
    this.mouseDownEdge = false;
    this.rightDownEdge = false;
    this.anyKeyEdge = false;
  }
}
