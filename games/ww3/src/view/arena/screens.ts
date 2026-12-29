import {
  BoxGeometry,
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  type Texture,
} from "three";

import type { MatchState } from "../../rules/match/types.ts";
import { feedWords, headlines, items } from "../../ui/feed-words.ts";
import { lettering, makeCanvas, type Ink } from "../canvas.ts";
import { metal } from "../clay.ts";
import type { Tape } from "../vhs.ts";

// The three big screens hung over the far stands: the market on the left (the WW3 index as candles, green and red, with the headline's
// verdict stamped over it), the live match in the middle (a second camera's picture, or the VHS tape when there is no match), and the
// news wire on the right (what just broke and what it dropped, a ticker of the night's headlines, the tape between them).

export type Middle =
  | { readonly kind: "tape" }
  | { readonly kind: "live"; readonly texture: Texture }
  | {
      readonly kind: "card";
      readonly title: string;
      readonly line: string;
      readonly colours: readonly [string, string];
    };

export interface Screens {
  readonly group: Group;
  // What the middle screen shows: the tape, the live camera, or a name card.
  middle(next: Middle): void;
  update(dt: number, match: MatchState | null): void;
}

const width = 512;
const height = 288;

function framed(texture: Texture | null, x: number, turn: number): Group {
  const holder = new Group();
  const screen = new Mesh(
    new PlaneGeometry(7.2, 4.05),
    new MeshBasicMaterial({ color: "#ffffff", fog: false, map: texture }),
  );
  const rim = new Mesh(new BoxGeometry(7.7, 4.5, 0.3), metal("#2a2a34"));
  rim.position.z = -0.2;
  holder.add(screen, rim);
  holder.position.set(x, 6.2, -16 + Math.abs(x) * 0.35);
  holder.rotation.y = turn;
  return holder;
}

function market(
  ink: Ink,
  prices: readonly number[],
  news: number,
  since: number,
): void {
  ink.fillStyle = "#0b0716";
  ink.fillRect(0, 0, width, height);
  ink.strokeStyle = "rgba(127, 240, 224, 0.12)";
  for (let y = 40; y < height; y += 40) {
    ink.beginPath();
    ink.moveTo(0, y);
    ink.lineTo(width, y);
    ink.stroke();
  }
  const low = Math.min(...prices, 9_000);
  const high = Math.max(...prices, 11_000);
  const yOf = (price: number): number =>
    250 - ((price - low) / Math.max(1, high - low)) * 190;
  const per = 6;
  for (let at = 0; at + per <= prices.length; at += per) {
    const slice = prices.slice(at, at + per);
    const open = slice[0] ?? 0;
    const close = slice[slice.length - 1] ?? 0;
    const x = 16 + (at / per) * 12;
    ink.fillStyle = close >= open ? "#39e07a" : "#ff4b5c";
    ink.fillRect(
      x + 4,
      yOf(Math.max(...slice)),
      2,
      Math.max(2, yOf(Math.min(...slice)) - yOf(Math.max(...slice))),
    );
    ink.fillRect(
      x,
      Math.min(yOf(open), yOf(close)),
      10,
      Math.max(3, Math.abs(yOf(open) - yOf(close))),
    );
  }
  const last = prices[prices.length - 1] ?? 10_000;
  const first = prices[0] ?? last;
  const change = ((last - first) / Math.max(1, first)) * 100;
  ink.font = "bold 22px monospace";
  ink.textAlign = "left";
  ink.fillStyle = "#efe3c8";
  ink.fillText(`${feedWords.index} ${last.toLocaleString("en-US")}`, 14, 28);
  ink.fillStyle = change >= 0 ? "#39e07a" : "#ff4b5c";
  ink.textAlign = "right";
  ink.fillText(
    `${change >= 0 ? "▲" : "▼"} ${Math.abs(change).toFixed(1)}%`,
    width - 14,
    28,
  );
  if (news >= 0 && since < 4) {
    const [title = ""] = headlines[news] ?? [];
    ink.globalAlpha = Math.min(1, (4 - since) * 1.5);
    lettering(
      ink,
      title,
      width / 2,
      height / 2,
      54,
      [0, 3, 5].includes(news) ? "#39e07a" : "#ff4b5c",
      "Impact, sans-serif",
    );
    ink.globalAlpha = 1;
  }
}

function wire(
  ink: Ink,
  seen: readonly number[],
  since: number,
  tape: HTMLCanvasElement | null,
  time: number,
): void {
  ink.fillStyle = "#0b0716";
  ink.fillRect(0, 0, width, height);
  const news = seen[seen.length - 1] ?? -1;
  if (news < 0 || since > 10) {
    if (tape !== null) ink.drawImage(tape, 0, 0, width, height - 34);
    lettering(ink, feedWords.live, width / 2, 24, 22, "#f2c74a", "monospace");
  } else {
    const [title = "", line = ""] = headlines[news] ?? [];
    ink.fillStyle = "#e0464a";
    ink.fillRect(0, 18, 190, 40);
    lettering(
      ink,
      feedWords.breaking,
      95,
      38,
      26,
      "#ffffff",
      "Impact, sans-serif",
    );
    lettering(ink, title, width / 2, 116, 50, "#f2c74a", "Impact, sans-serif");
    ink.font = "20px sans-serif";
    ink.textAlign = "center";
    ink.fillStyle = "#efe3c8";
    ink.fillText(line, width / 2, 178, width - 40);
  }
  ink.fillStyle = "#f2c74a";
  ink.fillRect(0, height - 34, width, 34);
  ink.fillStyle = "#1a0a2a";
  ink.font = "bold 18px monospace";
  ink.textAlign = "left";
  const ticker = [
    feedWords.ticker,
    ...seen.map((kind) => headlines[kind]?.[0] ?? ""),
    ...items.map(([name]) => name),
  ].join("  ·  ");
  const scroll = (time * 90) % (ticker.length * 11 + width);
  ink.fillText(ticker, width - scroll, height - 11);
}

export function createScreens(tapes: readonly Tape[]): Screens {
  const group = new Group();
  const left = makeCanvas(width, height);
  const right = makeCanvas(width, height);
  const leftTexture = left === null ? null : new CanvasTexture(left.canvas);
  const rightTexture = right === null ? null : new CanvasTexture(right.canvas);
  const middle = framed(tapes[1]?.texture ?? null, 0, 0);
  group.add(
    framed(leftTexture, -8.2, 0.42),
    middle,
    framed(rightTexture, 8.2, -0.42),
  );
  const middleScreen = middle.children[0];
  const prices: number[] = [];
  const seen: number[] = [];
  let lastNews = -1;
  let newsAt = 0;
  let time = 0;
  let since = 1;
  const tapeCanvas = (): HTMLCanvasElement | null => {
    const image: unknown = tapes[2]?.texture?.image;
    return image instanceof HTMLCanvasElement ? image : null;
  };
  const card = makeCanvas(width, height);
  const cardTexture = card === null ? null : new CanvasTexture(card.canvas);
  const put = (texture: Texture | null): void => {
    if (!(middleScreen instanceof Mesh)) return;
    const material: unknown = middleScreen.material;
    if (!(material instanceof MeshBasicMaterial) || material.map === texture)
      return;
    material.map = texture;
    material.needsUpdate = true;
  };
  return {
    group,
    middle(next) {
      if (next.kind === "live") return put(next.texture);
      if (next.kind === "tape" || card === null || cardTexture === null)
        return put(tapes[1]?.texture ?? null);
      const back = card.ink.createLinearGradient(0, 0, width, height);
      back.addColorStop(0, "#1a0a2a");
      back.addColorStop(1, next.colours[0]);
      card.ink.fillStyle = back;
      card.ink.fillRect(0, 0, width, height);
      lettering(
        card.ink,
        next.title,
        width / 2,
        height / 2 - 20,
        next.title.length > 14 ? 40 : 56,
        next.colours[1],
      );
      lettering(card.ink, next.line, width / 2, height / 2 + 48, 24, "#efe3c8");
      cardTexture.needsUpdate = true;
      put(cardTexture);
    },
    update(dt, match) {
      time += dt;
      since += dt;
      if (match !== null && match.newsAt !== lastNews && match.news >= 0) {
        lastNews = match.newsAt;
        newsAt = time;
        seen.push(match.news);
        if (seen.length > 6) seen.shift();
        for (const tape of tapes) tape.burst();
      }
      if (since < 0.1) return;
      since = 0;
      prices.push(
        match?.price ??
          10_000 +
            Math.round(Math.sin(time * 0.7) * 300 + Math.sin(time * 2.3) * 120),
      );
      if (prices.length > 228) prices.shift();
      if (left !== null && leftTexture !== null) {
        market(left.ink, prices, seen[seen.length - 1] ?? -1, time - newsAt);
        leftTexture.needsUpdate = true;
      }
      if (right !== null && rightTexture !== null) {
        wire(right.ink, seen, time - newsAt, tapeCanvas(), time);
        rightTexture.needsUpdate = true;
      }
    },
  };
}
