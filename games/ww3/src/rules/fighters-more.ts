import { parseRows } from "./fighter-rows.ts";

// The fun and hidden roster, the Legends and the Commissioner's two enforcers, in the same shape as the main roster.
export const funRows = parseRows([
  // Satoshi Falls
  "senor-alkane falls 1 H 6 8 8 6 10 moonsault suplex rana",
  "runa-stone falls 2 P 8 5 6 8 7 driver elbowdrop slam",
  "inscription-ike falls 1 S 6 7 7 6 9 cutter legdrop chop",
  "lady-lightning falls 0 H 5 10 8 5 8 spear rana superkick",
  "tap-root falls 3 P 9 3 6 10 5 chokeslam sleeper backbreaker",
  "stacy-stacks falls 1 T 6 7 9 6 7 clutch suplex flurry",
  "mempool-monster falls 3 B 9 2 4 10 7 bearhug splash shoulder",
  "dusty falls 0 H 3 10 7 4 8 dropkick snapmare flurry",
  "fee-spike falls 1 B 8 7 5 6 8 driver spear knee",
  "hodl-holt falls 2 P 8 4 6 9 7 bearhug spinebuster shoulder",
  // Cypherpunk Undercity
  "merkle-root undercity 2 T 7 4 8 8 6 crab suplex dropkick",
  "sha-hasher undercity 3 P 10 3 5 9 6 powerbomb lariat chop",
  "key-keeper undercity 1 T 6 6 9 7 6 sleeper armbar snapmare",
  "twelve-word undercity 1 T 6 7 8 6 7 driver neckbreaker chop",
  "contract-exec undercity 2 T 7 5 8 8 5 slam armbar superkick",
  "hard-fork undercity 1 B 7 7 6 7 7 backbreaker lariat neckbreaker",
  "gas-gouger undercity 2 B 8 5 5 8 7 driver bearhug knee",
  "zk-zed undercity 0 H 5 9 9 5 6 cutter armdrag superkick",
  // The Meme Swamp
  "dee-ogee swamp 1 S 6 7 5 7 10 slam spinebuster forearm",
  "hound-wif-hat swamp 1 B 7 6 5 7 9 spinebuster lariat suplex",
  "bonk-hammerhead swamp 2 B 8 5 5 8 8 headbutt splash dropkick",
  "bouncy-hippo swamp 2 B 8 4 4 9 10 spear splash shoulder",
  "pop-jaw-kitty swamp 0 H 5 10 7 4 9 forearm flurry dropkick",
  "nutty-squirrel swamp 0 H 4 10 8 4 9 ddt snapmare crossbody",
  "froggo swamp 1 H 6 8 6 6 9 splash rana superkick",
  "rare-ribbit swamp 0 H 5 9 7 5 8 cutter rana dropkick",
  "swamp-boss swamp 3 P 9 3 5 9 8 powerbomb splash lariat",
  "pudge-waddleton swamp 2 S 7 6 6 8 10 belly splash chop",
  // The Social
  "wagmi-wally social 1 S 6 7 6 7 10 belly lariat flurry",
  "fomo-flo social 0 H 5 10 6 5 8 spear rana flurry",
  "fud-fiend social 2 B 8 5 6 8 8 driver sleeper lariat",
  "down-bad-bennie social 1 B 7 6 5 8 8 ddt bearhug headbutt",
  "trust-me-bro-tony social 1 S 6 6 5 6 10 powerbomb superkick neckbreaker",
  "paper-hands-petey social 0 H 4 10 7 4 7 clutch dropkick snapmare",
  "diamond-hands-diane social 2 P 8 5 6 10 8 clutch spinebuster chop",
  "wen-moon-wendy social 0 H 5 10 7 5 9 spear dropkick rana",
]);

export const legendRows = parseRows([
  "shhh-toshi genesis 1 T 9 9 10 9 10 driver elbowdrop superkick",
  "node-runner genesis 1 T 7 7 9 8 8 suplex crab forearm",
  "papa-pizza-day genesis 2 S 8 5 6 8 10 splash powerbomb chop",
  "byzantine-general genesis 2 T 8 5 9 9 8 powerbomb armbar lariat",
  "block-zero genesis 3 P 10 3 6 10 8 chokeslam headbutt bearhug",
  "cypherpunk genesis 1 T 7 8 9 7 8 sleeper rana forearm",
  "commissioner-gavel genesis 2 T 8 5 9 9 7 powerbomb lariat snapmare",
  "the-whale genesis 3 P 10 3 5 10 9 splash bearhug chop",
  "the-halvening genesis 2 P 9 5 7 9 8 cutter slam forearm",
  "double-spend genesis 1 B 7 8 7 7 8 ddt rana superkick",
  "fifty-one genesis 2 B 9 5 6 9 8 powerbomb headbutt lariat",
  "treasury-titan genesis 3 P 10 5 7 10 9 powerbomb spear bearhug",
]);

export const npcRows = parseRows([
  "enforcer-red-tape genesis 2 B 8 4 5 8 4 clutch slam forearm",
  "enforcer-fine-print genesis 2 T 7 5 7 8 4 crab neckbreaker superkick",
]);

// The HUSS triplets, last of all: whoever was numbered before they turned up keeps their number.
export const hussRows = parseRows([
  "huss hype 1 S 8 7 5 8 10 lariat splash headbutt",
  "also-huss hype 1 H 5 10 7 6 10 moonsault dropkick flurry",
  "still-huss hype 3 P 10 3 5 10 9 powerbomb bearhug chop",
]);
