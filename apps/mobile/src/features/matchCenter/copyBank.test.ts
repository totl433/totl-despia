import { describe, expect, it } from 'vitest';

import { kickoffCopy, openerCopy, pickCopy, startingSoonCopy } from './copyBank';

describe('copy bank', () => {
  it('picks the same option for the same card id', () => {
    const options = kickoffCopy('Arsenal v Coventry');
    expect(pickCopy(options, 'ko:0')).toEqual(pickCopy(options, 'ko:0'));
  });

  it('can pick a different option for a different card', () => {
    const options = kickoffCopy('Arsenal v Coventry');
    const seen = new Set(options.map((_, index) => pickCopy(options, `ko:${index}`).line));
    expect(seen.size).toBeGreaterThan(1);
  });
});

describe('M02 Here We Go copy', () => {
  it('says picks are locked and names the first match and its kick-off', () => {
    const lines = openerCopy(14, { match: 'Arsenal v Bournemouth', time: '12:30' }).map((copy) => copy.line);
    expect(new Set(lines)).toEqual(new Set(['Picks are locked. Arsenal v Bournemouth gets us going at 12:30.']));
  });

  it('still reads without a first match', () => {
    expect(openerCopy(14, null)[0]?.line).toBe('Picks are locked. Time to see who called it.');
  });
});

describe('M01 Starting soon copy', () => {
  it('names the day, the first match and its kick-off, so it reads right days out', () => {
    const copy = startingSoonCopy(15, { match: 'Arsenal v Bournemouth', time: '12:30', when: 'Saturday' });
    expect(copy[0]).toEqual({ title: 'Gameweek 15 kicks off Saturday', line: 'First up, Arsenal v Bournemouth at 12:30.' });
    copy.forEach((version) => expect(`${version.title} ${version.line}`).not.toMatch(/almost|about to start|on the way/i));
  });

  it('still reads without a first match', () => {
    expect(startingSoonCopy(15, null)[0]?.line).toBe('Picks lock 75 minutes before the first kick-off.');
  });
});
