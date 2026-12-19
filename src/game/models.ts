import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { PetDefinition } from './types';

export interface RunnerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torsoGroup: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  coreBadge: THREE.Mesh;
  haloEffect: THREE.Group;
  crownEffect: THREE.Group;
  shieldMesh: THREE.Mesh;
  auraGroup: THREE.Group;
  auraMat: THREE.MeshStandardMaterial;
  hammerGroup: THREE.Group;
  jailGroup: THREE.Group;
  torsoMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  allOpacityMaterials: THREE.MeshStandardMaterial[];
}

export function createRunnerCharacter(jacketColor = 0x111827): RunnerRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xfbd36d,
    roughness: 0.42,
    metalness: 0.04,
  });
  const torsoMat = new THREE.MeshStandardMaterial({
    color: jacketColor,
    roughness: 0.52,
    metalness: 0.12,
  });
  const charcoalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.5,
    metalness: 0.18,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.38,
    metalness: 0.06,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x736658,
    roughness: 0.65,
    metalness: 0.06,
  });
  const shoeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.32,
    metalness: 0.12,
  });
  const shoeSoleMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.55,
    metalness: 0.15,
  });
  const hairDarkMat = new THREE.MeshStandardMaterial({
    color: 0x6b2d0f,
    roughness: 0.55,
    metalness: 0.05,
  });
  const hairMidMat = new THREE.MeshStandardMaterial({
    color: 0x8f3f17,
    roughness: 0.48,
    metalness: 0.06,
  });
  const hairHighlightMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.42,
    metalness: 0.08,
  });
  const eyeDarkMat = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    roughness: 0.12,
    metalness: 0.6,
  });
  const eyeShineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const cyanNeonMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.45,
    roughness: 0.18,
    metalness: 0.4,
  });

  // =========================================================================
  // 1. SCULPTED ARTICULATED LEGS + DETAILED HIGH-TOP SNEAKERS
  // =========================================================================
  const thighGeo = new RoundedBoxGeometry(0.46, 0.56, 0.48, 3, 0.09);
  const pocketGeo = new RoundedBoxGeometry(0.08, 0.24, 0.26, 2, 0.03);
  const shinGeo = new RoundedBoxGeometry(0.43, 0.44, 0.44, 3, 0.08);
  const cuffGeo = new RoundedBoxGeometry(0.46, 0.09, 0.47, 2, 0.03);
  const shoeUpperGeo = new RoundedBoxGeometry(0.47, 0.2, 0.58, 3, 0.06);
  const shoeSoleGeo = new RoundedBoxGeometry(0.5, 0.09, 0.62, 2, 0.03);
  const shoeTrimGeo = new RoundedBoxGeometry(0.51, 0.04, 0.63, 2, 0.015);
  const laceBarGeo = new RoundedBoxGeometry(0.24, 0.05, 0.22, 2, 0.02);

  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.27, 1.15, 0);

    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.position.y = -0.26;
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    hip.add(thigh);

    // Side cargo pocket detail
    const pocket = new THREE.Mesh(pocketGeo, charcoalMat);
    pocket.position.set(side * 0.22, -0.32, 0.02);
    hip.add(pocket);

    const shin = new THREE.Group();
    shin.position.set(0, -0.52, 0);

    const shinMesh = new THREE.Mesh(shinGeo, pantsMat);
    shinMesh.position.y = -0.2;
    shinMesh.castShadow = true;
    shinMesh.receiveShadow = true;
    shin.add(shinMesh);

    const pantCuff = new THREE.Mesh(cuffGeo, charcoalMat);
    pantCuff.position.y = -0.38;
    shin.add(pantCuff);

    // High-top Sneaker (bottom at shin-local y = -0.63 -> world y = 0)
    const shoeUpper = new THREE.Mesh(shoeUpperGeo, shoeWhiteMat);
    shoeUpper.position.set(0, -0.5, 0.06);
    shin.add(shoeUpper);

    const shoeSole = new THREE.Mesh(shoeSoleGeo, shoeSoleMat);
    shoeSole.position.set(0, -0.585, 0.07);
    shin.add(shoeSole);

    const neonTrim = new THREE.Mesh(shoeTrimGeo, cyanNeonMat);
    neonTrim.position.set(0, -0.555, 0.07);
    shin.add(neonTrim);

    const laces = new THREE.Mesh(laceBarGeo, charcoalMat);
    laces.position.set(0, -0.41, 0.16);
    laces.rotation.x = 0.25;
    shin.add(laces);

    hip.add(shin);
    return { hip, shin };
  };

  const leftLegBuilt = buildLeg(-1);
  const rightLegBuilt = buildLeg(1);
  const leftLeg = leftLegBuilt.hip;
  const rightLeg = rightLegBuilt.hip;
  const leftShin = leftLegBuilt.shin;
  const rightShin = rightLegBuilt.shin;
  bodyPivot.add(leftLeg, rightLeg);

  // =========================================================================
  // 2. LAYERED STREETWEAR HOODIE TORSO + BACKPACK + COLLAR + NECK
  // =========================================================================
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 1.15, 0);
  bodyPivot.add(torsoGroup);

  const torso = new THREE.Mesh(new RoundedBoxGeometry(1.06, 1.14, 0.58, 4, 0.12), torsoMat);
  torso.position.y = 0.59;
  torso.castShadow = true;
  torso.receiveShadow = true;
  torsoGroup.add(torso);

  // Ribbed bottom hoodie waistband
  const waistBand = new THREE.Mesh(new RoundedBoxGeometry(1.09, 0.16, 0.6, 3, 0.05), charcoalMat);
  waistBand.position.y = 0.08;
  torsoGroup.add(waistBand);

  // Front zipper line + glowing chest emblem
  const zipLine = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.96, 0.04), cyanNeonMat);
  zipLine.position.set(0, 0.58, 0.285);
  torsoGroup.add(zipLine);

  const coreBadge = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.36, 0.09, 2, 0.04), cyanNeonMat);
  coreBadge.position.set(0, 0.72, 0.295);
  torsoGroup.add(coreBadge);

  // Front hoodie pocket pouch
  const frontPocket = new THREE.Mesh(new RoundedBoxGeometry(0.74, 0.26, 0.08, 2, 0.04), charcoalMat);
  frontPocket.position.set(0, 0.28, 0.28);
  torsoGroup.add(frontPocket);

  // Collar & Draped 3D Hoodie Hood on Upper Back
  const collar = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.18, 0.52, 3, 0.07), torsoMat);
  collar.position.set(0, 1.14, -0.02);
  torsoGroup.add(collar);

  const drapedHood = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.42, 0.34, 3, 0.12), torsoMat);
  drapedHood.position.set(0, 1.0, -0.32);
  drapedHood.rotation.x = 0.28;
  drapedHood.castShadow = true;
  torsoGroup.add(drapedHood);

  const hoodRim = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.12, 0.16, 2, 0.05), cyanNeonMat);
  hoodRim.position.set(0, 1.15, -0.38);
  hoodRim.rotation.x = 0.28;
  torsoGroup.add(hoodRim);

  // Sleek Cyber Speed Pack on the Back (visible during 3rd person chase cam!)
  const packBody = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.72, 0.24, 3, 0.08), charcoalMat);
  packBody.position.set(0, 0.55, -0.34);
  packBody.castShadow = true;
  torsoGroup.add(packBody);

  const packCellL = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.48, 0.08, 2, 0.03), cyanNeonMat);
  packCellL.position.set(-0.16, 0.55, -0.45);
  const packCellR = packCellL.clone();
  packCellR.position.x = 0.16;
  torsoGroup.add(packCellL, packCellR);

  // Neck cylinder
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.2, 12), skinMat);
  neck.position.set(0, 1.22, 0);
  torsoGroup.add(neck);

  // =========================================================================
  // 3. ARTICULATED ARMS WITH ROUNDED SHOULDERS, CUFFS & HANDS
  // =========================================================================
  const shoulderCapGeo = new THREE.SphereGeometry(0.23, 12, 10);
  const upperArmGeo = new RoundedBoxGeometry(0.39, 0.54, 0.41, 3, 0.09);
  const stripeGeo = new RoundedBoxGeometry(0.41, 0.42, 0.1, 2, 0.03);
  const forearmGeo = new RoundedBoxGeometry(0.36, 0.42, 0.38, 3, 0.08);
  const wristCuffGeo = new RoundedBoxGeometry(0.39, 0.11, 0.41, 2, 0.035);
  const handGeo = new RoundedBoxGeometry(0.31, 0.24, 0.32, 3, 0.08);
  const thumbGeo = new RoundedBoxGeometry(0.11, 0.14, 0.12, 2, 0.035);

  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.77, 1.07, 0);

    const shoulderCap = new THREE.Mesh(shoulderCapGeo, torsoMat);
    shoulder.add(shoulderCap);

    const upper = new THREE.Mesh(upperArmGeo, sleeveMat);
    upper.position.y = -0.25;
    upper.castShadow = true;
    shoulder.add(upper);

    const armStripe = new THREE.Mesh(stripeGeo, charcoalMat);
    armStripe.position.set(side * 0.02, -0.26, 0);
    shoulder.add(armStripe);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.49, 0);

    const lower = new THREE.Mesh(forearmGeo, sleeveMat);
    lower.position.y = -0.2;
    forearm.add(lower);

    const wristCuff = new THREE.Mesh(wristCuffGeo, charcoalMat);
    wristCuff.position.y = -0.37;
    forearm.add(wristCuff);

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.y = -0.52;
    forearm.add(hand);

    const thumb = new THREE.Mesh(thumbGeo, skinMat);
    thumb.position.set(-side * 0.14, -0.5, 0.11);
    forearm.add(thumb);

    shoulder.add(forearm);
    return { shoulder, forearm };
  };

  const leftArmBuilt = buildArm(-1);
  const rightArmBuilt = buildArm(1);
  const leftArm = leftArmBuilt.shoulder;
  const rightArm = rightArmBuilt.shoulder;
  const leftForearm = leftArmBuilt.forearm;
  const rightForearm = rightArmBuilt.forearm;
  torsoGroup.add(leftArm, rightArm);

  // =========================================================================
  // 4. EXPRESSIVE ROBLOX HEAD + LAYERED SPIKY HAIR + CYBER HEADPHONES
  // =========================================================================
  const head = new THREE.Group();
  head.position.set(0, 1.66, 0);

  const headBox = new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.84, 0.84, 4, 0.15), skinMat);
  headBox.castShadow = true;
  head.add(headBox);

  // Expressive Eyes with Glossy Highlights + Eyebrows + Confident Grin
  const eyeGeo = new RoundedBoxGeometry(0.11, 0.17, 0.06, 2, 0.03);
  const eyeShineGeo = new THREE.BoxGeometry(0.04, 0.05, 0.02);
  const browGeo = new RoundedBoxGeometry(0.17, 0.045, 0.05, 2, 0.015);

  const eyeL = new THREE.Mesh(eyeGeo, eyeDarkMat);
  eyeL.position.set(-0.17, 0.04, 0.415);
  const eyeR = new THREE.Mesh(eyeGeo, eyeDarkMat);
  eyeR.position.set(0.17, 0.04, 0.415);

  const shineL = new THREE.Mesh(eyeShineGeo, eyeShineMat);
  shineL.position.set(-0.145, 0.085, 0.44);
  const shineR = new THREE.Mesh(eyeShineGeo, eyeShineMat);
  shineR.position.set(0.195, 0.085, 0.44);

  const browL = new THREE.Mesh(browGeo, hairDarkMat);
  browL.position.set(-0.17, 0.17, 0.415);
  browL.rotation.z = -0.1;
  const browR = new THREE.Mesh(browGeo, hairDarkMat);
  browR.position.set(0.17, 0.17, 0.415);
  browR.rotation.z = 0.1;

  const mouth = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.055, 0.05, 2, 0.02), eyeDarkMat);
  mouth.position.set(0, -0.16, 0.415);
  mouth.rotation.z = 0.06;

  head.add(eyeL, eyeR, shineL, shineR, browL, browR, mouth);

  // Layered Stylized Spiky Hair (Crown + Bangs + Back Hair + Spikes)
  const hairCrown = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.28, 0.9, 3, 0.1), hairDarkMat);
  hairCrown.position.set(0, 0.36, -0.02);
  hairCrown.castShadow = true;
  head.add(hairCrown);

  const hairBack = new THREE.Mesh(new RoundedBoxGeometry(0.88, 0.56, 0.22, 3, 0.08), hairDarkMat);
  hairBack.position.set(0, 0.08, -0.36);
  hairBack.castShadow = true;
  head.add(hairBack);

  const sideHairGeo = new RoundedBoxGeometry(0.16, 0.36, 0.54, 2, 0.06);
  const sideHairL = new THREE.Mesh(sideHairGeo, hairMidMat);
  sideHairL.position.set(-0.39, 0.16, -0.06);
  const sideHairR = new THREE.Mesh(sideHairGeo, hairMidMat);
  sideHairR.position.set(0.39, 0.16, -0.06);
  head.add(sideHairL, sideHairR);

  // Front angled bangs & messy Roblox top spikes
  const topSpikes: { x: number; y: number; z: number; sx: number; sy: number; sz: number; rx: number; rz: number; highlight?: boolean }[] = [
    { x: -0.24, y: 0.49, z: 0.08, sx: 0.26, sy: 0.24, sz: 0.42, rx: -0.28, rz: 0.14 },
    { x: 0.0, y: 0.54, z: 0.04, sx: 0.28, sy: 0.28, sz: 0.46, rx: -0.34, rz: -0.04, highlight: true },
    { x: 0.24, y: 0.48, z: 0.06, sx: 0.25, sy: 0.22, sz: 0.42, rx: -0.26, rz: -0.16 },
    { x: -0.15, y: 0.45, z: -0.22, sx: 0.26, sy: 0.24, sz: 0.36, rx: 0.32, rz: 0.1 },
    { x: 0.16, y: 0.46, z: -0.2, sx: 0.26, sy: 0.25, sz: 0.36, rx: 0.34, rz: -0.12, highlight: true },
    { x: -0.14, y: 0.34, z: 0.36, sx: 0.24, sy: 0.18, sz: 0.2, rx: 0.42, rz: 0.22, highlight: true },
    { x: 0.16, y: 0.33, z: 0.35, sx: 0.24, sy: 0.17, sz: 0.2, rx: 0.42, rz: -0.24 },
  ];
  topSpikes.forEach((sp) => {
    const spike = new THREE.Mesh(
      new RoundedBoxGeometry(sp.sx, sp.sy, sp.sz, 2, 0.06),
      sp.highlight ? hairHighlightMat : hairMidMat,
    );
    spike.position.set(sp.x, sp.y, sp.z);
    spike.rotation.set(sp.rx, 0, sp.rz);
    spike.castShadow = true;
    head.add(spike);
  });

  // Cyber Gaming Headphones (sleek silhouette + neon glowing rings)
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.055, 8, 22, Math.PI), charcoalMat);
  band.position.set(0, 0.06, -0.02);
  head.add(band);

  const cupGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.11, 14);
  cupGeo.rotateZ(Math.PI / 2);
  const cupRimGeo = new THREE.TorusGeometry(0.16, 0.025, 8, 18);
  cupRimGeo.rotateY(Math.PI / 2);

  [-1, 1].forEach((side) => {
    const cup = new THREE.Mesh(cupGeo, charcoalMat);
    cup.position.set(side * 0.47, 0.02, -0.02);
    const rim = new THREE.Mesh(cupRimGeo, cyanNeonMat);
    rim.position.set(side * 0.52, 0.02, -0.02);
    head.add(cup, rim);
  });

  torsoGroup.add(head);

  // =========================================================================
  // 5. CHARACTER EFFECTS (HALO, CROWN, SHIELD)
  // =========================================================================
  const haloEffect = new THREE.Group();
  const haloMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.07, 10, 32), haloMat);
  haloRing.rotation.x = Math.PI / 2;
  haloRing.position.y = 1.65;
  const haloOrb1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), haloMat);
  haloOrb1.position.set(1.15, 1.65, 0);
  const haloOrb2 = haloOrb1.clone();
  haloOrb2.position.set(-1.15, 1.65, 0);
  haloEffect.add(haloRing, haloOrb1, haloOrb2);
  haloEffect.visible = false;
  bodyPivot.add(haloEffect);

  const crownEffect = new THREE.Group();
  crownEffect.position.set(0, 0.88, 0);
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    roughness: 0.2,
    metalness: 0.85,
  });
  const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.2, 8), crownMat);
  crownEffect.add(crownBase);
  for (let i = 0; i < 4; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 4), crownMat);
    const a = (i / 4) * Math.PI * 2;
    spike.position.set(Math.cos(a) * 0.28, 0.2, Math.sin(a) * 0.28);
    crownEffect.add(spike);
  }
  crownEffect.visible = false;
  head.add(crownEffect);

  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 20, 16),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
      wireframe: true,
      depthWrite: false,
    }),
  );
  shieldMesh.position.y = 1.75;
  shieldMesh.visible = false;
  bodyPivot.add(shieldMesh);

  // Equipped Aura Ring around runner feet/waist
  const auraGroup = new THREE.Group();
  const auraMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const auraBase = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.08, 10, 32), auraMat);
  auraBase.rotation.x = Math.PI / 2;
  auraBase.position.y = 0.28;
  const auraUpper = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.055, 8, 24), auraMat);
  auraUpper.rotation.x = Math.PI / 2;
  auraUpper.position.y = 1.5;
  auraGroup.add(auraBase, auraUpper);
  auraGroup.visible = false;
  bodyPivot.add(auraGroup);

  // Giant Candy Toy Hammer Back Accessory
  const hammerGroup = new THREE.Group();
  hammerGroup.position.set(0.15, 0.68, -0.52);
  hammerGroup.rotation.z = -0.62;
  const hammerHandleMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 });
  const hammerHeadMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.35, roughness: 0.25 });
  const hammerHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.35, 10), hammerHandleMat);
  const hammerHead = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.62, 0.62, 3, 0.1), hammerHeadMat);
  hammerHead.position.y = 1.1;
  const hammerCapL = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 12), hammerHandleMat);
  hammerCapL.rotation.z = Math.PI / 2;
  hammerCapL.position.set(-0.6, 1.1, 0);
  const hammerCapR = hammerCapL.clone();
  hammerCapR.position.x = 0.6;
  hammerGroup.add(hammerHandle, hammerHead, hammerCapL, hammerCapR);
  hammerGroup.visible = false;
  torsoGroup.add(hammerGroup);

  // Tikfinity Jail Cage Overlay
  const jailGroup = new THREE.Group();
  const barMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 });
  const cageRingTop = new THREE.Mesh(new RoundedBoxGeometry(2.3, 0.16, 2.3, 2, 0.04), barMat);
  cageRingTop.position.y = 3.2;
  const cageRingBot = cageRingTop.clone();
  cageRingBot.position.y = 0.12;
  jailGroup.add(cageRingTop, cageRingBot);
  const barGeo = new THREE.CylinderGeometry(0.06, 0.06, 3.1, 8);
  for (let i = -1; i <= 1; i++) {
    const pos = i * 0.9;
    const bF = new THREE.Mesh(barGeo, barMat);
    bF.position.set(pos, 1.65, 1.05);
    const bB = new THREE.Mesh(barGeo, barMat);
    bB.position.set(pos, 1.65, -1.05);
    const bL = new THREE.Mesh(barGeo, barMat);
    bL.position.set(-1.05, 1.65, pos);
    const bR = new THREE.Mesh(barGeo, barMat);
    bR.position.set(1.05, 1.65, pos);
    jailGroup.add(bF, bB, bL, bR);
  }
  jailGroup.visible = false;
  root.add(jailGroup);

  const allOpacityMaterials = [
    torsoMat,
    skinMat,
    sleeveMat,
    pantsMat,
    charcoalMat,
    shoeWhiteMat,
    hairDarkMat,
    hairMidMat,
    hairHighlightMat,
  ];
  allOpacityMaterials.forEach((m) => {
    m.transparent = true;
    m.opacity = 1;
  });

  return {
    root,
    bodyPivot,
    torsoGroup,
    head,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    coreBadge,
    haloEffect,
    crownEffect,
    shieldMesh,
    auraGroup,
    auraMat,
    hammerGroup,
    jailGroup,
    torsoMat,
    pantsMat,
    skinMat,
    accentMat: cyanNeonMat,
    hitFlashMaterials: [torsoMat, skinMat, sleeveMat, pantsMat],
    allOpacityMaterials,
  };
}

export function createCandyGuardMesh(): THREE.Group {
  const group = new THREE.Group();
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.35 });
  const tutuMat = new THREE.MeshStandardMaterial({ color: 0xfbcfe8, emissive: 0xec4899, emissiveIntensity: 0.25, roughness: 0.3 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.7, metalness: 0.6, roughness: 0.25 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3 });

  const body = new THREE.Mesh(new RoundedBoxGeometry(1.7, 2.1, 1.3, 4, 0.2), pinkMat);
  body.position.y = 2.1;
  body.castShadow = true;
  const tutu = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 2.25, 0.7, 14), tutuMat);
  tutu.position.y = 1.3;
  const head = new THREE.Mesh(new RoundedBoxGeometry(1.4, 1.4, 1.3, 4, 0.22), pinkMat);
  head.position.y = 3.7;
  head.castShadow = true;
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.12), darkMat);
  eyeL.position.set(-0.32, 3.8, 0.65);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.32;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.45, 0.45, 6), crownMat);
  crown.position.y = 4.6;
  const legL = new THREE.Mesh(new RoundedBoxGeometry(0.5, 1.1, 0.5, 2, 0.08), darkMat);
  legL.position.set(-0.45, 0.55, 0);
  const legR = legL.clone();
  legR.position.x = 0.45;
  group.add(body, tutu, head, eyeL, eyeR, crown, legL, legR);
  return group;
}

export function createRivalRunnerMesh(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.45, roughness: 0.35 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.4 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.2 });
  const legs = new THREE.Mesh(new RoundedBoxGeometry(0.9, 1.1, 0.5, 3, 0.1), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
  legs.position.y = 0.55;
  const torso = new THREE.Mesh(new RoundedBoxGeometry(1.05, 1.15, 0.58, 3, 0.12), bodyMat);
  torso.position.y = 1.7;
  const head = new THREE.Mesh(new RoundedBoxGeometry(0.85, 0.85, 0.85, 3, 0.14), skinMat);
  head.position.y = 2.75;
  const visor = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.24, 0.14, 2, 0.04), visorMat);
  visor.position.set(0, 2.8, 0.42);
  g.add(legs, torso, head, visor);
  return g;
}

export function createPetModel(def: PetDefinition): THREE.Group {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: def.bodyColor,
    roughness: 0.3,
    metalness: 0.25,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: def.accentColor,
    roughness: 0.25,
    metalness: 0.4,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: def.glowColor,
    emissive: def.glowColor,
    emissiveIntensity: 1.25,
    roughness: 0.2,
    metalness: 0.3,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    roughness: 0.15,
    metalness: 0.8,
  });

  if (def.shape === 'keycap') {
    const skirt = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.22, 0.92, 2, 0.05), glowMat);
    skirt.position.y = -0.32;
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.84, 0.7, 0.84, 3, 0.08), bodyMat);
    const capTop = new THREE.Mesh(new RoundedBoxGeometry(0.66, 0.16, 0.66, 2, 0.05), accentMat);
    capTop.position.y = 0.38;
    group.add(skirt, body, capTop);
  } else if (def.shape === 'mouse') {
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.74, 0.56, 1.05, 3, 0.12), bodyMat);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 12), glowMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(0, 0.28, 0.2);
    const earL = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.26, 0.14, 2, 0.04), accentMat);
    earL.position.set(-0.26, 0.36, 0.3);
    const earR = earL.clone();
    earR.position.x = 0.26;
    group.add(body, wheel, earL, earR);
  } else if (def.shape === 'duck') {
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.8, 0.72, 0.84, 3, 0.12), bodyMat);
    const beak = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.16, 0.28, 2, 0.04), accentMat);
    beak.position.set(0, -0.05, 0.52);
    const wingL = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.38, 0.5, 2, 0.05), glowMat);
    wingL.position.set(-0.46, 0, -0.04);
    const wingR = wingL.clone();
    wingR.position.x = 0.46;
    group.add(body, beak, wingL, wingR);
  } else if (def.shape === 'dragon') {
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.68, 0.9, 3, 0.1), bodyMat);
    const wingL = new THREE.Mesh(new RoundedBoxGeometry(0.68, 0.1, 0.46, 2, 0.03), glowMat);
    wingL.position.set(-0.62, 0.18, -0.05);
    wingL.rotation.z = 0.28;
    const wingR = wingL.clone();
    wingR.position.x = 0.62;
    wingR.rotation.z = -0.28;
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.34, 6), accentMat);
    hornL.position.set(-0.22, 0.48, 0.15);
    const hornR = hornL.clone();
    hornR.position.x = 0.22;
    group.add(body, wingL, wingR, hornL, hornR);
  } else {
    const outer = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), glowMat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.07, 8, 24), accentMat);
    ring.rotation.x = Math.PI / 2;
    const inner = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.56, 0.56, 3, 0.08), bodyMat);
    group.add(outer, ring, inner);
  }

  const eyeGeo = new RoundedBoxGeometry(0.14, 0.18, 0.08, 2, 0.03);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.18, 0.08, 0.44);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.18, 0.08, 0.44);

  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const shineGeo = new THREE.BoxGeometry(0.05, 0.06, 0.03);
  const shineL = new THREE.Mesh(shineGeo, shineMat);
  shineL.position.set(-0.15, 0.13, 0.48);
  const shineR = new THREE.Mesh(shineGeo, shineMat);
  shineR.position.set(0.21, 0.13, 0.48);
  group.add(eyeL, eyeR, shineL, shineR);

  if (def.rarity === 'Epic' || def.rarity === 'Legendary' || def.rarity === 'Mythic') {
    const auraGroup = new THREE.Group();
    auraGroup.name = 'petAura';
    const auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.82, 0.05, 8, 24),
      glowMat,
    );
    auraRing.rotation.x = Math.PI / 2;
    auraRing.position.y = -0.38;
    auraGroup.add(auraRing);
    group.add(auraGroup);
  }

  const firstPetMesh = group.children.find((obj) => (obj as THREE.Mesh).isMesh);
  if (firstPetMesh) {
    firstPetMesh.castShadow = true;
  }

  return group;
}

export interface DancingCrabRig {
  root: THREE.Group;
  body: THREE.Group;
  leftClawArm: THREE.Group;
  rightClawArm: THREE.Group;
  leftPincerTop: THREE.Mesh;
  rightPincerTop: THREE.Mesh;
  leftEyeStalk: THREE.Group;
  rightEyeStalk: THREE.Group;
  leftLegs: THREE.Group[];
  rightLegs: THREE.Group[];
  haloRing: THREE.Mesh | null;
  floorRing: THREE.Mesh;
  floorRingMat: THREE.MeshBasicMaterial;
  baseScale: number;
  phaseOffset: number;
  slotAngle: number;
  slotRadius: number;
  isDj: boolean;
}

export function createDancingCrabRig(opts: {
  isVip?: boolean;
  isDj?: boolean;
  scale?: number;
  shellColor?: number;
  ringColor?: number;
  phaseOffset?: number;
  slotAngle?: number;
  slotRadius?: number;
} = {}): DancingCrabRig {
  const {
    isVip = false,
    isDj = false,
    scale = 1,
    shellColor = 0xff4526,
    ringColor = 0x22d3ee,
    phaseOffset = 0,
    slotAngle = 0,
    slotRadius = 10,
  } = opts;

  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.92;
  root.add(body);

  const shellMat = new THREE.MeshStandardMaterial({
    color: shellColor,
    roughness: 0.24,
    metalness: 0.14,
  });
  const shellDarkMat = new THREE.MeshStandardMaterial({
    color: isDj ? 0xbe123c : 0xc82b18,
    roughness: 0.3,
    metalness: 0.12,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0xfde7c6,
    roughness: 0.55,
    metalness: 0.04,
  });
  const eyeBlackMat = new THREE.MeshStandardMaterial({
    color: 0x090d16,
    roughness: 0.08,
    metalness: 0.72,
  });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const shadesMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.12,
    metalness: 0.75,
  });
  const shadesRimMat = new THREE.MeshStandardMaterial({
    color: isDj ? 0x22d3ee : 0xfacc15,
    emissive: isDj ? 0x22d3ee : 0xf59e0b,
    emissiveIntensity: 1.3,
    roughness: 0.2,
  });

  // Domed glossy crab carapace
  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(1.0, 20, 14),
    shellMat,
  );
  shell.scale.set(1.22, 0.58, 0.88);
  shell.position.y = 0.12;
  shell.castShadow = true;
  body.add(shell);

  // Cream underside belly shell
  const belly = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 0.72, 0.26, 16),
    bellyMat,
  );
  belly.scale.set(1.12, 1, 0.86);
  belly.position.y = -0.18;
  body.add(belly);

  // Stylized shell bumps / crest ridge on top
  const ridgeGeo = new THREE.SphereGeometry(0.16, 10, 8);
  for (let i = -2; i <= 2; i++) {
    const bump = new THREE.Mesh(ridgeGeo, shellDarkMat);
    bump.position.set(i * 0.34, 0.48 - Math.abs(i) * 0.07, -0.05);
    bump.scale.set(1.05, 0.55, 0.85);
    body.add(bump);
  }

  // Cheerful smiling crab mouth curve
  const mouth = new THREE.Mesh(
    new RoundedBoxGeometry(0.52, 0.09, 0.08, 2, 0.03),
    shellDarkMat,
  );
  mouth.position.set(0, -0.04, 0.82);
  body.add(mouth);

  // Hinged eyestalks with glossy eyes + catchlights
  const buildEyeStalk = (side: -1 | 1) => {
    const stalkGroup = new THREE.Group();
    stalkGroup.position.set(side * 0.38, 0.42, 0.56);

    const stalk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 0.52, 10),
      shellDarkMat,
    );
    stalk.position.y = 0.24;
    stalkGroup.add(stalk);

    const eyeball = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 12, 10),
      eyeBlackMat,
    );
    eyeball.position.set(0, 0.52, 0.04);
    stalkGroup.add(eyeball);

    const catchlight = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 8, 6),
      shineMat,
    );
    catchlight.position.set(side * 0.05, 0.59, 0.2);
    stalkGroup.add(catchlight);

    body.add(stalkGroup);
    return stalkGroup;
  };
  const leftEyeStalk = buildEyeStalk(-1);
  const rightEyeStalk = buildEyeStalk(1);

  // Iconic rave sunglasses on VIP & DJ crabs!
  if (isVip || isDj) {
    const shadesGroup = new THREE.Group();
    shadesGroup.position.set(0, 0.44, 0.72);
    const lensGeo = new RoundedBoxGeometry(0.42, 0.22, 0.08, 2, 0.04);
    const lensL = new THREE.Mesh(lensGeo, shadesMat);
    lensL.position.x = -0.26;
    const lensR = new THREE.Mesh(lensGeo, shadesMat);
    lensR.position.x = 0.26;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.07), shadesRimMat);
    bridge.position.y = 0.05;
    const neonTopBar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.05, 0.09), shadesRimMat);
    neonTopBar.position.set(0, 0.11, 0.01);
    shadesGroup.add(lensL, lensR, bridge, neonTopBar);
    body.add(shadesGroup);
  }

  // Oversized articulated pincer claws!
  const buildClaw = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 1.15, 0.08, 0.45);

    const upperArm = new THREE.Mesh(
      new RoundedBoxGeometry(0.42, 0.28, 0.58, 3, 0.09),
      shellMat,
    );
    upperArm.position.set(side * 0.22, 0.18, 0.2);
    upperArm.rotation.y = side * 0.35;
    arm.add(upperArm);

    const clawBase = new THREE.Mesh(
      new THREE.SphereGeometry(0.48, 12, 10),
      shellMat,
    );
    clawBase.scale.set(0.95, 0.78, 1.12);
    clawBase.position.set(side * 0.38, 0.56, 0.36);
    arm.add(clawBase);

    const pincerBottom = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.56, 8),
      shellDarkMat,
    );
    pincerBottom.position.set(side * 0.22, 0.46, 0.8);
    pincerBottom.rotation.x = Math.PI * 0.52;
    pincerBottom.rotation.z = side * 0.28;
    arm.add(pincerBottom);

    const pincerTop = new THREE.Mesh(
      new THREE.ConeGeometry(0.27, 0.62, 8),
      shellMat,
    );
    pincerTop.position.set(side * 0.22, 0.76, 0.78);
    pincerTop.rotation.x = Math.PI * 0.38;
    pincerTop.rotation.z = side * 0.25;
    arm.add(pincerTop);

    body.add(arm);
    return { arm, pincerTop };
  };

  const leftClawBuilt = buildClaw(-1);
  const rightClawBuilt = buildClaw(1);

  // 6 jointed dancing legs (3 per side)
  const leftLegs: THREE.Group[] = [];
  const rightLegs: THREE.Group[] = [];
  const upperLegGeo = new RoundedBoxGeometry(0.62, 0.16, 0.16, 2, 0.05);
  const lowerLegGeo = new THREE.ConeGeometry(0.11, 0.72, 7);

  const buildLeg = (side: -1 | 1, zOff: number, idx: number) => {
    const leg = new THREE.Group();
    leg.position.set(side * 1.02, -0.06, zOff);

    const upper = new THREE.Mesh(upperLegGeo, shellMat);
    upper.position.set(side * 0.32, -0.02, 0);
    upper.rotation.z = side * 0.26;
    leg.add(upper);

    const lower = new THREE.Mesh(lowerLegGeo, shellDarkMat);
    lower.position.set(side * 0.64, -0.42, 0);
    lower.rotation.z = Math.PI + side * 0.28;
    leg.add(lower);

    leg.rotation.y = side * (0.25 - idx * 0.22);
    body.add(leg);
    return leg;
  };

  for (let i = 0; i < 3; i++) {
    const zOff = 0.22 - i * 0.36;
    leftLegs.push(buildLeg(-1, zOff, i));
    rightLegs.push(buildLeg(1, zOff, i));
  }

  // DJ Boss Crab gets glowing rave headphones + floating crown ring!
  let haloRing: THREE.Mesh | null = null;
  if (isDj) {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.86, 0.08, 10, 24, Math.PI),
      shadesMat,
    );
    band.position.set(0, 0.38, -0.05);
    body.add(band);

    const cupGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.16, 14);
    const cupMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const cupL = new THREE.Mesh(cupGeo, cupMat);
    cupL.rotation.z = Math.PI / 2;
    cupL.position.set(-0.92, 0.36, -0.05);
    const cupR = cupL.clone();
    cupR.position.x = 0.92;
    body.add(cupL, cupR);

    haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.08, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    haloRing.rotation.x = Math.PI / 2;
    haloRing.position.y = 1.48;
    body.add(haloRing);
  }

  // Glowing neon dance-floor ring beneath each crab
  const floorRingMat = new THREE.MeshBasicMaterial({
    color: ringColor,
    transparent: true,
    opacity: isDj ? 0.72 : 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const floorRing = new THREE.Mesh(
    new THREE.RingGeometry(1.05, 1.38, 28),
    floorRingMat,
  );
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.y = 0.06;
  root.add(floorRing);

  root.scale.setScalar(scale);

  return {
    root,
    body,
    leftClawArm: leftClawBuilt.arm,
    rightClawArm: rightClawBuilt.arm,
    leftPincerTop: leftClawBuilt.pincerTop,
    rightPincerTop: rightClawBuilt.pincerTop,
    leftEyeStalk,
    rightEyeStalk,
    leftLegs,
    rightLegs,
    haloRing,
    floorRing,
    floorRingMat,
    baseScale: scale,
    phaseOffset,
    slotAngle,
    slotRadius,
    isDj,
  };
}

