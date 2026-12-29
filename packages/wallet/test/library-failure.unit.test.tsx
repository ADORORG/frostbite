// @vitest-environment jsdom
import { Component, act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import type { WalletConnectionClient } from "../src/client/connection-client.ts";
import type { ConnectionStore } from "../src/client/connection-store.ts";

const download = vi.hoisted(() => ({ failing: true, tries: 0 }));

// Stands in for the module that holds the wallet library: its download fails, as a chunk that cannot be fetched does, until it is
// said to work; then it publishes a connected wallet.
vi.mock("../src/client/live-connection.tsx", async () => {
  download.tries += 1;
  if (download.failing)
    throw new Error("Failed to fetch dynamically imported module");
  const { useEffect } = await import("react");
  const { idleConnection: idle } =
    await import("../src/client/connection-client.ts");
  return {
    default: ({ store }: { store: ConnectionStore }) => {
      useEffect(() => {
        store.publish({
          ...idle("signet", async () => undefined),
          address: "tb1qlive",
          connected: true,
        });
      });
      return null;
    },
  };
});

import {
  classifyWalletConnectionError,
  useWalletConnection,
  WalletProvider,
} from "../src/client/provider.tsx";

// What an app puts above everything (Next.js shows its error page from one): it must never be reached by a wallet that did not load.
class AppBoundary extends Component<
  { readonly children: ReactNode },
  { readonly crashed: boolean }
> {
  state = { crashed: false };
  static getDerivedStateFromError() {
    return { crashed: true };
  }
  render() {
    return this.state.crashed ? "the app's error page" : this.props.children;
  }
}

let container: HTMLElement;
let root: Root;
let seen: WalletConnectionClient | null = null;
function Probe() {
  seen = useWalletConnection();
  return <span>{seen.connected ? "connected" : "page"}</span>;
}
const settle = () =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
const mount = () =>
  act(async () => {
    root.render(
      <AppBoundary>
        <WalletProvider network="signet">
          <Probe />
        </WalletProvider>
      </AppBoundary>,
    );
  });

beforeAll(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
});
beforeEach(() => {
  localStorage.clear();
  seen = null;
  download.failing = true;
  download.tries = 0;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  // React reports the error it hands to a boundary; the tests check what is on the page instead.
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

describe("a wallet library that cannot be downloaded", () => {
  it("leaves the page as it was when a remembered wallet is being reconnected", async () => {
    localStorage.setItem("defaultWallet", "xverse");
    await mount();
    await settle();
    expect(container.textContent).toBe("page");
  });

  it("answers a connect with a failure to say so, instead of waiting for ever", async () => {
    await mount();
    const outcomes: unknown[] = [];
    await act(async () => {
      void seen?.connect("xverse").then(
        () => outcomes.push("connected"),
        (failure: unknown) => outcomes.push(failure),
      );
    });
    await settle();
    expect(outcomes).toHaveLength(1);
    expect(classifyWalletConnectionError(outcomes[0])).toMatchObject({
      kind: "library-unavailable",
    });
    expect(container.textContent).toBe("page");
  });

  it("is not fetched again while nothing asks for it", async () => {
    localStorage.setItem("defaultWallet", "xverse");
    await mount();
    await settle();
    await settle();
    expect(download.tries).toBe(1);
  });

  it("says each failed connect so, as long as the download fails", async () => {
    await mount();
    const outcomes: unknown[] = [];
    for (let at = 0; at < 2; at += 1) {
      await act(async () => {
        void seen?.connect("xverse").catch((f: unknown) => outcomes.push(f));
      });
      await settle();
    }
    expect(outcomes).toHaveLength(2);
    expect(download.tries).toBe(2);
  });

  // Last: once the download works, the module stays loaded for the rest of the file.
  it("is fetched again by the next connect, and connects once it arrives", async () => {
    localStorage.setItem("defaultWallet", "xverse");
    await mount();
    await settle();
    expect(container.textContent).toBe("page");
    expect(download.tries).toBe(1);
    download.failing = false;
    await act(async () => void seen?.connect("xverse"));
    await settle();
    expect(download.tries).toBe(2);
    expect(container.textContent).toBe("connected");
  });
});
