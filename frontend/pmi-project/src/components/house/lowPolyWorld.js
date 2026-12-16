import * as THREE from 'three';

/**
 * 🏡 LowPolyHouseWorld — ฉากบ้าน 3D แบบ low-poly (Three.js ล้วน ไม่ผูกกับ React)
 *
 *   const world = new LowPolyHouseWorld(containerEl);
 *   world.setState({ timeOfDay: 'day', weatherKind: 'rain', festival: 'christmas' });
 *   world.dispose();
 *
 * โครงสร้าง:
 *   - buildIsland / buildHouse / buildGarden    → ฉากหลักที่อยู่ทุกบรรยากาศ
 *   - buildSky                                  → ดวงอาทิตย์/ดวงจันทร์/ดาว/เมฆ ตามเวลาและอากาศ
 *   - buildWeather                              → ฝน พายุ หิมะ หมอก ฝุ่น
 *   - FESTIVAL_BUILDERS[festival]               → ของแต่งตามเทศกาล
 * แต่ละส่วนคืนฟังก์ชัน update(t, dt) สำหรับแอนิเมชัน
 *
 * ประหยัดแบต: หยุดวาดเมื่อฉากเลื่อนพ้นจอหรือสลับแอป และวาดภาพนิ่งเมื่อผู้ใช้ตั้งค่า "ลดการเคลื่อนไหว"
 */

/* ------------------------------------------------------------------ */
/* ค่าสีตามช่วงเวลาและสภาพอากาศ                                         */
/* ------------------------------------------------------------------ */

const TIME_PALETTES = {
  dawn: {
    skyTop: '#8ec5f0', skyBottom: '#ffd6c9',
    sun: '#ffd2a1', sunIntensity: 2.2, sunPos: [-7, 4.5, 4],
    hemiSky: '#ffe9d6', hemiGround: '#7aa66a', hemiIntensity: 1.5,
  },
  day: {
    skyTop: '#4fb3ef', skyBottom: '#dff3ff',
    sun: '#fff6e5', sunIntensity: 2.8, sunPos: [-5, 10, 6],
    hemiSky: '#ffffff', hemiGround: '#8bbf73', hemiIntensity: 1.7,
  },
  sunset: {
    skyTop: '#e7739d', skyBottom: '#ffd78a',
    sun: '#ffab6b', sunIntensity: 2.3, sunPos: [-8, 3.5, 3],
    hemiSky: '#ffd0b5', hemiGround: '#7d8f5b', hemiIntensity: 1.4,
  },
  night: {
    skyTop: '#0a1230', skyBottom: '#2a3b66',
    sun: '#9fb2ff', sunIntensity: 0.7, sunPos: [-5, 9, 5],
    hemiSky: '#7186c4', hemiGround: '#1f3326', hemiIntensity: 0.75,
  },
};

const WEATHER_MOOD = {
  clear: { tint: null, amount: 0, light: 1, clouds: 2, cloudColor: '#ffffff', showSun: true },
  cloudy: { tint: '#9aa9bb', amount: 0.35, light: 0.8, clouds: 6, cloudColor: '#f4f6f9', showSun: true },
  rain: { tint: '#6b7a8f', amount: 0.6, light: 0.55, clouds: 7, cloudColor: '#8a96a8', showSun: false },
  storm: { tint: '#2e3a4f', amount: 0.75, light: 0.4, clouds: 8, cloudColor: '#5b6577', showSun: false },
  fog: { tint: '#cfd8e3', amount: 0.6, light: 0.7, clouds: 3, cloudColor: '#eef2f6', showSun: false },
  haze: { tint: '#c9b48e', amount: 0.55, light: 0.7, clouds: 2, cloudColor: '#e8dcc4', showSun: true },
  snow: { tint: '#c8d3e0', amount: 0.45, light: 0.75, clouds: 5, cloudColor: '#f1f5f9', showSun: false },
};

const HOUSE_COLORS = {
  wall: '#fbeed3',
  wallSide: '#f3dfbd',
  roof: '#e0574a',
  roofDark: '#b63f36',
  trim: '#ffffff',
  door: '#9a5b2c',
  foundation: '#b9b2a6',
  glassDay: '#bfe3f5',
  glassNight: '#ffd56a',
};

/* ------------------------------------------------------------------ */
/* ตัวช่วยสร้าง geometry / mesh                                        */
/* ------------------------------------------------------------------ */

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** ขยับจุดยอดแบบสุ่มเล็กน้อยให้ดูเป็น low-poly ทำมือ (จุดเดียวกันขยับเท่ากัน ผิวจึงไม่แตก) */
function jitter(geometry, amount, rand, { keepBottom = false } = {}) {
  const pos = geometry.attributes.position;
  const offsets = new Map();
  let minY = Infinity;
  for (let i = 0; i < pos.count; i += 1) minY = Math.min(minY, pos.getY(i));
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (keepBottom && Math.abs(y - minY) < 1e-4) continue;
    const key = `${x.toFixed(3)}|${y.toFixed(3)}|${z.toFixed(3)}`;
    if (!offsets.has(key)) {
      offsets.set(key, [(rand() - 0.5) * amount, (rand() - 0.5) * amount, (rand() - 0.5) * amount]);
    }
    const [dx, dy, dz] = offsets.get(key);
    pos.setXYZ(i, x + dx, y + dy, z + dz);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

function material(color, extra = {}) {
  return new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
}

function glowMaterial(color, intensity = 1) {
  return new THREE.MeshLambertMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    flatShading: true,
  });
}

function mesh(geometry, mat, { pos = [0, 0, 0], rot = [0, 0, 0], scale = 1, cast = true, receive = false } = {}) {
  const m = new THREE.Mesh(geometry, mat);
  m.position.set(...pos);
  m.rotation.set(...rot);
  if (typeof scale === 'number') m.scale.setScalar(scale);
  else m.scale.set(...scale);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function disposeObject(root) {
  const materials = new Set();
  root.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      (Array.isArray(obj.material) ? obj.material : [obj.material]).forEach((m) => materials.add(m));
    }
  });
  materials.forEach((m) => m.dispose());
}

/* ------------------------------------------------------------------ */
/* ฉากหลัก: เกาะ บ้าน สวน                                              */
/* ------------------------------------------------------------------ */

function buildIsland(ctx) {
  const { group, rand, snowy } = ctx;
  const grassColor = snowy ? '#eef5fb' : '#79c96a';

  const top = jitter(new THREE.CylinderGeometry(6.2, 5.8, 0.6, 11, 1), 0.18, rand);
  group.add(mesh(top, material(grassColor), { pos: [0, -0.3, 0], cast: false, receive: true }));

  const dirt = jitter(new THREE.CylinderGeometry(5.8, 2.6, 2.4, 11, 2), 0.45, rand);
  group.add(mesh(dirt, material('#9c6b3f'), { pos: [0, -1.8, 0], cast: false }));

  const rock = jitter(new THREE.CylinderGeometry(2.6, 0.6, 1.4, 8, 1), 0.3, rand);
  group.add(mesh(rock, material('#7a5838'), { pos: [0, -3.7, 0], cast: false }));

  // ทางเดินหินหน้าบ้าน
  const stoneMat = material(snowy ? '#d7dde4' : '#c9c1b3');
  [2.35, 2.95, 3.55, 4.15, 4.75].forEach((z, i) => {
    const g = new THREE.CylinderGeometry(0.3, 0.32, 0.07, 6);
    group.add(
      mesh(g, stoneMat, {
        pos: [Math.sin(i * 1.7) * 0.15, 0.03, z],
        rot: [0, rand() * Math.PI, 0],
        cast: false,
        receive: true,
      })
    );
  });

  // หญ้าเป็นกระจุก (หลีกเลี่ยงตัวบ้านและทางเดิน)
  if (!snowy) {
    const tuftMat = material('#5fb352');
    let placed = 0;
    while (placed < 26) {
      const a = rand() * Math.PI * 2;
      const r = 2.4 + rand() * 3.4;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (Math.abs(x) < 2.3 && z > -2.2 && z < 5) continue;
      group.add(
        mesh(new THREE.ConeGeometry(0.12, 0.32 + rand() * 0.2, 4), tuftMat, {
          pos: [x, 0.15, z],
          rot: [0, rand() * 3, 0],
          cast: false,
        })
      );
      placed += 1;
    }
  }
}

/** ค่าตำแหน่งหลังคา ใช้ร่วมกันระหว่างบ้านกับของแต่งเทศกาล */
const ROOF = (() => {
  const wallTop = 2.3;
  const halfW = 1.6;
  const rise = 1.3;
  const angle = Math.atan2(rise, halfW);
  const overhang = 0.45;
  const thickness = 0.2;
  const slope = Math.hypot(halfW, rise);
  const depth = 3.6;
  return { wallTop, halfW, rise, angle, overhang, thickness, slope, depth };
})();

/** จุดบนขอบหลังคาด้านหน้า (s = 0 ชายคาซ้าย → 1 สันหลังคา → 2 ชายคาขวา) */
function roofEdgePoint(s, z) {
  const { wallTop, halfW, rise, overhang, angle } = ROOF;
  const eaveX = halfW + overhang * Math.cos(angle);
  const eaveY = wallTop - overhang * Math.sin(angle);
  const t = s <= 1 ? s : 2 - s;
  const x = (s <= 1 ? -1 : 1) * eaveX * (1 - t);
  const y = eaveY + (wallTop + rise - eaveY) * t + ROOF.thickness;
  return new THREE.Vector3(x, y, z);
}

function buildHouse(ctx) {
  const { group, isNight, snowy, updates } = ctx;
  const { wallTop, halfW, rise, angle, overhang, thickness, slope, depth } = ROOF;

  const wallMat = material(HOUSE_COLORS.wall);
  const trimMat = material(HOUSE_COLORS.trim);
  const roofMat = material(HOUSE_COLORS.roof);
  const glassMat = isNight
    ? glowMaterial(HOUSE_COLORS.glassNight, 1.1)
    : material(HOUSE_COLORS.glassDay);

  // ฐานและผนัง
  group.add(mesh(box(3.6, 0.3, 3.4), material(HOUSE_COLORS.foundation), { pos: [0, 0.15, 0], receive: true }));
  group.add(mesh(box(halfW * 2, 2, 3), wallMat, { pos: [0, 1.3, 0], receive: true }));

  // หน้าจั่ว (สามเหลี่ยมใต้หลังคา)
  const gable = new THREE.Shape();
  gable.moveTo(-halfW, 0);
  gable.lineTo(halfW, 0);
  gable.lineTo(0, rise);
  gable.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gable, { depth: 3, bevelEnabled: false });
  gableGeo.translate(0, 0, -1.5);
  group.add(mesh(gableGeo, wallMat, { pos: [0, wallTop, 0] }));

  // หลังคา 2 ฝั่ง
  const slabLen = slope + overhang;
  const roofSides = [-1, 1];
  roofSides.forEach((side) => {
    const nx = side * Math.sin(angle);
    const ny = Math.cos(angle);
    const downX = side * Math.cos(angle);
    const downY = -Math.sin(angle);
    const cx = (side * halfW) / 2 + nx * (thickness / 2) + downX * (overhang / 2);
    const cy = wallTop + rise / 2 + ny * (thickness / 2) + downY * (overhang / 2);
    group.add(mesh(box(slabLen, thickness, depth), roofMat, { pos: [cx, cy, 0], rot: [0, 0, -side * angle] }));
    if (snowy) {
      const sx = cx + nx * (thickness / 2 + 0.05);
      const sy = cy + ny * (thickness / 2 + 0.05);
      group.add(
        mesh(box(slabLen * 0.96, 0.1, depth * 0.98), material('#ffffff'), {
          pos: [sx, sy, 0],
          rot: [0, 0, -side * angle],
        })
      );
    }
  });
  group.add(
    mesh(box(0.3, 0.22, depth + 0.05), material(HOUSE_COLORS.roofDark), {
      pos: [0, wallTop + rise + thickness * 0.9, 0],
    })
  );

  // ปล่องไฟ
  group.add(mesh(box(0.5, 1.4, 0.5), material('#a8553f'), { pos: [0.85, 3.25, -0.7] }));
  group.add(mesh(box(0.64, 0.14, 0.64), material('#7f3f2f'), { pos: [0.85, 4.0, -0.7] }));

  // ประตู
  group.add(mesh(box(0.92, 1.4, 0.06), trimMat, { pos: [0, 0.98, 1.52], cast: false }));
  group.add(mesh(box(0.74, 1.24, 0.08), material(HOUSE_COLORS.door), { pos: [0, 0.92, 1.56], cast: false }));
  group.add(
    mesh(new THREE.IcosahedronGeometry(0.05, 0), glowMaterial('#f5c542', 0.3), { pos: [0.24, 0.9, 1.62], cast: false })
  );
  group.add(mesh(box(1.3, 0.18, 0.6), material(HOUSE_COLORS.foundation), { pos: [0, 0.09, 1.85], receive: true }));

  // หน้าต่าง
  const addWindow = (x, y, z, rotY = 0) => {
    const w = new THREE.Group();
    w.add(mesh(box(0.8, 0.8, 0.06), trimMat, { cast: false }));
    w.add(mesh(box(0.62, 0.62, 0.08), glassMat, { pos: [0, 0, 0.01], cast: false }));
    w.add(mesh(box(0.05, 0.62, 0.1), trimMat, { pos: [0, 0, 0.03], cast: false }));
    w.add(mesh(box(0.62, 0.05, 0.1), trimMat, { pos: [0, 0, 0.03], cast: false }));
    w.position.set(x, y, z);
    w.rotation.y = rotY;
    group.add(w);
  };
  addWindow(-1.0, 1.55, 1.52);
  addWindow(1.0, 1.55, 1.52);
  addWindow(1.62, 1.55, 0, Math.PI / 2);
  addWindow(-1.62, 1.55, 0, -Math.PI / 2);
  group.add(
    mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 8), glassMat, {
      pos: [0, 2.85, 1.52],
      rot: [Math.PI / 2, 0, 0],
      cast: false,
    })
  );

  // กระบะดอกไม้ใต้หน้าต่าง
  const flowerColors = ['#ff6b9a', '#ffd23f', '#ff8a3d', '#c77dff'];
  [-1.0, 1.0].forEach((x) => {
    group.add(mesh(box(0.84, 0.18, 0.24), material('#8a5a33'), { pos: [x, 1.07, 1.66], cast: false }));
    if (!snowy) {
      [-0.27, 0, 0.27].forEach((dx, i) => {
        group.add(
          mesh(new THREE.IcosahedronGeometry(0.09, 0), material(flowerColors[(i + (x > 0 ? 2 : 0)) % 4]), {
            pos: [x + dx, 1.22, 1.68],
            cast: false,
          })
        );
      });
    }
  });

  // โคมไฟหน้าประตู (สว่างตอนกลางคืน)
  group.add(mesh(box(0.14, 0.22, 0.14), isNight ? glowMaterial('#ffe08a', 1.4) : material('#fff3c4'), { pos: [0.62, 1.82, 1.6], cast: false }));
  if (isNight) {
    const lamp = new THREE.PointLight('#ffcf7a', 5, 7, 1.6);
    lamp.position.set(0.62, 1.8, 2.1);
    group.add(lamp);
  }

  // ควันจากปล่องไฟ
  const puffs = [0, 1, 2, 3].map(() => {
    const m = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.22, 0),
      new THREE.MeshLambertMaterial({ color: '#f1f1f1', flatShading: true, transparent: true, depthWrite: false })
    );
    group.add(m);
    return m;
  });
  updates.push((t) => {
    puffs.forEach((p, i) => {
      const phase = (t * 0.28 + i / puffs.length) % 1;
      p.position.set(0.85 + phase * 0.7, 4.2 + phase * 2.0, -0.7 - phase * 0.3);
      p.scale.setScalar(0.5 + phase * 1.1);
      p.material.opacity = 0.75 * (1 - phase);
    });
  });
}

function pineTree(rand, mat, trunkMat) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.7, 6), trunkMat, { pos: [0, 0.35, 0] }));
  [
    [1.1, 1.4, 1.15],
    [0.85, 1.2, 1.85],
    [0.55, 1.0, 2.45],
  ].forEach(([r, h, y]) => {
    g.add(mesh(jitter(new THREE.ConeGeometry(r, h, 7), 0.08, rand), mat, { pos: [0, y, 0], rot: [0, rand() * 3, 0] }));
  });
  return g;
}

function buildGarden(ctx) {
  const { group, rand, snowy, festival } = ctx;
  const trunkMat = material('#8a5a33');
  const pineMat = material(snowy ? '#3f8f69' : '#2f8a57');
  const leafMat = material(snowy ? '#6fa77a' : '#5cba55');

  const pine = pineTree(rand, pineMat, trunkMat);
  pine.position.set(-3.5, 0, -1.3);
  group.add(pine);
  ctx.pine = pine;

  const smallPine = pineTree(rand, pineMat, trunkMat);
  smallPine.position.set(-4.5, 0, 1.4);
  smallPine.scale.setScalar(0.6);
  group.add(smallPine);

  // ต้นไม้พุ่มกลม
  const tree = new THREE.Group();
  tree.add(mesh(new THREE.CylinderGeometry(0.17, 0.24, 1.3, 6), trunkMat, { pos: [0, 0.65, 0] }));
  tree.add(mesh(jitter(new THREE.IcosahedronGeometry(1.15, 0), 0.25, rand), leafMat, { pos: [0, 2.0, 0] }));
  tree.add(mesh(jitter(new THREE.IcosahedronGeometry(0.75, 0), 0.2, rand), leafMat, { pos: [0.6, 1.55, 0.35] }));
  tree.position.set(3.6, 0, -1.7);
  group.add(tree);
  ctx.roundTree = tree;

  // พุ่มไม้ข้างบ้าน + ดอกไม้
  const bushMat = material(snowy ? '#7fb08a' : '#4aa547');
  const blossom = festival === 'valentine' ? ['#ff5c8a', '#ff8fb1'] : ['#ff6b9a', '#ffd23f', '#ffffff'];
  [
    [-2.15, 1.45],
    [2.15, 1.55],
    [-1.9, -1.9],
  ].forEach(([x, z], i) => {
    group.add(mesh(jitter(new THREE.IcosahedronGeometry(0.5, 0), 0.15, rand), bushMat, { pos: [x, 0.32, z] }));
    if (!snowy) {
      for (let k = 0; k < 3; k += 1) {
        const a = rand() * Math.PI * 2;
        group.add(
          mesh(new THREE.IcosahedronGeometry(0.08, 0), material(blossom[(i + k) % blossom.length]), {
            pos: [x + Math.cos(a) * 0.38, 0.52 + rand() * 0.15, z + Math.sin(a) * 0.38],
            cast: false,
          })
        );
      }
    }
  });

  // ก้อนหิน
  const rockMat = material('#9ca3af');
  [
    [4.5, 1.9, 0.38],
    [-4.9, -0.3, 0.3],
    [1.2, -4.6, 0.45],
  ].forEach(([x, z, r]) => {
    group.add(mesh(jitter(new THREE.DodecahedronGeometry(r, 0), 0.1, rand), rockMat, { pos: [x, r * 0.4, z] }));
  });

  // ตู้จดหมาย
  group.add(mesh(box(0.1, 0.85, 0.1), trunkMat, { pos: [1.75, 0.42, 3.0] }));
  group.add(mesh(box(0.42, 0.32, 0.56), material('#3b82f6'), { pos: [1.75, 0.98, 3.0] }));
  group.add(mesh(box(0.04, 0.22, 0.14), material('#ef4444'), { pos: [1.98, 1.12, 2.92] }));

  // รั้วไม้ด้านหลัง
  const fenceMat = material(snowy ? '#e8dccb' : '#e9d3b0');
  for (let i = 0; i < 7; i += 1) {
    const a = -2.35 + i * 0.3;
    const x = Math.cos(a) * 5.3;
    const z = Math.sin(a) * 5.3;
    group.add(mesh(box(0.14, 0.7, 0.1), fenceMat, { pos: [x, 0.35, z], rot: [0, -a + Math.PI / 2, 0] }));
  }
}

/* ------------------------------------------------------------------ */
/* ท้องฟ้า                                                              */
/* ------------------------------------------------------------------ */

function buildSky(ctx) {
  const { group, rand, timeOfDay, mood, updates, isNight } = ctx;
  const palette = TIME_PALETTES[timeOfDay];

  // ดวงอาทิตย์ / ดวงจันทร์
  if (mood.showSun || isNight) {
    const sunColor = isNight ? '#f2f4ff' : timeOfDay === 'sunset' ? '#ff9a5a' : '#ffd95a';
    const height = timeOfDay === 'sunset' || timeOfDay === 'dawn' ? 3.6 : 5.6;
    const orb = mesh(new THREE.IcosahedronGeometry(isNight ? 0.65 : 0.85, 1), glowMaterial(sunColor, 1), {
      pos: [-7.5, height, -8],
      cast: false,
    });
    group.add(orb);
    updates.push((t) => {
      orb.rotation.y = t * 0.1;
    });
  }

  // ดาว
  if (isNight && mood.amount < 0.5) {
    const count = 140;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const a = (rand() - 0.5) * Math.PI * 1.4;
      const y = 4 + rand() * 12;
      positions.set([Math.sin(a) * 26, y, -Math.cos(a) * 26 - 4], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, transparent: true }));
    group.add(stars);
    updates.push((t) => {
      stars.material.opacity = 0.75 + Math.sin(t * 1.5) * 0.2;
    });
  }

  // เมฆลอย
  // เมฆเรืองแสงเล็กน้อย ไม่งั้นด้านล่างจะรับสีเขียวสะท้อนจากพื้นหญ้า
  const cloudMat = material(mood.cloudColor, {
    emissive: mood.cloudColor,
    emissiveIntensity: isNight ? 0.08 : 0.45,
    transparent: true,
    opacity: isNight ? 0.7 : 0.95,
  });
  const clouds = [];
  const cloudCount = isNight && mood.amount < 0.3 ? 1 : mood.clouds;
  for (let i = 0; i < cloudCount; i += 1) {
    const c = new THREE.Group();
    const puffs = 3 + Math.floor(rand() * 3);
    for (let k = 0; k < puffs; k += 1) {
      const r = 0.55 + rand() * 0.45;
      c.add(
        mesh(jitter(new THREE.IcosahedronGeometry(r, 0), 0.12, rand), cloudMat, {
          pos: [k * 0.65 - puffs * 0.3, Math.sin(k * 1.3) * 0.2, (rand() - 0.5) * 0.4],
          cast: false,
        })
      );
    }
    c.position.set(-11 + rand() * 22, 4.8 + rand() * 2.2, -10 + rand() * 5);
    c.userData.speed = 0.25 + rand() * 0.3;
    group.add(c);
    clouds.push(c);
  }
  updates.push((_t, dt) => {
    clouds.forEach((c) => {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 12) c.position.x = -12;
    });
  });

  return palette;
}

/* ------------------------------------------------------------------ */
/* สภาพอากาศ                                                            */
/* ------------------------------------------------------------------ */

function fallingParticles(ctx, { count, geometry, mat, speed, area = [16, 11, 14], sway = 0, tilt = 0 }) {
  const { group, rand, updates } = ctx;
  const inst = new THREE.InstancedMesh(geometry, mat, count);
  inst.frustumCulled = false;
  const data = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i += 1) {
    data.push({
      x: (rand() - 0.5) * area[0],
      y: rand() * area[1],
      z: (rand() - 0.5) * area[2],
      phase: rand() * Math.PI * 2,
      speed: speed * (0.8 + rand() * 0.4),
    });
  }
  group.add(inst);
  updates.push((t, dt) => {
    for (let i = 0; i < count; i += 1) {
      const p = data[i];
      p.y -= p.speed * dt;
      if (p.y < 0) p.y += area[1];
      dummy.position.set(p.x + (sway ? Math.sin(t + p.phase) * sway : 0), p.y, p.z);
      dummy.rotation.set(0, 0, tilt);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  });
}

function snowfall(ctx, count = 260) {
  fallingParticles(ctx, {
    count,
    geometry: new THREE.IcosahedronGeometry(0.06, 0),
    mat: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    speed: 0.9,
    sway: 0.35,
  });
}

function buildWeather(ctx) {
  const { weatherKind, scene, group, rand, updates } = ctx;

  if (weatherKind === 'rain' || weatherKind === 'storm') {
    fallingParticles(ctx, {
      count: weatherKind === 'storm' ? 520 : 340,
      geometry: box(0.025, 0.5, 0.025),
      mat: new THREE.MeshBasicMaterial({ color: '#cfe2f7', transparent: true, opacity: 0.6 }),
      speed: weatherKind === 'storm' ? 15 : 11,
      tilt: weatherKind === 'storm' ? 0.22 : 0.08,
    });
    // แอ่งน้ำบนพื้น
    const puddleMat = new THREE.MeshLambertMaterial({ color: '#5b8fc7', transparent: true, opacity: 0.55 });
    [
      [-1.6, 3.4, 0.55],
      [2.8, 2.6, 0.4],
      [-3.4, 0.6, 0.45],
    ].forEach(([x, z, r]) => {
      group.add(mesh(new THREE.CylinderGeometry(r, r, 0.02, 9), puddleMat, { pos: [x, 0.02, z], scale: [1.4, 1, 1], cast: false }));
    });
  }

  if (weatherKind === 'storm') {
    // ฟ้าแลบ: สายฟ้าซิกแซก + แสงวาบ
    const pts = [];
    let x = 3 + rand() * 2;
    for (let y = 11; y > 4; y -= 1) {
      pts.push(new THREE.Vector3(x, y, -7));
      x += (rand() - 0.5) * 1.4;
    }
    const bolt = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: '#fff7c2', transparent: true, opacity: 0 })
    );
    group.add(bolt);
    let next = 2;
    updates.push((t) => {
      const since = t - next;
      const flashing = since > 0 && since < 0.25;
      bolt.material.opacity = flashing ? 1 : 0;
      ctx.flash = flashing ? 1 - since / 0.25 : 0;
      if (since > 0.25) next = t + 3 + rand() * 5;
    });
  }

  if (weatherKind === 'snow') snowfall(ctx, 320);

  if (weatherKind === 'fog') scene.fog = new THREE.Fog('#d9e1ea', 13, 30);
  else if (weatherKind === 'haze') scene.fog = new THREE.Fog('#cdb994', 14, 34);
  else scene.fog = null;
}

/* ------------------------------------------------------------------ */
/* เทศกาล                                                              */
/* ------------------------------------------------------------------ */

function stringLights(ctx, colors = ['#ff4d4d', '#ffd23f', '#3ddc84', '#4da3ff']) {
  const { group, updates } = ctx;
  const bulbs = [];
  const n = 19;
  for (let i = 0; i < n; i += 1) {
    const p = roofEdgePoint((i / (n - 1)) * 2, ROOF.depth / 2 + 0.02);
    const m = mesh(new THREE.IcosahedronGeometry(0.075, 0), glowMaterial(colors[i % colors.length], 1.2), {
      pos: [p.x, p.y - 0.12, p.z],
      cast: false,
    });
    group.add(m);
    bulbs.push(m);
  }
  updates.push((t) => {
    bulbs.forEach((b, i) => {
      b.material.emissiveIntensity = 0.5 + Math.max(0, Math.sin(t * 3 + i * 1.3)) * 1.3;
    });
  });
}

function fireworks(ctx, { interval = 1.4, colors = ['#ff5c5c', '#ffd23f', '#5ce1ff', '#c77dff', '#7dff8a'] } = {}) {
  const { group, rand, updates } = ctx;
  const PER = 70;
  const bursts = [0, 1, 2, 3].map(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PER * 3), 3));
    const pts = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.4,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    pts.frustumCulled = false;
    group.add(pts);
    return { pts, vel: new Float32Array(PER * 3), life: 99 };
  });
  let nextAt = 0.5;
  let cursor = 0;
  updates.push((t, dt) => {
    if (t > nextAt) {
      const b = bursts[cursor];
      cursor = (cursor + 1) % bursts.length;
      nextAt = t + interval * (0.6 + rand() * 0.8);
      b.life = 0;
      b.pts.material.color.set(colors[Math.floor(rand() * colors.length)]);
      const cx = (rand() - 0.5) * 12;
      const cy = 4.6 + rand() * 1.8;
      const cz = -6 - rand() * 3;
      const pos = b.pts.geometry.attributes.position;
      for (let i = 0; i < PER; i += 1) {
        const u = rand() * 2 - 1;
        const th = rand() * Math.PI * 2;
        const s = Math.sqrt(1 - u * u);
        const sp = 2.6 + rand() * 0.8;
        b.vel.set([s * Math.cos(th) * sp, u * sp, s * Math.sin(th) * sp], i * 3);
        pos.setXYZ(i, cx, cy, cz);
      }
    }
    bursts.forEach((b) => {
      if (b.life > 1.8) {
        b.pts.material.opacity = 0;
        return;
      }
      b.life += dt;
      const pos = b.pts.geometry.attributes.position;
      for (let i = 0; i < PER; i += 1) {
        b.vel[i * 3 + 1] -= 2.2 * dt;
        b.vel[i * 3] *= 0.985;
        b.vel[i * 3 + 1] *= 0.985;
        b.vel[i * 3 + 2] *= 0.985;
        pos.setXYZ(
          i,
          pos.getX(i) + b.vel[i * 3] * dt,
          pos.getY(i) + b.vel[i * 3 + 1] * dt,
          pos.getZ(i) + b.vel[i * 3 + 2] * dt
        );
      }
      pos.needsUpdate = true;
      b.pts.material.opacity = Math.max(0, 1 - b.life / 1.8);
    });
  });
}

function lantern(color = '#e8262b') {
  const g = new THREE.Group();
  const body = mesh(new THREE.SphereGeometry(0.24, 8, 5), glowMaterial(color, 0.35), { scale: [1, 0.85, 1], cast: false });
  g.add(body);
  const gold = material('#f5c542');
  g.add(mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.07, 8), gold, { pos: [0, 0.22, 0], cast: false }));
  g.add(mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.07, 8), gold, { pos: [0, -0.22, 0], cast: false }));
  g.add(mesh(new THREE.ConeGeometry(0.05, 0.22, 5), material(color), { pos: [0, -0.36, 0], rot: [Math.PI, 0, 0], cast: false }));
  g.add(mesh(box(0.015, 0.3, 0.015), material('#3a2a1a'), { pos: [0, 0.4, 0], cast: false }));
  return g;
}

const FESTIVAL_BUILDERS = {
  christmas(ctx) {
    const { group, rand, updates, weatherKind } = ctx;
    stringLights(ctx);

    // ประดับต้นสน + ดาวบนยอด
    const ballColors = ['#ff4d4d', '#ffd23f', '#4da3ff', '#ffffff'];
    for (let i = 0; i < 12; i += 1) {
      const level = i % 3;
      const r = [1.0, 0.78, 0.5][level];
      const y = [0.85, 1.55, 2.2][level];
      const a = rand() * Math.PI * 2;
      ctx.pine.add(
        mesh(new THREE.IcosahedronGeometry(0.09, 0), glowMaterial(ballColors[i % 4], 0.5), {
          pos: [Math.cos(a) * r, y, Math.sin(a) * r],
          cast: false,
        })
      );
    }
    const star = mesh(new THREE.OctahedronGeometry(0.24, 0), glowMaterial('#ffd700', 1.2), { pos: [0, 3.1, 0], cast: false });
    ctx.pine.add(star);
    updates.push((t) => {
      star.rotation.y = t * 1.2;
    });

    // พวงหรีดที่ประตู
    group.add(mesh(new THREE.TorusGeometry(0.2, 0.07, 5, 9), material('#2f8a57'), { pos: [0, 1.22, 1.63], cast: false }));
    group.add(mesh(box(0.14, 0.1, 0.05), material('#e53935'), { pos: [0, 1.04, 1.66], cast: false }));

    // กล่องของขวัญ
    [
      [-0.95, 0.22, 2.25, 0.42, '#e53935'],
      [-1.4, 0.16, 2.45, 0.3, '#2f8a57'],
      [1.05, 0.19, 2.3, 0.36, '#4da3ff'],
    ].forEach(([x, y, z, s, c]) => {
      group.add(mesh(box(s, s, s), material(c), { pos: [x, y, z], rot: [0, rand(), 0] }));
      group.add(mesh(box(s + 0.02, s * 0.2, s * 0.22), material('#ffd23f'), { pos: [x, y, z], rot: [0, 0, 0], cast: false }));
    });

    // ตุ๊กตาหิมะ
    const snowMat = material('#ffffff');
    const man = new THREE.Group();
    man.add(mesh(new THREE.IcosahedronGeometry(0.45, 1), snowMat, { pos: [0, 0.42, 0] }));
    man.add(mesh(new THREE.IcosahedronGeometry(0.32, 1), snowMat, { pos: [0, 1.05, 0] }));
    man.add(mesh(new THREE.IcosahedronGeometry(0.22, 1), snowMat, { pos: [0, 1.5, 0] }));
    man.add(mesh(new THREE.ConeGeometry(0.05, 0.25, 5), material('#ff8a3d'), { pos: [0, 1.5, 0.27], rot: [Math.PI / 2, 0, 0], cast: false }));
    man.add(mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.22, 7), material('#1f2937'), { pos: [0, 1.75, 0] }));
    man.add(mesh(box(0.5, 0.07, 0.12), material('#e53935'), { pos: [0, 1.28, 0.05], cast: false }));
    man.position.set(2.8, 0, 1.3);
    man.rotation.y = -0.5;
    group.add(man);

    if (weatherKind !== 'rain' && weatherKind !== 'storm' && weatherKind !== 'snow') snowfall(ctx, 160);
  },

  newyear(ctx) {
    stringLights(ctx, ['#ffd23f', '#ffffff', '#ff5c8a']);
    fireworks(ctx, { interval: 1.1 });
  },

  chinese_new_year(ctx) {
    const { group, updates } = ctx;
    const lanterns = [];
    [
      [-1.85, 1.65, 1.75],
      [1.85, 1.65, 1.75],
    ].forEach(([x, y, z]) => {
      const l = lantern();
      l.position.set(x, y, z);
      group.add(l);
      lanterns.push(l);
    });
    [
      [-0.45, 1.25, 0.4],
      [0.55, 1.1, -0.3],
    ].forEach(([x, y, z]) => {
      const l = lantern();
      l.scale.setScalar(0.7);
      l.position.set(x, y, z);
      ctx.roundTree.add(l);
      lanterns.push(l);
    });
    // กลอนคู่สีแดงข้างประตู
    [-0.6, 0.6].forEach((x) => {
      group.add(mesh(box(0.18, 1.05, 0.03), material('#d62828'), { pos: [x, 1.0, 1.57], cast: false }));
    });
    group.add(mesh(box(0.34, 0.34, 0.03), material('#d62828'), { pos: [0, 1.75, 1.57], rot: [0, 0, Math.PI / 4], cast: false }));
    updates.push((t) => {
      lanterns.forEach((l, i) => {
        l.rotation.z = Math.sin(t * 1.4 + i) * 0.12;
      });
    });
    fireworks(ctx, { interval: 2.4, colors: ['#ff3b3b', '#ffd23f', '#ff8a3d'] });
  },

  valentine(ctx) {
    const { group, rand, updates } = ctx;
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.5);
    shape.bezierCurveTo(-0.9, 0.1, -0.5, 0.75, 0, 0.35);
    shape.bezierCurveTo(0.5, 0.75, 0.9, 0.1, 0, -0.5);
    const heartGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: false, curveSegments: 4 });
    heartGeo.center();
    const colors = ['#ff4d79', '#ff8fb1', '#e11d48'];
    const hearts = [];
    for (let i = 0; i < 12; i += 1) {
      const h = mesh(heartGeo, glowMaterial(colors[i % 3], 0.35), { scale: 0.3 + rand() * 0.25, cast: false });
      h.userData = { x: (rand() - 0.5) * 10, z: -3 + rand() * 6, y: rand() * 8, speed: 0.5 + rand() * 0.4, phase: rand() * 6 };
      group.add(h);
      hearts.push(h);
    }
    updates.push((t, dt) => {
      hearts.forEach((h) => {
        const d = h.userData;
        d.y += d.speed * dt;
        if (d.y > 9) d.y = 0.5;
        h.position.set(d.x + Math.sin(t + d.phase) * 0.4, d.y + 0.5, d.z);
        h.rotation.y = t * 0.8 + d.phase;
      });
    });
    const doorHeart = mesh(heartGeo, glowMaterial('#ff4d79', 0.5), { pos: [0, 1.32, 1.64], scale: 0.32, cast: false });
    group.add(doorHeart);
  },

  songkran(ctx) {
    const { group, rand, updates } = ctx;
    // ขันน้ำเงิน + พวงมาลัย
    group.add(mesh(new THREE.CylinderGeometry(0.38, 0.26, 0.28, 9), material('#d7dde5'), { pos: [-1.05, 0.14, 2.3] }));
    group.add(mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.02, 9), material('#7cc4ff'), { pos: [-1.05, 0.27, 2.3], cast: false }));
    const garland = ['#ffffff', '#ffd23f', '#ff6b9a'];
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI;
      group.add(
        mesh(new THREE.IcosahedronGeometry(0.06, 0), material(garland[i % 3]), {
          pos: [Math.cos(a) * 0.46, 1.62 + Math.sin(a) * 0.12, 1.62],
          cast: false,
        })
      );
    }
    // น้ำพุสาดน้ำ
    const COUNT = 110;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
    const drops = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: '#1e88ff', size: 0.24, transparent: true, opacity: 0.9, depthWrite: false })
    );
    drops.frustumCulled = false;
    group.add(drops);
    const state = Array.from({ length: COUNT }, () => ({ age: rand() * 1.6, vx: 0, vy: 0, vz: 0, x: 0, y: 0, z: 0 }));
    const origins = [
      [-1.05, 0.3, 2.3],
      [2.6, 0.3, 2.2],
    ];
    updates.push((_t, dt) => {
      const pos = geo.attributes.position;
      state.forEach((p, i) => {
        p.age += dt;
        if (p.age > 1.6) {
          const o = origins[i % 2];
          p.age = 0;
          p.x = o[0];
          p.y = o[1];
          p.z = o[2];
          // สาดออกด้านข้างและเข้าหากล้อง ไม่พุ่งใส่ผนังบ้าน
          const dir = i % 2 === 0 ? -1 : 1;
          p.vx = dir * (0.6 + rand() * 0.8);
          p.vy = 4.2 + rand() * 1.4;
          p.vz = 0.6 + rand() * 0.9;
        }
        p.vy -= 6 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        pos.setXYZ(i, p.x, Math.max(0.03, p.y), p.z);
      });
      pos.needsUpdate = true;
    });
    // ปืนฉีดน้ำสีสด
    group.add(mesh(box(0.5, 0.2, 0.16), material('#ff8a3d'), { pos: [2.6, 0.3, 2.2], rot: [0, 0, 0.5] }));
  },

  loykrathong(ctx) {
    const { group, rand, updates } = ctx;
    // สระน้ำ
    group.add(mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.06, 10), material('#3d84c6', { transparent: true, opacity: 0.9 }), {
      pos: [-3.0, 0.03, 2.5],
      scale: [1.15, 1, 0.85],
      cast: false,
      receive: true,
    }));
    const rimMat = material('#a8a29e');
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      group.add(
        mesh(new THREE.DodecahedronGeometry(0.16, 0), rimMat, {
          pos: [-3.0 + Math.cos(a) * 1.75, 0.08, 2.5 + Math.sin(a) * 1.32],
          cast: false,
        })
      );
    }
    // กระทง
    const krathongs = [0, 1].map((i) => {
      const k = new THREE.Group();
      k.add(mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.12, 8), material('#3f9b4f'), { cast: false }));
      for (let p = 0; p < 6; p += 1) {
        const a = (p / 6) * Math.PI * 2;
        k.add(
          mesh(new THREE.ConeGeometry(0.09, 0.26, 4), material(i === 0 ? '#ff8fb1' : '#ffd23f'), {
            pos: [Math.cos(a) * 0.17, 0.17, Math.sin(a) * 0.17],
            rot: [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4],
            cast: false,
          })
        );
      }
      k.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 5), material('#fff7e0'), { pos: [0, 0.22, 0], cast: false }));
      k.add(mesh(new THREE.ConeGeometry(0.04, 0.1, 5), glowMaterial('#ffb347', 1.6), { pos: [0, 0.38, 0], cast: false }));
      const light = new THREE.PointLight('#ffb347', 2.2, 3, 1.5);
      light.position.set(0, 0.5, 0);
      k.add(light);
      group.add(k);
      return k;
    });
    updates.push((t) => {
      krathongs.forEach((k, i) => {
        const a = t * 0.18 + i * Math.PI;
        k.position.set(-3.0 + Math.cos(a) * 0.75, 0.1 + Math.sin(t * 2 + i) * 0.03, 2.5 + Math.sin(a) * 0.5);
        k.rotation.y = a;
      });
    });
    // โคมลอย
    const lanterns = [];
    for (let i = 0; i < 9; i += 1) {
      const l = mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.55, 6), glowMaterial('#ffb36b', 1.2), { cast: false });
      l.userData = { x: (rand() - 0.5) * 14, z: -9 + rand() * 5, y: 2 + rand() * 10, speed: 0.35 + rand() * 0.25, phase: rand() * 6 };
      group.add(l);
      lanterns.push(l);
    }
    updates.push((t, dt) => {
      lanterns.forEach((l) => {
        const d = l.userData;
        d.y += d.speed * dt;
        if (d.y > 13) d.y = 2;
        l.position.set(d.x + Math.sin(t * 0.5 + d.phase) * 0.5, d.y, d.z);
      });
    });
  },
};

/* ------------------------------------------------------------------ */
/* คลาสหลัก                                                             */
/* ------------------------------------------------------------------ */

const mixColor = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

export default class LowPolyHouseWorld {
  constructor(container) {
    this.container = container;
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setClearColor(0x000000, 0);
    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 120);
    this.target = new THREE.Vector3(0, 0.9, 0.4);

    this.hemi = new THREE.HemisphereLight('#ffffff', '#88aa77', 1.5);
    this.sun = new THREE.DirectionalLight('#ffffff', 2.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.camera.left = -8;
    this.sun.shadow.camera.right = 8;
    this.sun.shadow.camera.top = 8;
    this.sun.shadow.camera.bottom = -8;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 40;
    this.sun.shadow.bias = -0.0015;
    this.scene.add(this.hemi, this.sun);

    this.world = null;
    this.updates = [];
    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.frame = null;
    this.inView = true;
    this.pageVisible = !document.hidden;

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.intersectionObserver = new IntersectionObserver(([entry]) => {
      this.inView = entry.isIntersecting;
      this.syncLoop();
    });
    this.intersectionObserver.observe(container);
    this.onVisibility = () => {
      this.pageVisible = !document.hidden;
      this.syncLoop();
    };
    document.addEventListener('visibilitychange', this.onVisibility);

    this.resize();
  }

  setState({ timeOfDay = 'day', weatherKind = 'clear', festival = null } = {}) {
    if (this.world) {
      this.scene.remove(this.world);
      disposeObject(this.world);
    }
    const group = new THREE.Group();
    const mood = WEATHER_MOOD[weatherKind] || WEATHER_MOOD.clear;
    const ctx = {
      group,
      scene: this.scene,
      rand: seededRandom(20251224),
      updates: [],
      timeOfDay: TIME_PALETTES[timeOfDay] ? timeOfDay : 'day',
      weatherKind,
      festival,
      mood,
      isNight: timeOfDay === 'night',
      snowy: festival === 'christmas' || weatherKind === 'snow',
      flash: 0,
    };

    buildIsland(ctx);
    buildHouse(ctx);
    buildGarden(ctx);
    const palette = buildSky(ctx);
    buildWeather(ctx);
    FESTIVAL_BUILDERS[festival]?.(ctx);

    // แสงและท้องฟ้า
    const tint = (c) => (mood.tint ? mixColor(c, mood.tint, mood.amount) : new THREE.Color(c));
    this.hemi.color = tint(palette.hemiSky);
    this.hemi.groundColor = new THREE.Color(palette.hemiGround);
    this.baseHemi = palette.hemiIntensity * (0.6 + mood.light * 0.4);
    this.sun.color = tint(palette.sun);
    this.baseSun = palette.sunIntensity * mood.light;
    this.sun.position.set(...palette.sunPos);
    this.hemi.intensity = this.baseHemi;
    this.sun.intensity = this.baseSun;

    const top = tint(palette.skyTop).getStyle();
    const bottom = tint(palette.skyBottom).getStyle();
    this.container.style.background = `linear-gradient(180deg, ${top} 0%, ${bottom} 100%)`;

    this.ctx = ctx;
    this.updates = ctx.updates;
    this.world = group;
    this.scene.add(group);

    // แสดงภาพเริ่มต้นทันที แล้วค่อยเริ่มแอนิเมชัน
    this.tick(0);
    this.syncLoop();
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // จอแคบ: ถอยกล้องออกให้เห็นบ้านทั้งหลัง
    this.distance = this.camera.aspect < 1.7 ? 19.5 + (1.7 - this.camera.aspect) * 7 : 21;
    this.camera.updateProjectionMatrix();
    if (!this.frame) this.tick(0);
  }

  tick(dt) {
    this.elapsed += dt;
    const t = this.elapsed;
    this.updates.forEach((fn) => fn(t, dt));

    // กล้องค่อยๆ แกว่งให้เห็นมิติของบ้าน
    const sway = this.reducedMotion ? 0 : Math.sin(t * 0.18) * 0.16;
    const angle = 0.42 + sway;
    const d = this.distance || 21;
    this.camera.position.set(Math.sin(angle) * d, d * 0.33, Math.cos(angle) * d);
    this.camera.lookAt(this.target);

    // แสงวาบตอนฟ้าแลบ
    const flash = this.ctx?.flash || 0;
    this.hemi.intensity = (this.baseHemi || 1) + flash * 2.5;
    this.sun.intensity = (this.baseSun || 1) + flash * 2;

    this.renderer.render(this.scene, this.camera);
  }

  syncLoop() {
    const shouldRun = !this.reducedMotion && this.inView && this.pageVisible && Boolean(this.world);
    if (shouldRun && !this.frame) {
      this.clock.getDelta();
      const loop = () => {
        this.frame = requestAnimationFrame(loop);
        this.tick(Math.min(this.clock.getDelta(), 0.05));
      };
      this.frame = requestAnimationFrame(loop);
    } else if (!shouldRun && this.frame) {
      cancelAnimationFrame(this.frame);
      this.frame = null;
    }
  }

  dispose() {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = null;
    this.resizeObserver.disconnect();
    this.intersectionObserver.disconnect();
    document.removeEventListener('visibilitychange', this.onVisibility);
    if (this.world) disposeObject(this.world);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
