import {
  freshProgress,
  restore,
  withSound,
  type Progress,
} from "@frostbite/game-sdk/best-progress";
import { createGameClient } from "@frostbite/game-sdk/client";
import { trackProgress } from "@frostbite/game-sdk/track-progress";

// The smallest game that keeps a best and a music setting and follows the player: what `describeFollowsPlayerChange` asks of a game.
const client = createGameClient();
const best = document.getElementById("best");
const music = document.querySelector<HTMLElement>('[data-sound="music"]');
let progress: Progress = freshProgress;

function show(): void {
  if (best !== null) best.textContent = String(progress.best);
  if (music !== null)
    music.textContent = progress.sound.music ? "Music on" : "Music off";
}

music?.addEventListener("click", () => {
  progress = withSound(progress, {
    ...progress.sound,
    music: !progress.sound.music,
  });
  show();
  void client.progress.save({ best: progress.best, sound: progress.sound });
});

void client.ready().then(() =>
  trackProgress(client, restore, (next) => {
    progress = next;
    show();
  }),
);
