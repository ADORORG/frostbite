"use client";

import { useState } from "react";

import { ArcadeActionButton } from "../primitives/arcade-action-button.tsx";

const shownForMs = 2_000;

export interface CopyButtonWords {
  readonly copied: string;
  readonly copy: string;
  readonly failed: string;
}

// Copies a text the page also shows. It says "copied" only after the browser accepted it; a browser that refuses is told so, and the
// text stays on the page to select by hand.
export function CopyButton({
  text,
  words,
}: {
  readonly text: string;
  readonly words: CopyButtonWords;
}) {
  const [result, setResult] = useState<"copied" | "failed" | null>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setResult("copied");
    } catch {
      setResult("failed");
    }
    window.setTimeout(() => setResult(null), shownForMs);
  };
  return (
    <>
      <ArcadeActionButton onClick={() => void copy()} tone="mint">
        {result === "copied" ? words.copied : words.copy}
      </ArcadeActionButton>
      <span aria-live="polite" className="copy-button__live">
        {result === null ? "" : words[result]}
      </span>
    </>
  );
}
