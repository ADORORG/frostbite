import { onSessionChange } from "@frostbite/client-react";

// Asks the account again through `backend` when who is signed in may have changed: the header says the player signed out, or the player
// returns to this tab (another one may have signed in or out meanwhile). The backend tells the game and the page who the player is now. A
// failed ask leaves the page as it is (the account could not be asked, and the next save asks again). Returns the function that stops.
export function recheckOnSessionChange(backend: {
  readonly recheck: () => Promise<void>;
}): () => void {
  const ask = () => void backend.recheck().catch(() => undefined);
  const returned = () => {
    if (document.visibilityState === "visible") ask();
  };
  document.addEventListener("visibilitychange", returned);
  const stopListening = onSessionChange(ask);
  return () => {
    document.removeEventListener("visibilitychange", returned);
    stopListening();
  };
}
