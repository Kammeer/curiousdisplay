import { randomUUID } from 'node:crypto';
import { readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import type { ModReferenceMatch, ModReview, SavedWing, ScannedReward } from './hotkey.cjs';

const rewardTypes = new Set(['Currency', 'Unique', 'Trinket', 'Experimentelle Basis', 'Verzauberte Ausrüstung', 'Ausrüstung', 'Sonstige']);
const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const isMods = (value: unknown): value is string[] => Array.isArray(value) && value.length <= 30
  && value.every((line) => typeof line === 'string' && line.length > 0 && line.length <= 280);

function isReferenceMatch(value: unknown): value is ModReferenceMatch {
  return isRecord(value) && (value.status === 'matched' || value.status === 'out-of-range')
    && typeof value.itemId === 'string' && typeof value.modId === 'string' && typeof value.text === 'string'
    && typeof value.source === 'string' && typeof value.revision === 'string'
    && Array.isArray(value.rolls) && value.rolls.every(Number.isFinite)
    && Array.isArray(value.ranges) && value.ranges.length === value.rolls.length
    && value.ranges.every((range) => Array.isArray(range) && range.length === 2 && range.every(Number.isFinite));
}

function isReward(value: unknown): value is ScannedReward {
  return isRecord(value) && typeof value.title === 'string' && value.title.length > 0
    && typeof value.base === 'string' && typeof value.type === 'string' && rewardTypes.has(value.type)
    && (value.mods === undefined || isMods(value.mods))
    && (value.modMatches === undefined || (Array.isArray(value.modMatches) && Array.isArray(value.mods)
      && value.modMatches.length === value.mods.length && value.modMatches.every((match) => match === null || isReferenceMatch(match))))
    && (value.modsReviewed === undefined || typeof value.modsReviewed === 'boolean');
}

function isSavedWing(value: unknown): value is SavedWing {
  return isRecord(value) && typeof value.id === 'string' && value.completed === true
    && typeof value.completedAt === 'string' && Number.isFinite(Date.parse(value.completedAt))
    && typeof value.target === 'number' && Number.isSafeInteger(value.target) && value.target >= 1
    && Array.isArray(value.rewards) && value.rewards.length > 0 && value.rewards.length <= value.target && value.rewards.every(isReward);
}

export function readWingHistory(path: string): SavedWing[] {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
  const file: unknown = JSON.parse(text);
  if (!isRecord(file) || file.version !== 1 || !Array.isArray(file.wings) || !file.wings.every(isSavedWing)) {
    throw new Error('Unrecognized wing history file.');
  }
  return file.wings;
}

export function saveWing(path: string, wing: SavedWing): void {
  const previous = readWingHistory(path);
  const index = previous.findIndex((entry) => entry.id === wing.id);
  if (index < 0) previous.unshift(wing);
  else previous[index] = wing;
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporary, JSON.stringify({ version: 1, wings: previous }, null, 2) + '\n', { flag: 'wx' });
    renameSync(temporary, path);
  } finally {
    try { unlinkSync(temporary); } catch { /* The renamed file no longer uses the temporary name. */ }
  }
}

export function parseModReview(value: unknown): ModReview {
  if (!isRecord(value) || typeof value.wingId !== 'string' || value.wingId.length > 80
    || typeof value.index !== 'number' || !Number.isSafeInteger(value.index) || value.index < 0
    || typeof value.reviewed !== 'boolean' || !isMods(value.mods) || !value.mods.length) {
    throw new Error('Invalid mod review.');
  }
  return { wingId: value.wingId, index: value.index, reviewed: value.reviewed, mods: value.mods };
}

export function reviewReward(rewards: readonly ScannedReward[], review: ModReview): ScannedReward[] {
  const reward = rewards[review.index];
  if (!reward?.mods?.length || reward.mods.length !== review.mods.length
    || !reward.mods.every((line, index) => line === review.mods[index])) {
    throw new Error('These mods changed before the review was saved.');
  }
  return rewards.map((item, index) => index === review.index ? { ...item, modsReviewed: review.reviewed } : item);
}
