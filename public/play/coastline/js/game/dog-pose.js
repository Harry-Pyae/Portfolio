// Rise above the sill before moving sideways; return inside before lowering.
export function windowPose(amount) {
  const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  return { lift: smooth(amount / .45), lean: smooth((amount - .45) / .55) };
}

// Leaning out is the whole dog: it shuffles across the lap to the window and
// tips its shoulders out (roll about z) until its head is past the glass.
// The neck stays seated on the body: the fill rides with the head, so any
// neck reach opened a gap between head and body.
export const LEAN = { shift: .43, roll: .45, neck: 0, fill: 0 };

export function poseDog(dog, neck, fill, dogOrigin, neckOrigin, amount) {
  const pose = windowPose(amount);
  dog.position.copy(dogOrigin);
  dog.position.x -= (pose.lift * .6 + pose.lean * .4) * LEAN.shift;   // toward the window as it rises, not up past a face
  dog.position.y += pose.lift * .35;
  dog.rotation.z = pose.lean * LEAN.roll;
  neck.position.set(neckOrigin.x - pose.lean * LEAN.neck,
    neckOrigin.y + pose.lean * .07, neckOrigin.z + pose.lean * .06);
  if (fill) fill.scale.x = 1 + pose.lean * LEAN.fill;
  return pose;
}
