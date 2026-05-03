export interface PhysicsState {
  x: number;
  y: number;
  vx: number;
  facing: 1 | -1;
  bounds: { left: number; right: number; bottom: number };
}

export function bounceOffEdges(state: PhysicsState, spriteHalfWidth: number): PhysicsState {
  let { x, vx, facing } = state;
  if (x - spriteHalfWidth <= state.bounds.left && vx < 0) {
    vx = Math.abs(vx);
    facing = 1;
  } else if (x + spriteHalfWidth >= state.bounds.right && vx > 0) {
    vx = -Math.abs(vx);
    facing = -1;
  }
  return { ...state, x, vx, facing };
}

export function step(state: PhysicsState, dtSeconds: number): PhysicsState {
  return { ...state, x: state.x + state.vx * dtSeconds };
}
