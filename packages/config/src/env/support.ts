// The donation address as configured, or null when there is none. Whether it is a real address is the support feature's check, which
// has the Bitcoin library.
export function parseSupportEnvironment(
  source: NodeJS.ProcessEnv,
): string | null {
  const value = source.SUPPORT_BITCOIN_ADDRESS?.trim() ?? "";
  return value === "" ? null : value;
}
