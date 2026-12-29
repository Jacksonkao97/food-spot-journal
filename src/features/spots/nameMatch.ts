import { searchable } from './spotSearch';

/** A name taken apart once, so that thousands of them can be searched on every key press. */
export type NameKey = {
  /** Lower case words without accents or punctuation, with a space before each. */
  words: string;
  /** The same without spaces, so that "old town" and "OldTown" are equal. */
  joined: string;
  list: string[];
};

/** The worst match that is still sure to mean what was typed; see `matchName`. */
export const SURE_MATCH = 2;

/** Words that say what kind of place it is, which people leave out, add or translate. */
const KIND_WORDS = new Set(
  (
    'restoran restaurant restaurants kedai kopi makan makanan kopitiam cafe coffee shop house ' +
    'bistro kitchen food foods the and dan sdn bhd'
  ).split(' '),
);

/** A name at least this long counts when it is only a part of what was typed. */
const WHOLE_NAME = 6;

/** How much of what was typed has to be in the name when some of it isn't ("sushi zanmai mid valley"). */
const ENOUGH = 0.5;

/** From this length on, two typing mistakes in a word are forgiven instead of one. */
const LONG_WORD = 8;

export function nameKey(name: string): NameKey {
  const words = searchable(name)
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  return {
    words: words && ` ${words}`,
    joined: words.replace(/ /g, ''),
    list: words ? words.split(' ') : [],
  };
}

/**
 * How well a name fits what was typed: 0 is best, `null` is not at all.
 *
 * 0. A word of the name starts with it, or the name does when spaces are ignored.
 * 1. It is somewhere else in the name.
 * 2. The name has all its words, in any order; words like "restaurant" don't count. Or the whole
 *    name is part of it.
 * 3. The same with typing mistakes.
 * 4. The name has more than half of it.
 */
export function matchName(name: NameKey, typed: NameKey): number | null {
  if (!typed.joined) return 0;
  if (name.words.includes(typed.words) || name.joined.startsWith(typed.joined)) return 0;
  if (name.joined.includes(typed.joined)) return 1;

  const telling = typed.list.filter((word) => !KIND_WORDS.has(word));
  const wanted = telling.length > 0 ? telling : typed.list;
  if (wanted.every((word) => name.words.includes(` ${word}`))) return 2;

  // "Original Kayu" when "Original Kayu Nasi Kandar SS2" was typed.
  if (name.joined.length >= WHOLE_NAME && `${typed.words} `.includes(`${name.words} `)) return 2;

  // "old twon" for "OldTown"
  if (startsLike(name.joined, typed.joined)) return 3;
  if (wanted.every((word) => name.list.some((nameWord) => startsLike(nameWord, word)))) return 3;

  // With words left over, a short word with a mistake in it is most likely another word.
  const found = wanted.filter((word) =>
    name.list.some((nameWord) =>
      word.length < LONG_WORD ? nameWord.startsWith(word) : startsLike(nameWord, word),
    ),
  );
  const share = lettersIn(found) / lettersIn(wanted);
  return share > ENOUGH && found.some((word) => word.length >= 4) ? 4 : null;
}

const lettersIn = (words: string[]) => words.reduce((sum, word) => sum + word.length, 0);

/** Whether `typed` is `word`, or how it starts, with a typing mistake or two. */
function startsLike(word: string, typed: string): boolean {
  if (word.startsWith(typed)) return true;
  // The first letter is rarely wrong, and comparing every word would be slow.
  if (typed.length < 4 || word[0] !== typed[0]) return false;
  return prefixDistance(word, typed) <= (typed.length < LONG_WORD ? 1 : 2);
}

/**
 * How many letters have to be added, dropped, changed or swapped with the next one to turn
 * `typed` into `word` or the start of it.
 */
function prefixDistance(word: string, typed: string): number {
  // A longer start than this needs too many changes anyway.
  const start = word.slice(0, typed.length + 2);
  let beforeLast: number[] = [];
  let last = Array.from({ length: start.length + 1 }, (_, i) => i);
  for (let i = 1; i <= typed.length; i++) {
    const row = [i];
    for (let j = 1; j <= start.length; j++) {
      const same = typed[i - 1] === start[j - 1];
      let cost = Math.min(last[j]! + 1, row[j - 1]! + 1, last[j - 1]! + (same ? 0 : 1));
      const swapped = typed[i - 1] === start[j - 2] && typed[i - 2] === start[j - 1];
      if (i > 1 && j > 1 && swapped) cost = Math.min(cost, beforeLast[j - 2]! + 1);
      row.push(cost);
    }
    beforeLast = last;
    last = row;
  }
  return Math.min(...last);
}
