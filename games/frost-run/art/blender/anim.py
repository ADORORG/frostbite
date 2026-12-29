"""The eleven clips every hero has, written once and played on any rig through its roles.

A rig names which bones do what (root, body, head, eyes, feet or legs, arms, wings, tails...).
Each clip is a pose function of t (0..1) built from those roles, so a ram, a dragon and a miner
all idle, run, hop, duck, roll, hover, shoot, get hit, win, lose and pose for the select screen.

Axis notes (Blender, roll 0, the character faces -Y):
  an upward bone:   +rot X leans it forward, +rot Z tips it to the character's right, rot Y twists it;
                    its scale y is its height (squash and stretch), z its depth
  a downward bone:  +rot X swings its end backward, -rot X forward
  a forward bone:   +rot X lifts its tip, location y is forward and z is up
"""
import lib_rig
from anim_clips import duck, hit, hop, hover, idle, lose, roll_clip, run, select, shoot, win


CLIPS = (
    ("Idle", idle, 48),
    ("Run", run, 14),
    ("Hop", hop, 14),
    ("Duck", duck, 8),
    ("Roll", roll_clip, 8),
    ("Hover", hover, 12),
    ("Shoot", shoot, 10),
    ("Hit", hit, 14),
    ("Win", win, 30),
    ("Lose", lose, 24),
    ("Select", select, 48),
)


def make_clips(arm_obj, rig):
    actions = []
    for name, maker, frames in CLIPS:
        actions.append(lib_rig.action(arm_obj, name, frames, maker(rig), step=2))
    lib_rig.push_actions_to_nla(arm_obj, actions)
    return actions
