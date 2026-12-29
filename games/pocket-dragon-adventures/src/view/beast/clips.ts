import { Bone, type KeyframeTrack, Quaternion, Vector3 } from "three";

import { type ClipName, officialClips } from "../dragons/load.ts";
import type { BeastRig } from "./rig.ts";

// Playing an official clip over whatever pose the dragon is in: the pose is kept, the clip laid on at its own moment, and the two mixed
// by `weight` (so an idle eases the dragon down into its seat and back up again). With no clip, or no weight, nothing changes.
interface Kept {
  readonly bones: readonly Bone[];
  readonly position: Vector3[];
  readonly quaternion: Quaternion[];
  readonly scale: Vector3[];
}

const kept = new WeakMap<BeastRig, Kept>();

function keptFor(rig: BeastRig): Kept {
  const known = kept.get(rig);
  if (known !== undefined) return known;
  const bones: Bone[] = [];
  rig.root.traverse((object) => {
    if (object instanceof Bone) bones.push(object);
  });
  const made = {
    bones,
    position: bones.map(() => new Vector3()),
    quaternion: bones.map(() => new Quaternion()),
    scale: bones.map(() => new Vector3()),
  };
  kept.set(rig, made);
  return made;
}

// The official blink: every lid and brow bone, open (as the sitting idle starts) and shut (at that idle's blink, when the upper lids have
// turned farthest from open). The lids slide as well as turn, and the brows come down a little, so all of it is kept.
export interface Lid {
  readonly bone: Bone;
  readonly open: Quaternion;
  readonly shut: Quaternion;
  readonly openAt: Vector3;
  readonly shutAt: Vector3;
}

// A track's value at a moment, straight between its keys (the official clips are kept at whole frames, so this is near enough).
function sampleAt(track: KeyframeTrack, time: number): number[] {
  const size = track.getValueSize();
  const { times, values } = track;
  let k = 0;
  while (k + 1 < times.length && (times[k + 1] ?? time) <= time) k += 1;
  const from = times[k] ?? 0;
  const to = times[k + 1] ?? from;
  const f =
    to > from ? Math.min(1, Math.max(0, (time - from) / (to - from))) : 0;
  return Array.from({ length: size }, (_, i) => {
    const a = values[k * size + i] ?? 0;
    return a + ((values[(k + 1) * size + i] ?? a) - a) * f;
  });
}

const isFace = (name: string): boolean =>
  name.startsWith("c_eyelid") || name.startsWith("c_eyebrow");

export function blinkLids(bones: ReadonlyMap<string, Bone>): Lid[] {
  const tracks = (officialClips().get("Sit_Idle")?.tracks ?? []).filter(
    (track) => isFace(track.name),
  );
  let shutTime = 0;
  let most = 0;
  for (const track of tracks) {
    if (!track.name.startsWith("c_eyelid_top")) continue;
    if (!track.name.endsWith(".quaternion")) continue;
    const open = new Quaternion().fromArray(track.values, 0);
    track.times.forEach((time, k) => {
      const angle = new Quaternion()
        .fromArray(track.values, k * 4)
        .angleTo(open);
      if (angle > most) [most, shutTime] = [angle, time];
    });
  }
  const lids = new Map<Bone, Lid>();
  for (const track of tracks) {
    const [name = "", path = ""] = track.name.split(".");
    const bone = bones.get(name);
    if (bone === undefined) continue;
    const lid = lids.get(bone) ?? {
      bone,
      open: bone.quaternion.clone(),
      openAt: bone.position.clone(),
      shut: bone.quaternion.clone(),
      shutAt: bone.position.clone(),
    };
    if (path === "quaternion") {
      lid.open.fromArray(sampleAt(track, 0));
      lid.shut.fromArray(sampleAt(track, shutTime)).normalize();
    } else if (path === "position") {
      lid.openAt.fromArray(sampleAt(track, 0));
      lid.shutAt.fromArray(sampleAt(track, shutTime));
    }
    lids.set(bone, lid);
  }
  return [...lids.values()];
}

export const clipSeconds = (name: ClipName): number =>
  officialClips().get(name)?.duration ?? 0;

export function layClip(
  rig: BeastRig,
  name: ClipName,
  time: number,
  weight: number,
): void {
  const clip = officialClips().get(name);
  if (clip === undefined || weight <= 0) return;
  const pose = keptFor(rig);
  pose.bones.forEach((bone, i) => {
    pose.position[i]?.copy(bone.position);
    pose.quaternion[i]?.copy(bone.quaternion);
    pose.scale[i]?.copy(bone.scale);
  });
  rig.mixer.stopAllAction();
  const action = rig.mixer.clipAction(clip);
  action.play();
  action.time = clip.duration > 0 ? time % clip.duration : 0;
  rig.mixer.update(0);
  if (weight >= 1) return;
  pose.bones.forEach((bone, i) => {
    const position = pose.position[i];
    const quaternion = pose.quaternion[i];
    const scale = pose.scale[i];
    if (
      position === undefined ||
      quaternion === undefined ||
      scale === undefined
    )
      return;
    bone.position.lerpVectors(position, bone.position, weight);
    // Back from the clip toward the pose. (`slerpQuaternions` must not be given the quaternion it writes to: it copies its first over it
    // before it reads its second, and the clip is lost.)
    bone.quaternion.slerp(quaternion, 1 - weight);
    bone.scale.lerpVectors(scale, bone.scale, weight);
  });
}
