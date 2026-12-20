import { attachGameHost } from "@frostbite/game-sdk/attach";
import {
  createGameHost,
  type GameHost,
  type HostedGame,
  type ClaimsService,
  type RunsService,
} from "@frostbite/game-sdk/host";
import type { WalletInfo } from "@frostbite/game-sdk/protocol";
import type { GameClaimState } from "@frostbite/shared/games";
import { createLocalBackend } from "@frostbite/game-sdk/local-backend";
import {
  createSyncedBackend,
  type AccountPort,
  type SyncStatus,
} from "@frostbite/game-sdk/synced-backend";
import { useAnalytics } from "@frostbite/client-react";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type RefObject,
} from "react";

import { createAccountPort } from "../client/account-sync.ts";
import { newBestWatcher } from "../domain/best-score.ts";
import { browserStorage } from "./browser-storage.ts";
import { createClaimsService } from "../client/claims-port.ts";
import { createRunsService } from "../client/runs-port.ts";
import { countRuns } from "./game-analytics.ts";
import { recheckOnSessionChange } from "./recheck-on-session-change.ts";
import { useHostEvents } from "./use-host-events.ts";
import { useKeyForwarding } from "./use-key-forwarding.ts";
import { useUnchanged } from "./use-unchanged.ts";
import {
  noProgress,
  watchRecords,
  type MilestoneProgress,
  type UnlockedMilestones,
} from "./watch-records.ts";

export type { MilestoneProgress, UnlockedMilestones };

// How long a "milestone reached" notice stays up.
export const toastMs = 6_000;

// Connects the game running in `frame` to the platform, then starts it: the page, not the game, owns the player's storage. The
// game is identified by the window the message came from, because a sandboxed frame has no origin to check.
export function useGameSession(
  game: HostedGame,
  frame: RefObject<HTMLIFrameElement | null>,
  src: string,
  accountFor: (gameId: string) => AccountPort = createAccountPort,
  // `title` names the game on a message it asks the page to show. `wallet` is what the player has connected;
  // undefined for a game that cannot see a wallet at all. `onPlayerLeft` tells the page to drop what it holds of an account
  // the player is no longer signed in to.
  page: {
    readonly connectWallet?: () => void;
    readonly onPlayerLeft?: () => void;
    readonly title: string;
    readonly wallet?: WalletInfo | null;
  } = { title: game.id },
  // How the game reaches the platform to start and settle replay-verified runs.
  runsFor: (gameId: string) => RunsService = createRunsService,
  // How the game asks the platform to start a claim of a milestone. The default has nowhere to show the claim to the player yet,
  // so a game is told claims are not supported rather than that one was requested.
  claimsFor: (
    gameId: string,
    wallet: () => WalletInfo | null,
  ) => ClaimsService = (gameId, walletOf) =>
    createClaimsService({ gameId, wallet: walletOf }),
) {
  const [unlocked, setUnlocked] = useState<UnlockedMilestones>({});
  const [progress, setProgress] = useState<MilestoneProgress>(noProgress);
  const [connected, setConnected] = useState(false);
  const [kept, setKept] = useState(true);
  const [sync, setSync] = useState<SyncStatus>("local");
  const [toast, setToast] = useState<string | null>(null);
  // The best score the player has just beaten, kept until they beat it again; none until they do.
  const [newBest, setNewBest] = useState<number | null>(null);
  // Counts the restarts of the game: each one is a new session.
  const [round, setRound] = useState(0);
  const { id } = game;
  // The session is restarted (and the game reloaded) when these change, so only a real change may look like one.
  const { capabilities, milestones } = useUnchanged({
    capabilities: game.capabilities,
    milestones: game.milestones,
  });
  const { connectWallet, title, wallet } = page;
  // Whether the page can open the chooser at all is fixed for the page; the function itself is read when asked.
  const canConnect = connectWallet !== undefined;
  const host = useRef<GameHost | null>(null);
  // Read when the game asks, so a wallet that connects later is seen without restarting the game.
  const walletNow = useRef(wallet);
  useEffect(() => {
    walletNow.current = wallet;
  }, [wallet]);
  const connectNow = useRef(connectWallet);
  useEffect(() => {
    connectNow.current = connectWallet;
  }, [connectWallet]);
  // The account is looked up when the session starts, not whenever the function that finds it is a new one: a
  // session restarted by a re-render would reload the game and lose what the player was doing.
  const remoteFor = useEffectEvent((gameId: string) => accountFor(gameId));
  const analytics = useAnalytics();
  const playerLeft = useEffectEvent(() => page.onPlayerLeft?.());
  const runsOf = useEffectEvent((gameId: string) =>
    countRuns(runsFor(gameId), analytics, gameId),
  );
  const claimsOf = useEffectEvent((gameId: string) =>
    claimsFor(gameId, () => walletNow.current ?? null),
  );

  useEffect(() => {
    const element = frame.current;
    const target = element?.contentWindow;
    if (element === null || target === null || target === undefined) return;
    const session = browserStorage();
    const local = createLocalBackend({
      gameId: id,
      storage: session.storage,
    });
    let toastTimer: ReturnType<typeof setTimeout> | undefined;
    const show = (text: string) => {
      clearTimeout(toastTimer);
      setToast(text);
      toastTimer = setTimeout(() => setToast(null), toastMs);
    };
    // True once this session is over (the page is going, or another session took its place): nothing of it reaches the page or the frame again.
    let over = false;
    let stop = () => {};
    // An account was left: the game is cut off before the next player's records are written, and started again, so that nothing it holds in
    // memory (a run under way, the best it loaded) is saved for someone else. The page drops what it shows of the account.
    const restart = () => {
      stop();
      setConnected(false);
      setUnlocked({});
      setProgress(noProgress);
      setNewBest(null);
      setToast(null);
      setSync("local");
      playerLeft();
      setRound((last) => last + 1);
    };
    // The browser keeps the copy the game uses; the account is synced behind it when someone is signed in.
    // Told to the game when sign-in replaces this browser's id with the account's; the host drops it for a game
    // that has not said ready, and such a game asks and is answered with the account's id.
    const backend = createSyncedBackend({
      local,
      onIdentity: (identity) => {
        if (over) return;
        host.current?.emit("player.changed", identity);
        records.playerChanged();
      },
      onLeft: restart,
      onStatus: (status) => {
        if (!over) setSync(status);
      },
      remote: remoteFor(id),
    });
    const records = watchRecords({
      announce: show,
      backend,
      milestones,
      onRecords: (found) => {
        setKept(session.kept);
        setProgress(found.progress);
        setUnlocked(found.unlocked);
      },
    });
    records.refresh();
    // The game's best is read from the progress it loads and saves (no game has to say it): a save that beats the one loaded is a new best.
    const watcher = newBestWatcher();
    const watched: typeof backend = {
      ...backend,
      loadProgress: async () => {
        const loaded = await backend.loadProgress();
        watcher.loaded(loaded);
        return loaded;
      },
      saveProgress: async (state, now) => {
        const best = watcher.saved(state);
        if (best !== null) setNewBest(best);
        return backend.saveProgress(state, now);
      },
    };
    const hosted = createGameHost({
      backend: watched,
      game: { capabilities, id, milestones },
      onEvent: (event) => {
        if (event.type === "ready") setConnected(true);
        if (
          event.type === "milestone-unlocked" ||
          event.type === "milestone-counted" ||
          event.type === "milestone-progress" ||
          event.type === "run-verified"
        )
          records.refresh();
      },
      // The frame has no origin of its own, so the only address a message to it can name is "*". It carries
      // only this game's own data, and goes to the one window the page created.
      push: (message) => target.postMessage(message, "*"),
      // A session that is over answers nothing more: the window it would reach may by then hold the game started after it.
      reply: (message) => {
        if (!over) target.postMessage(message, "*");
      },
      // The game's words are shown as the game's: a message from it must not pass for the platform's.
      services: {
        claims: claimsOf(id),
        runs: runsOf(id),
        toast: (message) => show(`${title}: ${message}`),
        wallet: () => walletNow.current ?? null,
        // Offered only when the page has a way to open the chooser; otherwise the game is told it is unavailable.
        ...(canConnect ? { connectWallet: () => connectNow.current?.() } : {}),
      },
    });
    host.current = hosted;
    const stopListening = recheckOnSessionChange(backend);
    const detach = attachGameHost({
      frame: target,
      host: hosted,
      listenOn: window,
    });
    stop = () => {
      clearTimeout(toastTimer);
      host.current = null;
      stopListening();
      detach();
    };
    // The game is started only now, so the host is already listening when it first speaks. Started any
    // earlier (by the markup the server sent) its opening message could arrive before the page is ready, and
    // be lost. Setting the address again, even to the same one, loads the game afresh.
    element.setAttribute("src", src);
    return () => {
      over = true;
      stop();
    };
  }, [canConnect, capabilities, frame, id, milestones, round, src, title]);

  useHostEvents(host, frame, wallet);
  useKeyForwarding(host, connected);

  // Tells the game how a claim is going; dropped for a game that did not declare `milestone:claim`.
  const emitClaim = useCallback(
    (milestoneId: string, state: GameClaimState) =>
      host.current?.emit("claim.changed", { id: milestoneId, state }),
    [],
  );
  return {
    connected,
    emitClaim,
    kept,
    newBest,
    progress,
    sync,
    toast,
    unlocked,
  };
}
