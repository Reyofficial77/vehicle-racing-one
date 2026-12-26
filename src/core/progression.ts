/** XP is cumulative. The next level requires level * 500 additional lifetime XP. */
export function levelFromTotalXp(totalXp: number): number {
  let remaining = Math.max(0, Math.floor(totalXp));
  let level = 1;
  while (level < 100) {
    const requirement = level * 500;
    if (remaining < requirement) break;
    remaining -= requirement;
    level += 1;
  }
  return level;
}
