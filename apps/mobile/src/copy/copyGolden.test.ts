import { describe, expect, it } from 'vitest';

import * as bank from '../features/matchCenter/copyBank';
import { pinnedCardCopy, predictionsClosesLine } from '../features/gameCentre/cards';
import type { GameweekPin } from '../lib/gameweekState';

/**
 * Golden output of every card-copy function, recorded from the copy as it was written in code
 * before the catalog. Moving copy into `catalog.json` must not change a single character, so this
 * snapshot only changes when someone means to change the copy.
 *
 * The awkward values check that filling placeholders is literal: `$&` and braces in a name must
 * come out as typed, never be read as a pattern or another placeholder.
 */
const NAMES = ['Adam V', 'Adam V and Jof', 'Sam $& {gw} co'];
const TEAMS = ['Arsenal', 'Brighton & Hove Albion', '{team}'];
const FIRST = { match: 'Arsenal v Bournemouth', time: '12:30' };
const MOMENTS: bank.LiveCopyMoment[] = ['goal', 'ruled-out', 'half-time', 'second-half', 'full-time'];
const SHOUTS = ['gw', 'monthly', 'season', 'midweek-month', 'midweek-overall'] as const;

function copyBankCases() {
  const out: Record<string, unknown> = {};
  for (const gw of [1, 7, 38]) {
    out[`fixtures ${gw}`] = bank.fixturesCopy(gw);
    out[`youreIn open ${gw}`] = bank.youreInCopy('open', gw);
    out[`youreIn soon ${gw}`] = bank.youreInCopy('soon', gw);
    out[`comingSoon ${gw}`] = bank.comingSoonCopy(gw + 1, 'Gameweek 7: 6/10');
    out[`nextGwHere ${gw}`] = bank.nextGwHereCopy(gw + 1, 'Gameweek 7 is complete');
    out[`startingSoon none ${gw}`] = bank.startingSoonCopy(gw, null);
    out[`startingSoon undefined ${gw}`] = bank.startingSoonCopy(gw);
    for (const when of ['today', 'tomorrow', 'Saturday']) out[`startingSoon ${when} ${gw}`] = bank.startingSoonCopy(gw, { ...FIRST, when });
    out[`opener none ${gw}`] = bank.openerCopy(gw, null);
    out[`opener undefined ${gw}`] = bank.openerCopy(gw);
    out[`opener first ${gw}`] = bank.openerCopy(gw, FIRST);
    out[`opener odd ${gw}`] = bank.openerCopy(gw, { match: '$1 v {time}', time: '$&' });
  }
  out.deadlinePinTitles = bank.deadlinePinTitles();
  for (const team of TEAMS) {
    out[`lineup ${team}`] = bank.lineupCopy(team);
    out[`lastMinute ${team}`] = bank.lastMinuteCopy(team);
    for (const pct of [0, 33, 100]) {
      out[`mostMissed ${team} ${pct}`] = bank.mostMissedCopy(team, pct);
      out[`easiest ${team} ${pct}`] = bank.easiestTeamCopy(team, pct);
    }
  }
  for (const match of ['Arsenal v Chelsea', '$& v {match}']) out[`kickoff ${match}`] = bank.kickoffCopy(match);
  for (const moment of MOMENTS) {
    out[`live ${moment} right`] = bank.liveCopy(moment, true);
    out[`live ${moment} wrong`] = bank.liveCopy(moment, false);
  }
  out.scoreSheet = bank.scoreSheetCopy();
  for (const total of [0, 4, 9, 10, 12]) {
    for (let correct = 0; correct <= Math.max(total, 1); correct++) out[`verdict ${correct}/${total}`] = bank.scoreSheetVerdict(correct, total);
  }
  for (const league of ['The Lads', '$& {league}']) {
    out[`everyonePredicted ${league}`] = bank.everyonePredictedCopy(league);
    out[`invite ${league}`] = bank.inviteCopy(league);
    for (const name of NAMES) out[`playerJoined ${name} ${league}`] = bank.playerJoinedCopy(name, league);
  }
  for (const name of NAMES) {
    out[`goodLuck ${name} many`] = bank.goodLuckCopy(name, true);
    out[`goodLuck ${name} plural`] = bank.goodLuckCopy(name, false);
    out[`goodLuck ${name} plural-explicit`] = bank.goodLuckCopy(name, false, true);
    out[`goodLuck ${name} one`] = bank.goodLuckCopy(name, false, false);
    for (const kind of SHOUTS) out[`winner ${kind} ${name}`] = bank.winnerShoutCopy(kind, name);
    for (const count of [1, 2, 5]) {
      out[`playersDaily ${name} ${count}`] = bank.playersDailyCopy(name, count);
      out[`playersWeekly ${name} ${count}`] = bank.playersWeeklyCopy(name, count);
      out[`playersMonthly ${name} ${count}`] = bank.playersMonthlyCopy(name, count);
    }
    out[`playersPerfect ${name}`] = bank.playersPerfectCopy(name);
  }
  out.playersReady = bank.playersReadyCopy();
  out.playersNudge = bank.playersNudgeCopy();
  for (const pct of [0, 27, 100]) {
    out[`draws ${pct}`] = bank.drawsCopy(pct);
    out[`awayWins ${pct}`] = bank.awayWinsCopy(pct);
  }
  for (const line of ['You lead The Lads by 3', '$& {line}']) out[`mlSnapshot ${line}`] = bank.mlSnapshotCopy(line);
  return out;
}

// A fixed instant and time zone keep the clock-based lines ("Friday, 21:00") stable wherever the test runs.
process.env.TZ = 'Europe/London';
const NOW = Date.UTC(2026, 11, 12, 10, 0);
const HOUR = 3_600_000;

function pinnedCases() {
  const out: Record<string, unknown> = {};
  const leagues = [null, { leagueCount: 0, missingCount: 0 }, { leagueCount: 3, missingCount: 2 }, { leagueCount: 3, missingCount: 0 }];
  const pins: Array<[string, GameweekPin]> = [
    ['predict no deadline', { kind: 'predict', gw: 9, deadlineMs: null }],
    ['predict 2d', { kind: 'predict', gw: 9, deadlineMs: NOW + 50 * HOUR }],
    ['predict 3h', { kind: 'predict', gw: 9, deadlineMs: NOW + 3.5 * HOUR }],
    ['predict 10m', { kind: 'predict', gw: 9, deadlineMs: NOW + 10 * 60_000 }],
    ['missed kickoff', { kind: 'missed', gw: 9, kickoffMs: NOW + 5 * HOUR }],
    ['missed no kickoff', { kind: 'missed', gw: 9, kickoffMs: null }],
    ['locked starting soon', { kind: 'locked', gw: 9, kickoffMs: NOW + 3 * HOUR, deadlineMs: NOW + 2 * HOUR }],
    ['locked open', { kind: 'locked', gw: 9, kickoffMs: NOW + 30 * HOUR, deadlineMs: NOW + 29 * HOUR }],
    ['locked closed', { kind: 'locked', gw: 9, kickoffMs: NOW + HOUR, deadlineMs: NOW - HOUR }],
    ['locked closed no kickoff', { kind: 'locked', gw: 9, kickoffMs: null, deadlineMs: NOW - HOUR }],
    ['coming soon', { kind: 'comingSoon', gw: 9, nextGw: 10 }],
    ['ready', { kind: 'ready', gw: 9, nextGw: 10 }],
  ];
  for (const [name, pin] of pins) {
    for (const score of [null, '6/10']) {
      leagues.forEach((league, i) => {
        out[`${name} | score ${score} | leagues ${i}`] = pinnedCardCopy(pin, NOW, score, league);
      });
    }
  }
  out['closes null'] = predictionsClosesLine(9, null, NOW);
  out['closes passed'] = predictionsClosesLine(9, NOW - 1, NOW);
  out['closes 30s'] = predictionsClosesLine(9, NOW + 30_000, NOW);
  return out;
}

describe('card copy golden output', () => {
  it('copy bank is unchanged', () => {
    expect(copyBankCases()).toMatchSnapshot();
  });

  it('pinned card copy is unchanged', () => {
    expect(pinnedCases()).toMatchSnapshot();
  });
});
