import { readFileSync } from 'node:fs';
import type { ModReferenceMatch, ScannedReward } from './hotkey.cjs';
import { textDistance } from './text-distance.cjs';

type Range = readonly [number, number];
interface ReferenceMod { id: string; template: string; ranges: Range[] }
interface ReferenceItem { id: string; title: string; base: string; source: string; mods: ReferenceMod[] }
interface ModReference { version: 1; revision: string; items: ReferenceItem[] }

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const normalized = (text: string) => text.toUpperCase().replaceAll('’', "'").trim().replace(/\s+/g, ' ');
const rollPattern = /\d+(?:[.,]\d+)?/g;
const placeholder = /\{(\d+)\}/g;
const isRange = (value: unknown): value is Range => Array.isArray(value) && value.length === 2
  && value.every((number) => Number.isSafeInteger(number)) && value[0] <= value[1];

function isMod(value: unknown): value is ReferenceMod {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.template !== 'string'
    || !value.template || !Array.isArray(value.ranges) || !value.ranges.every(isRange)) return false;
  const slots = [...value.template.matchAll(placeholder)];
  return slots.length === value.ranges.length && slots.every((match, index) => Number(match[1]) === index);
}

function isItem(value: unknown): value is ReferenceItem {
  return isRecord(value) && typeof value.id === 'string' && typeof value.title === 'string' && typeof value.base === 'string'
    && typeof value.source === 'string' && /^https:\/\//.test(value.source) && Array.isArray(value.mods)
    && value.mods.length > 0 && value.mods.every(isMod) && new Set(value.mods.map((mod) => mod.id)).size === value.mods.length;
}

export function loadModReference(path: string): ModReference {
  const data: unknown = JSON.parse(readFileSync(path, 'utf8'));
  if (!isRecord(data) || data.version !== 1 || typeof data.revision !== 'string' || !Array.isArray(data.items)
    || !data.items.every(isItem) || new Set(data.items.map((item) => item.id)).size !== data.items.length) {
    throw new Error('Unrecognized mod reference.');
  }
  return { version: 1, revision: data.revision, items: data.items };
}

function matchLine(line: string, item: ReferenceItem, revision: string): ModReferenceMatch | null {
  const rolls = [...line.matchAll(rollPattern)].map(([text]) => Number(text.replace(',', '.')));
  const shape = normalized(line.replace(rollPattern, '#')).replaceAll(' ', '');
  const symbols = (text: string) => text.replace(/[^#+%−-]/g, '');
  const candidates = item.mods.flatMap((mod) => {
    const target = normalized(mod.template.replace(placeholder, '#')).replaceAll(' ', '');
    if (rolls.length !== mod.ranges.length || symbols(shape) !== symbols(target)
      || Math.abs(target.length - shape.length) > 2) return [];
    const distance = textDistance(shape, target);
    return distance <= (target.length >= 26 ? 2 : 1) ? [{ mod, distance }] : [];
  }).sort((a, b) => a.distance - b.distance);
  const best = candidates[0];
  if (!best || (candidates[1] && candidates[1].distance - best.distance < 2)) return null;
  const { mod } = best;
  const valid = rolls.every((value, index) => Number.isSafeInteger(value)
    && value >= mod.ranges[index][0] && value <= mod.ranges[index][1]);
  return {
    status: valid ? 'matched' : 'out-of-range',
    itemId: item.id,
    modId: mod.id,
    text: mod.template.replace(placeholder, (_, index: string) => String(rolls[Number(index)])),
    rolls,
    ranges: mod.ranges,
    source: item.source,
    revision,
  };
}

export function referenceReward(reward: ScannedReward, reference: ModReference | undefined): ScannedReward {
  if (!reference || reward.type !== 'Unique' || !reward.mods?.length) return reward;
  const candidates = reference.items.filter((item) => normalized(item.title) === normalized(reward.title)
    && normalized(item.base) === normalized(reward.base));
  if (candidates.length !== 1) return reward;
  const matches = reward.mods.map((line) => matchLine(line, candidates[0], reference.revision));
  // Overlapping text can read the same modifier twice. Leave both readings for review.
  const ids = matches.map((entry) => entry?.modId);
  const unique = matches.map((entry) => entry && ids.indexOf(entry.modId) === ids.lastIndexOf(entry.modId) ? entry : null);
  return unique.some(Boolean) ? { ...reward, modMatches: unique } : reward;
}
