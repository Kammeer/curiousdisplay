import { randomUUID } from 'node:crypto';
import type { ScannedReward, WingProgress } from './hotkey.cjs';
import type { StartupStatus } from './startup-status.cjs';
import { textDistance } from './text-distance.cjs';

export const newWing = (): WingProgress => ({ id: randomUUID(), rewards: [], target: 5, completed: false });

const canonical = (text: string) => text.replace(/[^\p{L}\p{N}]/gu, '');

function sameReward(a: ScannedReward, b: ScannedReward, exact: boolean): boolean {
  if ((a.type === 'Currency') !== (b.type === 'Currency')) return false;
  const left = canonical(a.title);
  const right = canonical(b.title);
  const base = canonical(a.base);
  if (left === right && (base === canonical(b.base) || !base || !b.base)) return true;
  return !exact && base !== '' && base === canonical(b.base) && a.type === 'Unique' && b.type === 'Unique'
    && a.title.startsWith('REPLICA ') && b.title.startsWith('REPLICA ')
    && Math.min(left.length, right.length) >= 10 && textDistance(left, right) <= 2;
}

export function mergeScan(wing: WingProgress, rewards: readonly ScannedReward[]) {
  if (wing.completed) return { wing, added: 0, overflow: false };
  // Match exact identities first so a near match cannot consume an exact one.
  const slots = new Set(wing.rewards.map((_, index) => index));
  const updated = [...wing.rewards];
  function rememberMods(index: number, reward: ScannedReward): void {
    const previous = updated[index];
    if (previous.modsReviewed || !reward.mods?.length || reward.mods.length < (previous.mods?.length ?? 0)) return;
    if (wing.rewards.filter((item) => sameReward(item, reward, false)).length !== 1
      || rewards.filter((item) => sameReward(item, reward, false)).length !== 1) return;
    const checked = (item: ScannedReward) => item.modMatches?.filter((match) => match?.status === 'matched').length ?? 0;
    if (checked(previous) > checked(reward)) return;
    updated[index] = { ...previous, mods: reward.mods, modMatches: reward.modMatches };
  }
  const unmatched = rewards.filter((reward) => {
    const index = wing.rewards.findIndex((previous, i) => slots.has(i) && sameReward(previous, reward, true));
    if (index < 0) return true;
    slots.delete(index);
    rememberMods(index, reward);
    return false;
  });
  const additions = unmatched.filter((reward) => {
    const index = wing.rewards.findIndex((previous, i) => slots.has(i) && sameReward(previous, reward, false));
    if (index < 0) return true;
    slots.delete(index);
    rememberMods(index, reward);
    return false;
  });
  const next = [...updated, ...additions];
  if (next.length > wing.target) return { wing, added: 0, overflow: true };
  return {
    wing: { ...wing, rewards: next, completed: next.length === wing.target },
    added: additions.length,
    overflow: false,
  };
}

export function wingFeedback(wing: WingProgress, rewards: readonly ScannedReward[], added: number,
  incomplete: boolean, overflow = false): StartupStatus {
  const counts = new Map<string, number>();
  for (const reward of rewards) counts.set(reward.type, (counts.get(reward.type) ?? 0) + 1);
  const messages = [...counts].map(([type, count]) => `${count} × ${type}`);
  const hint = wing.completed ? undefined : overflow
    ? 'Mehr Rewards als erwartet. Prüfe, ob du bereits im nächsten Wing bist.'
    : incomplete
      ? 'Verdeckte Titel freilegen und erneut scannen.'
      : rewards.length === 0
        ? 'Titel freilegen und erneut scannen.'
        : added === 0 && rewards.some((reward) => reward.type === 'Currency' || reward.type === 'Unique')
          ? 'Gleichnamige Rewards möglichst gemeinsam scannen.'
          : undefined;
  return {
    title: wing.completed ? 'Wing abgeschlossen' : added === 1 ? 'Ein neues Item erfasst'
      : added > 1 ? `${added} neue Items erfasst` : rewards.length ? 'Keine neuen Items' : 'Kein Item erfasst',
    messages,
    hint,
    progress: { value: wing.rewards.length, max: wing.target, completed: wing.completed },
    warning: rewards.length === 0 && !wing.completed,
  };
}
