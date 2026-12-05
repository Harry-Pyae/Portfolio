// Rise above the sill before moving sideways; return inside before lowering.
export function windowPose(amount) {
  const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  return { lift: smooth(amount / .45), lean: smooth((amount - .45) / .55) };
}

// Leaning out is the whole dog: it shuffles across the lap to the window and
// tips its shoulders out (roll about z), so only a short neck reach puts its
// head just past the glass. The neck fill stretches at most 1.5x.
export const LEAN = { shift: .33, roll: .38, neck: .18, fill: .5 };

export function poseDog(dog, neck, fill, dogOrigin, neckOrigin, amount) {
  const pose = windowPose(amount);
  dog.position.copy(dogOrigin);
  dog.position.x -= pose.lean * LEAN.shift;
  dog.position.y += pose.lift * .35;
  dog.rotation.z = pose.lean * LEAN.roll;
  neck.position.set(neckOrigin.x - pose.lean * LEAN.neck,
    neckOrigin.y + pose.lean * .07, neckOrigin.z + pose.lean * .06);
  if (fill) fill.scale.x = 1 + pose.lean * LEAN.fill;
  return pose;
}
