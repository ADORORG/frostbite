// HalfSipHash-2-4 (Jean-Philippe Aumasson and Daniel J. Bernstein): a small keyed hash made for small machines, checked against its authors' own
// table in the tests. It answers 64 bits, as two whole numbers of 32. The seal on a card is scrambled and closed with it.
export type Key = readonly [number, number];
type Block = readonly [number, number];

const turned = (value: number, by: number): number =>
  ((value << by) | (value >>> (32 - by))) >>> 0;

export function hashed([first, second]: Key, bytes: readonly number[]): Block {
  let a = first;
  let b = (second ^ 0xee) >>> 0;
  let c = (first ^ 0x6c796765) >>> 0;
  let d = (second ^ 0x74656462) >>> 0;
  const stir = (times: number): void => {
    for (let k = 0; k < times; k += 1) {
      a = (a + b) >>> 0;
      b = (turned(b, 5) ^ a) >>> 0;
      a = turned(a, 16);
      c = (c + d) >>> 0;
      d = (turned(d, 8) ^ c) >>> 0;
      a = (a + d) >>> 0;
      d = (turned(d, 7) ^ a) >>> 0;
      c = (c + b) >>> 0;
      b = (turned(b, 13) ^ c) >>> 0;
      c = turned(c, 16);
    }
  };
  // Four bytes at a time; the last word holds whatever is left over, and how many there were.
  const whole = bytes.length - (bytes.length % 4);
  for (let at = 0; at <= whole; at += 4) {
    let word = at === whole ? bytes.length << 24 : 0;
    for (let k = 0; k < 4; k += 1) word |= (bytes[at + k] ?? 0) << (8 * k);
    d = (d ^ word) >>> 0;
    stir(2);
    a = (a ^ word) >>> 0;
  }
  c = (c ^ 0xee) >>> 0;
  stir(4);
  const one = (b ^ d) >>> 0;
  b = (b ^ 0xdd) >>> 0;
  stir(4);
  return [one, (b ^ d) >>> 0];
}
