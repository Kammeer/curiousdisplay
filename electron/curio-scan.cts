import { execFile } from 'node:child_process';
import { join } from 'node:path';
import type { RewardType, ScannedReward } from './hotkey.cjs';

export interface OcrWord {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface OcrLayout {
  width: number;
  height: number;
  words: OcrWord[];
}

export function recognizeFrame(frame: Buffer, script: string, signal: AbortSignal): Promise<OcrLayout> {
  const powershell = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32/WindowsPowerShell/v1.0/powershell.exe');
  return new Promise((resolve, reject) => {
    const child = execFile(powershell, [
      '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'RemoteSigned', '-File', script, '-FromStdin', '-Layout', '-Language', 'en-US',
    ], { signal, timeout: 10_000, maxBuffer: 2 * 1024 * 1024, windowsHide: true }, (error, stdout) => {
      if (error) {
        // Child-process errors can contain recognized screen text in stdout/stderr.
        reject(new Error('Windows OCR could not read the scan'));
        return;
      }
      try {
        resolve(JSON.parse(stdout) as OcrLayout);
      } catch {
        reject(new Error('Windows OCR returned an invalid layout'));
      }
    });
    child.stdin!.on('error', () => { /* The child callback reports early exit. */ });
    child.stdin!.end(frame);
  });
}

const midX = (word: OcrWord) => word.x + word.width / 2;
const midY = (word: OcrWord) => word.y + word.height / 2;
const normalized = (text: string) => text.toUpperCase().replaceAll('’', "'");

function findPlaques(words: OcrWord[]): OcrWord[] {
  const displays = words.filter((word) => normalized(word.text) === 'DISPLAY');
  return words.flatMap((word) => {
    if (normalized(word.text) !== 'CURIO') return [];
    const display = displays.find((candidate) =>
      Math.abs(midY(candidate) - midY(word)) <= Math.max(word.height, candidate.height) / 2
      && candidate.x >= word.x + word.width
      && candidate.x - word.x - word.width < word.width / 2);
    return display ? [{ ...word, width: display.x + display.width - word.x }] : [];
  });
}

function centeredText(words: OcrWord[], plaque: OcrWord, from: number, to: number): string {
  const x = midX(plaque);
  const candidates = words.filter((word) => {
    const distance = (midY(word) - midY(plaque)) / plaque.width;
    return distance >= from && distance <= to && Math.abs(midX(word) - x) <= plaque.width * 1.6;
  }).sort((a, b) => a.x - b.x);
  const groups: OcrWord[][] = [];
  for (const word of candidates) {
    const group = groups.at(-1);
    const last = group?.at(-1);
    if (group && last && word.x - last.x - last.width <= plaque.width * 0.19
      && Math.abs(midY(last) - midY(word)) <= Math.max(last.height, word.height) / 2) {
      group.push(word);
    } else {
      groups.push([word]);
    }
  }
  const centered = groups.find((group) => {
    const left = group[0].x;
    const last = group.at(-1)!;
    const right = last.x + last.width;
    return Math.abs((left + right) / 2 - x) <= plaque.width * 0.2;
  });
  return normalized(centered?.map((word) => word.text).join(' ') ?? '');
}

// Exact matches only. Other bases keep the generic equipment label.
const experimentalBases = new Set([
  'ACCUMULATOR WAND', 'ALTERNATING SCEPTRE', 'OSCILLATING SCEPTRE', 'PNEUMATIC DAGGER',
  'PSYCHOTIC AXE', 'SOLARINE BOW', 'SIMPLEX AMULET', 'ASTROLABE AMULET', 'COGWORK RING',
  'GEODESIC RING', 'MICRO-DISTILLERY BELT', 'MECHALARM BELT',
]);
const heistUniques = new Set(['EXPEDITION\'S END', 'FATED END', 'THE ADMIRAL', 'THE FULCRUM', 'THE HIDDEN BLADE', 'DOPPELGÄNGER GUISE']);

function rewardType(title: string, base: string, detail: string, body: string): RewardType | null {
  if (!/\p{L}{3}/u.test(title) || /^(?:REQUIRES|CONTRABAND|CURIO|STACK SIZE)\b/.test(title)) return null;
  if (/^(?:TEMPERING ORB|TAILORING ORB)$/.test(title) || /^STACK SIZE\b/.test(base)
    || /^STACK SIZE\b/.test(detail)) return 'Currency';
  if (/^THIEF'?S TRINKET$/.test(base)) return 'Trinket';
  if (/^REPLICA\s+\p{L}{3}/u.test(title) || heistUniques.has(title)) return /\p{L}{3}/u.test(base) ? 'Unique' : null;
  if (experimentalBases.has(title) || experimentalBases.has(base)) return 'Experimentelle Basis';
  if (/\bEXPLICIT .+ MODIFIER MAGNITUDES\b|\bTO MAXIMUM SOCKETS\b/.test(body)) return 'Verzauberte Ausrüstung';
  if (/\b(?:ARMOUR|EVASION|ENERGY SHIELD|DAMAGE|AXE|SWORD|DAGGER|BOW|CLAW|MACE|STAFF|WAND|SCEPTRE|QUIVER|SHIELD|RING|AMULET|BELT|BOOTS|GLOVES|HELMET)\b/.test(`${base} ${detail}`)) {
    return 'Ausrüstung';
  }
  return /\p{L}{3}/u.test(base) && /^REQUIRES\b/.test(detail) ? 'Sonstige' : null;
}

function modifierLines(words: OcrWord[], plaque: OcrWord, plaques: OcrWord[]): string[] {
  const center = midX(plaque);
  const left = center - plaque.width * 3.65;
  const right = center + plaque.width * 3.65;
  const start = midY(plaque) + plaque.width * 0.65;
  const end = midY(plaque) + plaque.width * 6;
  // The next display can overlap this column. Stop before its header.
  const next = plaques.reduce((limit, other) => midY(other) > start && Math.abs(midX(other) - center) < plaque.width
    ? Math.min(limit, midY(other)) : limit, end);
  const report = words.filter((word) => midX(word) >= left && midX(word) <= right
    && midY(word) >= start && midY(word) < next);
  const requirements = report.find((word) => normalized(word.text) === 'REQUIRES'
    && Math.abs(midX(word) - center) < plaque.width * 1.15);
  if (!requirements) return [];
  const footer = report.reduce((limit, word) => {
    if (midY(word) <= midY(requirements)) return limit;
    const centeredMarker = /^(?:CONTRABAND|CORRUPTED|MIRRORED|SPLIT)$/i.test(word.text)
      && Math.abs(midX(word) - center) < plaque.width / 2;
    const startsFlavourText = /^["“] *\p{L}/u.test(word.text) && midX(word) < center;
    return centeredMarker || startsFlavourText ? Math.min(limit, midY(word) - word.height * 0.65) : limit;
  }, Infinity);
  if (!Number.isFinite(footer)) return [];

  const rows: OcrWord[][] = [];
  for (const word of report.filter((word) => midY(word) > midY(requirements) + requirements.height * 0.7
    && midY(word) < footer).sort((a, b) => midY(a) - midY(b))) {
    const row = rows.at(-1);
    if (row && midY(word) - midY(row[0]) < Math.max(row[0].height, word.height) * 0.48) row.push(word);
    else rows.push([word]);
  }
  const lines: string[] = [];
  for (const row of rows) {
    const groups: OcrWord[][] = [];
    for (const word of row.sort((a, b) => a.x - b.x)) {
      const group = groups.at(-1);
      const last = group?.at(-1);
      if (group && last && word.x - last.x - last.width < plaque.width * 0.21) group.push(word);
      else groups.push([word]);
    }
    const group = groups.find((candidate) => {
      const last = candidate.at(-1)!;
      return Math.abs((candidate[0].x + last.x + last.width) / 2 - center) <= plaque.width * 0.38;
    });
    const line = group?.map((word) => word.text).join(' ').trim() ?? '';
    if (/^["“”]|^(?:CORRUPTED|MIRRORED|SPLIT|CONTRABAND)$/i.test(line)) break;
    if (/\p{L}{3}/u.test(line) && line.length <= 280) lines.push(line);
    if (lines.length === 30) break;
  }
  return lines;
}

export function readRewards({ words, width }: OcrLayout): { rewards: ScannedReward[]; incomplete: boolean } {
  const plaques = findPlaques(words);
  const rewards: ScannedReward[] = [];
  let incomplete = words.some((word) => {
    const text = normalized(word.text);
    if (/^(?:REPLI|REPLIC|CRUS)$/.test(text) && (word.x < 12 || word.x + word.width >= width - 12)) return true;
    return text === 'CONTRABAND' && !plaques.some((plaque) => midY(plaque) < midY(word)
      && Math.abs(midX(plaque) - midX(word)) < plaque.width / 2);
  });

  for (const plaque of plaques) {
    const title = centeredText(words, plaque, 0.29, 0.48);
    const base = centeredText(words, plaque, 0.49, 0.66);
    const detail = centeredText(words, plaque, 0.68, 0.85);
    const body = words.filter((word) => midY(word) > midY(plaque)
      && midY(word) - midY(plaque) < plaque.width * 3.2
      && Math.abs(midX(word) - midX(plaque)) < plaque.width * 2.2)
      .map((word) => normalized(word.text)).join(' ');
    const type = rewardType(title, base, detail, body);
    if (type) {
      const mods = type === 'Currency' ? [] : modifierLines(words, plaque, plaques);
      rewards.push({ title, base: type === 'Currency' || /^(?:REQUIRES|STACK SIZE)\b/.test(base) ? '' : base,
        type, ...(mods.length ? { mods } : {}) });
    }
    else incomplete = true;
  }
  return { rewards, incomplete };
}
