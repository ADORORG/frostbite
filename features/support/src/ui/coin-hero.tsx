"use client";

import { snowfall } from "@frostbite/scenes/library";
import { SceneStage, useScenes } from "@frostbite/scenes/react";

import { supportWords } from "../domain/copy.ts";

// The first screen of the support page: snow behind a turning arcade coin and the reason to drop one. The coin turns only while the
// platform's animations play, so the "Motion off" switch and a reduced-motion setting stop it with everything else.
export function CoinHero() {
  const { playback } = useScenes();
  return (
    <section aria-label={supportWords.eyebrow} className="support-hero">
      <div aria-hidden="true" className="support-hero__sky">
        <SceneStage scene={snowfall} />
      </div>
      <span
        aria-hidden="true"
        className="support-coin"
        data-moving={playback === "play"}
      >
        {supportWords.coin}
      </span>
      <p className="support-hero__eyebrow">{supportWords.eyebrow}</p>
      <h1>{supportWords.heading}</h1>
      <p className="support-hero__intro">{supportWords.intro}</p>
    </section>
  );
}
