import { productName } from "@repo/ui/arcade";

export const supportPath = "/support";

export const supportWords = {
  addressLabel: "Bitcoin address",
  coin: "₿",
  copied: "Copied",
  copy: "Copy address",
  eyebrow: "Insert coin",
  failed: "Could not copy. Select the address and copy it by hand.",
  heading: "Keep the games free",
  intro: `${productName} is free to play, made by two dads building it on nights and weekends. If you're having fun, chip in what you can in bitcoin. Every bit keeps the servers running and new games coming.`,
  navigationLabel: "Insert coin, keep it free",
  perksHeading: "What your coin keeps going",
  slotHeading: "The coin slot",
  warning:
    "This is a Bitcoin mainnet address, so send real bitcoin only: coins from a test network will not arrive. A payment cannot be undone.",
} as const;

export const supportPerks = [
  {
    text: "The games, your saves and the leaderboards stay online.",
    title: "Servers running",
  },
  {
    text: "More cabinets for the arcade, built on nights and weekends.",
    title: "New games",
  },
  {
    text: "Playing costs nothing, whether or not you drop a coin.",
    title: "Free to play",
  },
] as const;
