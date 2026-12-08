import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SavedWing } from './hotkey.cjs';
import { readWingHistory, reviewReward, saveWing } from './wing-history.cjs';

describe('local wing history', () => {
  let directory: string;
  let path: string;
  const mods = ['+72 TO MAXIMUM LIFE', '201% INCREASED ARMOUR AND ENERGY SHIELD'];
  const wing: SavedWing = {
    id: 'one-wing', completed: true, completedAt: '2026-12-08T11:00:00Z', target: 5,
    rewards: [{ title: "REPLICA AMBU'S CHARGE", base: 'CRUSADER CHAINMAIL', type: 'Unique', mods }],
  };

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'curiousdisplay-history-'));
    path = join(directory, 'wing-history.json');
  });
  afterEach(() => rmSync(directory, { recursive: true, force: true }));

  it('reloads a saved wing and replaces that entry when a mod review is confirmed', () => {
    expect(readWingHistory(path)).toEqual([]);
    saveWing(path, wing);
    const [saved] = readWingHistory(path);
    expect(saved).toEqual(wing);
    const rewards = reviewReward(saved.rewards, { wingId: saved.id, index: 0, reviewed: true, mods });
    saveWing(path, { ...saved, rewards });
    expect(readWingHistory(path)).toEqual([{ ...wing, rewards: [{ ...wing.rewards[0], modsReviewed: true }] }]);
  });

  it('rejects stale mod reviews and leaves unrecognized history unchanged', () => {
    expect(() => reviewReward(wing.rewards, { wingId: wing.id, index: 0, reviewed: true, mods: ['+27 TO MAXIMUM LIFE'] })).toThrow();
    const existing = '{"version":42,"wings":[]}';
    writeFileSync(path, existing);
    expect(() => saveWing(path, wing)).toThrow('Unrecognized wing history file.');
    expect(readFileSync(path, 'utf8')).toBe(existing);
  });
});
