"use client";

import type {} from "../vendor/lasereyes-react.d.ts";

import {
  LaserEyesProvider,
  SUPPORTED_WALLETS,
  useLaserEyes,
} from "@omnisat/lasereyes-react";
import { useEffect, useMemo } from "react";

import { requireSignedPsbt } from "../bridge/laser-eyes-signer.ts";
import type { WalletNetwork } from "../contracts.ts";
import type { WalletConnectionClient } from "./connection-client.ts";
import { noConnectedAccountMessage } from "./connection-errors.ts";
import type { ConnectionStore } from "./connection-store.ts";
import type { LaserEyesProviderId } from "../conformance/contracts.ts";

// Core 0.0.85 maps this normalized protocol to UniSat's "bip322-simple" and Xverse BIP322.
const laserEyesBip322Protocol = "bip322";

function providerAvailability(
  state: ReturnType<typeof useLaserEyes>,
  provider: LaserEyesProviderId,
): boolean {
  const availability = {
    binance: state.hasBinance,
    keplr: state.hasKeplr,
    leather: state.hasLeather,
    "magic-eden": state.hasMagicEden,
    okx: state.hasOkx,
    op_net: state.hasOpNet,
    orange: state.hasOrange,
    oyl: state.hasOyl,
    phantom: state.hasPhantom,
    sparrow: state.hasSparrow,
    tokeo: state.hasTokeo,
    unisat: state.hasUnisat,
    wizz: state.hasWizz,
    xverse: state.hasXverse,
  } as const satisfies Readonly<Record<LaserEyesProviderId, boolean>>;
  return availability[provider];
}

// The library's connection, or null until it has built its client (a moment after it mounts): until then its calls, connect
// included, answer without doing anything.
export function useLiveWalletConnection(): WalletConnectionClient | null {
  const state = useLaserEyes();
  const installationUrl = (provider: LaserEyesProviderId): string => {
    const wallet = SUPPORTED_WALLETS[provider];
    if (wallet === undefined) {
      throw new Error(`LaserEyes has no installation URL for ${provider}.`);
    }
    return wallet.url;
  };
  // Signing needs an account that is connected and has an address; both signing paths check the same thing.
  const requireConnectedAccount = (): void => {
    if (
      !state.connected ||
      state.provider === undefined ||
      state.address.length === 0
    )
      throw new Error(noConnectedAccountMessage);
  };
  if (state.client === null) return null;
  return {
    address: state.address,
    connected: state.connected,
    connecting: state.isConnecting,
    network: state.network,
    provider: state.provider ?? null,
    publicKey: state.publicKey,
    connect: state.connect,
    disconnect: state.disconnect,
    signMessage: async (message) => {
      requireConnectedAccount();
      return state.signMessage(message, {
        toSignAddress: state.address,
        protocol: laserEyesBip322Protocol,
      });
    },
    signPsbt: async (psbt, inputs) => {
      requireConnectedAccount();
      const signed = await requireSignedPsbt(
        await state.signPsbt({
          broadcast: false,
          finalize: true,
          inputsToSign: inputs.map((index) => ({
            address: state.address,
            index,
          })),
          tx: psbt,
        }),
      );
      return signed.psbtBase64;
    },
    isInstalled: (provider) => providerAvailability(state, provider),
    installationUrl,
  };
}

// Reads the library's state and publishes it to the store the rest of the app reads. It renders nothing.
function Publisher({ store }: { readonly store: ConnectionStore }) {
  const client = useLiveWalletConnection();
  useEffect(() => store.publish(client));
  useEffect(() => () => store.publish(null), [store]);
  return null;
}

// The only place the wallet library is mounted. It is loaded on demand, so a page that never needs a wallet never fetches it.
export default function LaserEyesBridge({
  network,
  store,
}: {
  readonly network: WalletNetwork;
  readonly store: ConnectionStore;
}) {
  // The library builds a new client for every new settings object, which would strand a call made on the old one.
  const config = useMemo(() => ({ network }), [network]);
  return (
    <LaserEyesProvider config={config}>
      <Publisher store={store} />
    </LaserEyesProvider>
  );
}
