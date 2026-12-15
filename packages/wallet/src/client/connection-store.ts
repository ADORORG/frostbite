import type { WalletConnectionClient } from "./connection-client.ts";

// Where the wallet connection lives between the app and the wallet library. The library is fetched only when something needs it
// (a wallet is remembered, or someone asks to connect), so the app reads the connection from here: an idle one until the library
// has loaded and published its own.
export interface ConnectionState {
  readonly live: WalletConnectionClient | null;
  // Whether the library has been asked for.
  readonly wanted: boolean;
  // Set when the library could not be downloaded, until it is asked for again.
  readonly failure: Error | null;
  // Which try at loading the library this is; asking again after a failure starts a new one.
  readonly attempt: number;
}

export interface ConnectionStore {
  get(): ConnectionState;
  publish(live: WalletConnectionClient | null): void;
  subscribe(listener: () => void): () => void;
  // Asks for the library to be loaded. Asking again changes nothing, unless the last try failed: then it starts a new try.
  wake(): void;
  // Says the library could not be downloaded: whoever waits in `whenLive` is turned away with `error`.
  fail(error: Error): void;
  // Resolves with the library's connection once it is published and `ready` says of it that it is settled, or with whatever is
  // published `timeoutMs` after a connection was first published (the library says for itself that a wallet is missing). The
  // time the library takes to arrive does not count. Rejects with the failure if the library cannot be downloaded.
  whenLive(
    ready?: (live: WalletConnectionClient) => boolean,
    timeoutMs?: number,
  ): Promise<WalletConnectionClient>;
}

export function createConnectionStore(): ConnectionStore {
  let state: ConnectionState = {
    attempt: 0,
    failure: null,
    live: null,
    wanted: false,
  };
  const listeners = new Set<() => void>();
  const set = (next: ConnectionState) => {
    state = next;
    for (const listener of [...listeners]) listener();
  };
  return {
    get: () => state,
    publish: (live) => {
      if (live === state.live) return;
      set({ ...state, live });
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    fail: (failure) => {
      if (state.failure === null) set({ ...state, failure });
    },
    wake: () => {
      if (state.failure !== null)
        set({
          ...state,
          attempt: state.attempt + 1,
          failure: null,
          wanted: true,
        });
      else if (!state.wanted) set({ ...state, wanted: true });
    },
    whenLive: (ready = () => true, timeoutMs = 0) =>
      new Promise((resolve, reject) => {
        let waited = timeoutMs <= 0;
        let timer: ReturnType<typeof setTimeout> | undefined;
        // Resolves with the connection once it is published and settled, or, after the wait, however it is; rejects if the library failed.
        function check() {
          const { failure, live } = state;
          if (failure !== null) {
            clearTimeout(timer);
            listeners.delete(check);
            reject(failure);
            return;
          }
          if (live === null) return;
          if (!waited)
            timer ??= setTimeout(() => {
              waited = true;
              check();
            }, timeoutMs);
          if (!(waited || ready(live))) return;
          clearTimeout(timer);
          listeners.delete(check);
          resolve(live);
        }
        listeners.add(check);
        check();
      }),
  };
}
