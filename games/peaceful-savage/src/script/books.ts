// The books on Daddy's shelves that can be taken down and read: each a cover, and a few openings, a picture on the left and the words on the
// right. Original words, a draft for the owner; the facts in the inventors' book are true.
export type Engraving =
  | "atom"
  | "coil"
  | "galaxy"
  | "hands"
  | "moon"
  | "signal"
  | "thread"
  | "tower"
  | "tree";

export interface Book {
  // Its leather, and the colour of its label.
  readonly colour: string;
  readonly label: string;
  readonly pages: readonly {
    readonly picture: Engraving;
    readonly words: string;
  }[];
  readonly title: string;
}

export const library: readonly Book[] = [
  {
    colour: "#7a2230",
    label: "#1c1430",
    pages: [
      {
        picture: "atom",
        words:
          "I was eleven when I made it: three hoops of wire, and one small light in the middle.",
      },
      {
        picture: "hands",
        words:
          "Nobody asked me to. I only wanted to see what the quiet inside a thing looks like.",
      },
      {
        picture: "moon",
        words:
          "It is still turning. Some lights are only waiting for the right hand to hold them.",
      },
    ],
    title: "The Atom on the Windowsill",
  },
  {
    colour: "#14606a",
    label: "#5a1420",
    pages: [
      {
        picture: "hands",
        words:
          "Cup, to hold what is heavy. Comb, to go through a tangle slowly, one strand at a time.",
      },
      {
        picture: "thread",
        words:
          "Knot, to tie yourself to the ones you love. Knock, to ask before you come in.",
      },
      {
        picture: "galaxy",
        words:
          "Split, to make room. Let-Go, to open your hands and see what chooses to stay.",
      },
    ],
    title: "Six Keys for Two Hands",
  },
  {
    colour: "#2d4a24",
    label: "#5c3a10",
    pages: [
      {
        picture: "coil",
        words:
          "A sly snake is somebody's old hurt in a costume. It says the thing you are most afraid of.",
      },
      {
        picture: "hands",
        words:
          "Do not chase it, and do not believe it. Sit down low where it can see you, and answer it true.",
      },
      {
        picture: "thread",
        words:
          "Once somebody has listened, it turns to gold, and leaves you a thread to weave with.",
      },
    ],
    title: "A Field Guide to Sly Snakes",
  },
  {
    colour: "#5a3416",
    label: "#123c3a",
    pages: [
      {
        picture: "tree",
        words:
          "Put your ear to the bark and wait. An old tree talks at the speed of rings.",
      },
      {
        picture: "moon",
        words:
          "It hums the names in the order they were loved, and it has never once left anybody out.",
      },
      {
        picture: "galaxy",
        words:
          "Hum back if you like. It does not mind a wrong note. It minds a held one.",
      },
    ],
    title: "Songs the Tree Keeps",
  },
  {
    colour: "#5c2a7c",
    label: "#142a5c",
    pages: [
      {
        picture: "galaxy",
        words:
          "First, find a galaxy. There is one in most people's hair, if the light is right.",
      },
      {
        picture: "moon",
        words:
          "Fold it in half along the bright part. Mind the planets. Fold it again, and breathe on it.",
      },
      {
        picture: "atom",
        words:
          "Keep it in your pocket. When a day is too small for you, take it out and unfold it.",
      },
    ],
    title: "How to Fold a Galaxy",
  },
  {
    colour: "#1f3566",
    label: "#6a4a12",
    pages: [
      {
        picture: "signal",
        words:
          "Garrett Morgan was granted his patent for a three-way traffic signal in 1923.",
      },
      {
        picture: "atom",
        words:
          "Elijah McCoy held more than fifty patents, and most of them were for keeping engines oiled.",
      },
      {
        picture: "moon",
        words:
          "Benjamin Banneker worked out the paths of the sun and moon himself, and printed them in an almanac.",
      },
    ],
    title: "Hands That Made Things",
  },
  {
    colour: "#8a5a1a",
    label: "#3a1030",
    pages: [
      {
        picture: "tower",
        words:
          "Rule one: a step at a time. The top of a tower is only the last of a lot of bottoms.",
      },
      {
        picture: "hands",
        words:
          "Rule two: breathe in the middle. The middle is where towers fall down, and people too.",
      },
      {
        picture: "atom",
        words:
          "Rule three: show somebody. A thing you made alone gets taller when you show it.",
      },
    ],
    title: "The Builder's Notebook",
  },
  {
    colour: "#3a3f48",
    label: "#6a1c2c",
    pages: [
      {
        picture: "moon",
        words:
          "One night the colours went to sleep, and the house forgot what it was a picture of.",
      },
      {
        picture: "tree",
        words:
          "Somebody small went from room to room and touched things gently, until each one remembered.",
      },
      {
        picture: "galaxy",
        words:
          "That is all it ever took. That is all it ever takes. Good morning, says the kitchen.",
      },
    ],
    title: "The Night the Colours Slept",
  },
];
