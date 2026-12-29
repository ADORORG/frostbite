// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { WalletConnectionClient } from "../src/client/connection-client.ts";
import { noConnectedAccountMessage } from "../src/client/connection-errors.ts";

const connect = vi.fn(async () => undefined);
const disconnect = vi.fn();
const vendor = vi.hoisted(() => ({
  wallets: Object.fromEntries(
    [
      "binance",
      "keplr",
      "leather",
      "magic-eden",
      "okx",
      "op_net",
      "orange",
      "oyl",
      "phantom",
      "sparrow",
      "tokeo",
      "unisat",
      "wizz",
      "xverse",
    ].map((provider) => [
      provider,
      { name: provider, url: `https://${provider}.example` },
    ]),
  ),
}));
const state = {
  address: "tb1qcandidate",
  // The library's client, built a moment after it mounts.
  client: {},
  connect,
  connected: false,
  disconnect,
  signMessage: vi.fn(async () => "signature"),
  signPsbt: vi.fn(),
  hasBinance: false,
  hasKeplr: false,
  hasLeather: false,
  hasMagicEden: false,
  hasOkx: false,
  hasOpNet: false,
  hasOrange: false,
  hasOyl: false,
  hasPhantom: false,
  hasSparrow: false,
  hasTokeo: false,
  hasUnisat: false,
  hasWizz: false,
  hasXverse: true,
  isConnecting: false,
  network: "signet",
  provider: undefined,
};

// Every settings object the library was mounted with. It builds a new client for each new one.
const configs = vi.hoisted(() => new Set<object>());

vi.mock("@omnisat/lasereyes-react", () => ({
  LaserEyesProvider: ({
    children,
    config,
  }: {
    readonly children: React.ReactNode;
    readonly config: object;
  }) => {
    configs.add(config);
    return children;
  },
  SUPPORTED_WALLETS: vendor.wallets,
  useLaserEyes: () => state,
}));

import LaserEyesBridge, {
  useLiveWalletConnection as useWalletConnection,
} from "../src/client/live-connection.tsx";
import { createConnectionStore } from "../src/client/connection-store.ts";

let captured: WalletConnectionClient | null = null;
function Probe() {
  captured = useWalletConnection();
  return <span>probe</span>;
}

describe("normalized wallet connection client", () => {
  beforeAll(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  });
  beforeEach(() => {
    captured = null;
    connect.mockClear();
    disconnect.mockClear();
    vendor.wallets.xverse = {
      name: "xverse",
      url: "https://xverse.example",
    };
    Reflect.set(state, "provider", undefined);
  });

  it("is not there until the library has built its client, whose calls would do nothing before", () => {
    Reflect.set(state, "client", null);
    renderToStaticMarkup(<Probe />);
    expect(captured).toBeNull();
    Reflect.set(state, "client", {});
    renderToStaticMarkup(<Probe />);
    expect(captured).not.toBeNull();
  });

  it("mounts the library with the same settings however often it is drawn, so it keeps its client", () => {
    const store = createConnectionStore();
    const container = document.createElement("div");
    const root = createRoot(container);
    const draw = (network: "mainnet" | "signet") =>
      act(() =>
        root.render(<LaserEyesBridge network={network} store={store} />),
      );
    draw("signet");
    draw("signet");
    expect(configs.size).toBe(1);
    draw("mainnet");
    expect([...configs]).toEqual([
      { network: "signet" },
      { network: "mainnet" },
    ]);
    act(() => root.unmount());
  });

  it("maps provider availability and delegates lifecycle calls", async () => {
    renderToStaticMarkup(<Probe />);
    if (captured === null) throw new Error("Expected captured wallet client");
    expect(captured.isInstalled("xverse")).toBe(true);
    expect(captured.isInstalled("unisat")).toBe(false);
    expect(captured.installationUrl("xverse")).toBe("https://xverse.example");
    await captured.connect("xverse");
    captured.disconnect();
    expect(connect).toHaveBeenCalledWith("xverse");
    expect(disconnect).toHaveBeenCalledOnce();
  });

  it("normalizes an active provider and rejects missing vendor metadata", () => {
    Reflect.set(state, "provider", "xverse");
    renderToStaticMarkup(<Probe />);
    if (captured === null) throw new Error("Expected captured wallet client");
    expect(captured.provider).toBe("xverse");
    Reflect.deleteProperty(vendor.wallets, "xverse");
    expect(() => captured?.installationUrl("xverse")).toThrow(
      "no installation URL",
    );
  });

  it("requires a connected account and signs only for its current address", async () => {
    renderToStaticMarkup(<Probe />);
    if (captured === null) throw new Error("Expected captured wallet client");
    await expect(captured.signMessage("message")).rejects.toThrow(
      noConnectedAccountMessage,
    );
    Reflect.set(state, "connected", true);
    await expect(captured.signMessage("message")).rejects.toThrow(
      noConnectedAccountMessage,
    );
    Reflect.set(state, "provider", "xverse");
    Reflect.set(state, "address", "");
    await expect(captured.signMessage("message")).rejects.toThrow(
      noConnectedAccountMessage,
    );
    Reflect.set(state, "address", "tb1qcandidate");
    await expect(captured.signMessage("message")).resolves.toBe("signature");
    expect(state.signMessage).toHaveBeenCalledWith("message", {
      toSignAddress: "tb1qcandidate",
      protocol: "bip322",
    });
    Reflect.set(state, "connected", false);
  });

  it("asks the connected wallet to sign the given inputs with its own address, finalised and not sent", async () => {
    renderToStaticMarkup(<Probe />);
    if (captured === null) throw new Error("Expected captured wallet client");
    await expect(captured.signPsbt("psbt", [0])).rejects.toThrow(
      noConnectedAccountMessage,
    );
    Reflect.set(state, "connected", true);
    Reflect.set(state, "provider", "xverse");
    Reflect.set(state, "address", "");
    await expect(captured.signPsbt("psbt", [0])).rejects.toThrow(
      noConnectedAccountMessage,
    );
    Reflect.set(state, "address", "tb1qcandidate");
    state.signPsbt.mockResolvedValueOnce({
      signedPsbtBase64: "signed-base64",
      signedPsbtHex: "signed-hex",
    });
    await expect(captured.signPsbt("psbt", [0, 2])).resolves.toBe(
      "signed-base64",
    );
    expect(state.signPsbt).toHaveBeenCalledWith({
      broadcast: false,
      finalize: true,
      inputsToSign: [
        { address: "tb1qcandidate", index: 0 },
        { address: "tb1qcandidate", index: 2 },
      ],
      tx: "psbt",
    });
    // A wallet that sent the transaction, or answered nothing, is not trusted.
    state.signPsbt.mockResolvedValueOnce({
      signedPsbtBase64: "a",
      signedPsbtHex: "b",
      txId: "sent",
    });
    await expect(captured.signPsbt("psbt", [0])).rejects.toThrow("broadcast");
    state.signPsbt.mockResolvedValueOnce(undefined);
    await expect(captured.signPsbt("psbt", [0])).rejects.toThrow("incomplete");
    Reflect.set(state, "connected", false);
  });
});
