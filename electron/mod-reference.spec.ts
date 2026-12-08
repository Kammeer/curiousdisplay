import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ScannedReward } from './hotkey.cjs';
import { loadModReference, referenceReward } from './mod-reference.cjs';

const reference = loadModReference(resolve('data/curio-mods.en.json'));
const abyssus = { title: 'REPLICA ABYSSUS', base: 'EZOMYTE BURGONET', type: 'Unique' } as const;

describe('Curio mod reference', () => {
  it('corrects a small OCR text error while keeping the observed roll and source', () => {
    const raw = '47% INCREASED ELEMENTAL DAMACE TAKEN';
    const reward = referenceReward({ ...abyssus, mods: [raw] }, reference);
    expect(reward.mods).toEqual([raw]);
    expect(reward.modMatches).toEqual([expect.objectContaining({
      status: 'matched', text: '47% increased Elemental Damage taken', itemId: 'replica-abyssus',
      modId: 'elemental-damage-taken', rolls: [47], ranges: [[40, 50]], source: 'https://poedb.tw/us/Replica_Abyssus',
    })]);
  });

  it('retains and flags out-of-range digits instead of guessing the actual roll', () => {
    const raw = '57% INCREASED ELEMENTAL DAMAGE TAKEN';
    const reward = referenceReward({ ...abyssus, mods: [raw] }, reference);
    expect(reward.mods).toEqual([raw]);
    expect(reward.modMatches).toEqual([expect.objectContaining({ status: 'out-of-range', rolls: [57], ranges: [[40, 50]] })]);
  });

  it('keeps individual values for a multi-value mod and leaves a repeated reading unresolved', () => {
    const reward = referenceReward({ ...abyssus, mods: [
      'Adds 40 to 75 Fire Damage to Attacks',
      '47% increased Elemental Damage taken',
      '48% increased Elemental Damage taken',
    ] }, reference);
    expect(reward.modMatches).toEqual([expect.objectContaining({ status: 'matched', rolls: [40, 75] }), null, null]);
  });

  it('does not apply the reference to a different variant or replace a missing unit', () => {
    const other: ScannedReward = { ...abyssus, title: 'ABYSSUS', mods: ['47% increased Physical Damage taken'] };
    expect(referenceReward(other, reference)).toBe(other);
    const missingUnit = { ...abyssus, mods: ['47 increased Elemental Damage taken'] };
    expect(referenceReward(missingUnit, reference)).toBe(missingUnit);
  });
});
