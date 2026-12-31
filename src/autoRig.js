import * as THREE from 'three';

/**
 * Exact measured T-Pose joint ratios (normalized to bounding box 0..1)
 * for ZENO, LUNA, BRUNO, and MIKA.
 */
export const CHAR_RIGS = {
  zeno:    { shY: 0.648, armZ: 0.495, hipZ: 0.525, shX: 0.165, elX: 0.285, wrX: 0.405, armX0: 0.28, armX1: 0.35, armYLo: 0.565, armYLo1: 0.600, armYHi1: 0.695, armYHi: 0.725, bpZ0: -0.30, bpZ1: -0.06, outerX0: 0.38, outerX1: 0.48 },
  luna:    { shY: 0.683, armZ: 0.521, hipZ: 0.523, shX: 0.165, elX: 0.285, wrX: 0.405, armX0: 0.28, armX1: 0.35, armYLo: 0.595, armYLo1: 0.630, armYHi1: 0.725, armYHi: 0.760, bpZ0: -0.28, bpZ1: -0.06, outerX0: 0.36, outerX1: 0.46 },
  bruno:   { shY: 0.681, armZ: 0.569, hipZ: 0.640, shX: 0.210, elX: 0.320, wrX: 0.415, armX0: 0.34, armX1: 0.42, armYLo: 0.585, armYLo1: 0.620, armYHi1: 0.740, armYHi: 0.775, bpZ0: -0.28, bpZ1: -0.04, outerX0: 0.46, outerX1: 0.54 },
  mika:    { shY: 0.690, armZ: 0.580, hipZ: 0.552, shX: 0.165, elX: 0.285, wrX: 0.405, armX0: 0.30, armX1: 0.38, armYLo: 0.620, armYLo1: 0.655, armYHi1: 0.725, armYHi: 0.755, bpZ0: -0.26, bpZ1: -0.04, outerX0: 0.48, outerX1: 0.56 },
  samurai: { shY: 0.626, armZ: 0.607, hipZ: 0.315, shX: 0.165, elX: 0.285, wrX: 0.405, armX0: 0.28, armX1: 0.36, armYLo: 0.495, armYLo1: 0.540, armYHi1: 0.740, armYHi: 0.785, bpZ0: -0.35, bpZ1: -0.10, outerX0: 0.40, outerX1: 0.50 }
};

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * Converts a static T-Pose Mesh into a real 17-bone THREE.SkinnedMesh
 * with smooth, strictly-normalized Linear Blend Skinning (LBS) weights.
 *
 * Bone indices:
 *  0: Hips           1: Spine          2: Chest          3: Neck           4: Head
 *  5: LeftUpperArm   6: LeftLowerArm   7: LeftHand
 *  8: RightUpperArm  9: RightLowerArm 10: RightHand
 * 11: LeftUpperLeg  12: LeftLowerLeg  13: LeftFoot
 * 14: RightUpperLeg 15: RightLowerLeg 16: RightFoot
 */
export function buildAutoRiggedSkinnedMesh(sourceMesh, rigId = 'zeno') {
  const rig = CHAR_RIGS[rigId] || CHAR_RIGS.zeno;
  const geom = sourceMesh.geometry.clone();
  geom.computeBoundingBox();
  const box = geom.boundingBox;
  const min = box.min;
  const sz = box.getSize(new THREE.Vector3());
  const cx = (box.min.x + box.max.x) * 0.5;

  // World-relative joint positions in geometry local space
  const hipY   = min.y + sz.y * 0.355;
  const spineY = min.y + sz.y * 0.435;
  const chestY = min.y + sz.y * 0.520;
  const neckY  = min.y + sz.y * 0.705;
  const headY  = min.y + sz.y * 0.755;

  const shY    = min.y + sz.y * rig.shY;
  const shOffX = sz.x * rig.shX;
  const elOffX = sz.x * rig.elX;
  const wrOffX = sz.x * rig.wrX;
  const armZ   = min.z + sz.z * rig.armZ;

  const hipZ   = min.z + sz.z * rig.hipZ;
  const legOffX = sz.x * 0.085;
  const kneeY  = min.y + sz.y * 0.220;
  const ankleY = min.y + sz.y * 0.085;

  // Helper to create a bone with name and relative offset from parent
  const mkBone = (name, x, y, z) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    return b;
  };

  const hips  = mkBone('Hips',  cx, hipY, hipZ);
  const spine = mkBone('Spine', 0, spineY - hipY, 0);
  const chest = mkBone('Chest', 0, chestY - spineY, 0);
  const neck  = mkBone('Neck',  0, neckY - chestY, 0);
  const head  = mkBone('Head',  0, headY - neckY, 0);

  const lUpperArm = mkBone('LeftUpperArm',  shOffX, shY - chestY, armZ - hipZ);
  const lLowerArm = mkBone('LeftLowerArm',  elOffX - shOffX, 0, 0);
  const lHand     = mkBone('LeftHand',      wrOffX - elOffX, 0, 0);

  const rUpperArm = mkBone('RightUpperArm', -shOffX, shY - chestY, armZ - hipZ);
  const rLowerArm = mkBone('RightLowerArm', -(elOffX - shOffX), 0, 0);
  const rHand     = mkBone('RightHand',     -(wrOffX - elOffX), 0, 0);

  const lUpperLeg = mkBone('LeftUpperLeg',  legOffX, 0, 0);
  const lLowerLeg = mkBone('LeftLowerLeg',  0, kneeY - hipY, 0);
  const lFoot     = mkBone('LeftFoot',      0, ankleY - kneeY, 0);

  const rUpperLeg = mkBone('RightUpperLeg', -legOffX, 0, 0);
  const rLowerLeg = mkBone('RightLowerLeg', 0, kneeY - hipY, 0);
  const rFoot     = mkBone('RightFoot',     0, ankleY - kneeY, 0);

  hips.add(spine);
  spine.add(chest);
  chest.add(neck);
  neck.add(head);
  chest.add(lUpperArm);
  lUpperArm.add(lLowerArm);
  lLowerArm.add(lHand);
  chest.add(rUpperArm);
  rUpperArm.add(rLowerArm);
  rLowerArm.add(rHand);
  hips.add(lUpperLeg);
  lUpperLeg.add(lLowerLeg);
  lLowerLeg.add(lFoot);
  hips.add(rUpperLeg);
  rUpperLeg.add(rLowerLeg);
  rLowerLeg.add(rFoot);

  const bones = [
    hips, spine, chest, neck, head,
    lUpperArm, lLowerArm, lHand,
    rUpperArm, rLowerArm, rHand,
    lUpperLeg, lLowerLeg, lFoot,
    rUpperLeg, rLowerLeg, rFoot
  ];

  // Compute smooth LBS skin weights for every vertex (top-4 influences, normalized to 1.0)
  const posAttr = geom.attributes.position;
  const vCount = posAttr.count;
  const skinIndices = new Uint16Array(vCount * 4);
  const skinWeights = new Float32Array(vCount * 4);

  const invSx = 1 / Math.max(0.001, sz.x);
  const invSy = 1 / Math.max(0.001, sz.y);
  const invSz = 1 / Math.max(0.001, sz.z);

  // Normalized X boundaries for elbow/wrist transitions
  const elNX = rig.elX * 2;
  const wrNX = rig.wrX * 2;

  for (let i = 0; i < vCount; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);

    const nx = ((vx - min.x) * invSx - 0.5) * 2.0; // -1 right .. +1 left
    const ny = (vy - min.y) * invSy;               // 0 soles .. 1 hair top
    const nz = ((vz - min.z) * invSz - 0.5) * 2.0; // -1 back .. +1 front
    const ax = Math.abs(nx);

    // 1) Arm membership (strictly above waist ny>=0.46, excludes boots, shorts, backpack, skirt & torso)
    const inArmBand = smoothstep(0.46, 0.54, ny);
    const isOuter = smoothstep(rig.outerX0, rig.outerX1, ax) * inArmBand;
    const armYMask = smoothstep(rig.armYLo, rig.armYLo1, ny) * smoothstep(rig.armYHi, rig.armYHi1, ny);
    const armYFinal = armYMask * (1 - isOuter) + isOuter;
    const armFront = smoothstep(rig.bpZ0, rig.bpZ1, nz) * (1 - isOuter) + isOuter;
    const armW = smoothstep(rig.armX0, rig.armX1, ax) * armYFinal * armFront * inArmBand;

    // 2) Leg membership
    const legW = smoothstep(0.365, 0.295, ny) * (1 - armW);

    // 3) Torso/head membership (everything remaining)
    const coreW = Math.max(0, 1 - armW - legW);

    const idx = i * 4;
    let i0 = 2, i1 = 0, i2 = 0, i3 = 0;
    let w0 = 0, w1 = 0, w2 = 0, w3 = 0;

    if (armW > 0.001) {
      const isLeft = nx >= 0;
      const bUp = isLeft ? 5 : 8;
      const bLo = isLeft ? 6 : 9;
      const bHa = isLeft ? 7 : 10;

      const tEl = smoothstep(elNX - 0.06, elNX + 0.06, ax);
      const tWr = smoothstep(wrNX - 0.05, wrNX + 0.05, ax);

      const wHa = armW * tWr;
      const wLo = armW * (1 - tWr) * tEl;
      const wUp = armW * (1 - tEl);

      i0 = bUp; w0 = wUp;
      i1 = bLo; w1 = wLo;
      i2 = bHa; w2 = wHa;
      i3 = 2;   w3 = coreW; // Chest blend at armpit/shoulder
    } else if (legW > 0.001) {
      const isLeft = nx >= 0;
      const sideL = smoothstep(-0.025, 0.025, nx);
      const sideR = 1 - sideL;
      const bUp = isLeft ? 11 : 14;
      const bLo = isLeft ? 12 : 15;
      const bFo = isLeft ? 13 : 16;

      const tKn = smoothstep(0.255, 0.180, ny);
      const tAn = smoothstep(0.115, 0.060, ny);

      const wFo = legW * tAn;
      const wLo = legW * (1 - tAn) * tKn;
      const wUp = legW * (1 - tKn);

      // Pure single-leg weight below crotch so thighs never fuse together
      if (ny < 0.30) {
        i0 = bUp; w0 = wUp;
        i1 = bLo; w1 = wLo;
        i2 = bFo; w2 = wFo;
        i3 = 0;   w3 = coreW;
      } else {
        i0 = 11; w0 = wUp * sideL;
        i1 = 14; w1 = wUp * sideR;
        i2 = 0;  w2 = coreW;
        i3 = 1;  w3 = 0;
      }
    } else {
      // Spine chain: Hips (0) -> Spine (1) -> Chest (2) -> Neck (3) -> Head (4)
      const tSp = smoothstep(0.35, 0.44, ny);
      const tCh = smoothstep(0.44, 0.54, ny);
      const tNk = smoothstep(0.67, 0.72, ny);
      const tHd = smoothstep(0.71, 0.78, ny);

      if (ny < 0.50) {
        i0 = 0; w0 = coreW * (1 - tSp);
        i1 = 1; w1 = coreW * tSp * (1 - tCh);
        i2 = 2; w2 = coreW * tSp * tCh;
        i3 = 0; w3 = 0;
      } else {
        i0 = 2; w0 = coreW * (1 - tNk);
        i1 = 3; w1 = coreW * tNk * (1 - tHd);
        i2 = 4; w2 = coreW * tNk * tHd;
        i3 = 2; w3 = 0;
      }
    }

    const sum = w0 + w1 + w2 + w3;
    if (sum > 1e-6) {
      const inv = 1 / sum;
      skinIndices[idx]     = i0; skinWeights[idx]     = w0 * inv;
      skinIndices[idx + 1] = i1; skinWeights[idx + 1] = w1 * inv;
      skinIndices[idx + 2] = i2; skinWeights[idx + 2] = w2 * inv;
      skinIndices[idx + 3] = i3; skinWeights[idx + 3] = w3 * inv;
    } else {
      skinIndices[idx] = 2; skinWeights[idx] = 1;
    }
  }

  geom.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geom.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));

  const mat = sourceMesh.material.clone ? sourceMesh.material.clone() : sourceMesh.material;
  const skinnedMesh = new THREE.SkinnedMesh(geom, mat);
  skinnedMesh.name = sourceMesh.name || 'CharacterSkinned';
  skinnedMesh.castShadow = true;
  skinnedMesh.receiveShadow = true;
  skinnedMesh.add(hips);

  const skeleton = new THREE.Skeleton(bones);
  skinnedMesh.bind(skeleton);

  return {
    skinnedMesh,
    skeleton,
    bones,
    hipsRestPos: new THREE.Vector3(cx, hipY, hipZ),
    height: sz.y
  };
}

/**
 * Helper to convert Euler (XYZ) to a flat 4-element quaternion array.
 */
function qArr(rx = 0, ry = 0, rz = 0) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'XYZ'));
  return [q.x, q.y, q.z, q.w];
}

function pushBoneTrack(tracks, boneName, times, sampleFn) {
  const vals = [];
  for (let i = 0; i < times.length; i++) {
    const [rx, ry, rz] = sampleFn(times[i], i);
    const q = qArr(rx, ry, rz);
    vals.push(q[0], q[1], q[2], q[3]);
  }
  tracks.push(new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, vals));
}

/**
 * Generates 5 rich multi-keyframe THREE.AnimationClips (MoCap-style timing)
 * directly on the 17-bone humanoid skeleton.
 */
export function createMoCapStyleClips(hipsRestPos, height) {
  const baseDrop = 1.20; // natural arm drop from horizontal T-pose (~69° down)

  // === 1. IDLE (2.4s loop, 17 keyframes) ===
  const idleDur = 2.4;
  const idleT = Array.from({ length: 17 }, (_, i) => (i / 16) * idleDur);
  const idleTracks = [];
  {
    const hVals = [];
    for (const t of idleT) {
      const ph = (t / idleDur) * Math.PI * 2;
      hVals.push(
        hipsRestPos.x + Math.sin(ph) * height * 0.006,
        hipsRestPos.y + Math.sin(ph * 2) * height * 0.007,
        hipsRestPos.z
      );
    }
    idleTracks.push(new THREE.VectorKeyframeTrack('Hips.position', idleT, hVals));
    pushBoneTrack(idleTracks, 'Hips', idleT, t => {
      const ph = (t / idleDur) * Math.PI * 2;
      return [0.015, Math.sin(ph) * 0.025, Math.sin(ph) * 0.018];
    });
    pushBoneTrack(idleTracks, 'Spine', idleT, t => {
      const ph = (t / idleDur) * Math.PI * 2;
      return [Math.sin(ph * 2) * 0.02, -Math.sin(ph) * 0.02, -Math.sin(ph) * 0.012];
    });
    pushBoneTrack(idleTracks, 'Chest', idleT, t => {
      const ph = (t / idleDur) * Math.PI * 2;
      return [Math.sin(ph * 2 - 0.3) * 0.028, -Math.sin(ph) * 0.025, 0];
    });
    pushBoneTrack(idleTracks, 'Neck', idleT, t => {
      const ph = (t / idleDur) * Math.PI * 2;
      return [-Math.sin(ph * 2) * 0.015, Math.sin(ph) * 0.03, 0];
    });
    pushBoneTrack(idleTracks, 'Head', idleT, t => {
      const ph = (t / idleDur) * Math.PI * 2;
      return [Math.sin(ph * 2 - 0.4) * 0.022, Math.sin(ph - 0.3) * 0.055, Math.sin(ph) * 0.022];
    });
    pushBoneTrack(idleTracks, 'LeftUpperArm', idleT, t => {
      const ph = (t / idleDur) * Math.PI * 2;
      return [0.04, 0, -(baseDrop - Math.sin(ph * 2) * 0.035)];
    });
    pushBoneTrack(idleTracks, 'LeftLowerArm', idleT, () => [0, -0.18, 0]);
    pushBoneTrack(idleTracks, 'RightUpperArm', idleT, t => {
      const ph = (t / idleDur) * Math.PI * 2;
      return [0.04, 0, +(baseDrop - Math.sin(ph * 2) * 0.035)];
    });
    pushBoneTrack(idleTracks, 'RightLowerArm', idleT, () => [0, +0.18, 0]);
    pushBoneTrack(idleTracks, 'LeftUpperLeg', idleT, () => [-0.03, 0, 0.02]);
    pushBoneTrack(idleTracks, 'LeftLowerLeg', idleT, () => [0.06, 0, 0]);
    pushBoneTrack(idleTracks, 'RightUpperLeg', idleT, () => [-0.03, 0, -0.02]);
    pushBoneTrack(idleTracks, 'RightLowerLeg', idleT, () => [0.06, 0, 0]);
  }
  const idleClip = new THREE.AnimationClip('idle', idleDur, idleTracks);

  // === 2. WALK (0.86s loop, 25 keyframes — full biomechanics cycle) ===
  const walkDur = 0.86;
  const walkT = Array.from({ length: 25 }, (_, i) => (i / 24) * walkDur);
  const walkTracks = [];
  {
    const hVals = [];
    for (const t of walkT) {
      const ph = (t / walkDur) * Math.PI * 2;
      const bounce = (0.5 - 0.5 * Math.cos(2 * ph - 0.55)) * height * 0.038;
      hVals.push(
        hipsRestPos.x + Math.sin(ph) * height * 0.022,
        hipsRestPos.y + bounce,
        hipsRestPos.z
      );
    }
    walkTracks.push(new THREE.VectorKeyframeTrack('Hips.position', walkT, hVals));
    pushBoneTrack(walkTracks, 'Hips', walkT, t => {
      const ph = (t / walkDur) * Math.PI * 2;
      return [0.04, Math.sin(ph) * 0.085, Math.sin(ph) * 0.042];
    });
    pushBoneTrack(walkTracks, 'Spine', walkT, t => {
      const ph = (t / walkDur) * Math.PI * 2;
      return [0.035, -Math.sin(ph - 0.12) * 0.075, -Math.sin(ph) * 0.025];
    });
    pushBoneTrack(walkTracks, 'Chest', walkT, t => {
      const ph = (t / walkDur) * Math.PI * 2;
      return [0.035 + Math.sin(2 * ph - 0.4) * 0.02, -Math.sin(ph - 0.18) * 0.095, -Math.sin(ph) * 0.015];
    });
    pushBoneTrack(walkTracks, 'Neck', walkT, t => {
      const ph = (t / walkDur) * Math.PI * 2;
      return [-0.03, Math.sin(ph - 0.22) * 0.055, 0];
    });
    pushBoneTrack(walkTracks, 'Head', walkT, t => {
      const ph = (t / walkDur) * Math.PI * 2;
      return [-0.03 + Math.sin(2 * ph - 0.6) * 0.022, Math.sin(ph - 0.28) * 0.055, Math.sin(ph) * 0.015];
    });

    const legHip = ph => -(Math.sin(ph) + 0.14 * Math.sin(2 * ph - 0.35)) * 0.50;
    const legKnee = ph => {
      const swing  = Math.pow(Math.max(0, Math.sin(ph - 1.05)), 1.35) * 0.92;
      const stance = Math.pow(Math.max(0, Math.sin(ph + 0.95)), 2.2) * 0.22;
      return swing + stance;
    };
    const legFoot = ph => -0.26 * Math.max(0, Math.sin(ph + 0.50)) + 0.24 * Math.max(0, -Math.sin(ph + 0.50));

    pushBoneTrack(walkTracks, 'LeftUpperLeg',  walkT, t => [legHip((t / walkDur) * Math.PI * 2), 0, 0.02]);
    pushBoneTrack(walkTracks, 'LeftLowerLeg',  walkT, t => [legKnee((t / walkDur) * Math.PI * 2), 0, 0]);
    pushBoneTrack(walkTracks, 'LeftFoot',      walkT, t => [legFoot((t / walkDur) * Math.PI * 2), 0, 0]);

    pushBoneTrack(walkTracks, 'RightUpperLeg', walkT, t => [legHip((t / walkDur) * Math.PI * 2 + Math.PI), 0, -0.02]);
    pushBoneTrack(walkTracks, 'RightLowerLeg', walkT, t => [legKnee((t / walkDur) * Math.PI * 2 + Math.PI), 0, 0]);
    pushBoneTrack(walkTracks, 'RightFoot',     walkT, t => [legFoot((t / walkDur) * Math.PI * 2 + Math.PI), 0, 0]);

    // Arms swing opposite legs with slight phase lag & dynamic elbow pump
    pushBoneTrack(walkTracks, 'LeftUpperArm', walkT, t => {
      const ph = (t / walkDur) * Math.PI * 2 - 0.18;
      return [Math.sin(ph) * 0.48, 0, -(baseDrop - Math.sin(2 * ph) * 0.03)];
    });
    pushBoneTrack(walkTracks, 'LeftLowerArm', walkT, t => {
      const ph = (t / walkDur) * Math.PI * 2 - 0.38;
      const pump = 0.5 + 0.5 * Math.sin(ph + Math.PI);
      return [0, -(0.22 + 0.26 * pump), 0];
    });
    pushBoneTrack(walkTracks, 'RightUpperArm', walkT, t => {
      const ph = (t / walkDur) * Math.PI * 2 + Math.PI - 0.18;
      return [Math.sin(ph) * 0.48, 0, +(baseDrop - Math.sin(2 * ph) * 0.03)];
    });
    pushBoneTrack(walkTracks, 'RightLowerArm', walkT, t => {
      const ph = (t / walkDur) * Math.PI * 2 + Math.PI - 0.38;
      const pump = 0.5 + 0.5 * Math.sin(ph + Math.PI);
      return [0, +(0.22 + 0.26 * pump), 0];
    });
  }
  const walkClip = new THREE.AnimationClip('walk', walkDur, walkTracks);

  // === 3. RUN (0.56s loop, 25 keyframes — athletic sprint cycle) ===
  const runDur = 0.56;
  const runT = Array.from({ length: 25 }, (_, i) => (i / 24) * runDur);
  const runTracks = [];
  {
    const hVals = [];
    for (const t of runT) {
      const ph = (t / runDur) * Math.PI * 2;
      const bounce = (0.5 - 0.5 * Math.cos(2 * ph - 0.50)) * height * 0.082;
      hVals.push(
        hipsRestPos.x + Math.sin(ph) * height * 0.028,
        hipsRestPos.y + bounce,
        hipsRestPos.z
      );
    }
    runTracks.push(new THREE.VectorKeyframeTrack('Hips.position', runT, hVals));
    pushBoneTrack(runTracks, 'Hips', runT, t => {
      const ph = (t / runDur) * Math.PI * 2;
      return [0.14, Math.sin(ph) * 0.13, Math.sin(ph) * 0.055];
    });
    pushBoneTrack(runTracks, 'Spine', runT, t => {
      const ph = (t / runDur) * Math.PI * 2;
      return [0.10, -Math.sin(ph - 0.12) * 0.11, -Math.sin(ph) * 0.03];
    });
    pushBoneTrack(runTracks, 'Chest', runT, t => {
      const ph = (t / runDur) * Math.PI * 2;
      return [0.09 + Math.sin(2 * ph - 0.4) * 0.035, -Math.sin(ph - 0.18) * 0.15, -Math.sin(ph) * 0.02];
    });
    pushBoneTrack(runTracks, 'Neck', runT, t => {
      const ph = (t / runDur) * Math.PI * 2;
      return [-0.12, Math.sin(ph - 0.24) * 0.09, 0];
    });
    pushBoneTrack(runTracks, 'Head', runT, t => {
      const ph = (t / runDur) * Math.PI * 2;
      return [-0.14 + Math.sin(2 * ph - 0.55) * 0.035, Math.sin(ph - 0.30) * 0.085, Math.sin(ph) * 0.02];
    });

    const legHip = ph => -(Math.sin(ph) + 0.16 * Math.sin(2 * ph - 0.35)) * 0.88;
    const legKnee = ph => {
      const swing  = Math.pow(Math.max(0, Math.sin(ph - 1.02)), 1.3) * 1.52;
      const stance = Math.pow(Math.max(0, Math.sin(ph + 0.92)), 2.2) * 0.36;
      return swing + stance;
    };
    const legFoot = ph => -0.34 * Math.max(0, Math.sin(ph + 0.48)) + 0.32 * Math.max(0, -Math.sin(ph + 0.48));

    pushBoneTrack(runTracks, 'LeftUpperLeg',  runT, t => [legHip((t / runDur) * Math.PI * 2), 0, 0.025]);
    pushBoneTrack(runTracks, 'LeftLowerLeg',  runT, t => [legKnee((t / runDur) * Math.PI * 2), 0, 0]);
    pushBoneTrack(runTracks, 'LeftFoot',      runT, t => [legFoot((t / runDur) * Math.PI * 2), 0, 0]);

    pushBoneTrack(runTracks, 'RightUpperLeg', runT, t => [legHip((t / runDur) * Math.PI * 2 + Math.PI), 0, -0.025]);
    pushBoneTrack(runTracks, 'RightLowerLeg', runT, t => [legKnee((t / runDur) * Math.PI * 2 + Math.PI), 0, 0]);
    pushBoneTrack(runTracks, 'RightFoot',     runT, t => [legFoot((t / runDur) * Math.PI * 2 + Math.PI), 0, 0]);

    pushBoneTrack(runTracks, 'LeftUpperArm', runT, t => {
      const ph = (t / runDur) * Math.PI * 2 - 0.16;
      return [Math.sin(ph) * 0.88, 0, -(baseDrop - 0.08 - Math.sin(2 * ph) * 0.05)];
    });
    pushBoneTrack(runTracks, 'LeftLowerArm', runT, t => {
      const ph = (t / runDur) * Math.PI * 2 - 0.34;
      const pump = 0.5 + 0.5 * Math.sin(ph + Math.PI);
      return [0, -(1.02 + 0.44 * pump), 0];
    });
    pushBoneTrack(runTracks, 'RightUpperArm', runT, t => {
      const ph = (t / runDur) * Math.PI * 2 + Math.PI - 0.16;
      return [Math.sin(ph) * 0.88, 0, +(baseDrop - 0.08 - Math.sin(2 * ph) * 0.05)];
    });
    pushBoneTrack(runTracks, 'RightLowerArm', runT, t => {
      const ph = (t / runDur) * Math.PI * 2 + Math.PI - 0.34;
      const pump = 0.5 + 0.5 * Math.sin(ph + Math.PI);
      return [0, +(1.02 + 0.44 * pump), 0];
    });
  }
  const runClip = new THREE.AnimationClip('run', runDur, runTracks);

  // === 4. JUMP (1.05s loop — crouch anticipation -> flight tuck -> soft land) ===
  const jumpDur = 1.05;
  const jumpT = Array.from({ length: 17 }, (_, i) => (i / 16) * jumpDur);
  const jumpTracks = [];
  {
    const hVals = [];
    for (const t of jumpT) {
      const u = t / jumpDur;
      const yOff = u < 0.18
        ? -Math.sin((u / 0.18) * Math.PI) * height * 0.05
        : Math.sin(((u - 0.18) / 0.82) * Math.PI) * height * 0.16;
      hVals.push(hipsRestPos.x, hipsRestPos.y + yOff, hipsRestPos.z);
    }
    jumpTracks.push(new THREE.VectorKeyframeTrack('Hips.position', jumpT, hVals));
    pushBoneTrack(jumpTracks, 'Hips', jumpT, t => {
      const air = Math.sin(Math.max(0, (t / jumpDur - 0.15) / 0.85) * Math.PI);
      return [0.08 * air, 0, 0];
    });
    pushBoneTrack(jumpTracks, 'Spine', jumpT, t => {
      const air = Math.sin(Math.max(0, (t / jumpDur - 0.15) / 0.85) * Math.PI);
      return [0.10 * air, 0, 0];
    });
    pushBoneTrack(jumpTracks, 'Chest', jumpT, t => [0.04, 0, 0]);
    pushBoneTrack(jumpTracks, 'Head', jumpT, () => [-0.06, 0, 0]);
    pushBoneTrack(jumpTracks, 'LeftUpperLeg', jumpT, t => {
      const air = Math.sin(Math.max(0, (t / jumpDur - 0.12) / 0.88) * Math.PI);
      return [-0.55 * air, 0, 0.04];
    });
    pushBoneTrack(jumpTracks, 'LeftLowerLeg', jumpT, t => {
      const air = Math.sin(Math.max(0, (t / jumpDur - 0.12) / 0.88) * Math.PI);
      return [1.15 * air, 0, 0];
    });
    pushBoneTrack(jumpTracks, 'LeftFoot', jumpT, t => {
      const air = Math.sin(Math.max(0, (t / jumpDur - 0.12) / 0.88) * Math.PI);
      return [0.35 * air, 0, 0];
    });
    pushBoneTrack(jumpTracks, 'RightUpperLeg', jumpT, t => {
      const air = Math.sin(Math.max(0, (t / jumpDur - 0.12) / 0.88) * Math.PI);
      return [-0.45 * air, 0, -0.04];
    });
    pushBoneTrack(jumpTracks, 'RightLowerLeg', jumpT, t => {
      const air = Math.sin(Math.max(0, (t / jumpDur - 0.12) / 0.88) * Math.PI);
      return [1.02 * air, 0, 0];
    });
    pushBoneTrack(jumpTracks, 'RightFoot', jumpT, t => {
      const air = Math.sin(Math.max(0, (t / jumpDur - 0.12) / 0.88) * Math.PI);
      return [0.35 * air, 0, 0];
    });
    pushBoneTrack(jumpTracks, 'LeftUpperArm', jumpT, t => {
      const air = Math.sin(Math.max(0, (t / jumpDur - 0.12) / 0.88) * Math.PI);
      return [-0.35 * air, 0, -(baseDrop - 0.65 * air)];
    });
    pushBoneTrack(jumpTracks, 'LeftLowerArm', jumpT, () => [0, -0.50, 0]);
    pushBoneTrack(jumpTracks, 'RightUpperArm', jumpT, t => {
      const air = Math.sin(Math.max(0, (t / jumpDur - 0.12) / 0.88) * Math.PI);
      return [-0.35 * air, 0, +(baseDrop - 0.65 * air)];
    });
    pushBoneTrack(jumpTracks, 'RightLowerArm', jumpT, () => [0, +0.50, 0]);
  }
  const jumpClip = new THREE.AnimationClip('jump', jumpDur, jumpTracks);

  // === 5. WAVE (1.6s loop — cheerful greeting wave + head nod) ===
  const waveDur = 1.6;
  const waveT = Array.from({ length: 17 }, (_, i) => (i / 16) * waveDur);
  const waveTracks = [];
  {
    const hVals = [];
    for (const t of waveT) {
      const ph = (t / waveDur) * Math.PI * 2;
      hVals.push(hipsRestPos.x, hipsRestPos.y + Math.sin(ph * 2) * height * 0.008, hipsRestPos.z);
    }
    waveTracks.push(new THREE.VectorKeyframeTrack('Hips.position', waveT, hVals));
    pushBoneTrack(waveTracks, 'Hips', waveT, t => [0.01, Math.sin((t / waveDur) * Math.PI * 2) * 0.04, 0.02]);
    pushBoneTrack(waveTracks, 'Spine', waveT, t => [0.02, 0.04, -0.04 - Math.sin((t / waveDur) * Math.PI * 2) * 0.02]);
    pushBoneTrack(waveTracks, 'Chest', waveT, t => [0, 0.06 + Math.sin((t / waveDur) * Math.PI * 2) * 0.03, -0.03]);
    pushBoneTrack(waveTracks, 'Head', waveT, t => {
      const ph = (t / waveDur) * Math.PI * 2;
      return [Math.sin(ph * 2) * 0.06, 0.06, -0.08 + Math.sin(ph) * 0.04];
    });
    pushBoneTrack(waveTracks, 'LeftUpperArm', waveT, t => {
      const ph = (t / waveDur) * Math.PI * 2;
      return [0.05, 0, -(baseDrop - Math.sin(ph) * 0.03)];
    });
    pushBoneTrack(waveTracks, 'LeftLowerArm', waveT, () => [0, -0.22, 0]);
    pushBoneTrack(waveTracks, 'RightUpperArm', waveT, t => {
      const ph = (t / waveDur) * Math.PI * 2;
      return [-0.14, 0, +(0.18 + Math.sin(ph * 2) * 0.06)];
    });
    pushBoneTrack(waveTracks, 'RightLowerArm', waveT, t => {
      const ph = (t / waveDur) * Math.PI * 2;
      return [0, 0, -(1.32 + Math.sin(ph * 2) * 0.30)];
    });
    pushBoneTrack(waveTracks, 'RightHand', waveT, t => {
      const ph = (t / waveDur) * Math.PI * 2;
      return [0, 0, Math.sin(ph * 2 - 0.5) * 0.18];
    });
    pushBoneTrack(waveTracks, 'LeftUpperLeg', waveT, () => [-0.02, 0, 0.02]);
    pushBoneTrack(waveTracks, 'RightUpperLeg', waveT, () => [-0.02, 0, -0.02]);
  }
  const waveClip = new THREE.AnimationClip('wave', waveDur, waveTracks);

  // === 6. CLIMB (0.95s loop — alternating hand-over-hand wall climb!) ===
  const climbDur = 0.95;
  const climbT = Array.from({ length: 17 }, (_, i) => (i / 16) * climbDur);
  const climbTracks = [];
  {
    const hVals = [];
    for (const t of climbT) {
      const ph = (t / climbDur) * Math.PI * 2;
      hVals.push(
        hipsRestPos.x + Math.sin(ph) * height * 0.024,
        hipsRestPos.y + Math.sin(2 * ph) * height * 0.020,
        hipsRestPos.z
      );
    }
    climbTracks.push(new THREE.VectorKeyframeTrack('Hips.position', climbT, hVals));
    pushBoneTrack(climbTracks, 'Hips', climbT, t => {
      const ph = (t / climbDur) * Math.PI * 2;
      return [0.10, Math.sin(ph) * 0.08, Math.sin(ph) * 0.045];
    });
    pushBoneTrack(climbTracks, 'Spine', climbT, t => {
      const ph = (t / climbDur) * Math.PI * 2;
      return [0.08, -Math.sin(ph) * 0.08, -Math.sin(ph) * 0.03];
    });
    pushBoneTrack(climbTracks, 'Chest', climbT, t => {
      const ph = (t / climbDur) * Math.PI * 2;
      return [0.06, -Math.sin(ph) * 0.11, -Math.sin(ph) * 0.03];
    });
    pushBoneTrack(climbTracks, 'Head', climbT, t => {
      const ph = (t / climbDur) * Math.PI * 2;
      // Looking UP at the ledge being climbed
      return [-0.30 + Math.sin(2 * ph) * 0.03, Math.sin(ph) * 0.06, 0];
    });
    // Left arm reaches UP & forward, pulls down alternating with right arm
    pushBoneTrack(climbTracks, 'LeftUpperArm', climbT, t => {
      const ph = (t / climbDur) * Math.PI * 2;
      const reach = 0.5 + 0.5 * Math.sin(ph);
      return [-1.05 - 0.35 * reach, 0, -(0.45 + 0.35 * (1 - reach))];
    });
    pushBoneTrack(climbTracks, 'LeftLowerArm', climbT, t => {
      const ph = (t / climbDur) * Math.PI * 2;
      const pull = 0.5 + 0.5 * Math.sin(ph + Math.PI);
      return [0, -(0.45 + 0.80 * pull), 0];
    });
    pushBoneTrack(climbTracks, 'RightUpperArm', climbT, t => {
      const ph = (t / climbDur) * Math.PI * 2 + Math.PI;
      const reach = 0.5 + 0.5 * Math.sin(ph);
      return [-1.05 - 0.35 * reach, 0, +(0.45 + 0.35 * (1 - reach))];
    });
    pushBoneTrack(climbTracks, 'RightLowerArm', climbT, t => {
      const ph = (t / climbDur) * Math.PI * 2 + Math.PI;
      const pull = 0.5 + 0.5 * Math.sin(ph + Math.PI);
      return [0, +(0.45 + 0.80 * pull), 0];
    });
    // Alternating high-knee pulling legs
    pushBoneTrack(climbTracks, 'LeftUpperLeg', climbT, t => {
      const ph = (t / climbDur) * Math.PI * 2 + Math.PI;
      const lift = 0.5 + 0.5 * Math.sin(ph);
      return [-(0.35 + 0.72 * lift), 0, 0.08];
    });
    pushBoneTrack(climbTracks, 'LeftLowerLeg', climbT, t => {
      const ph = (t / climbDur) * Math.PI * 2 + Math.PI;
      const lift = 0.5 + 0.5 * Math.sin(ph);
      return [0.45 + 0.85 * lift, 0, 0];
    });
    pushBoneTrack(climbTracks, 'LeftFoot', climbT, () => [0.22, 0, 0]);
    pushBoneTrack(climbTracks, 'RightUpperLeg', climbT, t => {
      const ph = (t / climbDur) * Math.PI * 2;
      const lift = 0.5 + 0.5 * Math.sin(ph);
      return [-(0.35 + 0.72 * lift), 0, -0.08];
    });
    pushBoneTrack(climbTracks, 'RightLowerLeg', climbT, t => {
      const ph = (t / climbDur) * Math.PI * 2;
      const lift = 0.5 + 0.5 * Math.sin(ph);
      return [0.45 + 0.85 * lift, 0, 0];
    });
    pushBoneTrack(climbTracks, 'RightFoot', climbT, () => [0.22, 0, 0]);
  }
  const climbClip = new THREE.AnimationClip('climb', climbDur, climbTracks);

  // === 7. ATTACK / COMBAT (0.82s loop — heroic 2-hit punch combo!) ===
  const atkDur = 0.82;
  const atkT = Array.from({ length: 17 }, (_, i) => (i / 16) * atkDur);
  const atkTracks = [];
  {
    const hVals = [];
    for (const t of atkT) {
      const u = t / atkDur;
      const lunge = Math.sin(u * Math.PI * 2);
      hVals.push(
        hipsRestPos.x,
        hipsRestPos.y - 0.04 * height + Math.abs(lunge) * height * 0.015,
        hipsRestPos.z + Math.max(0, lunge) * height * 0.035
      );
    }
    atkTracks.push(new THREE.VectorKeyframeTrack('Hips.position', atkT, hVals));
    // Punch pulse 1 (right cross around u=0.25), punch pulse 2 (left hook around u=0.72)
    const p1 = u => Math.exp(-Math.pow((u - 0.28) / 0.12, 2));
    const p2 = u => Math.exp(-Math.pow((u - 0.72) / 0.12, 2));

    pushBoneTrack(atkTracks, 'Hips', atkT, t => {
      const u = t / atkDur;
      return [0.10, (p1(u) - p2(u)) * 0.22, 0];
    });
    pushBoneTrack(atkTracks, 'Spine', atkT, t => {
      const u = t / atkDur;
      return [0.12 + 0.08 * (p1(u) + p2(u)), (p1(u) - p2(u)) * 0.26, 0];
    });
    pushBoneTrack(atkTracks, 'Chest', atkT, t => {
      const u = t / atkDur;
      return [0.06, (p1(u) - p2(u)) * 0.34, 0];
    });
    pushBoneTrack(atkTracks, 'Head', atkT, t => {
      const u = t / atkDur;
      return [-0.14, -(p1(u) - p2(u)) * 0.28, 0];
    });
    // Left arm: guard <-> snap punch (p2)
    pushBoneTrack(atkTracks, 'LeftUpperArm', atkT, t => {
      const u = t / atkDur;
      const s = p2(u);
      return [-(0.72 + 0.88 * s), 0, -(0.85 - 0.45 * s)];
    });
    pushBoneTrack(atkTracks, 'LeftLowerArm', atkT, t => {
      const u = t / atkDur;
      const s = p2(u);
      return [0, -(1.38 - 1.15 * s), 0];
    });
    // Right arm: guard <-> cross punch (p1)
    pushBoneTrack(atkTracks, 'RightUpperArm', atkT, t => {
      const u = t / atkDur;
      const s = p1(u);
      return [-(0.72 + 0.88 * s), 0, +(0.85 - 0.45 * s)];
    });
    pushBoneTrack(atkTracks, 'RightLowerArm', atkT, t => {
      const u = t / atkDur;
      const s = p1(u);
      return [0, +(1.38 - 1.15 * s), 0];
    });
    // Wide athletic fighting stance
    pushBoneTrack(atkTracks, 'LeftUpperLeg',  atkT, () => [-0.38, 0, 0.08]);
    pushBoneTrack(atkTracks, 'LeftLowerLeg',  atkT, () => [0.42, 0, 0]);
    pushBoneTrack(atkTracks, 'LeftFoot',      atkT, () => [-0.05, 0, 0]);
    pushBoneTrack(atkTracks, 'RightUpperLeg', atkT, () => [0.30, 0, -0.08]);
    pushBoneTrack(atkTracks, 'RightLowerLeg', atkT, () => [0.22, 0, 0]);
    pushBoneTrack(atkTracks, 'RightFoot',     atkT, () => [0.16, 0, 0]);
  }
  const attackClip = new THREE.AnimationClip('attack', atkDur, atkTracks);

  return {
    idle: idleClip,
    walk: walkClip,
    run: runClip,
    jump: jumpClip,
    wave: waveClip,
    climb: climbClip,
    attack: attackClip
  };
}
