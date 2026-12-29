import { hashed, type Key } from "./cipher.ts";

// A seal: some whole numbers packed into bits, scrambled, and closed with a check, so that one bit changed anywhere and it says nothing at all. It is
// written in letters and digits, five bits to each, or drawn as small bars.
export type Bits = readonly number[];
export interface Seal {
  readonly bits: Bits;
  readonly code: string;
}

// Letters and digits that cannot be taken for one another (no I, L, O or U); read back, those are forgiven.
const letters = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const bitsOf = (value: number, long: number): number[] =>
  Array.from(
    { length: long },
    (_, k) => Math.trunc(value / 2 ** (long - 1 - k)) % 2,
  );
const valueOf = (bits: Bits): number =>
  bits.reduce((sum, bit) => sum * 2 + bit, 0);
export const lettersOf = (value: number, many: number): string =>
  codeOf(bitsOf(value, many * 5));
export const codeOf = (bits: Bits): string =>
  Array.from(
    { length: Math.trunc(bits.length / 5) },
    (_, k) => letters[valueOf(bits.slice(k * 5, k * 5 + 5))] ?? "",
  ).join("");
export function bitsIn(code: string): Bits | null {
  const plain = code
    .toUpperCase()
    .replace(/[IL]/gu, "1")
    .replace(/O/gu, "0")
    .replace(/[^0-9A-Z]/gu, "");
  const places = [...plain].map((letter) => letters.indexOf(letter));
  return places.includes(-1)
    ? null
    : places.flatMap((place) => bitsOf(place, 5));
}

// In the open at the head of every seal: a number never used before, which is what makes two copies of one card differ. And the least the check
// is: one made-up seal in four thousand million would pass it.
export const nonceBits = 24;
const checkBits = 32;

export interface Sealer<Name extends string> {
  // How many bits a seal is.
  readonly long: number;
  seal(values: Readonly<Record<Name, number>>, nonce: number): Seal;
  // What a seal says, a number at a time, or null if it is not one of ours.
  open(bits: Bits | null): ((name: Name) => number) | null;
}

// Every number that is sealed, always in this order, and the bits it is given; one too large for them is cut down to what they hold.
export function createSealer<Name extends string>(
  fields: readonly (readonly [Name, number])[],
  word: string,
): Sealer<Name> {
  const bytes = [...new TextEncoder().encode(word)];
  const scramble: Key = hashed([1, 2], bytes);
  const close: Key = hashed([3, 4], bytes);
  const inside = fields.reduce((sum, [, wide]) => sum + wide, 0);
  // (Filled up to whole letters.)
  const check = checkBits + ((5 - ((nonceBits + inside + checkBits) % 5)) % 5);
  const long = nonceBits + inside + check;
  const spread = (blocks: readonly Key[]): number[] =>
    blocks.flatMap(([one, two]) => [...bitsOf(one, 32), ...bitsOf(two, 32)]);
  const padded = (bits: Bits, nonce: number): number[] => {
    const pad = spread(
      Array.from({ length: Math.ceil(inside / 64) }, (_, k) =>
        hashed(scramble, [nonce >>> 16, (nonce >>> 8) & 255, nonce & 255, k]),
      ),
    );
    return bits.map((bit, k) => bit ^ (pad[k] ?? 0));
  };
  const checkOf = (bits: Bits): number[] =>
    spread([hashed(close, bits)]).slice(0, check);
  return {
    long,
    open(bits) {
      if (bits === null || bits.length !== long) return null;
      const body = bits.slice(0, nonceBits + inside);
      if (checkOf(body).join("") !== bits.slice(body.length).join(""))
        return null;
      const plain = padded(
        body.slice(nonceBits),
        valueOf(body.slice(0, nonceBits)),
      );
      let at = 0;
      const said = new Map(
        fields.map(([name, wide]) => [
          name,
          valueOf(plain.slice(at, (at += wide))),
        ]),
      );
      return (name) => said.get(name) ?? 0;
    },
    seal(values, nonce) {
      const plain = fields.flatMap(([name, wide]) =>
        bitsOf(
          Math.max(0, Math.min(2 ** wide - 1, Math.trunc(values[name]))),
          wide,
        ),
      );
      const body = [...bitsOf(nonce, nonceBits), ...padded(plain, nonce)];
      const bits = [...body, ...checkOf(body)];
      return { bits, code: codeOf(bits) };
    },
  };
}
