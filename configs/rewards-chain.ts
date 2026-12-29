import { join } from "node:path";

import type { Aged } from "@frostbite/cache";
import { cacheIndexing } from "@frostbite/chain/indexing";
import { createStatusReadings } from "@frostbite/chain/status-readings";
import {
  InvalidAddressError,
  type AddressBalance,
} from "@frostbite/chain/ports";
import {
  createConfiguredRegistry,
  feeCeiling,
  type ConfiguredChain,
  type FeeSourceSettings,
  type FetchLike,
  type GetLike,
} from "@frostbite/chain/configured";
import {
  chainRefSchema,
  type ChainConfig,
  type ChainRef,
  type FeeRate,
  type FundingPolicy,
  type IndexingStatus,
} from "@frostbite/shared/chain";
import type { RewardsChainEnvironment } from "@repo/config/rewards-chain";

import { feeSourceStartupCheck } from "./rewards-startup.ts";
import { betaChain, type BetaChain } from "./chains.ts";
import { defaultFeeTargetBlocks, rewardsPolicy } from "./rewards-policy.ts";

// What the process provides, so a test can stand in for the network, the clock and the disk.
export interface RewardsPlatform {
  readonly fetch: FetchLike;
  // A plain GET, for the public fee source.
  readonly get: GetLike;
  readonly now: () => Date;
  readonly random: (length: number) => Uint8Array;
  readonly readFile: (path: string) => Promise<Uint8Array>;
  // Where the operator is told of something that works but is not as set (the fee fallback being used). Absent: nobody is told.
  readonly warn?: (message: string) => void;
}

// The six things claims and staff administration use on a chain, each reached through the registry's neutral ports.
type RewardsPorts = ReturnType<typeof portsOf>;

// The rewards chain as the games' claims and staff administration see it: the ports they use on a chain, and the most a step may pay.
export interface RewardsChain {
  chain(chain: ChainRef): {
    readonly funding: FundingPolicy;
    readonly ports: RewardsPorts;
  } | null;
  // The chain as anyone may see how far its indexer has read: its name, and the reading (which rejects where the node cannot be asked).
  readonly followed: {
    // Whether this is an address on the chain, in its notation; nothing is looked up for one that is not.
    accepts(address: string): boolean;
    // What an address holds on the chain (see `ChainObserver.balance`).
    balance(address: string): Promise<AddressBalance>;
    readonly displayName: string;
    // What the chain's fee market quotes for each block target, with when it was read: a reading a failing node could not renew is
    // served, aged, for a while.
    feeRates(targets: readonly number[]): Promise<Aged<readonly FeeRate[]>>;
    indexing(): Promise<IndexingStatus>;
    // The height of the chain's tip alone (see `ChainStatusConfig`).
    tipHeight(): Promise<number>;
    // The most one step may pay in fees, in satoshis.
    readonly maxFeeSats: number;
  };
  // Looks at the fee explorer chosen, which nothing else would look at until someone's first step. Rejects, saying which setting and why,
  // when it cannot be read and no fallback rate is set; the server then does not start.
  startupCheck(): Promise<void>;
}

// The chain's record: every operation held to the confirmations decided for the beta's test network, and the gate the policy states.
// `beta` is the deployment's chain unless a test names another.
export function chainConfig(beta: BetaChain = betaChain): ChainConfig {
  const finality = {
    kind: "confirmations",
    required: rewardsPolicy.testChainConfirmations,
  } as const;
  const option = beta.chain;
  return {
    chainId: option.chainId,
    confirmations: {
      deploy: finality,
      mint: finality,
      "mint-milestone": finality,
      "publish-template": finality,
      "define-milestone": finality,
      "set-claims-paused": finality,
      "pay-batch": finality,
      transfer: finality,
    },
    displayName: option.displayName,
    enabled: true,
    family: option.family,
    releaseGate: rewardsPolicy.testChainReleaseGate,
    role: option.role,
  };
}

// Where this chain's fee levels come from: the adapter the operator chose (its address for the network is its own), and the operator's
// rate in its place when it cannot be read.
function feeSourceSettings(
  environment: RewardsChainEnvironment,
  platform: RewardsPlatform,
  beta: BetaChain,
): FeeSourceSettings {
  const { feeSource } = environment;
  return {
    adapter: feeSource.adapter,
    fallbackSatPerVb: feeSource.fallbackSatPerVb,
    fetch: platform.get,
    network: beta.network,
    ...(platform.warn === undefined
      ? {}
      : {
          onFallback: (reason) =>
            platform.warn?.(
              `The fee source ${feeSource.adapter} could not be read (${reason}); REWARDS_FEE_RATE_SAT_VB is used.`,
            ),
        }),
    timeoutMs: feeExplorerTimeoutMs(
      environment.rpcTimeoutMs,
      feeSource.fallbackSatPerVb !== null,
    ),
  };
}

// The time the fee explorer is given: the deployment's limit, or less when a fallback rate is set and could take over (see the policy).
export function feeExplorerTimeoutMs(
  rpcTimeoutMs: number,
  hasFallback: boolean,
): number {
  return hasFallback
    ? Math.min(rpcTimeoutMs, rewardsPolicy.feeExplorerWithFallbackMs)
    : rpcTimeoutMs;
}

function configuredChain(
  environment: RewardsChainEnvironment,
  platform: RewardsPlatform,
  beta: BetaChain,
  feeApi: FeeSourceSettings,
): ConfiguredChain {
  const directory = environment.templatesDirectory;
  return {
    adapter: {
      kind: "bitcoin-alkanes",
      settings: {
        administration:
          directory === null
            ? null
            : {
                maxCodeBytes: rewardsPolicy.maxTemplateCodeBytes,
                maxDrawingBytes: rewardsPolicy.maxDrawingBytes,
                random: platform.random,
                read: (crate) =>
                  platform.readFile(join(directory, `${crate}.wasm`)),
                templates: rewardsPolicy.templates,
              },
        chain: chainRefSchema.parse(beta.chain.chainId),
        feeApi,
        feeReuseMs: rewardsPolicy.feeReuseMs,
        maxPreviewBytes: rewardsPolicy.maxPreviewBytes,
        network: beta.network,
        now: platform.now,
        rpc: {
          fetch: platform.fetch,
          headers: environment.rpcHeaders,
          timeoutMs: environment.rpcTimeoutMs,
          url: environment.rpcUrl,
        },
        transactions: {
          changeDustSats: rewardsPolicy.changeDustSats,
          claimOutputSats: rewardsPolicy.claimOutputSats,
          feeSpeeds: rewardsPolicy.feeSpeeds,
          feeTargetBlocks: defaultFeeTargetBlocks,
          lifetimeMs: rewardsPolicy.lifetimeMs,
          random: platform.random,
          templateSequence: rewardsPolicy.templateSequence,
        },
      },
    },
    config: chainConfig(beta),
  };
}

function portsOf(
  registry: ReturnType<typeof createConfiguredRegistry>,
  platform: RewardsPlatform,
  chain: ChainRef,
) {
  return {
    addressCodec: registry.port(chain, "addressCodec"),
    broadcaster: registry.port(chain, "broadcaster"),
    builder: registry.port(chain, "builder"),
    contracts: registry.port(chain, "contracts"),
    // Every page of the site shows how far the indexer has read, so the node is asked once in a while and not once a visitor.
    observer: cacheIndexing(registry.port(chain, "observer"), {
      now: platform.now,
      ttlMs: rewardsPolicy.indexingReadingMs,
    }),
    rewards: registry.port(chain, "rewards"),
  };
}

// The fee ceiling as a page is told it, a plain number of satoshis. One too large to be a plain number is a mistake in the
// settings, refused when the chain is made rather than told wrongly.
function ceilingSats(maxFeeSats: bigint): number {
  if (maxFeeSats > BigInt(Number.MAX_SAFE_INTEGER))
    throw new Error("REWARDS_MAX_FEE_SATS is larger than a page can be told.");
  return Number(maxFeeSats);
}

// The rewards chain for a deployment's settings, or null where none is set. While the policy keeps the chain's release gate closed
// it is not offered at all, so nothing is built, sent or watched on it.
export function createRewardsChain(
  environment: RewardsChainEnvironment | null,
  platform: RewardsPlatform,
  beta: BetaChain = betaChain,
): RewardsChain | null {
  if (environment === null) return null;
  const served = chainRefSchema.parse(beta.chain.chainId);
  const feeApi = feeSourceSettings(environment, platform, beta);
  const configured = configuredChain(environment, platform, beta, feeApi);
  const registry = createConfiguredRegistry([configured]);
  const ports = portsOf(registry, platform, served);
  // What the public status shows is read from the node itself, one reading for every visitor, and kept for a while when the node fails.
  const status = createStatusReadings(
    registry.port(served, "observer"),
    served,
    {
      now: platform.now,
      onRefreshFailed: (key) =>
        platform.warn?.(
          `The chain status could not refresh its ${key} reading; the last one is shown.`,
        ),
      policy: rewardsPolicy.statusReadings,
    },
  );
  const offered = registry.broadcastAllowed(served)
    ? { funding: feeCeiling(configured, environment.maxFeeSats), ports }
    : null;
  return {
    chain: (chain) => (chain === served ? offered : null),
    startupCheck: () => feeSourceStartupCheck(environment, feeApi),
    // Reading how far the indexer has come moves nothing, so it does not wait on the release gate that guards sending.
    followed: {
      accepts: (address) => {
        try {
          ports.addressCodec.parse(served, address);
          return true;
        } catch (error) {
          if (error instanceof InvalidAddressError) return false;
          throw error;
        }
      },
      balance: (address) => ports.observer.balance(served, address),
      displayName: configured.config.displayName,
      feeRates: status.feeRates,
      indexing: status.indexing,
      tipHeight: status.tipHeight,
      maxFeeSats: ceilingSats(environment.maxFeeSats),
    },
  };
}
