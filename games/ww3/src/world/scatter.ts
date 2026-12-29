// A number from 0 to 1 for each whole number, always the same: what is scattered over the island lies in the same place in every run.
export function scatter(n: number, salt = 0): number {
  let value = Math.imul(n + 1, 0x9e3779b1) ^ Math.imul(salt + 7, 0x85ebca6b);
  value = Math.imul(value ^ (value >>> 15), 0x2c1b3c6d);
  value = Math.imul(value ^ (value >>> 12), 0x297a2d39);
  return ((value ^ (value >>> 15)) >>> 0) / 4_294_967_296;
}
