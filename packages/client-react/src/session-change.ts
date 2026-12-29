// The header knows when the player signs out; a page below it that holds the player's records (a game being played) must hear of it, and
// neither may depend on the other. This is the one named signal between them: a browser event on the window, which reaches every listener on the page
// and nothing outside it. It carries no data: whoever hears it asks the server who is signed in now.
export const sessionChangeEvent = "frostbite:session-changed";

// Says the player signed out on this page (the header does; signing in is the sign-in page's, after which a page is mounted anew).
export function announceSessionChange(): void {
  window.dispatchEvent(new Event(sessionChangeEvent));
}

// Calls `listener` each time a session change is announced, until the returned function is called.
export function onSessionChange(listener: () => void): () => void {
  window.addEventListener(sessionChangeEvent, listener);
  return () => window.removeEventListener(sessionChangeEvent, listener);
}
