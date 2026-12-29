// The register of share cards. Every copy of a card that is held up carries a number of its own in fine print, and the number is its own
// entry in the register: when the copy was made, in which run, on what kind of thing, and how the run stood, sealed so that it cannot be
// read or altered by eye. Nothing is stored and nothing is sent. The same few lines that seal a number open it again.
//
// It says whether a number was made by the game and what it was made of. It is not proof against somebody who takes the game itself to
// pieces, for the key is in it; only a server could give that. And it holds nothing that says who anybody is.
const layout = [
  ["version", 3],
  // Its place in the set, from 0.
  ["card", 5],
  // Seconds since the beginning of 2026.
  ["made", 30],
  // The run it was won in, and which copy of the visit it is.
  ["session", 16],
  ["copy", 6],
  ["lead", 3],
  // 1 a phone, 2 a tablet, 3 a computer; and a mark one in every 256 of them shares.
  ["kind", 2],
  ["device", 8],
  ["score", 17],
  ["seconds", 14],
  ["colour", 7],
  ["level", 4],
  ["healed", 3],
  ["threads", 3],
  ["grade", 14],
] as const;
// What is left is nought in every true number, so a wrong letter anywhere shows: one guess in 33 million would pass.
const spare = 25n;

export type Entry = Readonly<Record<(typeof layout)[number][0], number>>;

const version = 1;
export const since = Date.UTC(2026, 0, 1) / 1_000;
// No I, L, O or U, which are read as something else.
export const letters = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const long = 32;

// Any words as a whole number of 32 bits, the same every time.
export function markOfWords(words: string, start = 0): number {
  let mark = 0x811c9dc5 ^ start;
  for (const letter of words)
    mark = Math.imul(mark ^ (letter.codePointAt(0) ?? 0), 0x01000193);
  mark = Math.imul(mark ^ (mark >>> 16), 0x85ebca6b);
  mark = Math.imul(mark ^ (mark >>> 13), 0xc2b2ae35);
  return (mark ^ (mark >>> 16)) >>> 0;
}

const key = [1, 2, 3, 4].map((one) =>
  markOfWords("under the ancestor tree, a spark in the dark", one),
);

// XXTEA over all five words at once, so every letter of a number hangs on every bit of what is in it: two copies a second apart look nothing
// alike.
const turns = 16;
const golden = 0x9e3779b9;
function scramble(words: Uint32Array, sealing: boolean): Uint32Array {
  const many = words.length;
  const at = (k: number): number => words[(k + many) % many] ?? 0;
  const mixed = (p: number, sum: number): number => {
    const [before, after] = [at(p - 1), at(p + 1)];
    return (
      (((before >>> 5) ^ (after << 2)) + ((after >>> 3) ^ (before << 4))) ^
      ((sum ^ after) + ((key[(p & 3) ^ ((sum >>> 2) & 3)] ?? 0) ^ before))
    );
  };
  for (let turn = 1; turn <= turns; turn += 1) {
    const sum = Math.imul(golden, sealing ? turn : turns + 1 - turn);
    for (let k = 0; k < many; k += 1) {
      const p = sealing ? k : many - 1 - k;
      words[p] = at(p) + (sealing ? mixed(p, sum) : -mixed(p, sum));
    }
  }
  return words;
}

const wordsOf = (bits: bigint): Uint32Array =>
  Uint32Array.from({ length: 5 }, (_, k) =>
    Number((bits >> BigInt(32 * (4 - k))) & 0xffffffffn),
  );
const bitsOf = (words: Uint32Array): bigint =>
  words.reduce((bits, word) => (bits << 32n) | BigInt(word), 0n);

// The number of a copy, in eights of four letters.
export function numberOf(entry: Omit<Entry, "version">): string {
  let bits = 0n;
  for (const [name, size] of layout) {
    const most = 2 ** size - 1;
    const value = name === "version" ? version : Math.trunc(entry[name]);
    bits = (bits << BigInt(size)) | BigInt(Math.min(most, Math.max(0, value)));
  }
  const sealed = bitsOf(scramble(wordsOf(bits << spare), true));
  return Array.from(
    { length: long },
    (_, k) => letters[Number((sealed >> BigInt(5 * (long - 1 - k))) & 31n)],
  )
    .join("")
    .replace(/(.{4})(?=.)/g, "$1 ");
}

// What a number says, however it was typed; null for one the game never made.
export function entryOf(typed: string): Entry | null {
  const plain = typed
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  if (plain.length !== long) return null;
  let sealed = 0n;
  for (const letter of plain) {
    const value = letters.indexOf(letter);
    if (value < 0) return null;
    sealed = (sealed << 5n) | BigInt(value);
  }
  let bits = bitsOf(scramble(wordsOf(sealed), false));
  if ((bits & ((1n << spare) - 1n)) !== 0n) return null;
  bits >>= spare;
  const read: Record<string, number> = {};
  for (const [name, size] of [...layout].reverse()) {
    read[name] = Number(bits & ((1n << BigInt(size)) - 1n));
    bits >>= BigInt(size);
  }
  return read.version === version ? (read as Entry) : null;
}
