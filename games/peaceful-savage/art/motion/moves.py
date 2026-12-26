"""Every movement of the family, and the recording it is cut from. A walk or a run starts as the left foot comes down and is one stride."""
from cut import carry, closer, cut, eased, even, poised

WALK, SLOW = 30, 15


def stride(name, a, b, slack=0.05):
    return cut(name, a, b, WALK, True, slack, lead=0.12)


def loop(name, a, b, slack=0.4, fps=SLOW, lead=0.35):
    return cut(name, a, b, fps, True, slack, lead=lead)


def once(name, a, b, fps=SLOW):
    return cut(name, a, b, fps)


MOVES = {
    # How each of them walks: as people do, upright and looking ahead, the arms swinging evenly against the legs. Daddy strides, Mama is unhurried, Kai
    # swings his arms, Zora most of all.
    "walkAli": lambda: poised(eased(even(stride("39_02", 1.4, 2.43))), 1.5),
    "walkHeerah": lambda: poised(eased(even(stride("39_12", 1.5, 2.55))), 0.5, 0.8),
    "walkKai": lambda: poised(eased(even(stride("08_03", 0.3, 1.33))), 1.5),
    "walkZora": lambda: poised(eased(even(stride("08_01", 0.7, 1.71))), 1),
    "runAli": lambda: poised(even(stride("16_35", 0.05, 0.867)), 8),
    "runHeerah": lambda: poised(even(stride("35_17", 0.3, 1.058)), 6),
    "runKai": lambda: poised(even(stride("09_01", 0.02, 0.742, 0.02)), 8),
    "runZora": lambda: poised(even(carry(stride("09_01", 0.02, 0.742, 0.02), stride("142_08", 8.633, 9.767), 0.45)), 7),
    # How they stand about.
    "standAli": lambda: poised(loop("111_28", 6.4, 12.8, 0.8), 0),
    "standHeerah": lambda: poised(loop("113_21", 0.8, 10.6, 0.8), 0),
    "standKai": lambda: poised(loop("77_02", 0.4, 6.4, 0.7), 0),
    "standZora": lambda: poised(loop("139_02", 0.6, 7.6, 0.8), 0),
    "waveAli": lambda: once("143_25", 0.35, 3.1),
    "waveHeerah": lambda: once("113_27", 0.3, 2.1),
    "waveKai": lambda: once("141_16", 0.0, 2.0),
    "waveZora": lambda: once("143_25", 2.9, 5.0),
    # Gladness.
    "cheer": lambda: once("79_69", 0.7, 5.7),
    "hop": lambda: once("49_02", 0.6, 3.75),
    "laugh": lambda: once("79_70", 0.6, 5.7),
    # Dances, each a few bars that go round.
    "danceAli": lambda: loop("15_04", 132.5, 137.6, 0.5),
    "danceHeerah": lambda: closer(loop("61_03", 1.4, 4.2, 0.5), 0.5),
    "danceKai": lambda: loop("93_08", 0.45, 3.4, 0.5),
    "danceZora": lambda: loop("141_12", 0.9, 3.2, 0.4),
    "groove": lambda: loop("15_04", 109.4, 113.6, 0.5),
    "swing": lambda: loop("15_04", 98.9, 102.7, 0.4),
    # The ancestors' own: deep in the knees, an arm swept up to the sky and round again, one side and then the other; a whirl with both
    # arms up; and a stamp and a kick.
    "praise": lambda: loop("94_09", 2.2, 6.6, 0.8),
    "answer": lambda: loop("94_09", 8.0, 14.0, 0.9),
    "whirl": lambda: loop("55_01", 2.4, 8.0, 0.8),
    "stamp": lambda: loop("94_05", 1.8, 6.2, 0.8),
    # What they get up to, left alone.
    "jacks": lambda: loop("13_30", 0.0, 1.5, 0.3, 20, 0.0),
    "twists": lambda: loop("13_30", 3.4, 6.6, 0.4),
    "squats": lambda: loop("13_30", 13.8, 16.4, 0.4),
    "yawn": lambda: once("113_23", 0.5, 7.0),
    "sun": lambda: loop("144_30", 0.5, 4.0, 0.6),
    "slow": lambda: loop("12_04", 33.0, 46.0, 2.0, 12),
    "drums": lambda: loop("79_18", 1.0, 5.3, 0.6),
    "peek": lambda: once("143_33", 0.3, 3.0),
    "shrug": lambda: once("141_21", 0.0, 2.4),
}
