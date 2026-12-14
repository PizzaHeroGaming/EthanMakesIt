// Chef skill tree: points come from Chef Level (+ Masterclass prestige), ranks live in G.skills.

import { gs } from './state.svelte.js';
import { SKILLS } from './data.js';
import { getPrestigeTier } from './prestige.js';

export function skillPointsTotal() {
  const t = getPrestigeTier('pu_skill');
  return Math.max(0, gs.G.level - 1) + (t >= 0 ? 2 * (t + 1) : 0);
}

export function skillPointsSpent() {
  return Object.values(gs.G.skills || {}).reduce((a, b) => a + b, 0);
}

export function skillPointsFree() {
  return skillPointsTotal() - skillPointsSpent();
}

export function skillRank(id) {
  return (gs.G.skills && gs.G.skills[id]) || 0;
}

// Points spent in a branch, used for the "requires N points in this branch" gates.
export function branchSpent(branch) {
  return SKILLS.filter((s) => s.branch === branch).reduce((a, s) => a + skillRank(s.id), 0);
}

export function canLearn(s) {
  return skillRank(s.id) < s.max && skillPointsFree() > 0 && branchSpent(s.branch) >= s.req;
}

export function learnSkill(id, reapply) {
  const s = SKILLS.find((x) => x.id === id);
  if (!s || !canLearn(s)) return false;
  gs.G.skills = { ...gs.G.skills, [id]: skillRank(id) + 1 };
  if (reapply) reapply();
  return true;
}

export function respecSkills(reapply) {
  gs.G.skills = {};
  if (reapply) reapply();
}

export function applySkills(G) {
  for (const s of SKILLS) {
    const r = (G.skills && G.skills[s.id]) || 0;
    if (r > 0) s.apply(G, r);
  }
}
