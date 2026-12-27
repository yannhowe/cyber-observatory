export function prefersReducedMotion() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function prefersCoarsePointer() {
  if (typeof window === "undefined") return true;
  return window.matchMedia("(pointer: coarse)").matches;
}

export function springStep(
  current: number,
  velocity: number,
  target: number,
  dt: number,
  stiffness = 170,
  damping = 22,
) {
  const force = -stiffness * (current - target) - damping * velocity;
  const nextVelocity = velocity + force * dt;
  const next = current + nextVelocity * dt;
  return { current: next, velocity: nextVelocity };
}

export function isSettled(current: number, velocity: number, target: number, epsilon = 0.08) {
  return Math.abs(current - target) < epsilon && Math.abs(velocity) < epsilon;
}
