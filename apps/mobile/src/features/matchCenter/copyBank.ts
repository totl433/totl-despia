import { copySlot, copyVersions, firstCopy } from '../../copy/catalog';

/**
 * Card copy, by card. The words live in `apps/mobile/src/copy/catalog.json` (keyed by feed-audit
 * code); these functions pick the slot for the situation and fill in the values. Signatures are
 * unchanged from when the copy was written here, and `copyGolden.test.ts` holds the output.
 */
export type CopyVersion = { title: string; line: string };

/** Stable pick so a card does not change copy every time the feed rebuilds. */
export function hashSeed(seed: string | number): number {
  const text = String(seed);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash;
}

export function pickCopy<T>(options: readonly T[], seed: string | number): T {
  if (!options.length) throw new Error('pickCopy needs at least one option');
  return options[Math.abs(hashSeed(seed)) % options.length] as T;
}

export function fixturesCopy(gw: number): CopyVersion[] {
  return copyVersions('D01', 'default', { gw });
}

export function deadlinePinTitles(): string[] {
  return copySlot('N01', 'deadlineTitles').variants.map((variant) => variant.title ?? '');
}

export function youreInCopy(kind: 'open' | 'soon', gw: number): CopyVersion[] {
  return kind === 'soon' ? copyVersions('N01', 'youreInSoon', { gw }) : copyVersions('N01', 'youreInOpen');
}

export function comingSoonCopy(nextGw: number, lastLine: string): CopyVersion[] {
  return copyVersions('N01', 'comingSoon', { nextGw, lastLine });
}

export function nextGwHereCopy(nextGw: number, lastLine: string): CopyVersion[] {
  return copyVersions('N01', 'nextGwHere', { nextGw, lastLine });
}

/**
 * M01 Starting soon. It can sit in the feed all prediction week, so the copy works days out:
 * `first.when` is "today", "tomorrow" or a weekday.
 */
export function startingSoonCopy(gw: number, first?: (OpenerFirstMatch & { when: string }) | null): CopyVersion[] {
  if (!first) return copyVersions('M01', 'noFirstMatch', { gw });
  return copyVersions('M01', 'withFirstMatch', { gw, when: first.when, match: first.match, time: first.time });
}

/** The gameweek's first match, as M02 names it: "Arsenal v Bournemouth" and "12:30". */
export type OpenerFirstMatch = { match: string; time: string };

/** M02 lands at the predictions deadline, so it says picks are locked and what's first. */
export function openerCopy(gw: number, first?: OpenerFirstMatch | null): CopyVersion[] {
  if (!first) return copyVersions('M02', 'noFirstMatch', { gw });
  return copyVersions('M02', 'withFirstMatch', { gw, match: first.match, time: first.time });
}

export function lineupCopy(team: string): CopyVersion[] {
  return copyVersions('N03', 'default', { team });
}

export function kickoffCopy(match: string): CopyVersion[] {
  return copyVersions('M05', 'default', { match });
}

export type LiveCopyMoment = 'goal' | 'ruled-out' | 'half-time' | 'second-half' | 'full-time';

const LIVE_CODES: Record<LiveCopyMoment, string> = {
  goal: 'M06',
  'ruled-out': 'M07',
  'half-time': 'M08',
  'second-half': 'M09',
  'full-time': 'M10',
};

export function liveCopy(moment: LiveCopyMoment, right: boolean): CopyVersion[] {
  return copyVersions(LIVE_CODES[moment], right ? 'right' : 'wrong');
}

export function scoreSheetCopy(): CopyVersion[] {
  return copyVersions('D02', 'default');
}

/** D02: a word on the gameweek, by correct Predictions out of 10 (other totals are scaled to 10). */
export function scoreSheetVerdict(correct: number, total: number): string {
  if (total <= 0) return '';
  const verdict = (slot: string) => firstCopy('D02', slot).line;
  if (correct >= total) return verdict('verdictPerfect');
  if (correct <= 0) return verdict('verdictZero');
  const outOf10 = total === 10 ? correct : Math.round((correct * 10) / total);
  if (outOf10 >= 9 || correct === total - 1) return verdict('verdictNearPerfect');
  if (outOf10 >= 8) return verdict('verdictGreat');
  if (outOf10 >= 6) return verdict('verdictSolid');
  if (outOf10 >= 5) return verdict('verdictNotBad');
  if (outOf10 >= 3) return verdict('verdictBetterLuck');
  return verdict('verdictTough');
}

export function everyonePredictedCopy(league: string): CopyVersion[] {
  return copyVersions('D03', 'default', { league });
}

/** D04: the league's name is the title, so the line leaves it out. */
export function playerJoinedCopy(name: string, league: string): CopyVersion[] {
  return copyVersions('D04', 'default', { name, league });
}

export function inviteCopy(league: string): CopyVersion[] {
  return copyVersions('N02', 'default', { league });
}

export function goodLuckCopy(names: string, many: boolean, plural = true): CopyVersion[] {
  if (many) return copyVersions('D05', 'many');
  return copyVersions('D05', plural ? 'namedPlural' : 'namedOne', { names });
}

const WINNER_CODES = { gw: 'D06', monthly: 'D07', season: 'D08', 'midweek-month': 'D09', 'midweek-overall': 'D10' } as const;

export function winnerShoutCopy(kind: keyof typeof WINNER_CODES, names: string): CopyVersion[] {
  return copyVersions(WINNER_CODES[kind], 'default', { names });
}

/** One winner or several: the title and some lines change ("winner was" / "winners were"). */
function oneOrMany(code: string, names: string, count: number): CopyVersion[] {
  return copyVersions(code, count === 1 ? 'one' : 'many', { names });
}

export function playersDailyCopy(names: string, count: number): CopyVersion[] {
  return oneOrMany('P01', names, count);
}

export function playersWeeklyCopy(names: string, count: number): CopyVersion[] {
  return oneOrMany('P02', names, count);
}

export function playersMonthlyCopy(names: string, count: number): CopyVersion[] {
  return oneOrMany('P03', names, count);
}

export function playersReadyCopy(): CopyVersion[] {
  return copyVersions('P04', 'default');
}

export function playersNudgeCopy(): CopyVersion[] {
  return copyVersions('P05', 'default');
}

export function playersPerfectCopy(name: string): CopyVersion[] {
  return copyVersions('P06', 'default', { name });
}

export function mostMissedCopy(team: string, pct: number): CopyVersion[] {
  return copyVersions('S03', 'default', { team, pct });
}

export function easiestTeamCopy(team: string, pct: number): CopyVersion[] {
  return copyVersions('S04', 'default', { team, pct });
}

export function lastMinuteCopy(team: string): CopyVersion[] {
  return copyVersions('S05', 'default', { team });
}

export function drawsCopy(pct: number): CopyVersion[] {
  return copyVersions('S01', 'default', { pct });
}

export function awayWinsCopy(pct: number): CopyVersion[] {
  return copyVersions('S02', 'default', { pct });
}

export function mlSnapshotCopy(line: string): CopyVersion[] {
  return copyVersions('N04', 'default', { line });
}
