import { validateBitcoinAddress } from "./bitcoin/address.ts";

// An address the platform may show for donations: real money on the main network, in its canonical form, or null. A feature asks this
// and stays clear of the chain family's own code.
export function parseDonationAddress(candidate: string): string | null {
  const checked = validateBitcoinAddress(candidate, "mainnet");
  return checked.ok ? checked.value.address : null;
}
