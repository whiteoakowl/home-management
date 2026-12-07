/**
 * Who gets the credit when someone checks a chore off: the person it's
 * assigned to, even if a parent taps it on their own phone (a child's phone is
 * dead, or the kids are using a parent's login). Anything nobody was assigned
 * to is credited to whoever did it. `checkedOffBy` records the tapper when
 * that's someone else, so it can show "checked off by Mom".
 */
export function creditFor(team: string[], tapper: string) {
  const credited = !team.length || team.includes(tapper) ? tapper : team[0]!;
  return { credited, checkedOffBy: credited === tapper ? null : tapper };
}
