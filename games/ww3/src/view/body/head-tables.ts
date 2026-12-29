import type { Species } from "../../roster/looks.ts";

// Each species' head as lines of sculpting (the format is explained in `heads.ts`): a person's skull, cheeks, nose, jaw and ears; a
// dog's snout and pricked ears; a frog's wide mouth; a dragon's horns.

export const tables: Readonly<Partial<Record<Species, string>>> = {
  human: `
e 0 .105 -.002 .077 .096 .1 skin head
e 0 .065 -.05 .064 .06 .055 skin head
e 0 .055 .03 .066 .07 .06 skin head
e 0 .098 .078 .052 .011 .014 skin head
c 0 .085 .09 0 .055 .107 .009 skin head
b 0 .05 .107 .016 skin head
e 0 .03 .07 .035 .022 .024 skin head:.6,jaw:.4
e 0 -.006 .066 .031 .022 .024 skin jaw
2b .045 .06 .06 .021 skin head
2b .031 .077 .086 .018 skin head neg
2b .014 .045 .097 .011 skin head
2c .06 .035 0 .024 0 .062 .017 skin jaw:.7,head:.3
2e .078 .068 -.004 .011 .026 .017 skin head`,
  ape: `
e 0 .115 -.012 .085 .09 .095 skin head
e 0 .1 .07 .078 .02 .028 skin head
e 0 .045 .078 .062 .047 .047 muzzle head:.6,jaw:.4
e 0 .006 .066 .052 .03 .04 muzzle jaw
2b .015 .062 .12 .009 muzzle head neg
2b .088 .085 0 .024 skin head
2b .05 .055 .05 .03 skin head
2b .031 .075 .082 .017 skin head neg`,
  dog: `
e 0 .11 -.01 .08 .085 .085 skin head
c 0 .065 .05 0 .052 .12 .036 muzzle head
b 0 .06 .155 .017 horn head
e 0 .022 .09 .035 .018 .042 muzzle jaw
2b .05 .06 .05 .036 muzzle head
2c .05 .17 -.01 .066 .228 -.005 .019 skin head hard`,
  cat: `
e 0 .105 -.005 .086 .08 .08 skin head
e 0 .055 .074 .042 .026 .03 muzzle head:.7,jaw:.3
b 0 .07 .1 .01 horn head
2b .046 .055 .055 .033 skin head
2c .045 .165 0 .07 .232 -.005 .021 skin head hard`,
  fox: `
e 0 .105 -.008 .082 .078 .08 skin head
c 0 .062 .06 0 .046 .14 .03 muzzle head:.8,jaw:.2
b 0 .05 .172 .013 horn head
2b .062 .045 .03 .04 muzzle head
2c .05 .16 -.01 .086 .252 -.01 .025 skin head hard`,
  squirrel: `
e 0 .11 0 .08 .08 .08 skin head
2b .05 .05 .05 .046 muzzle head:.7,jaw:.3
b 0 .06 .09 .026 muzzle head
b 0 .068 .113 .009 horn head
2c .045 .165 -.02 .056 .208 -.02 .018 skin head hard`,
  hippo: `
e 0 .122 -.02 .09 .08 .09 skin head
e 0 .05 .082 .086 .06 .07 muzzle head:.6,jaw:.4
e 0 .004 .07 .076 .032 .062 muzzle jaw
2b .03 .096 .132 .011 muzzle head neg
2b .07 .192 -.02 .019 skin head`,
  frog: `
e 0 .085 .01 .102 .06 .09 skin head
2b .05 .135 .04 .037 skin head
e 0 .034 .03 .092 .036 .082 muzzle jaw`,
  penguin: `
e 0 .11 0 .086 .09 .086 skin head
e 0 .08 .042 .066 .062 .06 muzzle head
c 0 .07 .08 0 .058 .138 .019 horn head hard`,
  whale: `
e 0 .1 .02 .102 .09 .112 skin head
e 0 .038 .042 .092 .042 .092 muzzle jaw
b 0 .19 -.01 .013 skin head neg`,
  kraken: `
e 0 .14 -.02 .09 .112 .095 skin head
e 0 .085 .055 .07 .035 .04 skin head
2c .042 .045 .06 .05 -.07 .07 .015 muzzle jaw
2c .015 .04 .075 .016 -.085 .085 .015 muzzle jaw`,
  blob: `
e 0 .1 0 .102 .1 .1 skin head
e 0 .03 .03 .09 .05 .08 skin head:.5,jaw:.5`,
  alien: `
e 0 .145 -.01 .092 .118 .096 skin head
e 0 .045 .045 .042 .047 .042 skin head:.5,jaw:.5
2c .03 .24 0 .06 .315 .01 .008 skin head
2b .062 .322 .012 .017 horn head`,
  bird: `
e 0 .11 0 .088 .088 .085 skin head
e 0 .09 .05 .076 .07 .042 muzzle head
c 0 .086 .085 0 .055 .108 .015 horn head hard
2c .05 .17 -.01 .076 .228 -.03 .016 skin head hard`,
  dragon: `
e 0 .11 -.02 .076 .076 .09 skin head
c 0 .08 .04 0 .072 .152 .041 skin head
c 0 .036 .04 0 .03 .14 .031 muzzle jaw
2b .021 .1 .183 .009 skin head neg
2b .04 .132 .06 .023 skin head
2c .04 .17 -.04 .062 .232 -.1 .013 horn head hard
b 0 .2 -.06 .019 horn head hard
b 0 .16 -.11 .017 horn head hard`,
};
