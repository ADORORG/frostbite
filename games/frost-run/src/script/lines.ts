import type { LeadId } from "../rules/leads.ts";

// What the heroes say, each in its own way of talking. Drafts for the owner. A word in braces is a move: it is shown as the key, the thumb
// button or the controller's button that makes it (`ui/speech.ts`).
export type Cue =
  | "begin"
  | "cage"
  | "cleared"
  | "crate"
  | "egg"
  | "grow"
  | "hit"
  | "late"
  | "lost"
  | "lucky"
  | "splash"
  | "timeUp"
  | "vision"
  | "won";

export const lines: Readonly<Record<LeadId, Readonly<Record<Cue, string>>>> = {
  hrimm: {
    begin: "Hrimm wakes. Tiny shiny things. Hrimm will have them.",
    cage: "Hah! Small fence. Big foot.",
    cleared: "All of it. In one hand. Look, whale!",
    crate: "Hrimm knocked. Door fell over.",
    egg: "Shh. Egg is warm. Hrimm is careful.",
    grow: "NOW Hrimm is big.",
    hit: "Oof. Who threw the little moon?",
    late: "Hurry, feet. Hrimm has only two.",
    lost: "Hrimm lost. The ice will remember. Again?",
    lucky: "Hrimm did not feel that one.",
    splash: "Cold bath. Hrimm did not ask for bath.",
    timeUp: "Time went. Hrimm walks on.",
    vision: "Everything slow now. Like Hrimm.",
    won: "The little birds are dancing for Hrimm!",
  },
  lumen: {
    begin: "Lamp's lit, boots are on. Let's see what the ice is hiding.",
    cage: "Forty years of digging, and I just stamp on it.",
    cleared: "Not a sparkle left behind! There she blows!",
    crate: "Lovely clean break, that. Mind the splinters.",
    egg: "Easy now, little one. You're safe with old Lumen.",
    grow: "Well now! I can see my house from here!",
    hit: "That went right through me. Most of it.",
    late: "Lamp's burning low. Shift yourself, Lumen!",
    lost: "So near the seam! One more shift, eh?",
    lucky: "Missed my hat by a whisker.",
    splash: "Brr! I drowned once already, thank you.",
    timeUp: "Whistle's gone. On to the next seam.",
    vision: "There you are. Frost can't hide from a miner.",
    won: "Best day underground since, well, ever!",
  },
  nib: {
    begin: "Shiny things! Everywhere! Can I have all of them?",
    cage: "ROAR! Did you see? It ran away in pieces!",
    cleared: "I got them ALL! Whoa, giant fish! Giant fish!",
    crate: "Achoo! Oops. Was that a crate?",
    egg: "An egg! I was one of those this morning.",
    grow: "I'm a GROWN-UP dragon now! Rrraaa!",
    hit: "Ow! No fair, I'm only little!",
    late: "Flap flap flap! Nearly out of time!",
    lost: "Aww. Can we go again? Please please please?",
    lucky: "Ha! Can't catch a dragon!",
    splash: "Glub! Wings are NOT flippers!",
    timeUp: "Aww, already? Next one's mine!",
    vision: "Ooh, sparkly ghosts!",
    won: "We won! Everybody dance like me!",
  },
  pip: {
    begin: "Scarf on tight? Right then. Off we scamper!",
    cage: "Stompy stomp! Sorry, icicles!",
    cleared: "Every last one! Oh! Hello, whale!",
    crate: "Pop! Out you come, eggy.",
    egg: "Got you. You can share my scarf.",
    grow: "Eep! Is this what tall feels like?",
    hit: "Oof! Snow in my ears!",
    late: "Quick quick quick, little feet!",
    lost: "So close! My scarf says try again.",
    lucky: "Phew! Lucky scarf took that one.",
    splash: "Brrr! That's enough swimming.",
    timeUp: "Out of time! Next floe, everyone!",
    vision: "Shh. The whole world's holding its breath.",
    won: "We did it! Look at them all dancing!",
  },
  volt: {
    begin: "Insert coin? No need. Volt is already ON.",
    cage: "Game over, icicles.",
    cleared: "Perfect round! Bonus whale!",
    crate: "Smash. Extra points for style.",
    egg: "One egg, freshly loaded.",
    grow: "Power-up! Full screen mode!",
    hit: "Bzzt! Who tilted the cabinet?",
    late: "Low battery! Go, go, go!",
    lost: "Continue? Nine. Eight. Come on, press it!",
    lucky: "Dodged. Read it and weep, snowball.",
    splash: "Water and neon do NOT mix.",
    timeUp: "Time! Loading the next level.",
    vision: "Slow motion. My best angle.",
    won: "New high score! Hit the lights!",
  },
};

// What anybody would say who has just learned a thing, or cannot find one: the feeling first, then what to do.
export const hints = {
  cage: "An egg behind bars! {grow} up big and walk right through.",
  crate: "Something's frozen in there. {shoot} the ice!",
  crystal: "I can smell mint. A crystal must be close.",
  egg: "There's a nest out by the edge, I just know it.",
  far: "It's on the other ice. {hop}, and hold it to float across!",
  ghost: "Something's hiding in the frost. {vision} will show it.",
  key: "Look up! That key wants a good {hop}.",
  learnPowers: "New tricks! {grow} to go huge, {vision} to slow the world.",
  learnSound: "Now I can {shoot}, and {duck} on the run to roll!",
  snowball: "Snowballs! {hop} over them, or just keep running.",
} as const;
export type Hint = keyof typeof hints;
