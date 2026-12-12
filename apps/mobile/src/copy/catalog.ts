import catalogJson from './catalog.json';

/**
 * The Game Centre card copy catalog: every card's words, keyed by its feed-audit code
 * (`feedCardCodes.ts`), split into slots, one per situation the code already tells apart.
 *
 * Code decides whether a card shows, when, which slot applies and which variant a user gets
 * (`pickCopy`). The catalog only holds the words, so editing it can't change card logic.
 * `{name}` placeholders are filled from the values the code passes in.
 */
export type CopyVariant = {
  title?: string;
  line?: string;
  /** Button label, where the card has one. */
  button?: string;
  /** A small label, such as a countdown's caption. */
  label?: string;
};

export type CopySlot = {
  /** When the code picks this slot, for whoever edits the copy. */
  when?: string;
  /** The placeholders this slot may use, with what each holds. */
  vars?: Record<string, string>;
  variants: CopyVariant[];
};

export type CopyCard = { name: string; when?: string; slots: Record<string, CopySlot> };

export type CopyCatalog = { version: number; cards: Record<string, CopyCard> };

export const COPY_CATALOG: CopyCatalog = catalogJson;

export type CopyValues = Record<string, string | number>;

/** A variant with its placeholders filled. Missing fields come back as empty strings. */
export type FilledCopy = { title: string; line: string; button: string; label: string };

const PLACEHOLDER = /\{(\w+)\}/g;

/**
 * Fills `{name}` placeholders in one pass. Values go in exactly as given: a `$&` or `{gw}` inside a
 * player's name is never read as a pattern or another placeholder. An unknown placeholder is left
 * as typed, and the catalog test stops one reaching a release.
 */
export function fillCopy(template: string, values: CopyValues): string {
  return template.replace(PLACEHOLDER, (whole, name: string) =>
    Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : whole
  );
}

export function placeholdersIn(template: string): string[] {
  return Array.from(template.matchAll(PLACEHOLDER), (match) => match[1] as string);
}

export function copySlot(code: string, slot: string, catalog: CopyCatalog = COPY_CATALOG): CopySlot {
  const found = catalog.cards[code]?.slots[slot];
  if (!found || !found.variants.length) throw new Error(`Copy catalog has no ${code}.${slot}`);
  return found;
}

/** Every variant of a slot, filled. */
export function copyVariants(code: string, slot: string, values: CopyValues = {}): FilledCopy[] {
  return copySlot(code, slot).variants.map((variant) => ({
    title: fillCopy(variant.title ?? '', values),
    line: fillCopy(variant.line ?? '', values),
    button: fillCopy(variant.button ?? '', values),
    label: fillCopy(variant.label ?? '', values),
  }));
}

/** Title and line only, the shape most cards use. */
export function copyVersions(code: string, slot: string, values: CopyValues = {}): Array<{ title: string; line: string }> {
  return copyVariants(code, slot, values).map(({ title, line }) => ({ title, line }));
}

/** A slot whose code uses only its first variant (the pinned card, the score verdicts). */
export function firstCopy(code: string, slot: string, values: CopyValues = {}): FilledCopy {
  return copyVariants(code, slot, values)[0] as FilledCopy;
}
