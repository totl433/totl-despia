import type { Fixture, LiveScore } from '@totl/domain';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/leagueAvatars', () => ({ resolveLeagueAvatarUri: () => null }));
vi.mock('../../lib/retroPlayers/scores', () => ({
  scoreForDay: (store: Record<string, { correct: number }>, day: string) => store[day]?.correct ?? null,
  scoreForWeek: () => null,
  scoreForMonth: () => null,
}));

import {
  adminFeedItems,
  everyonePredictedItems,
  fixtureListItem,
  seasonOf,
  goodLuckItem,
  joinNames,
  lastFinishedMs,
  playerJoinedItems,
  playersStackItems,
  scoreSheetItem,
  statMomentItems,
  toPeopleMap,
  topByScore,
  winnerNames,
  winnerShoutItems,
} from './derivedFeed';
import type { LeagueTableSnap } from './feed';
import type { SeasonStatFacts } from './seasonStatFacts';
import { scoreSheetVerdict } from './copyBank';
import { MAX_STATS_PER_GW, firstWinnerSlot, leftoverQuietSlots, nextWinnerSlot, scheduleStatMoments, scheduleWinnerShouts } from './shoutOutSlots';

const KO = Date.parse('2026-10-24T14:00:00Z');

const arsenal: Fixture = {
  id: 'f1',
  gw: 8,
  fixture_index: 0,
  kickoff_time: '2026-10-24T14:00:00Z',
  home_name: 'Arsenal',
  away_name: 'Coventry',
  home_code: 'ARS',
  away_code: 'COV',
};

const chelsea: Fixture = {
  id: 'f2',
  gw: 8,
  fixture_index: 1,
  kickoff_time: '2026-10-24T15:00:00Z',
  home_name: 'Chelsea',
  away_name: 'Brighton',
  home_code: 'CHE',
  away_code: 'BHA',
};

describe('fixture list', () => {
  it('shows the first four fixtures and a leftover count', () => {
    const extras = [2, 3, 4, 5].map((index) => ({ ...chelsea, id: `f${index}`, fixture_index: index, kickoff_time: `2026-10-24T1${index}:00:00Z` }));
    const card = fixtureListItem({ gw: 8, fixtures: [arsenal, chelsea, ...extras], nowMs: KO - 2 * 24 * 3_600_000 });
    expect(card?.kind).toBe('fixtures');
    expect(card?.title).toBe('Gameweek 8 fixtures');
    expect(card?.fixtureLines?.some((line) => line.includes('Arsenal'))).toBe(true);
    expect(card?.fixtureLines?.at(-1)).toBe('+2 more');
    // Every game, in kick-off order, for the club-pill rows.
    expect(card?.fixtureRows).toHaveLength(2 + extras.length);
    expect(card?.fixtureRows?.every((row) => typeof row.kickoff === 'string')).toBe(true);
    expect(card?.season).toMatch(/^\d{4}\/\d{2}$/);
  });
});

describe('score sheet', () => {
  it('marks each Prediction against the finished result', () => {
    const live = new Map<number, LiveScore>([
      [0, { api_match_id: 1, gw: 8, fixture_index: 0, status: 'FINISHED', home_score: 2, away_score: 0, updated_at: '2026-10-24T16:00:00Z' }],
      [1, { api_match_id: 2, gw: 8, fixture_index: 1, status: 'FINISHED', home_score: 1, away_score: 1, updated_at: '2026-10-24T17:00:00Z' }],
    ]);
    const card = scoreSheetItem({
      gw: 8,
      fixtures: [arsenal, chelsea],
      picks: { '0': 'H', '1': 'A' },
      liveByFixtureIndex: live,
      lastFtMs: KO + 3 * 3_600_000,
    });
    expect(card?.kind).toBe('score-sheet');
    expect(card?.scoreRows).toEqual([
      expect.objectContaining({ home: 'Arsenal', pick: 'Arsenal', result: 'Arsenal', hit: true }),
      expect.objectContaining({ home: 'Chelsea', pick: 'Brighton', result: 'Draw', hit: false }),
    ]);
    // The designed card (Figma 445:64711) draws crests, your pick and the final score.
    expect(card?.scoreRows?.[0]).toMatchObject({ pickSide: 'H', homeScore: 2, awayScore: 0 });
    expect(card?.scoreRows?.[1]).toMatchObject({ pickSide: 'A', homeScore: 1, awayScore: 1 });
    expect(card?.eyebrow).toMatch(/^\d{4}\/\d{2} · Gameweek 8$/);
    expect(card?.scoreTally).toEqual({ correct: 1, total: 2, message: 'So close to perfection!' });
    expect(card?.link).toMatchObject({ label: 'Share score sheet', to: 'score-sheet' });
  });

  it('keeps the old line until every result is in', () => {
    const card = scoreSheetItem({
      gw: 8,
      fixtures: [arsenal, chelsea],
      picks: { '0': 'H', '1': 'A' },
      liveByFixtureIndex: new Map([[0, { api_match_id: 1, gw: 8, fixture_index: 0, status: 'FINISHED', home_score: 2, away_score: 0 }]]),
      lastFtMs: KO + 3 * 3_600_000,
    });
    expect(card?.scoreTally).toBeNull();
    expect(card?.body).toBeTruthy();
  });
});

describe('score sheet verdict', () => {
  it('matches the D02 table out of 10', () => {
    const table: Array<[number, string]> = [
      [0, 'One to forget'],
      [1, 'Tough gameweek'],
      [2, 'Tough gameweek'],
      [3, 'Better luck next week'],
      [4, 'Better luck next week'],
      [5, 'Not bad!'],
      [6, 'Solid performance'],
      [7, 'Solid performance'],
      [8, 'Great gameweek!'],
      [9, 'So close to perfection!'],
      [10, 'Perfect gameweek!'],
    ];
    for (const [correct, message] of table) expect(scoreSheetVerdict(correct, 10)).toBe(message);
  });

  it('scales other totals and keeps perfect and one-off exact', () => {
    expect(scoreSheetVerdict(9, 9)).toBe('Perfect gameweek!');
    expect(scoreSheetVerdict(8, 9)).toBe('So close to perfection!');
    expect(scoreSheetVerdict(0, 9)).toBe('One to forget');
    expect(scoreSheetVerdict(5, 9)).toBe('Solid performance');
  });
});

describe('good luck', () => {
  it('names up to five players on nine with one fixture left', () => {
    const live = new Map<number, LiveScore>([
      [0, { api_match_id: 1, gw: 8, fixture_index: 0, status: 'FINISHED', home_score: 1, away_score: 0 }],
    ]);
    const card = goodLuckItem({
      fixtures: [arsenal, chelsea],
      liveByFixtureIndex: live,
      liveTable: [
        { user_id: 'c', name: 'Carl', score: 9 },
        { user_id: 'j', name: 'Joff', score: 9 },
      ],
      people: new Map(),
    });
    expect(card?.title).toBe('Good luck');
    expect(card?.body).toContain('Carl and Joff');
    expect(card?.body).toMatch(/nine|ten/);
  });
});

describe('people lookup', () => {
  it('rebuilds a Map after React Query persist turns it into a plain object', () => {
    const map = toPeopleMap({ carl: { id: 'carl', name: 'Carl', avatarUrl: null } });
    expect(map.get('carl')?.name).toBe('Carl');
  });

  it('does not crash Players cards when people is a plain object', () => {
    expect(() =>
      playersStackItems({
        nowMs: Date.parse('2026-10-24T18:00:00Z'),
        userId: 'me',
        scores: { carl: { '2026-10-23': { correct: 8 } } } as any,
        people: { carl: { id: 'carl', name: 'Carl', avatarUrl: null } },
      })
    ).not.toThrow();
  });
});

describe('Players winners cards', () => {
  const nowMs = Date.parse('2026-10-24T18:00:00Z');
  const score = (correct: number) => ({ '2026-10-23': { correct, total: 10 } });
  const daily = (scores: Record<string, unknown>, names: string[]) =>
    playersStackItems({
      nowMs,
      userId: 'me',
      scores: scores as any,
      people: Object.fromEntries(names.map((name) => [name, { id: name, name, avatarUrl: null }])),
    }).find((item) => item.id.startsWith('players:daily:'));

  it('says winner for one person', () => {
    const item = daily({ carl: score(9), jof: score(4) }, ['carl', 'jof']);
    expect(item?.title).toBe("Yesterday's winner");
    expect(item?.faces?.map((face) => face.name)).toEqual(['carl']);
  });

  it('says winners and shows everyone tied at the top', () => {
    const names = ['a', 'b', 'c', 'd', 'e'];
    const item = daily(Object.fromEntries(names.map((name) => [name, score(7)])), names);
    expect(item?.title).toBe("Yesterday's winners");
    expect(item?.faces).toHaveLength(5);
  });
});

describe('Players play cards', () => {
  const kinds = (nowIso: string, mine: Record<string, unknown>) =>
    playersStackItems({
      nowMs: Date.parse(nowIso),
      userId: 'me',
      scores: { me: mine } as any,
      people: { me: { id: 'me', name: 'Me', avatarUrl: null } },
    }).map((item) => item.kind);

  it('shows Play today and Play now until you have played', () => {
    expect(kinds('2026-10-24T21:00:00Z', {})).toEqual(expect.arrayContaining(['players-ready', 'players-nudge']));
  });

  it('hides both once today has an attempt, even one still in progress', () => {
    const played = kinds('2026-10-24T21:00:00Z', { '2026-10-24': { correct: 2, total: 10, finished: false } });
    expect(played).not.toContain('players-ready');
    expect(played).not.toContain('players-nudge');
  });
});

describe('mini league events', () => {
  const member = (id: string) => ({ user_id: id, name: id.toUpperCase(), score: 0 });
  const everyone = (size: number, submitted = size, extra: Partial<LeagueTableSnap> = {}) =>
    everyonePredictedItems({
      tables: [
        {
          id: 'lg',
          name: 'Easy League',
          avatarUrl: 'badge.png',
          rows: Array.from({ length: submitted }, (_, i) => member(`p${i}`)),
          submittedUserIds: Array.from({ length: submitted }, (_, i) => `p${i}`),
          totalMembers: size,
          lastSubmittedMs: KO - 5 * 3_600_000,
          ...extra,
        },
      ],
      deadlineMs: KO,
      firstKickoffMs: KO + 75 * 60_000,
      nowMs: KO + 3_600_000,
    });

  it('posts once the last member submits, stamped then, and stays after the deadline', () => {
    const items = everyone(4);
    expect(items).toHaveLength(1);
    expect(items[0]?.sortAt).toBe(KO - 5 * 3_600_000);
    expect(items[0]?.title).toBe('Easy League');
    expect(items[0]?.body).toMatch(/Predictions|predicted/i);
    expect(items[0]?.everyoneIn?.badgeUrl).toBe('badge.png');
    expect(items[0]?.everyoneIn?.faces).toHaveLength(4);
    expect(items[0]?.link).toMatchObject({ label: 'Go to mini league', to: 'league', leagueId: 'lg', leagueTab: 'predictions' });
    expect(items[0]?.reacts).toBe(false);
    expect(items[0]?.comments).toBe(false);
  });

  it('waits for the last member (the table only lists those who have submitted)', () => {
    expect(everyone(4, 3)).toHaveLength(0);
  });

  it('only covers leagues of 2 to 8', () => {
    expect(everyone(1)).toHaveLength(0);
    expect(everyone(2)).toHaveLength(1);
    expect(everyone(8)).toHaveLength(1);
    expect(everyone(9)).toHaveLength(0);
  });

  it('needs the member count from the server', () => {
    expect(everyone(3, 3, { totalMembers: undefined })).toHaveLength(0);
  });

  it('shows a join to other members in this gameweek window', () => {
    const items = playerJoinedItems({
      joins: [{ leagueId: 'lg', leagueName: 'Easy League', leagueAvatar: null, userId: 'sam', name: 'Sam', avatarUrl: null, joinedAtMs: KO - 60_000 }],
      userId: 'me',
      gwOpenMs: KO - 2 * 3_600_000,
      nowMs: KO,
    });
    expect(items[0]?.title).toBe('Easy League');
    expect(items[0]?.body).toMatch(/Sam/);
    expect(items[0]?.body).not.toMatch(/Easy League/);
    expect(items[0]?.joined).toEqual({ person: { name: 'Sam', avatarUrl: null }, badgeUrl: null });
    expect(items[0]?.link).toMatchObject({ label: 'Go to mini league', to: 'league', leagueId: 'lg' });
    expect(items[0]?.reacts).toBe(false);
    expect(items[0]?.comments).toBe(false);
  });
});

describe('season stat cards', () => {
  const seasonStats = {
    drawPct: 29,
    awayPct: 31,
    sampleSize: 72,
    mostMissed: { name: 'Sunderland', code: 'SUN', pct: 22, games: 8 },
    easiest: { name: 'Man City', code: 'MCI', pct: 71, games: 8 },
    lastMinuteHero: { name: 'Liverpool', code: 'LIV', count: 4 },
  };
  const gwOpen = Date.parse('2026-10-19T10:00:00');
  const deadline = Date.parse('2026-10-24T12:45:00');

  it('quotes season facts, never the current gameweek', () => {
    const only = (keep: Partial<SeasonStatFacts>) =>
      statMomentItems({
        seasonStats: { sampleSize: seasonStats.sampleSize, drawPct: null, awayPct: null, mostMissed: null, easiest: null, lastMinuteHero: null, ...keep },
        lastFtMs: null,
        deadlineMs: deadline,
        gwOpenMs: gwOpen,
        nowMs: deadline - 3_600_000,
      })[0]?.body;
    expect(only({ drawPct: seasonStats.drawPct })).toMatch(/29 percent|this season/);
    expect(only({ awayPct: seasonStats.awayPct })).toMatch(/31 percent|away/);
    expect(only({ mostMissed: seasonStats.mostMissed })).toContain('this season');
    expect(only({ easiest: seasonStats.easiest })).toContain('this season');
    expect(only({ lastMinuteHero: seasonStats.lastMinuteHero })).toMatch(/this season|90 plus|late/);
  });

  it('spreads open-week cards across leftover quiet slots', () => {
    const items = statMomentItems({
      seasonStats,
      lastFtMs: null,
      deadlineMs: deadline,
      gwOpenMs: gwOpen,
      nowMs: deadline - 3_600_000,
    });
    const times = items.map((item) => item.sortAt);
    expect(times).toHaveLength(MAX_STATS_PER_GW);
    expect(new Set(times).size).toBe(MAX_STATS_PER_GW);
    expect(times[1]! - times[0]!).toBeGreaterThanOrEqual(12 * 3_600_000);
    expect(items[0]?.id).toBe('stat:draws');
    expect(items[1]?.id).toBe('stat:away');
  });

  it('fills leftover mornings after full time, skipping winner days', () => {
    const lastFt = new Date(2026, 9, 24, 17, 0).getTime();
    const winnerAt = lastFt + 45 * 60_000;
    const items = statMomentItems({
      seasonStats,
      lastFtMs: lastFt,
      deadlineMs: lastFt - 2 * 24 * 3_600_000,
      reservedMs: [winnerAt],
      nowMs: lastFt + 6 * 24 * 3_600_000,
    });
    expect(items.map((item) => item.id)).toEqual(['stat:missed', 'stat:easiest']);
    expect(items[0]?.sortAt).toBeGreaterThan(winnerAt);
    expect(items[0]?.body).toContain('Sunderland');
    expect(items[1]?.body).toContain('Man City');
  });

  it('caps a gameweek at MAX_STATS_PER_GW across prediction week and after full time', () => {
    const lastFt = Date.parse('2026-10-26T17:00:00');
    const items = statMomentItems({
      seasonStats,
      lastFtMs: lastFt,
      deadlineMs: deadline,
      gwOpenMs: gwOpen,
      nowMs: lastFt + 6 * 24 * 3_600_000,
    });
    expect(items).toHaveLength(MAX_STATS_PER_GW);
    expect(items.map((item) => item.id)).toEqual(['stat:draws', 'stat:away']);
  });
});

describe('admin posts', () => {
  it('turns a published admin row into a TotL card', () => {
    const items = adminFeedItems([{ id: '1', title: 'Announcement', body: 'Football is crazy right now!', publishedAtMs: KO }], KO);
    expect(items[0]?.title).toBe('Announcement');
    expect(items[0]?.body).toBe('Football is crazy right now!');
  });
});

describe('shout-out slots', () => {
  it('posts the first winner 45 minutes after an afternoon full-time', () => {
    const lastFt = new Date(2026, 9, 24, 17, 0).getTime();
    expect(firstWinnerSlot(lastFt)).toBe(lastFt + 45 * 60_000);
    const next = nextWinnerSlot(lastFt + 45 * 60_000);
    expect(next).toBeGreaterThan(lastFt + 12 * 3_600_000);
  });

  it('queues gw then monthly then season before Here We Go', () => {
    const lastFt = new Date(2026, 9, 24, 17, 0).getTime();
    const slots = scheduleWinnerShouts({
      lastFtMs: lastFt,
      nowMs: lastFt + 3 * 24 * 3_600_000,
      nextHereWeGoMs: lastFt + 10 * 24 * 3_600_000,
      monthClosed: true,
      seasonClosed: true,
      weekendGw: true,
    });
    expect(slots.map((slot) => slot.kind).slice(0, 3)).toEqual(['gw', 'monthly', 'season']);
  });

  it('gives leftover quiet days to season stats', () => {
    const lastFt = new Date(2026, 9, 24, 17, 0).getTime();
    const winners = scheduleWinnerShouts({
      lastFtMs: lastFt,
      nowMs: lastFt + 6 * 24 * 3_600_000,
      nextHereWeGoMs: lastFt + 10 * 24 * 3_600_000,
      monthClosed: false,
      seasonClosed: false,
      weekendGw: true,
    });
    const leftover = leftoverQuietSlots({
      startMs: lastFt,
      hardStopMs: lastFt + 10 * 24 * 3_600_000,
      nowMs: lastFt + 6 * 24 * 3_600_000,
      firstSoon: true,
      reservedMs: winners.map((slot) => slot.at),
    });
    expect(leftover.length).toBeGreaterThanOrEqual(3);
    expect(leftover.every((at) => !winners.some((slot) => slot.at === at))).toBe(true);
    const stats = scheduleStatMoments({
      nowMs: lastFt + 6 * 24 * 3_600_000,
      gwOpenMs: null,
      deadlineMs: lastFt - 2 * 24 * 3_600_000,
      lastFtMs: lastFt,
      nextHereWeGoMs: lastFt + 10 * 24 * 3_600_000,
      reservedMs: winners.map((slot) => slot.at),
      available: ['missed', 'easiest', 'late', 'draws', 'away'],
    });
    expect(stats.map((slot) => slot.kind)).toEqual(['missed', 'easiest']);
    expect(stats[0]?.at).toBe(leftover[0]);
  });
});

describe('winner shout-outs', () => {
  const lastFt = Date.parse('2026-11-08T17:20:00Z');
  const tied = ['Amy', 'Bea', 'Cal', 'Dan', 'Eve', 'Fay', 'Gus'].map((name) => ({ user_id: `u-${name}`, name, score: 9 }));
  const shouts = winnerShoutItems({
    lastFtMs: lastFt,
    nowMs: lastFt + 6 * 24 * 3_600_000,
    nextHereWeGoMs: null,
    monthClosed: true,
    seasonClosed: true,
    weekendGw: true,
    liveTable: [...tied, { user_id: 'u-zed', name: 'Zed', score: 4 }],
    monthBefore: {},
    seasonBefore: {},
    people: new Map(),
  });

  it('counts every tied winner, not just the first three', () => {
    for (const kind of ['gw', 'monthly', 'season']) {
      const card = shouts.find((item) => item.id.startsWith(`shout:${kind}:`));
      expect(card?.faces).toHaveLength(7);
      expect(card?.body).toContain('Amy, Bea, Cal, Dan, Eve, and 2 others');
    }
  });

  it('keeps one name on the midweek leader cards', () => {
    const leader = shouts.find((item) => item.id.startsWith('shout:midweek-'));
    expect(leader?.faces).toHaveLength(1);
  });

  it('spells out up to five names', () => {
    expect(winnerNames(['Amy', 'Bea', 'Cal'])).toBe('Amy, Bea, and Cal');
    expect(winnerNames(['Amy', 'Bea', 'Cal', 'Dan', 'Eve', 'Fay'])).toBe('Amy, Bea, Cal, Dan, Eve, and 1 other');
  });
});

describe('helpers', () => {
  it('joins names and picks tied winners', () => {
    expect(joinNames(['Carl', 'Joff', 'Tom'])).toBe('Carl, Joff, and Tom');
    expect(topByScore([{ user_id: 'b', name: 'Bea', score: 8 }, { user_id: 'a', name: 'Amy', score: 8 }, { user_id: 'c', name: 'Cal', score: 7 }], 2)).toEqual([
      { user_id: 'a', name: 'Amy', score: 8 },
      { user_id: 'b', name: 'Bea', score: 8 },
    ]);
  });

  it('needs every fixture finished before last full-time', () => {
    expect(
      lastFinishedMs({
        fixtures: [arsenal, chelsea],
        liveByFixtureIndex: new Map([[0, { api_match_id: 1, gw: 8, fixture_index: 0, status: 'FINISHED', updated_at: '2026-10-24T16:00:00Z' }]]),
      })
    ).toBeNull();
  });
});

describe('seasonOf', () => {
  it('starts a new season in August', () => {
    expect(seasonOf(Date.parse('2026-10-31T13:30:00Z'))).toBe('2026/27');
    expect(seasonOf(Date.parse('2027-05-23T15:00:00Z'))).toBe('2026/27');
    expect(seasonOf(Date.parse('2027-08-14T11:30:00Z'))).toBe('2027/28');
    expect(seasonOf(Date.parse('2099-09-01T12:00:00Z'))).toBe('2099/00');
  });
});
