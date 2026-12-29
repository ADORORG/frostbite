import { defineGame } from "@frostbite/shared/games";

import { targetChains } from "../chains.ts";

const [betaTarget] = targetChains;
if (betaTarget === undefined) throw new Error("No target chain is configured.");

const once = (
  id: string,
  title: string,
  criteria: string,
  description: string,
) =>
  ({
    claimPolicy: "once",
    criteria,
    description,
    id,
    title,
    verification: "replay-verified",
  }) as const;

// WW3: Crypto Championship Wrestling. Every name, title and line here is a draft for the owners. A milestone's id is one the game's code asks
// the platform to unlock, decided by replaying the run: thirty-three on the Road (thirty-two bits of its flags, and CAT WALK from its best
// walkout) and four in the exhibition.
export const ww3Game = defineGame({
  capabilities: ["milestone:claim", "run:submit"],
  description:
    "A wrestling RPG of 259 crypto-parody wrestlers (the HUSS triplets among them), from 3 ft critters to 6 ft giants, dressed in futuristic gear, bio-tech armour, robot parts, high fashion, streetwear and samurai plate. Fly through an ancient painted cave to the Fate Gate, whose 21 symbols each call their own kind of wrestler, start as a newbie at your hometown's pad on an open island (a town of six districts, woods, hills, beaches and the sea, all of it yours to walk) among people who live there, chat, wave and run after a star, and earn your way to the Main Event at Genesis Mania: practise first (walk the Dance Studio's runway, take a class, win dance battles, and play H.O.V.E.R. in the Hover Park's bowl), train in four gyms, master 69 dances, spar at the outdoor rings, climb Mt. WAGMI (power up when you are failing and finish strong), meditate for Flow State, ride the metro stop to stop, brawl the locals who square up on the subway platform or in the arcade (no ropes, and anyone thrown into a bench or a cabinet crashes), earn $DUN for gear and a better home, and walk yourself out to every match, dancing on the beat. Once your power and badges make you a contender, the top contender calls you out: accept, sell the tickets, and see the town papered with the fight. Win it and go again: nine Genesis Manias, each roster tougher than the last. As your skills grow so does your popularity: merch and tickets pile takings up at home to collect and spend on a better home, up to the penthouse on top of the plaza's spire, with a glass elevator and a roof for private matches. In the arena, three round rings are joined by electric fences that short out, and the big screens carry the live market. Every milestone is checked by replaying your run.",
  id: "ww3",
  launch: { mode: "embedded" },
  milestones: [
    once(
      "golden-invite",
      "The Golden Invite",
      "Win the hometown showdown on the Road.",
      "The Golden Hash found you.",
    ),
    once(
      "first-finisher",
      "Finisher!",
      "Land your finisher in a Road match.",
      "The crowd came off its seats.",
    ),
    once(
      "submission-win",
      "Tap Out",
      "Win a Road match by submission.",
      "They had nowhere to go.",
    ),
    once(
      "kick-out",
      "Kick Out at Two",
      "Kick out of a pin in a Road match.",
      "Not today.",
    ),
    once(
      "reversal",
      "Reversal",
      "Reverse a move in a Road match.",
      "Read it, flipped it.",
    ),
    once(
      "high-flyer",
      "High-Flyer",
      "Land a dive off the top in a Road match.",
      "Off the top rope and onto the mark.",
    ),
    once(
      "perfect-drill",
      "Perfect Drill",
      "Earn three stars in a gym drill.",
      "Not one rep wasted.",
    ),
    once(
      "all-gyms",
      "Every Gym",
      "Train in all four gyms on one Road, the Dance Studio included.",
      "Power, speed, code and moves.",
    ),
    once(
      "tag-champs",
      "Tag Champs",
      "Win the tag team title on the Road.",
      "You and your partner, champions.",
    ),
    once(
      "mythic-art",
      "Mythic Art",
      "Win the six-way scramble on the Road.",
      "Out of six, one masterpiece.",
    ),
    once(
      "cold-storage",
      "Cold Storage",
      "Win the steel cage match on the Road.",
      "Locked in and walked out.",
    ),
    once(
      "rug-exposed",
      "Rug Exposed",
      "Win the street fight in the Rug Badlands.",
      "The rug was pulled and you stayed standing.",
    ),
    once(
      "inspection-passed",
      "Inspection Passed",
      "Pass the Commissioner's inspection.",
      "Gear, Clout and level all check out.",
    ),
    once(
      "enforcers-beaten",
      "Enforcers Beaten",
      "Beat the Commissioner's enforcers.",
      "Two on one, and you won.",
    ),
    once(
      "gas-fee",
      "Gas Fee Champion",
      "Win the ladder match for the Gas Fee title.",
      "Climbed it and grabbed it.",
    ),
    once(
      "genesis-champion",
      "Genesis Champion",
      "Win the Main Event at Genesis Mania.",
      "The biggest belt in the game.",
    ),
    once(
      "three-belts",
      "Three Belts",
      "Hold three belts on one Road.",
      "Gold on every shoulder.",
    ),
    once(
      "bet-10x",
      "Ten Times on Yourself",
      "Win a 10x side bet on yourself.",
      "Max leverage, max confidence.",
    ),
    once(
      "back-from-zero",
      "Back from Zero",
      "Win a Road match after a lost bet liquidates you.",
      "From the street to the spotlight.",
    ),
    once(
      "picks-right",
      "Called It",
      "Call both Genesis Mania undercard matches right.",
      "Two for two.",
    ),
    once(
      "untouchable",
      "Untouchable",
      "Win a Road match without being knocked down.",
      "Never hit the mat.",
    ),
    once(
      "quick-win",
      "Quick Win",
      "Win a Road match inside a minute.",
      "Bell to bell in under sixty.",
    ),
    once(
      "iron-hattrick",
      "Iron-Node Hat Trick",
      "Score three falls in a Road Iron-Node match.",
      "Three falls, one node.",
    ),
    once(
      "legacy-2500",
      "Legacy 2,500",
      "Finish a Road with a Legacy of 2,500.",
      "A name people remember.",
    ),
    once(
      "legacy-5000",
      "Legacy 5,000",
      "Finish a Road with a Legacy of 5,000.",
      "A legend of the Road.",
    ),
    once(
      "moon-shot",
      "Moon Shot",
      "Land the Moon Shot with a green candle.",
      "Sent them to the moon.",
    ),
    once(
      "rest-in-peace",
      "Laid to Rest",
      "Lay a rival to rest with a coffin.",
      "Five seconds of silence.",
    ),
    once(
      "dance-master",
      "Dance Master",
      "Master a dance in the Dance Studio.",
      "Three stars on the beat.",
    ),
    once(
      "signature-moves",
      "Signature Moves",
      "Master three dances on one Road.",
      "Ready for the showdown.",
    ),
    once(
      "penthouse",
      "Penthouse",
      "Move into the penthouse with $DUN.",
      "Up above the city lights.",
    ),
    once(
      "full-drip",
      "Full Drip",
      "Buy all five tiers of gear at the Drip Shop.",
      "Chain, shades, logos, rings and the crown.",
    ),
    once(
      "flow-state",
      "Flow State",
      "Meditate calmly three times a day for six days in a row on one Road.",
      "A shield of calm, ready for one match at a time.",
    ),
    once(
      "cat-walk",
      "CAT WALK",
      "Walk yourself down to the ring on the Road with 500 style or more.",
      "Poses on the beat, then stop and dance.",
    ),
    once(
      "showstopper",
      "SHOWSTOPPER",
      "Beat all three of the Dance Studio's battle dancers on the Road.",
      "Answer every move on its beat.",
    ),
    once(
      "bowl-boss",
      "BOWL BOSS",
      "Beat all three of the Hover Park's riders at H.O.V.E.R. on the Road.",
      "Land their tricks; set hard ones of your own.",
    ),
    once(
      "ninth-mania",
      "NINTH MANIA",
      "Win the main event of the ninth Genesis Mania on one Road.",
      "Nine times to the top, each roster tougher than the last.",
    ),
    once(
      "exhibition-win",
      "Exhibition Winner",
      "Win an exhibition match.",
      "Any match, any wrestler.",
    ),
    once(
      "scramble-survivor",
      "Scramble Survivor",
      "Win an exhibition scramble.",
      "Last one standing in the chaos.",
    ),
    once(
      "cage-escape",
      "Cage Escape",
      "Escape a steel cage in an exhibition.",
      "Out the door first.",
    ),
    once(
      "ladder-climb",
      "Top of the Ladder",
      "Win an exhibition ladder match.",
      "Grabbed the prize from the top.",
    ),
  ],
  network: betaTarget.chainId,
  rewards: { templateId: "game-rewards", templateVersion: "1.0.0" },
  schemaVersion: 1,
  summary:
    "Crypto championship wrestling: three electric rings, a live market of power-ups, 69 dances and the Road to Genesis Mania.",
  tags: ["action", "rhythm", "strategy"],
  title: "WW3: Crypto Championship Wrestling",
  verification: {
    replay: {
      id: "ww3",
      sha256:
        "4fe5a420bee3c9547e4fb51373ac4ecfe1461fd7d6ab7fc1f4e76fa1d3669541",
      version: 1,
    },
  },
  version: "0.1.0",
});
