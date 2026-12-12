import type { ReactionSummary } from '../../hooks/useLeagueChatReactions';
import { firstCopy } from '../../copy/catalog';
import { formatCountdownShort } from '../../lib/dateTime';
import type { FeedItem, FeedKind } from '../matchCenter/feed';
import type { GameweekPin } from '../../lib/gameweekState';

/**
 * Game Centre cards come in three kinds (Figma 278:35430):
 * - public: match events everyone sees, with shared reactions;
 * - league: Mini League chat lines, with that league's reactions and replies;
 * - personal: your own results and places, with no social footer.
 */
export type GameCentreCardType = 'public' | 'league' | 'personal';

const PUBLIC_KINDS: ReadonlySet<FeedKind> = new Set([
  'opener',
  'lineup',
  'xi',
  'kickoff',
  'goal',
  'ruled-out',
  'half-time',
  'second-half',
  'full-time',
  'fixtures',
  'shout',
]);

export function isPlayersFeedItem(item: Pick<FeedItem, 'id' | 'kind'>): boolean {
  return item.id.startsWith('players:') || item.kind === 'players-ready' || item.kind === 'players-nudge';
}

/** The season-stat cards (`stat:*` in derivedFeed.ts), shown as Insights cards (Figma 415:92300). */
export function isInsightsFeedItem(item: Pick<FeedItem, 'id'>): boolean {
  return item.id.startsWith('stat:');
}

export function gameCentreCardType(kind: FeedKind): GameCentreCardType {
  if (kind === 'message') return 'league';
  return PUBLIC_KINDS.has(kind) ? 'public' : 'personal';
}

/** The three reactions every footer starts with, in the design's order. */
export const GAME_CENTRE_DEFAULT_REACTS = ['😎', '🫠', '🔥'] as const;

export type GameCentreCardHeader = {
  title: string;
  subtitle: string | null;
  /** Any line the header doesn't carry, shown with the card's content. */
  body: string | null;
};

function same(a: string, b: string): boolean {
  const plain = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
  return plain(a) === plain(b);
}

function text(value: string | null | undefined): string | null {
  const trimmed = (value ?? '').trim();
  return trimmed ? trimmed : null;
}

/**
 * Title, subtitle and leftover line for a card's new header. The event names the card
 * ("Half-time", "Goal!!"); its old headline becomes the subtitle; repeats are dropped.
 */
export function gameCentreCardHeader(item: Pick<FeedItem, 'kind' | 'eyebrow' | 'title' | 'body'>): GameCentreCardHeader {
  const eyebrow = text(item.eyebrow) ?? '';
  const title = text(item.title);
  const body = text(item.body);

  if (item.kind === 'goal') return { title: 'Goal!!', subtitle: body, body: null };
  if (
    item.kind === 'opener' ||
    item.kind === 'waiting' ||
    item.kind === 'full-time' ||
    item.kind === 'fixtures' ||
    item.kind === 'score-sheet' ||
    item.kind === 'shout' ||
    item.kind === 'players-ready' ||
    item.kind === 'players-nudge' ||
    item.kind === 'league-event'
  ) {
    return { title: title ?? eyebrow, subtitle: body, body: null };
  }

  const subtitle = title && !same(title, eyebrow) ? title : null;
  const rest = body && !same(body, eyebrow) && !(subtitle && same(body, subtitle)) ? body : null;
  return { title: eyebrow || subtitle || '', subtitle: eyebrow ? subtitle : null, body: rest };
}

/**
 * Chips for a footer: the three defaults always (count hidden at 0), then any other
 * emoji people have added, in the order they arrived.
 */
export function gameCentreReactionChips(
  reactions: ReactionSummary[],
  defaults: readonly string[] = GAME_CENTRE_DEFAULT_REACTS
): ReactionSummary[] {
  const byEmoji = new Map(reactions.map((reaction) => [reaction.emoji, reaction]));
  const chips: ReactionSummary[] = defaults.map(
    (emoji) => byEmoji.get(emoji) ?? { emoji, count: 0, hasUserReacted: false }
  );
  for (const reaction of reactions) {
    if (!defaults.includes(reaction.emoji) && reaction.count > 0) chips.push(reaction);
  }
  return chips;
}

/** Rough rendered width of a reaction chip (Figma 250:41941): padding, the emoji, its count. */
export function reactionChipWidth(count: number): number {
  return 6 + 16 + (count > 0 ? 4 + 7 * String(count).length : 0) + 6;
}

/**
 * How many chips fit in two rows of `width`, leaving room for the + chip in the last row.
 * Chips past that are left off the card (they still count, and show in the picker).
 */
export function fitReactionChips(
  chips: ReactionSummary[],
  width: number,
  options: { gap?: number; rows?: number; moreWidth?: number } = {}
): number {
  const gap = options.gap ?? 12;
  const rows = options.rows ?? 2;
  const more = options.moreWidth ?? 28;
  if (width <= 0) return chips.length;
  let row = 1;
  let used = 0;
  for (let i = 0; i < chips.length; i++) {
    const chip = reactionChipWidth((chips[i] as ReactionSummary).count);
    const next = used === 0 ? chip : used + gap + chip;
    // On the last row, the + must still fit after this chip.
    const limit = row === rows ? width - gap - more : width;
    if (next <= limit) {
      used = next;
      continue;
    }
    if (row === rows) return i;
    row += 1;
    used = chip;
    if (row === rows && used > width - gap - more) return i;
  }
  return chips.length;
}

/**
 * Subtitle on the pinned predictions card: "Gameweek 7: Closes in 2h 30m".
 * Days and hours over a day, hours and minutes over an hour, then minutes.
 */
export function predictionsClosesLine(gw: number, deadlineMs: number | null, nowMs: number): string {
  if (deadlineMs == null) return firstCopy('X01', 'closesNoDeadline', { gw }).line;
  const left = deadlineMs - nowMs;
  if (left <= 0) return firstCopy('X01', 'closesPassed', { gw }).line;
  const minutes = Math.floor(left / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  const span = days > 0 ? `${days}d ${hours}h` : hours > 0 ? `${hours}h ${mins}m` : `${Math.max(1, mins)}m`;
  return firstCopy('X01', 'closesIn', { gw, span }).line;
}

/** "Friday, 21:00" in the viewer's time zone: the full day, as the pinned cards name it. */
export function dayAndTime(ms: number): string {
  const d = new Date(ms);
  const day = d.toLocaleDateString('en-GB', { weekday: 'long' });
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
  return `${day}, ${time}`;
}

export type PinnedCardAction = 'predict' | 'viewPicks' | 'seeMissing' | 'roundUp' | 'moveOn';

/** First teams land at the deadline; the combined pin starts 3 hours before that. */
export const FIRST_TEAMS_COUNTDOWN_MS = 3 * 60 * 60 * 1000;

export function lockedStartingSoon(pin: GameweekPin, nowMs: number): boolean {
  return pin.kind === 'locked' && pin.deadlineMs != null && nowMs < pin.deadlineMs && nowMs >= pin.deadlineMs - FIRST_TEAMS_COUNTDOWN_MS;
}

/**
 * States people may dismiss: the ones that only tell you something. Picks due and moving on
 * stay, since they are what moves the week along (and moving on is the review step).
 */
export function pinDismissible(pin: GameweekPin): boolean {
  return pin.kind === 'missed' || pin.kind === 'locked' || pin.kind === 'comingSoon';
}

/** A dismissal lasts for that gameweek and state, so the next state still shows. */
export function pinDismissKey(userId: string, pin: GameweekPin): string {
  return `game-centre-pin-dismissed:${userId}:gw${pin.gw}:${pin.kind}`;
}

/**
 * Title, subtitle and button for the Game Centre's pinned card in each gameweek state
 * (Figma 295:35045; the same layout throughout, only the words and the button change).
 */
export function pinnedCardCopy(
  pin: GameweekPin,
  nowMs: number,
  scoreLabel: string | null,
  /**
   * Your mini-leagues for this gameweek: how many count (two or more members) and how many still
   * have someone to submit. Null until known, which keeps the plain "You're in" card.
   */
  leagues: { leagueCount: number; missingCount: number } | null = null
): {
  title: string;
  subtitle: string;
  action: PinnedCardAction | null;
  actionLabel: string | null;
  countdownLabel?: string | null;
  countdown?: string | null;
} {
  // Copy: catalog card X01, one slot per state below (first variant only).
  const lastWeek = (gw: number) =>
    scoreLabel ? firstCopy('X01', 'lastWeekScore', { gw, score: scoreLabel }).line : firstCopy('X01', 'lastWeekComplete', { gw }).line;
  const card = (slot: string, values: Record<string, string | number> = {}) => {
    const copy = firstCopy('X01', slot, values);
    return { title: copy.title, subtitle: copy.line, actionLabel: copy.button || null, countdownLabel: copy.label || null };
  };
  switch (pin.kind) {
    case 'predict': {
      const { title, subtitle, actionLabel } = card('predict', { closes: predictionsClosesLine(pin.gw, pin.deadlineMs, nowMs) });
      return { title, subtitle, action: 'predict', actionLabel };
    }
    case 'missed': {
      const { title, subtitle } =
        pin.kickoffMs != null ? card('missedKickoff', { gw: pin.gw, kickoff: dayAndTime(pin.kickoffMs) }) : card('missedNoKickoff', { gw: pin.gw });
      return { title, subtitle, action: null, actionLabel: null };
    }
    case 'locked': {
      if (lockedStartingSoon(pin, nowMs) && pin.deadlineMs != null) {
        const { title, subtitle, actionLabel, countdownLabel } = card('lockedStartingSoon', { gw: pin.gw });
        return {
          title,
          subtitle,
          action: 'viewPicks',
          actionLabel,
          countdownLabel,
          countdown: formatCountdownShort(pin.deadlineMs - nowMs),
        };
      }
      const picksStillOpen = pin.deadlineMs != null && nowMs < pin.deadlineMs;
      if (picksStillOpen && leagues && leagues.leagueCount > 0) {
        if (leagues.missingCount > 0) {
          const { title, subtitle, actionLabel } = card('lockedLeaguesMissing');
          return { title, subtitle, action: 'seeMissing', actionLabel };
        }
        const { title, subtitle, actionLabel } = card('lockedLeaguesAllIn');
        return { title, subtitle, action: 'viewPicks', actionLabel };
      }
      const { title, subtitle, actionLabel } = picksStillOpen
        ? card('lockedOpen')
        : pin.kickoffMs != null
          ? card('lockedKickoff', { gw: pin.gw, kickoff: dayAndTime(pin.kickoffMs) })
          : card('lockedNoKickoff', { gw: pin.gw });
      return { title, subtitle, action: 'viewPicks', actionLabel };
    }
    case 'comingSoon': {
      const { title, subtitle, actionLabel } = card('comingSoon', { nextGw: pin.nextGw, lastWeek: lastWeek(pin.gw) });
      return { title, subtitle, action: 'roundUp', actionLabel };
    }
    case 'ready': {
      const { title, subtitle, actionLabel } = card('ready', { nextGw: pin.nextGw, lastWeek: lastWeek(pin.gw) });
      return { title, subtitle, action: 'moveOn', actionLabel };
    }
  }
}
