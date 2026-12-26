import { productName } from "@repo/ui/arcade";

export const supportPath = "/support";

export const supportWords = {
  addressLabel: "Bitcoin address",
  copied: "Copied",
  copy: "Copy address",
  eyebrow: "Support us",
  failed: "Could not copy. Select the address and copy it by hand.",
  heading: "Keep the games free",
  intro: `${productName} is free to play, made by two dads building it on nights and weekends. If you're having fun, chip in what you can in bitcoin. Every bit keeps the servers running and new games coming.`,
  navigationLabel: "Support us",
  warning:
    "This is a Bitcoin mainnet address, so send real bitcoin only: coins from a test network will not arrive. A payment cannot be undone.",
} as const;
