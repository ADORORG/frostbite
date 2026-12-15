// What a wallet action says when there is no connected account to act for, said once for the live connection and for the placeholder shown
// while the wallet library loads.
export const noConnectedAccountMessage =
  "A connected wallet account is required.";

// What a connect fails with when the wallet library itself could not be downloaded (a lost connection, a chunk that is gone after a
// release), as opposed to a wallet that refused or is missing.
export class WalletLibraryUnavailableError extends Error {
  constructor(options?: ErrorOptions) {
    super("The wallet library could not be loaded.", options);
    this.name = "WalletLibraryUnavailableError";
  }
}
