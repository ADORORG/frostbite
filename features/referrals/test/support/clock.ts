// The one clock of the integration tests: the platform and its simulated chain both read it, so a transaction the chain builds has not
// already expired for the platform. It starts a day ago, so what is earned now can be paid now (the pages read the real clock). Never a
// fixed date: the real clock passes it, and the tests then fail with nothing changed.
export const aDayAgo = (): Date => new Date(Date.now() - 86_400_000);
export const clock = { now: aDayAgo() };
