import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { FEED_CARD_CODES } from '../features/matchCenter/feedCardCodes';
import { COPY_CATALOG, copyVariants, fillCopy, placeholdersIn } from './catalog';

const slots = Object.entries(COPY_CATALOG.cards).flatMap(([code, card]) =>
  Object.entries(card.slots).map(([name, slot]) => ({ id: `${code}.${name}`, slot }))
);

/** Every `copyVersions('M02', 'withFirstMatch'…)`-style call in the app's source. */
function slotsUsedInCode(): string[] {
  const root = join(__dirname, '..');
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.tsx?$/.test(entry) && !entry.includes('.test.')) files.push(path);
    }
  };
  walk(root);
  const used = new Set<string>();
  const call = /\b(?:copyVersions|copyVariants|firstCopy|copySlot)\(\s*'(\w+)',\s*'(\w+)'/g;
  const xo1 = /\bcard\(\s*'(\w+)'/g; // the pinned card's local helper reads X01 slots
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(call)) used.add(`${m[1]}.${m[2]}`);
    if (file.endsWith(join('gameCentre', 'cards.ts'))) for (const m of text.matchAll(xo1)) used.add(`X01.${m[1]}`);
  }
  return [...used];
}

describe('copy catalog', () => {
  it('only uses card codes from the feed audit', () => {
    const known = new Set(FEED_CARD_CODES.map((card) => card.code));
    expect(Object.keys(COPY_CATALOG.cards).filter((code) => !known.has(code))).toEqual([]);
  });

  it('has at least one variant with words in every slot', () => {
    for (const { id, slot } of slots) {
      expect(slot.variants.length, id).toBeGreaterThan(0);
      for (const variant of slot.variants) {
        const words = [variant.title, variant.line, variant.button, variant.label].filter((text) => text != null);
        expect(words.length, id).toBeGreaterThan(0);
        for (const text of words) expect((text as string).trim(), id).not.toBe('');
      }
    }
  });

  it('only uses placeholders each slot declares', () => {
    for (const { id, slot } of slots) {
      const declared = new Set(Object.keys(slot.vars ?? {}));
      for (const variant of slot.variants) {
        for (const text of [variant.title, variant.line, variant.button, variant.label]) {
          const unknown = placeholdersIn(text ?? '').filter((name) => !declared.has(name));
          expect(unknown, `${id}: ${text}`).toEqual([]);
        }
      }
    }
  });

  it('has every slot the app asks for', () => {
    const used = slotsUsedInCode();
    expect(used.length).toBeGreaterThan(40);
    expect(used.filter((id) => !slots.some((slot) => slot.id === id))).toEqual([]);
  });

  it('fills placeholders literally, once', () => {
    expect(fillCopy('Gameweek {gw}, {name}', { gw: 9, name: 'Sam $& {gw}' })).toBe('Gameweek 9, Sam $& {gw}');
    expect(fillCopy('{missing} stays', {})).toBe('{missing} stays');
    expect(copyVariants('M02', 'withFirstMatch', { gw: 9, match: 'A v B', time: '15:00' })[2]).toEqual({
      title: 'Here We Go!',
      line: 'Picks are locked. A v B gets us going at 15:00.',
      button: '',
      label: '',
    });
  });

  it('throws on a slot that does not exist', () => {
    expect(() => copyVariants('M02', 'nope')).toThrow('Copy catalog has no M02.nope');
  });
});
