import { describe, expect, it } from 'vitest';
import { readRewards, type OcrWord } from './curio-scan.cjs';
import { mergeScan, newWing, wingFeedback } from './wing-scan.cjs';

function row(text: string, center: number, y: number): OcrWord[] {
  const words = text.split(' ');
  let x = center - (text.length * 9 - 3) / 2;
  return words.map((word) => {
    const width = word.length * 9 - 3;
    const next = { text: word, x, y, width, height: 15 };
    x += width + 12;
    return next;
  });
}

function tooltip(x: number, y: number, title: string, base: string): OcrWord[] {
  return [
    ...row('CURIO DISPLAY', x, y),
    ...row(title, x, y + 42),
    ...row(base, x, y + 67),
  ];
}

describe('scan feedback', () => {
  it('counts each detected display and groups matching reward types', () => {
    const words = [
      ...tooltip(260, 100, 'TEMPERING ORB', 'STACK SIZE 1120'),
      ...tooltip(600, 100, 'TEMPERING ORB', 'STACK SIZE 1120'),
      ...tooltip(850, 300, 'REPLICA HEARTBREAKER', 'ROYAL SKEAN'),
    ];
    const scan = readRewards({ width: 1100, height: 600, words });
    const result = mergeScan(newWing(), scan.rewards);
    expect(wingFeedback(result.wing, scan.rewards, result.added, scan.incomplete)).toMatchObject({
      title: '3 neue Items erfasst',
      messages: ['2 × Currency', '1 × Unique'],
      progress: { value: 3, max: 5, completed: false },
      warning: false,
    });
  });

  it('keeps recognized items while flagging a clipped reward for retry', () => {
    const words = [
      ...tooltip(260, 100, 'CHIMERIC GLIMMER', "THIEF'S TRINKET"),
      ...row('CONTRABAND', 580, 80),
      ...row('CRUS', 1085, 245),
    ];
    const scan = readRewards({ width: 1100, height: 600, words });
    const result = mergeScan(newWing(), scan.rewards);
    expect(wingFeedback(result.wing, scan.rewards, result.added, scan.incomplete)).toMatchObject({
      title: 'Ein neues Item erfasst',
      messages: ['1 × Trinket'],
      hint: 'Verdeckte Titel freilegen und erneut scannen.',
      warning: false,
    });
  });

  it('counts an identical reward twice only after seeing both displays at once', () => {
    const orb = { title: 'TAILORING ORB', base: '', type: 'Currency' } as const;
    const charge = { title: "REPLICA AMBU'S CHARGE", base: 'CRUSADER CHAINMAIL', type: 'Unique' } as const;
    const first = mergeScan(newWing(), [orb, charge]);
    const repeated = mergeScan(first.wing, [orb, { ...charge, title: "REPLICA AMW'S CHARGE" }]);
    expect(repeated.added).toBe(0);
    const pair = mergeScan(repeated.wing, [orb, orb, charge, charge]);
    expect(pair.added).toBe(2);
    expect(pair.wing.rewards).toHaveLength(4);
    const last = mergeScan(pair.wing, [{ title: 'RIFT HUNGER', base: 'VAAL AXE', type: 'Ausrüstung' }]);
    expect(last.wing.completed).toBe(true);
    expect(wingFeedback(last.wing, last.wing.rewards, last.added, true)).toMatchObject({
      title: 'Wing abgeschlossen', progress: { value: 5, max: 5, completed: true }, warning: false,
    });
    expect(mergeScan(last.wing, [orb]).wing).toBe(last.wing);
  });

  it('keeps similar rare names distinct and rejects an overfull scan', () => {
    const first = mergeScan(newWing(), [
      { title: 'RIFT HUNGER', base: 'VAAL AXE', type: 'Ausrüstung' },
      { title: 'RIFT HUNTERS', base: 'VAAL AXE', type: 'Ausrüstung' },
    ]);
    expect(first.wing.rewards).toHaveLength(2);
    const overflow = mergeScan(first.wing, Array.from({ length: 4 }, () =>
      ({ title: 'TAILORING ORB', base: '', type: 'Currency' })));
    expect(overflow).toEqual({ wing: first.wing, added: 0, overflow: true });
  });

  it('reads numeric rolls within one tooltip and stops before flavour or nearby HUD text', () => {
    const words = [
      ...tooltip(260, 100, 'REPLICA HEARTBREAKER', 'ROYAL SKEAN'),
      ...row('REQUIRES LEVEL 50', 260, 237),
      ...row('69% INCREASED SPELL DAMAGE', 260, 270),
      ...row('20% INCREASED IMPALE EFFECT', 260, 292),
      ...row('REWARD ROOMS HAVE 30% MORE MONSTERS', 800, 292),
      ...row('"THERE IS SOMETHING', 260, 328),
      ...row('CONTRABAND', 260, 365),
    ];
    const scan = readRewards({ width: 1100, height: 600, words });
    expect(scan.rewards[0].mods).toEqual(['69% INCREASED SPELL DAMAGE', '20% INCREASED IMPALE EFFECT']);
    const { wing } = mergeScan(newWing(), scan.rewards);
    const verified = { ...wing, rewards: [{ ...wing.rewards[0], modsReviewed: true }] };
    const rescan = [{ ...scan.rewards[0], mods: ['96% INCREASED SPELL DAMAGE', '20% INCREASED IMPALE EFFECT'] }];
    expect(mergeScan(verified, rescan).wing.rewards).toEqual(verified.rewards);
  });
});
