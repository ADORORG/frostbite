import { parseRows } from "./fighter-rows.ts";

// The rest of the compendium's roster: more of the projects, the NFT titans, the meme coins and the Social's slang crowd, then the
// Legends of the first cards and the early market. The same shape as the main roster; their words and looks are in `src/roster/`.
// Drafts for the owners.
export const classicRows = parseRows([
  // Satoshi Falls
  "big-block-bo falls 3 P 9 3 5 9 7 chokeslam slam lariat",
  // The Foundry
  "sync-thetix foundry 1 T 6 7 8 6 7 ddt rana flurry",
  "cam-pound foundry 2 T 7 5 8 8 6 suplex clutch forearm",
  "eddie-dot-eth foundry 1 S 6 7 7 6 8 ddt rana chop",
  // Exchange Row
  "kane-koo exchange 2 B 8 5 6 8 6 chokeslam lariat headbutt",
  "gabe-gateway exchange 1 T 7 6 7 7 7 ddt suplex forearm",
  "oscar-okay exchange 2 B 8 5 6 8 7 powerbomb spinebuster lariat",
  // Cypherpunk Undercity
  "teller-troy undercity 1 T 6 6 8 7 6 crab neckbreaker forearm",
  "bandleader-ben undercity 1 B 7 6 6 7 7 lariat suplex chop",
  "hori-zen undercity 1 T 6 7 8 6 6 clutch snapmare knee",
  "abby-interface undercity 0 H 5 9 8 5 7 cutter rana superkick",
  "uma-arbiter undercity 1 T 6 6 9 7 7 armbar slam chop",
  "percy-search undercity 1 S 6 7 7 6 8 neckbreaker dropkick chop",
  "dane-dunes undercity 1 T 6 6 9 6 6 crab suplex superkick",
  "mari-messa undercity 1 T 6 7 8 6 7 clutch neckbreaker flurry",
  "icebox undercity 3 P 9 2 5 10 5 bearhug chokeslam lariat",
  // Interchain Isles
  "nico-neo isles 1 T 6 7 8 6 7 ddt armbar superkick",
  "vinny-vee isles 2 P 8 5 6 8 7 slam lariat bearhug",
  "zill-shard isles 1 H 6 8 7 6 7 splash rana flurry",
  "quinton-q isles 2 T 7 5 8 7 6 backbreaker armbar knee",
  "winky-wink isles 0 H 5 9 7 5 9 dropkick rana flurry",
  // Mint Harbor
  "ape-yawn harbor 2 B 8 4 5 8 8 slam lariat headbutt",
  "ape-stretch harbor 2 B 8 4 5 8 8 suplex splash chop",
  "infinity harbor 1 H 6 8 7 6 8 moonsault suplex dropkick",
  "enji-forge harbor 2 P 8 5 6 8 6 powerbomb slam headbutt",
  "first-mate-floor harbor 1 S 6 7 6 7 8 suplex lariat chop",
  "martian-punk harbor 0 H 5 9 8 5 8 cutter dropkick flurry",
  "daily-dax harbor 1 S 6 7 7 6 9 powerbomb elbowdrop chop",
  "red-bean-ronin harbor 1 T 6 8 9 6 7 cutter rana superkick",
  "rainbow-dot harbor 0 H 5 9 7 5 9 moonsault rana flurry",
  "y2k-yumi harbor 0 H 5 9 7 5 9 dropkick rana flurry",
  "flow-fifi harbor 1 T 6 7 9 6 8 crab neckbreaker superkick",
  "glitch-skull harbor 1 B 7 7 7 6 8 driver dropkick knee",
  "mass-merger harbor 3 P 10 3 5 10 7 bearhug splash headbutt",
  "mana-manny harbor 1 S 6 7 6 7 8 powerbomb lariat forearm",
  "clone-x9 harbor 1 T 7 7 8 6 7 spear suplex superkick",
  "hoot harbor 0 H 5 9 8 5 8 moonsault rana flurry",
  "glyph-larva harbor 1 T 6 6 9 6 6 clutch suplex chop",
  // The Rug Badlands
  "red-light-rory badlands 1 T 6 7 7 6 8 clutch dropkick knee",
  "brise-breeze badlands 0 H 5 10 7 5 7 superkick flurry rana",
  "zombie-lunk badlands 2 B 8 4 5 10 7 bearhug headbutt lariat",
  "bandwidth-bandit badlands 1 B 7 7 6 6 8 lariat suplex knee",
  // The Meme Swamp
  "sheb-shibby swamp 1 S 6 7 5 7 9 slam lariat forearm",
  "gassy-gus swamp 2 S 7 5 5 8 10 dropkick splash headbutt",
  "mew-claw swamp 0 H 5 10 8 4 9 cutter flurry dropkick",
  "floofy-viking swamp 2 B 8 5 6 8 8 splash lariat headbutt",
  // The Social
  "self-hype-sy social 1 S 6 7 5 7 10 powerbomb lariat forearm",
  "round-trip-ronald social 0 H 5 9 6 5 8 moonsault rana dropkick",
  "exit-liquidity-lou social 1 B 7 6 6 7 8 clutch knee lariat",
  "nfa-nick social 1 T 6 6 8 6 7 armbar snapmare chop",
  "buy-high-sally social 0 H 5 9 6 5 8 moonsault dropkick flurry",
  "number-go-up-nate social 2 P 8 5 5 8 9 powerbomb spear lariat",
  "few-understand-felix social 1 T 6 7 9 6 7 ddt rana superkick",
  "stay-poor-stan social 2 S 7 5 6 8 9 slam chokeslam chop",
]);

export const classicLegendRows = parseRows([
  "privacy-pirate genesis 1 B 8 8 7 8 8 driver lariat chop",
  "grayson-scale genesis 2 T 8 5 9 9 7 suplex clutch forearm",
  "vee-cee-vance genesis 1 S 7 7 8 7 9 powerbomb superkick chop",
  "castor genesis 2 T 8 7 8 8 7 belly suplex forearm",
  "pollux genesis 2 T 8 7 8 7 8 spinebuster suplex superkick",
  "royal-ribbit genesis 2 S 8 5 7 9 10 splash belly chop",
  "quantum-octagon genesis 1 T 7 8 10 6 7 crab rana superkick",
  "curio-collector genesis 1 S 7 7 8 8 8 suplex clutch chop",
  "midnight-moonkitty genesis 1 B 7 9 7 7 8 cutter flurry superkick",
  "spell-knight genesis 2 T 9 5 8 9 7 powerbomb armbar lariat",
]);
