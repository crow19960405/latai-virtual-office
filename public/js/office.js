import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { THEMES, DEFAULT_THEME, normalizeTheme } from './themes.js';

const SIM_PLAN = [
  'working',
  'waiting',
  'working',
  'error',
  'done',
  'idle',
  'working',
  'waiting',
  'idle',
  'done',
  'working',
  'waiting',
  'error',
  'working',
];

const SIM_DESC = {
  working: '正在處理指派的任務',
  waiting: '等待負責人確認下一步',
  error: '執行時遇到問題，需要協助',
  done: '已完成，前來總經理室回報',
  idle: '在休息區待命',
};

const SEGMENTS = { high: 16, medium: 10, low: 6 };

function detectQuality() {
  const cores = navigator.hardwareConcurrency || 8;
  const memory = navigator.deviceMemory || 8;
  if (memory <= 2 || cores <= 2) return 'low';
  if (window.innerWidth < 800 || cores <= 4) return 'medium';
  return 'high';
}

function mixHex(hex, other, t) {
  const parse = (value) => {
    const n = Number.parseInt(value.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const a = parse(hex);
  const b = parse(other);
  const channels = a.map((channel, index) => Math.round(channel + (b[index] - channel) * t));
  return (channels[0] << 16) | (channels[1] << 8) | channels[2];
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function addMesh(parent, geometry, material, x = 0, y = 0, z = 0, rot = null) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.raycast = () => {};
  parent.add(mesh);
  return mesh;
}

function addBox(parent, w, h, d, material, x = 0, y = 0, z = 0, rot = null) {
  return addMesh(parent, new THREE.BoxGeometry(w, h, d), material, x, y, z, rot);
}

const labelSprites = [];
let labelStyle = { bg: 'rgba(255,250,244,0.94)', text: '#2a2118', border: null };

function drawLabel(entry) {
  const { ctx, accent, width, height, lines } = entry;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = labelStyle.bg;
  roundRect(ctx, 6, 8, width - 12, height - 16, 28);
  ctx.fill();
  if (labelStyle.border) {
    ctx.strokeStyle = labelStyle.border;
    ctx.lineWidth = 4;
    roundRect(ctx, 7, 9, width - 14, height - 18, 27);
    ctx.stroke();
  }
  ctx.fillStyle = accent;
  roundRect(ctx, 6, 8, 18, height - 16, 10);
  ctx.fill();
  ctx.fillStyle = labelStyle.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const list = Array.isArray(lines) ? lines : [lines];
  const fontSize = list.length > 1 ? 42 : 52;
  ctx.font = `700 ${fontSize}px "Noto Sans TC", sans-serif`;
  list.forEach((line, index) => {
    const y = height / 2 + (index - (list.length - 1) / 2) * (fontSize + 10);
    ctx.fillText(line, width / 2 + 10, y);
  });
}

function makeSprite(lines, { accent = '#C9842A', width = 512, height = 150 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const list = Array.isArray(lines) ? lines : [lines];
  const entry = { canvas, ctx, accent, width, height, lines: list };
  drawLabel(entry);
  labelSprites.push(entry);
  const texture = new THREE.CanvasTexture(canvas);
  entry.texture = texture;
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  const sprite = new THREE.Sprite(material);
  const aspect = width / height;
  const spriteHeight = list.length > 1 ? 0.62 : 0.46;
  sprite.scale.set(spriteHeight * aspect, spriteHeight, 1);
  sprite.raycast = () => {};
  return sprite;
}

function makeGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,255,255,0.95)');
  gradient.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeScreenTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#102028';
  ctx.fillRect(0, 0, 128, 80);
  ctx.fillStyle = '#e7fdff';
  ctx.fillRect(8, 8, 48, 26);
  ctx.fillRect(62, 8, 58, 10);
  ctx.fillStyle = '#9ae8ff';
  ctx.fillRect(8, 42, 112, 7);
  ctx.fillRect(8, 54, 78, 7);
  ctx.fillRect(8, 66, 46, 6);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeGlowSprite(color, size) {
  const material = new THREE.SpriteMaterial({
    map: null,
    color,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.9,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(size, size, 1);
  sprite.raycast = () => {};
  return sprite;
}

class Agent {
  constructor(member, index, world) {
    this.name = member.name;
    this.department = member.department;
    this.color = member.color;
    this.role = member.role === 'manager' ? 'manager' : 'member';
    this.isCeo = member.department === world.execName;
    this.seat = new THREE.Vector3(member.desk.x, 0, member.desk.z);
    this.seatYaw = (member.desk.rot * Math.PI) / 180;
    const lounge = world.lounge[index % world.lounge.length];
    this.lounge = new THREE.Vector3(lounge.x, 0, lounge.z);
    this.loungeYaw = Math.atan2(world.breakCenter.x - lounge.x, world.breakCenter.z - lounge.z);
    const report = world.reports[index % world.reports.length];
    this.report = new THREE.Vector3(report.x, 0, report.z);
    this.reportYaw = Math.atan2(world.ceo.x - report.x, world.ceo.z - report.z);
    this.pos = this.seat.clone();
    this.yaw = this.seatYaw;
    this.dest = this.seat.clone();
    this.destYaw = this.seatYaw;
    this.status = null;
    this.description = '尚未回報';
    this.token = null;
    this.phase = 'sit';
    this.arrive = 'sit';
    this.reportLeft = 0;
    this.walkPhase = index * 0.4;
    this.errorBright = false;
    this.index = index;
    this.group = null;
  }

  info(labels) {
    return {
      name: this.name,
      department: this.department,
      role: this.role,
      color: this.color,
      status: this.status,
      statusLabel: labels[this.status] || '',
      description: this.description || '沒有補充說明',
    };
  }

  planFor(status) {
    if (status === 'idle') return { pos: this.lounge, yaw: this.loungeYaw, arrive: 'lounge' };
    if (status === 'done' && !this.isCeo) return { pos: this.report, yaw: this.reportYaw, arrive: 'report' };
    if (status === 'done') return { pos: this.seat, yaw: this.seatYaw, arrive: 'stand' };
    return { pos: this.seat, yaw: this.seatYaw, arrive: 'sit' };
  }

  setStatus(status, description, token, instant) {
    if (typeof description === 'string') this.description = description;
    const next = token ?? status;
    const changed = status !== this.status || (status === 'done' && next !== this.token);
    this.token = next;
    if (!changed) return false;
    this.status = status;
    const plan = this.planFor(status);
    this.dest.copy(plan.pos);
    this.destYaw = plan.yaw;
    this.arrive = plan.arrive;
    if (instant || this.pos.distanceTo(this.dest) < 0.08) {
      this.pos.copy(this.dest);
      this.yaw = this.destYaw;
      this.phase = plan.arrive;
      this.reportLeft = plan.arrive === 'report' ? 8 : 0;
    } else {
      this.phase = 'move';
    }
    this.sync(0);
    return true;
  }

  update(dt, time) {
    if (this.phase === 'move') {
      const dx = this.dest.x - this.pos.x;
      const dz = this.dest.z - this.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.05) {
        this.pos.copy(this.dest);
        this.yaw = this.destYaw;
        this.phase = this.arrive;
        if (this.phase === 'report') this.reportLeft = 8;
      } else {
        const step = Math.min(dist, 7.2 * dt);
        this.pos.x += (dx / dist) * step;
        this.pos.z += (dz / dist) * step;
        this.yaw = Math.atan2(dx, dz);
        this.walkPhase += dt * 8.5;
      }
    } else if (this.phase === 'report') {
      this.reportLeft -= dt;
      if (this.reportLeft <= 0) {
        this.dest.copy(this.seat);
        this.destYaw = this.seatYaw;
        this.arrive = 'sit';
        this.phase = 'move';
      }
    } else if (this.phase === 'lounge') {
      this.yaw = this.loungeYaw + Math.sin(time * 0.7 + this.index) * 0.2;
    }
    this.sync(time);
  }

  mount(parts) {
    this.group = parts.group;
    this.bones = parts.bones;
    this.screenMat = parts.screenMat;
    this.halo = parts.halo;
    this.yellow = parts.yellow;
    this.red = parts.red;
    this.yellowLight = parts.yellowLight;
    this.redLight = parts.redLight;
    this.redMat = parts.redMat;
    this.cup = parts.cup;
    this.proxy = parts.proxy;
    this.sync(0);
  }

  sync(time) {
    if (!this.group) return;
    this.applyBones();
    this.group.position.set(this.pos.x, 0, this.pos.z);
    this.group.rotation.y = this.yaw;
    this.syncMonitor(time);
    this.syncBeacons(time);
  }

  applyBones() {
    const bones = this.bones;
    if (!bones) return;
    const pose = {
      sit: { hip: 0.48, thigh: -1.15, shin: 1.2, arm: -0.8, torso: 0.2 },
      lounge: { hip: 0.66, thigh: 0.12, shin: 0.15, arm: 0.15, torso: 0.05 },
      report: { hip: 0.66, thigh: 0, shin: 0, arm: -0.95, torso: 0.38 },
      stand: { hip: 0.66, thigh: 0, shin: 0, arm: 0.12, torso: 0 },
      move: { hip: 0.66, thigh: 0, shin: 0, arm: 0, torso: 0.06 },
    }[this.phase] || { hip: 0.66, thigh: 0, shin: 0, arm: 0, torso: 0 };
    bones.hips.position.y = pose.hip;
    bones.torso.rotation.x = pose.torso;
    if (this.phase === 'move') {
      const swing = Math.sin(this.walkPhase);
      bones.hips.position.y = 0.66 + Math.abs(swing) * 0.04;
      bones.thighL.rotation.x = swing * 0.65;
      bones.thighR.rotation.x = -swing * 0.65;
      bones.shinL.rotation.x = Math.max(0, -swing) * 0.45;
      bones.shinR.rotation.x = Math.max(0, swing) * 0.45;
      bones.armL.rotation.x = -swing * 0.5;
      bones.armR.rotation.x = swing * 0.5;
    } else {
      bones.thighL.rotation.x = pose.thigh;
      bones.thighR.rotation.x = pose.thigh * (this.phase === 'lounge' ? -0.6 : 1);
      bones.shinL.rotation.x = pose.shin;
      bones.shinR.rotation.x = pose.shin;
      bones.armL.rotation.x = pose.arm;
      bones.armR.rotation.x = this.phase === 'lounge' ? -0.55 : pose.arm;
    }
    if (this.cup) this.cup.visible = this.phase === 'lounge';
  }

  syncMonitor(time) {
    if (!this.screenMat) return;
    const working = this.status === 'working';
    const doneHome = this.status === 'done' && this.phase === 'sit';
    const pulse = 2.2 + Math.sin(time * 3 + this.index) * 0.28;
    this.screenMat.emissive.set(working ? 0xe7fbff : doneHome ? 0xe5ffef : 0x1a2a32);
    this.screenMat.emissiveIntensity = working ? pulse : doneHome ? 1.15 : 0.14;
    if (this.halo) {
      this.halo.material.opacity = working ? 0.92 : doneHome ? 0.25 : 0;
      this.halo.material.color.set(working ? 0xc8f6ff : 0xd7ffe8);
    }
  }

  syncBeacons(time) {
    const waiting = this.status === 'waiting';
    const error = this.status === 'error';
    if (this.yellow) this.yellow.visible = waiting;
    if (this.yellowLight) this.yellowLight.intensity = waiting ? 1.15 + Math.sin(time * 3) * 0.18 : 0;
    if (this.red) this.red.visible = error;
    if (error && this.redMat) {
      const on = Math.sin(time * 8 + this.index) > -0.45;
      this.errorBright = on;
      this.redMat.emissiveIntensity = on ? 3.8 : 0.15;
      if (this.redLight) this.redLight.intensity = on ? 1.5 : 0.08;
    } else {
      this.errorBright = false;
      if (this.redLight) this.redLight.intensity = 0;
    }
  }
}

export class VirtualOffice {
  constructor(canvas, payload, { simulate = false, theme = DEFAULT_THEME } = {}) {
    this.canvas = canvas;
    this.payload = payload;
    this.zones = payload.zones;
    this.labels = Object.fromEntries((payload.statuses || []).map((item) => [item.id, item.label]));
    this.quality = detectQuality();
    this.themeId = normalizeTheme(theme);
    this.simulating = false;
    this.simPhase = 0;
    this.simStart = 0;
    this.ready = false;
    this.userMoved = false;
    this.proxies = [];
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.startedAt = performance.now();
    this.last = this.startedAt;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: this.quality !== 'low',
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
      failIfMajorPerformanceCaveat: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = this.quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(this.pixelRatio());

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 220);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2.05;
    this.controls.minPolarAngle = 0.28;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 72;
    this.controls.addEventListener('start', () => {
      this.userMoved = true;
    });

    const exec = payload.zones.find((zone) => zone.kind === 'executive');
    const lounge = payload.zones.find((zone) => zone.kind === 'break');
    const ceo = payload.members.find((member) => member.department === exec.name);
    const world = {
      execName: exec.name,
      lounge: lounge.loungeSpots,
      reports: exec.reportSpots,
      breakCenter: {
        x: lounge.rect.x + lounge.rect.w / 2,
        z: lounge.rect.z + 2.45,
      },
      ceo: ceo.desk,
    };
    this.memberOrder = payload.members.map((member, index) => new Agent(member, index, world));
    this.agents = new Map(this.memberOrder.map((agent) => [agent.name, agent]));

    this.populate();
    this.resize();
    this.bindPointer();
    this.setSimulation(Boolean(simulate));
    this.frame = requestAnimationFrame((time) => this.loop(time));
  }

  pixelRatio() {
    const ratio = window.devicePixelRatio || 1;
    if (this.quality === 'low') return 1;
    if (this.quality === 'medium') return Math.min(ratio, 1.25);
    return Math.min(ratio, 2);
  }

  segmentCount() {
    return SEGMENTS[this.quality] || 10;
  }

  setTheme(id) {
    const next = normalizeTheme(id);
    this.themeId = next;
    this.applyTheme();
    return next;
  }

  applyTheme() {
    const theme = THEMES[this.themeId] || THEMES[DEFAULT_THEME];
    const t = theme.scene;
    if (!this.mats) return;
    this.scene.background = new THREE.Color(t.background);
    this.scene.fog = new THREE.Fog(t.fog[0], t.fog[1], t.fog[2]);
    this.renderer.toneMappingExposure = t.exposure;

    const paint = (material, spec) => {
      if (!material || !spec) return;
      const [color, extra = {}] = spec;
      material.color.set(color);
      if (extra.roughness !== undefined) material.roughness = extra.roughness;
      if (extra.metalness !== undefined) material.metalness = extra.metalness;
      if (extra.opacity !== undefined) material.opacity = extra.opacity;
      if (extra.transparent !== undefined && material.transparent !== extra.transparent) {
        material.transparent = extra.transparent;
        material.needsUpdate = true;
      }
      if (extra.emissive !== undefined && material.emissive) material.emissive.set(extra.emissive);
      if (extra.emissiveIntensity !== undefined && material.emissive) material.emissiveIntensity = extra.emissiveIntensity;
    };
    for (const [key, spec] of Object.entries(t.materials)) paint(this.mats[key], spec);

    // 桌椅道具與人偶服裝：共用材質改色 + 切換各主題子群組的 visible（不重建幾何）
    const style = t.style || {};
    for (const [key, spec] of Object.entries(style.fx || {})) paint(this.fx?.[key], spec);
    const shirtStyle = style.shirt || {};
    for (const entry of this.shirtMats || []) {
      const mat = entry.material;
      mat.roughness = shirtStyle.roughness ?? 0.58;
      mat.metalness = shirtStyle.metalness ?? 0.03;
      mat.emissive.set(entry.color);
      mat.emissiveIntensity = shirtStyle.glow ?? 0;
    }
    for (const kit of this.themeKits || []) kit.group.visible = kit.id === this.themeId;

    const lights = this.themeLights;
    if (lights) {
      lights.ambient.color.set(t.ambient[0]);
      lights.ambient.intensity = t.ambient[1];
      lights.hemi.color.set(t.hemi[0]);
      lights.hemi.groundColor.set(t.hemi[1]);
      lights.hemi.intensity = t.hemi[2];
      lights.sun.color.set(t.sun[0]);
      lights.sun.intensity = t.sun[1];
      lights.sun.position.set(...t.sun[2]);
      lights.accents.forEach((light, index) => {
        const spec = t.accents[index];
        if (!spec) {
          light.intensity = 0;
          return;
        }
        light.color.set(spec[0]);
        light.intensity = spec[1];
        light.position.set(...spec[2]);
        light.distance = spec[3];
      });
      for (const item of lights.pendants) {
        item.bulb.color.set(t.pendant.bulb);
        item.bulb.emissive.set(t.pendant.emissive);
        item.bulb.emissiveIntensity = t.pendant.emissiveIntensity;
        item.light.color.set(t.pendant.light);
        item.light.intensity = t.pendant.intensity;
      }
      for (const item of lights.floorLamps) {
        item.bulb.color.set(t.floorLamp.bulb);
        item.bulb.emissive.set(t.floorLamp.emissive);
        item.light.color.set(t.floorLamp.light);
        item.light.intensity = t.floorLamp.intensity;
      }
    }

    for (const carpet of this.themeCarpets || []) {
      const c = t.carpet;
      if (carpet.kind === 'border') {
        carpet.material.color.set(mixHex(carpet.accent, c.borderBase, c.borderMix));
      } else {
        carpet.material.color.set(mixHex(carpet.accent, c.fillBase, carpet.executive ? c.execMix : c.fillMix));
      }
    }
    for (const platform of this.themePlatforms || []) {
      const [base, accent, mix] = t.managerPlatform;
      platform.material.color.set(mixHex(accent, base, mix));
    }
    if (this.themeRug) this.themeRug.material.color.set(t.rug);

    const showTrim = Boolean(t.trim?.visible);
    for (const trim of this.themeTrims || []) {
      trim.visible = showTrim;
      if (showTrim) {
        trim.material.color.set(t.trim.color);
        trim.material.emissive.set(t.trim.emissive);
        trim.material.emissiveIntensity = t.trim.emissiveIntensity;
      }
    }
    const showEdge = Boolean(t.deskEdge?.visible);
    for (const edge of this.themeDeskEdges || []) {
      edge.visible = showEdge;
      if (showEdge) {
        edge.material.color.set(t.deskEdge.color);
        edge.material.emissive.set(t.deskEdge.emissive);
        edge.material.emissiveIntensity = t.deskEdge.emissiveIntensity;
      }
    }
    if (this.themeGrid) {
      this.themeGrid.visible = Boolean(t.grid?.visible);
      if (t.grid?.visible) {
        this.themeGrid.material.color.set(t.grid.color);
        this.themeGrid.material.opacity = t.grid.opacity;
      }
    }

    labelStyle = { ...t.labels };
    for (const entry of labelSprites) {
      drawLabel(entry);
      entry.texture.needsUpdate = true;
    }
  }

  setQuality(level) {
    if (!level || level === this.quality) return;
    this.quality = level;
    this.renderer.setPixelRatio(this.pixelRatio());
    this.renderer.shadowMap.enabled = level !== 'low';
    this.populate();
    if (!this.userMoved) this.resize();
    else this.renderer.setSize(this.canvas.clientWidth, this.canvas.clientHeight, false);
    this.onQuality?.(level);
  }

  setSimulation(on) {
    this.simulating = on;
    this.simStart = performance.now();
    this.simPhase = 0;
    if (on) this.applySim(true);
    else if (this.payload) this.applyMembers(this.payload.members, true);
    this.onChange?.();
  }

  applyServer(payload) {
    this.payload = payload;
    if (!this.simulating) this.applyMembers(payload.members, false);
  }

  applyMembers(members, instant) {
    let changed = false;
    for (const member of members) {
      const agent = this.agents.get(member.name);
      if (!agent) continue;
      changed = agent.setStatus(member.status, member.description, member.updatedAt, instant) || changed;
    }
    if (changed) this.onChange?.();
  }

  applySim(instant) {
    const order = ['working', 'waiting', 'error', 'done', 'idle'];
    let changed = false;
    this.memberOrder.forEach((agent, index) => {
      const status = this.simPhase === 0
        ? SIM_PLAN[index % SIM_PLAN.length]
        : order[(index + this.simPhase) % order.length];
      changed = agent.setStatus(status, SIM_DESC[status], `sim-${this.simPhase}-${status}`, instant) || changed;
    });
    if (changed) this.onChange?.();
  }

  getRoster() {
    return this.memberOrder.map((agent) => agent.info(this.labels));
  }

  agentCount() {
    return this.agents.size;
  }

  screenPositionOf(name) {
    const agent = this.agents.get(name);
    if (!agent?.group) return null;
    const point = new THREE.Vector3();
    agent.group.getWorldPosition(point);
    point.y += 0.85;
    point.project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: rect.left + (point.x * 0.5 + 0.5) * rect.width,
      y: rect.top + (-point.y * 0.5 + 0.5) * rect.height,
    };
  }

  isErrorLightOn() {
    return this.memberOrder.some((agent) => agent.status === 'error' && agent.errorBright);
  }

  resize() {
    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(this.pixelRatio());
    this.renderer.setSize(width, height, false);
    this.fitCamera();
  }

  fitCamera() {
    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;
    const aspect = width / Math.max(1, height);
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 0.8 ? 44 : 33;
    const target = new THREE.Vector3(-0.6, 0.2, 0.2);
    const direction = new THREE.Vector3(0.78, 0.96, 1).normalize();
    const corners = [];
    for (const x of [-12.7, 12.7]) {
      for (const z of [-9.6, 9.6]) {
        corners.push(new THREE.Vector3(x, 0, z));
        corners.push(new THREE.Vector3(x, 2.6, z));
      }
    }
    let distance = 16;
    for (let step = 0; step < 32; step += 1) {
      this.camera.position.copy(target).addScaledVector(direction, distance);
      this.camera.lookAt(target);
      this.camera.updateProjectionMatrix();
      this.camera.updateMatrixWorld(true);
      let maxNorm = 0;
      for (const corner of corners) {
        const projected = corner.clone().project(this.camera);
        maxNorm = Math.max(maxNorm, Math.abs(projected.x), Math.abs(projected.y));
      }
      if (maxNorm < 0.9) break;
      distance *= 1.06;
    }
    if (aspect < 0.8) distance *= 1.03;
    this.camera.position.copy(target).addScaledVector(direction, distance);
    this.controls.target.copy(target);
    this.controls.update();
  }

  bindPointer() {
    const hover = (event) => this.hoverAt(event.clientX, event.clientY);
    this.canvas.addEventListener('pointermove', hover);
    this.canvas.addEventListener('pointerdown', hover);
    this.canvas.addEventListener('pointerleave', () => this.onHover?.(null));
  }

  hoverAt(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.proxies, false);
    if (!hits.length) {
      this.onHover?.(null);
      return;
    }
    const agent = this.agents.get(hits[0].object.userData.agentName);
    this.onHover?.(agent?.info(this.labels) || null, clientX, clientY);
  }

  loop(time) {
    const dt = Math.min(0.05, (time - this.last) / 1000 || 0);
    this.last = time;
    if (this.simulating) {
      const elapsed = time - this.simStart;
      const phase = elapsed < 14000 ? 0 : 1 + Math.floor((elapsed - 14000) / 12000);
      if (phase !== this.simPhase) {
        this.simPhase = phase;
        this.applySim(false);
      }
    }
    for (const agent of this.memberOrder) agent.update(dt, time / 1000);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    if (!this.ready) this.ready = true;
    this.trackFps(time);
    this.frame = requestAnimationFrame((next) => this.loop(next));
  }

  trackFps(time) {
    this.frames = (this.frames || 0) + 1;
    if (!this.fpsStamp) this.fpsStamp = time;
    if (time - this.fpsStamp < 1000) return;
    const fps = (this.frames * 1000) / (time - this.fpsStamp);
    this.frames = 0;
    this.fpsStamp = time;
    if (time < this.startedAt + 8000) return;
    this.badFrames = fps < 22 ? (this.badFrames || 0) + 1 : 0;
    if (this.badFrames >= 2 && this.quality !== 'low') {
      this.badFrames = 0;
      this.setQuality(this.quality === 'high' ? 'medium' : 'low');
    }
  }

  disposeScene() {
    const textures = new Set();
    labelSprites.length = 0;
    for (const child of [...this.scene.children]) {
      this.scene.remove(child);
      child.traverse((object) => {
        object.geometry?.dispose?.();
        const materials = object.material ? [].concat(object.material) : [];
        for (const material of materials) {
          for (const key of ['map', 'emissiveMap']) {
            if (material[key]) textures.add(material[key]);
          }
          material.dispose?.();
        }
      });
    }
    for (const texture of textures) texture.dispose?.();
    this.proxies = [];
  }

  populate() {
    this.disposeScene();
    const seg = this.segmentCount();
    const cast = this.quality !== 'low';
    this.screenTexture = makeScreenTexture();
    this.glowTexture = makeGlowTexture();
    const mats = this.createMaterials();
    this.mats = mats;
    this.themeCarpets = [];
    this.themePlatforms = [];
    this.themeTrims = [];
    this.themeDeskEdges = [];
    this.themeRug = null;
    this.themeGrid = null;
    this.themeLights = { accents: [], pendants: [], floorLamps: [] };
    this.themeKits = [];
    this.shirtMats = [];
    this.fx = this.createFx();
    this.addLights(cast);
    this.addShell(mats, cast);
    for (const zone of this.zones) {
      this.addCarpet(zone, cast);
      this.addZoneLabel(zone);
      if (zone.kind === 'break') this.addBreakRoom(zone, mats, seg, cast);
    }
    this.addWalls(mats, cast);
    this.addPlants(mats, seg, cast);
    for (const agent of this.memberOrder) {
      const desk = this.buildWorkstation(agent, mats, cast);
      const avatar = this.buildAvatar(agent, mats, seg, cast);
      agent.mount({ ...desk, ...avatar });
    }
    this.proxies = this.memberOrder.map((agent) => agent.proxy);
    this.applyTheme();
  }

  createMaterials() {
    const standard = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.04, ...extra });
    return {
      wood: standard(0xc9a27a, { roughness: 0.74 }),
      woodDark: standard(0x7a5433, { roughness: 0.62 }),
      white: standard(0xf7f3ec, { roughness: 0.42 }),
      desk: standard(0xf7f3ec, { roughness: 0.42 }),
      ink: standard(0x2c2824, { roughness: 0.48, metalness: 0.08 }),
      skin: standard(0xf0c7a4, { roughness: 0.62 }),
      pants: standard(0x3e4a5c, { roughness: 0.72 }),
      hair: standard(0x2a2420, { roughness: 0.7 }),
      leaf: standard(0x6d8f55, { roughness: 0.82 }),
      leafDark: standard(0x3f6a42, { roughness: 0.82 }),
      pot: standard(0xc46a45, { roughness: 0.6 }),
      sofa: standard(0xc4785a, { roughness: 0.8 }),
      sofaDark: standard(0x8d5340, { roughness: 0.8 }),
      metal: standard(0xd9d3cb, { roughness: 0.32, metalness: 0.55 }),
      glass: standard(0xf4ecdf, { transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false }),
      shade: standard(0xf3e2c2, { roughness: 0.7, side: THREE.DoubleSide }),
      pendantShade: standard(0xf6e6c8, { roughness: 0.7, side: THREE.DoubleSide }),
      gold: standard(0xe0b15a, { roughness: 0.36, metalness: 0.46, emissive: 0x6a4a12, emissiveIntensity: 0.18 }),
      slab: standard(0xdcc7a6, { roughness: 0.9 }),
      plinth: standard(0xc8ae8a, { roughness: 0.92 }),
    };
  }

  createFx() {
    const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, ...extra });
    return {
      accentA: std(0xe6bf63, { emissive: 0x7a5514, emissiveIntensity: 0.4 }),
      accentB: std(0xffb347, { emissive: 0xff9a1f, emissiveIntensity: 1.2 }),
      suit: std(0x171012),
      suit2: std(0x2a1a1e),
      tie: std(0xc8102e),
      cream: std(0xf3e7d0, { metalness: 0 }),
      collar: std(0xffffff),
      frame: std(0x5a3b22),
      propA: std(0xc46a45, { metalness: 0 }),
      propB: std(0x8fa37a, { metalness: 0 }),
      bezel: std(0x2c2824, { metalness: 0.08 }),
      chairSeat: std(0x7a5433, { metalness: 0.02 }),
      chairSeatMgr: std(0x2c2824, { metalness: 0.02 }),
      lens: std(0x22d3ee, { emissive: 0x22d3ee, emissiveIntensity: 1.8, transparent: true, opacity: 0.88 }),
      holo: std(0x0d2a3a, { emissive: 0x38bdf8, emissiveIntensity: 0.9, side: THREE.DoubleSide }),
      floorGlow: new THREE.MeshBasicMaterial({
        color: 0xffa930,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    };
  }

  // 為某個主題建立一個子群組；切換主題時只切 visible
  kit(id, parent) {
    const group = new THREE.Group();
    group.visible = id === this.themeId;
    parent.add(group);
    this.themeKits.push({ id, group });
    return group;
  }

  addFloorGlow(parent, deskW, deskD) {
    const plane = addMesh(
      parent,
      new THREE.PlaneGeometry(deskW * 1.3, deskD * 1.9),
      this.fx.floorGlow,
      0,
      0.058,
      -0.1,
      [-Math.PI / 2, 0, 0],
    );
    plane.renderOrder = 1;
  }

  buildDeskKits({ group, mount, deskW, deskD, screenW, screenH, manager, ceo }) {
    const fx = this.fx;
    const mats = this.mats;
    const topY = 0.795;
    const hd = deskD / 2;
    const hw = deskW / 2;

    // 辣台紅金：黑曜石桌面 + 金色前後飾條 + 琥珀桌底光暈
    const gold = this.kit('latai-red-gold', group);
    for (const side of [-1, 1]) addBox(gold, deskW + 0.02, 0.045, 0.018, fx.accentA, 0, 0.742, side * (hd + 0.012));
    addBox(gold, deskW * 0.88, 0.01, deskD * 0.82, fx.accentB, 0, 0.695, 0);
    this.addFloorGlow(gold, deskW, deskD);

    // 暗黑科技：青色 RGB 燈條 + 雙螢幕／寬螢幕
    const tech = this.kit('dark-tech', group);
    addBox(tech, deskW * 0.98, 0.014, 0.014, fx.accentA, 0, 0.742, hd + 0.009);
    addBox(tech, deskW * 0.98, 0.014, 0.014, fx.accentB, 0, 0.742, -hd - 0.009);
    addBox(tech, 0.34, 0.004, 0.008, fx.accentB, 0, 0.797, -0.165);
    this.addFloorGlow(tech, deskW, deskD);
    const wide = manager || ceo;
    const sideW = wide ? 0.5 : 0.4;
    const sideH = wide ? 0.34 : 0.3;
    for (const s of wide ? [-1, 1] : [1]) {
      const monitor = new THREE.Group();
      monitor.position.set(s * (screenW / 2 + sideW / 2 + 0.03), 0.78, deskD * 0.3 + 0.03);
      monitor.rotation.y = s * 0.35;
      addBox(monitor, sideW, sideH, 0.04, fx.bezel, 0, 0.26, 0, [-0.5, 0, 0]);
      const face = addMesh(monitor, new THREE.PlaneGeometry(sideW - 0.05, sideH - 0.05), fx.holo, 0, 0.26, 0.024, [-0.5, 0, 0]);
      face.renderOrder = 1;
      addMesh(monitor, new THREE.CylinderGeometry(0.025, 0.035, 0.14, 8), fx.bezel, 0, 0.07, 0);
      tech.add(monitor);
    }

    // 暖木質感：木質桌裙 + 小盆栽 + 馬克杯
    const wood = this.kit('warm-wood', group);
    addBox(wood, deskW - 0.08, 0.07, deskD - 0.08, mats.wood, 0, 0.67, 0);
    const potX = -(hw - 0.14);
    addMesh(wood, new THREE.CylinderGeometry(0.04, 0.032, 0.06, 8), fx.propA, potX, topY + 0.03, 0.12);
    addMesh(wood, new THREE.SphereGeometry(0.06, 8, 6), mats.leaf, potX, topY + 0.1, 0.12);
    addMesh(wood, new THREE.SphereGeometry(0.04, 8, 6), mats.leafDark, potX + 0.04, topY + 0.14, 0.14);
    const mugX = hw - 0.16;
    addMesh(wood, new THREE.CylinderGeometry(0.035, 0.03, 0.07, 10), fx.cream, mugX, topY + 0.035, -0.1);
    addMesh(wood, new THREE.TorusGeometry(0.022, 0.006, 6, 10), fx.cream, mugX + 0.04, topY + 0.037, -0.1);

    // 霓虹夜城：玻璃桌 + 洋紅／青色霓虹邊條 + 全像螢幕框
    const neon = this.kit('cyber-neon', group);
    addBox(neon, deskW + 0.02, 0.016, 0.016, fx.accentA, 0, 0.742, hd + 0.01);
    addBox(neon, deskW + 0.02, 0.016, 0.016, fx.accentB, 0, 0.742, -hd - 0.01);
    for (const s of [-1, 1]) addBox(neon, 0.016, 0.016, deskD + 0.02, s < 0 ? fx.accentA : fx.accentB, s * (hw + 0.01), 0.742, 0);
    addBox(neon, deskW * 0.86, 0.012, deskD * 0.8, mats.glass, 0, 0.42, 0);
    const rim = this.kit('cyber-neon', mount);
    addBox(rim, screenW + 0.04, screenH + 0.04, 0.03, fx.accentA, 0, 0.28, -0.012, [-0.5, 0, 0]);
    this.addFloorGlow(neon, deskW, deskD);

    // 經典明亮：淺木桌裙 + 筆筒 + 便條紙
    const classic = this.kit('classic-light', group);
    addBox(classic, deskW - 0.06, 0.035, deskD - 0.06, mats.wood, 0, 0.69, 0);
    addMesh(classic, new THREE.CylinderGeometry(0.03, 0.028, 0.07, 8), fx.propA, hw - 0.14, topY + 0.035, 0.1);
    addBox(classic, 0.11, 0.008, 0.14, fx.cream, -(hw - 0.16), topY + 0.004, -0.1, [0, 0.2, 0]);
  }

  buildChairKits({ chair, backH, manager, ceo }) {
    const fx = this.fx;
    const topY = 0.46 + backH;
    const trim = (id, front, back) => {
      const kit = this.kit(id, chair);
      addBox(kit, 0.5, 0.025, 0.085, back, 0, topY, -0.2);
      addBox(kit, 0.5, 0.016, 0.02, front, 0, 0.5, 0.235);
      if (manager || ceo) for (const s of [-1, 1]) addBox(kit, 0.035, 0.03, 0.34, fx.bezel, s * 0.27, 0.64, 0.0);
    };
    trim('latai-red-gold', fx.accentA, fx.accentA);
    trim('dark-tech', fx.accentA, fx.accentA);
    trim('cyber-neon', fx.accentA, fx.accentB);
    const cozy = this.kit('warm-wood', chair);
    addBox(cozy, 0.38, 0.07, 0.32, fx.propB, 0, 0.53, 0.01);
    addBox(cozy, 0.34, Math.min(0.24, backH * 0.55), 0.06, fx.propA, 0, 0.46 + backH * 0.55, -0.15);
  }

  buildAvatarKits({ agent, torsoPivot, armL, armR, shirt }) {
    const fx = this.fx;
    const lead = agent.role === 'manager' || agent.isCeo;
    const alt = agent.index % 2;
    const arms = [[-1, armL], [1, armR]];
    const sleeve = (kit, side, mat, radius = 0.054) => {
      addMesh(kit, new THREE.CylinderGeometry(radius, radius - 0.004, 0.25, 8), mat, 0, -0.135, 0);
    };
    const band = (kit, mat, y, radius = 0.052, h = 0.014) => {
      addMesh(kit, new THREE.CylinderGeometry(radius, radius, h, 8), mat, 0, y, 0);
    };
    const jacket = (kit, mat) => {
      for (const s of [-1, 1]) addBox(kit, 0.09, 0.42, 0.235, mat, s * 0.145, 0.24, 0);
    };
    const collar = (kit, mat, y = 0.455, z = 0.113) => {
      for (const s of [-1, 1]) addBox(kit, 0.095, 0.028, 0.03, mat, s * 0.055, y, z, [0, 0, -s * 0.55]);
    };
    const roundGlasses = (kit) => {
      for (const s of [-1, 1]) addMesh(kit, new THREE.TorusGeometry(0.042, 0.0065, 6, 14), fx.frame, s * 0.058, 0.585, 0.153);
      addBox(kit, 0.03, 0.008, 0.008, fx.frame, 0, 0.59, 0.155);
    };
    const headphones = (kit, bandMat, cupMat) => {
      addMesh(kit, new THREE.TorusGeometry(0.19, 0.012, 6, 16, Math.PI), bandMat, 0, 0.58, 0);
      for (const s of [-1, 1]) addMesh(kit, new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10), cupMat, s * 0.19, 0.58, 0, [0, 0, Math.PI / 2]);
    };

    // 辣台紅金：深色西裝 + 紅領帶 + 金領口；主管／執行長加金色小皇冠
    const gTorso = this.kit('latai-red-gold', torsoPivot);
    jacket(gTorso, fx.suit);
    addBox(gTorso, 0.045, 0.2, 0.012, fx.tie, 0, 0.29, 0.119);
    addBox(gTorso, 0.055, 0.04, 0.02, fx.tie, 0, 0.405, 0.119);
    collar(gTorso, fx.collar);
    addBox(gTorso, 0.05, 0.05, 0.006, shirt, -0.13, 0.34, 0.1195);
    if (lead) {
      addMesh(gTorso, new THREE.CylinderGeometry(0.105, 0.115, 0.035, 14), fx.accentA, 0, 0.79, 0);
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        addMesh(gTorso, new THREE.ConeGeometry(0.02, 0.055, 6), fx.accentA, Math.sin(a) * 0.1, 0.835, Math.cos(a) * 0.1);
      }
    }
    for (const [s, arm] of arms) {
      const k = this.kit('latai-red-gold', arm);
      sleeve(k, s, fx.suit);
      band(k, fx.accentA, -0.265);
    }

    // 暗黑科技：戰術外套肩甲 + 青色面罩 + 耳機，軀幹保留成員代表色
    const tTorso = this.kit('dark-tech', torsoPivot);
    addBox(tTorso, 0.4, 0.014, 0.236, fx.accentA, 0, 0.09, 0);
    addBox(tTorso, 0.2, 0.045, 0.14, fx.suit2, 0, 0.465, -0.01);
    addBox(tTorso, 0.27, 0.06, 0.045, fx.lens, 0, 0.585, 0.153);
    addBox(tTorso, 0.29, 0.012, 0.05, fx.accentA, 0, 0.628, 0.15);
    headphones(tTorso, fx.suit2, fx.accentA);
    for (const [s, arm] of arms) {
      const k = this.kit('dark-tech', arm);
      addBox(k, 0.13, 0.05, 0.14, fx.suit2, s * 0.025, 0.03, 0);
      addBox(k, 0.1, 0.012, 0.04, fx.accentA, s * 0.025, 0.058, 0);
      addMesh(k, new THREE.CylinderGeometry(0.05, 0.046, 0.1, 8), fx.suit2, 0, -0.24, 0);
      band(k, fx.accentB, -0.19);
    }

    // 暖木質感：柔軟毛衣／帽 T + 圓框眼鏡或棒球帽
    const wTorso = this.kit('warm-wood', torsoPivot);
    addBox(wTorso, 0.4, 0.05, 0.236, fx.cream, 0, 0.055, 0);
    addMesh(wTorso, new THREE.TorusGeometry(0.095, 0.025, 6, 12), fx.cream, 0, 0.455, 0, [Math.PI / 2, 0, 0]);
    addBox(wTorso, 0.26, 0.09, 0.07, shirt, 0, 0.43, -0.13);
    if (alt && !lead) {
      addMesh(wTorso, new THREE.SphereGeometry(0.178, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), shirt, 0, 0.635, 0);
      addBox(wTorso, 0.2, 0.014, 0.1, fx.propA, 0, 0.64, 0.17);
    } else {
      roundGlasses(wTorso);
    }
    for (const [s, arm] of arms) {
      const k = this.kit('warm-wood', arm);
      addMesh(k, new THREE.CylinderGeometry(0.05, 0.048, 0.05, 8), fx.cream, 0, -0.275, 0);
    }

    // 霓虹夜城：街頭科技外套 + 霓虹面罩／耳機 + 發光領環
    const nTorso = this.kit('cyber-neon', torsoPivot);
    jacket(nTorso, fx.suit);
    for (const s of [-1, 1]) addBox(nTorso, 0.008, 0.4, 0.004, fx.accentB, s * 0.1, 0.24, 0.1195);
    addBox(nTorso, 0.05, 0.05, 0.006, shirt, -0.145, 0.34, 0.1195);
    addMesh(nTorso, new THREE.TorusGeometry(0.15, 0.018, 6, 18), alt ? fx.accentB : fx.accentA, 0, 0.465, 0, [Math.PI / 2, 0, 0]);
    addBox(nTorso, 0.3, 0.085, 0.04, fx.accentA, 0, 0.585, 0.15);
    addBox(nTorso, 0.26, 0.055, 0.046, fx.lens, 0, 0.585, 0.152);
    headphones(nTorso, fx.accentA, fx.accentB);
    for (const [s, arm] of arms) {
      const k = this.kit('cyber-neon', arm);
      addBox(k, 0.11, 0.04, 0.12, fx.suit2, s * 0.02, 0.03, 0);
      band(k, fx.accentA, -0.13);
      band(k, fx.accentB, -0.265);
    }

    // 經典明亮：白色硬挺領口與袖口
    const cTorso = this.kit('classic-light', torsoPivot);
    collar(cTorso, fx.collar);
    addBox(cTorso, 0.012, 0.36, 0.006, fx.collar, 0, 0.24, 0.1145);
    for (const [s, arm] of arms) {
      const k = this.kit('classic-light', arm);
      addMesh(k, new THREE.CylinderGeometry(0.047, 0.047, 0.04, 8), fx.collar, 0, -0.28, 0);
    }
  }

  addLights(cast) {
    const ambient = new THREE.AmbientLight(0xfff4e8, 0.62);
    const hemi = new THREE.HemisphereLight(0xfff8ee, 0xe7d3b0, 0.48);
    this.scene.add(ambient, hemi);
    this.themeLights.ambient = ambient;
    this.themeLights.hemi = hemi;
    const sun = new THREE.DirectionalLight(0xfff1d6, 1.45);
    sun.position.set(12, 22, 10);
    sun.castShadow = cast;
    if (cast) {
      const size = this.quality === 'high' ? 2048 : 1024;
      sun.shadow.mapSize.set(size, size);
      const frustum = 22;
      sun.shadow.camera.left = -frustum;
      sun.shadow.camera.right = frustum;
      sun.shadow.camera.top = frustum;
      sun.shadow.camera.bottom = -frustum;
      sun.shadow.camera.near = 2;
      sun.shadow.camera.far = 60;
      sun.shadow.bias = -0.0006;
    }
    this.scene.add(sun);
    this.themeLights.sun = sun;
    for (let i = 0; i < 4; i += 1) {
      const accent = new THREE.PointLight(0xffffff, 0, 24, 2);
      accent.position.set(0, 4.5, 0);
      this.scene.add(accent);
      this.themeLights.accents.push(accent);
    }
  }

  addShell(mats, cast) {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(25.7, 0.16, 19.7), mats.plinth);
    plinth.position.y = -0.28;
    plinth.receiveShadow = cast;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(24.7, 0.28, 18.7), mats.slab);
    slab.position.y = -0.14;
    slab.receiveShadow = cast;
    this.scene.add(plinth, slab);

    // 科技格線：鋪在地毯上方一點點，只有部分主題顯示
    const gridPoints = [];
    for (let x = -12; x <= 12.001; x += 1) gridPoints.push(x, 0.056, -9, x, 0.056, 9);
    for (let z = -9; z <= 9.001; z += 1) gridPoints.push(-12, 0.056, z, 12, 0.056, z);
    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridPoints, 3));
    const grid = new THREE.LineSegments(
      gridGeo,
      new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.2, depthWrite: false }),
    );
    grid.visible = false;
    grid.raycast = () => {};
    this.themeGrid = grid;
    this.scene.add(grid);
  }

  addCarpet(zone, cast) {
    const { x, z, w, d } = zone.rect;
    const border = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.06, 0.025, d - 0.06),
      new THREE.MeshStandardMaterial({ color: mixHex(zone.accent, '#efe2d0', 0.28), roughness: 0.92 }),
    );
    border.position.set(x + w / 2, 0.02, z + d / 2);
    border.receiveShadow = cast;
    this.themeCarpets.push({ material: border.material, accent: zone.accent, kind: 'border' });
    const fill = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.2, w - 0.28), 0.03, Math.max(0.2, d - 0.28)),
      new THREE.MeshStandardMaterial({
        color: mixHex(zone.accent, '#f7f1e6', zone.kind === 'executive' ? 0.5 : 0.78),
        roughness: 0.94,
      }),
    );
    fill.position.set(x + w / 2, 0.034, z + d / 2);
    fill.receiveShadow = cast;
    this.themeCarpets.push({
      material: fill.material,
      accent: zone.accent,
      kind: 'fill',
      executive: zone.kind === 'executive',
    });
    this.scene.add(border, fill);
  }

  addZoneLabel(zone) {
    const { x, z, w, d } = zone.rect;
    const wide = zone.name.length > 6;
    const sprite = makeSprite(zone.name, {
      accent: zone.accent,
      width: wide ? 760 : 460,
      height: 140,
    });
    const lx = x + w / 2;
    const lz = z + (z > 0 ? d - 0.42 : 0.62);
    sprite.position.set(lx, zone.id === 'data' ? 2.45 : 2.2, lz);
    this.scene.add(sprite);
  }

  addWall(x1, z1, x2, z2, height, material, cast, thickness = 0.12) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const length = Math.hypot(dx, dz);
    if (length < 0.05) return;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(length, height, thickness), material);
    mesh.position.set((x1 + x2) / 2, height / 2, (z1 + z2) / 2);
    mesh.rotation.y = Math.atan2(dz, dx);
    mesh.castShadow = cast && material.opacity === undefined;
    mesh.receiveShadow = cast;
    this.scene.add(mesh);
    // 隔間／牆面頂緣飾條（紅金或霓虹主題才顯示）
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(length + 0.02, 0.035, thickness + 0.05),
      new THREE.MeshStandardMaterial({ color: 0xe0b454, emissive: 0xa87a1e, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.6 }),
    );
    trim.position.set((x1 + x2) / 2, height + 0.017, (z1 + z2) / 2);
    trim.rotation.y = mesh.rotation.y;
    trim.visible = false;
    trim.raycast = () => {};
    this.themeTrims.push(trim);
    this.scene.add(trim);
  }

  addWalls(mats, cast) {
    const h = 1.16;
    this.addWall(-12, -9, 12, -9, h, mats.wood, cast);
    this.addWall(12, -9, 12, 9, h, mats.wood, cast);
    this.addWall(12, 9, -12, 9, h, mats.wood, cast);
    this.addWall(-12, 9, -12, -9, h, mats.wood, cast);
    this.addWall(-12, -2, -8.5, -2, 1.52, mats.glass, cast, 0.06);
    this.addWall(-5.9, -2, -1, -2, 1.52, mats.glass, cast, 0.06);
    this.addWall(-1, -9, -1, -2, 1.52, mats.glass, cast, 0.06);
    this.addWall(-1, -2, 4.3, -2, 0.95, mats.wood, cast);
    this.addWall(6.4, -2, 12, -2, 0.95, mats.wood, cast);
    this.addWall(-5.5, -2, -5.5, 0.15, 0.95, mats.wood, cast);
    this.addWall(-5.5, 1.55, -5.5, 3.2, 0.95, mats.wood, cast);
    this.addWall(-12, 3.2, -9.3, 3.2, 0.95, mats.wood, cast);
    this.addWall(-7.6, 3.2, -5.5, 3.2, 0.95, mats.wood, cast);
    this.addWall(-5.5, 3.2, 6.2, 3.2, 0.95, mats.wood, cast);
    this.addWall(6.2, 3.2, 12, 3.2, 0.38, mats.wood, cast);
    this.addWall(-5.5, 3.2, -5.5, 4.7, 0.95, mats.wood, cast);
    this.addWall(-5.5, 6.15, -5.5, 9, 0.95, mats.wood, cast);
    this.addWall(6.2, 3.5, 6.2, 8.6, 0.36, mats.wood, cast);
    this.addPendants(mats);
  }

  addPendants(mats) {
    const spots = [
      [-6.5, -5.6, 1.15],
      [5.4, -5.6, 1],
      [-8.7, 0.5, 1],
      [1.2, 0.5, 1],
      [8.4, 0.5, 1],
      [-8.7, 6.1, 1],
      [0.35, 4.7, 1.05],
      [0.35, 6.9, 1],
    ];
    for (const [x, z, scale] of spots) this.addPendant(x, z, scale, mats);
  }

  addPendant(x, z, scale, mats) {
    const group = new THREE.Group();
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 1.05, 6),
      new THREE.MeshStandardMaterial({ color: 0x3a332c, roughness: 0.6 }),
    );
    cord.position.y = 2.75;
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff6e4,
      emissive: 0xffe1a8,
      emissiveIntensity: 1.6,
      roughness: 0.35,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09 * scale, 12, 10), bulbMat);
    bulb.position.y = 2.18;
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.2 * scale, 0.16, 12, 1, true),
      mats.pendantShade,
    );
    shade.position.y = 2.32;
    shade.rotation.x = Math.PI;
    const light = new THREE.PointLight(0xffe3b5, 0.42, 7.5, 2);
    light.position.y = 2.05;
    this.themeLights.pendants.push({ bulb: bulbMat, light });
    group.add(cord, bulb, shade, light);
    group.position.set(x, 0, z);
    this.scene.add(group);
  }

  addPlants(mats, seg, cast) {
    const spots = [
      [-11.25, -8.25, 1],
      [-1.7, -8.25, 0.9],
      [11.25, -8.2, 1],
      [-11.3, 2.45, 0.85],
      [11.2, 2.35, 0.95],
      [-11.25, 8.25, 0.9],
      [5.45, 8.25, 0.8],
    ];
    for (const [x, z, scale] of spots) this.addPlant(x, z, mats, seg, scale, cast);
  }

  addPlant(x, z, mats, seg, scale, cast) {
    const group = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.11 * scale, 0.16 * scale, 8), mats.pot);
    pot.position.y = 0.08 * scale;
    pot.castShadow = cast;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.24 * scale, seg, Math.max(6, seg - 2)), mats.leaf);
    leaf.position.y = 0.36 * scale;
    leaf.castShadow = cast;
    const leaf2 = new THREE.Mesh(new THREE.SphereGeometry(0.16 * scale, Math.max(6, seg - 2), 6), mats.leafDark);
    leaf2.position.set(0.1 * scale, 0.46 * scale, 0.05 * scale);
    group.add(pot, leaf, leaf2);
    group.position.set(x, 0, z);
    this.scene.add(group);
  }

  addBreakRoom(zone, mats, seg, cast) {
    const { x, z, w } = zone.rect;
    const cx = x + w / 2;
    const sofaZ = z + 1.15;
    const tableZ = z + 2.5;
    const sofa = new THREE.Group();
    sofa.position.set(cx, 0, sofaZ);
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.32, 0.72), mats.sofa);
    cushion.position.y = 0.36;
    cushion.castShadow = cast;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.5, 0.16), mats.sofaDark);
    back.position.set(0, 0.68, -0.28);
    back.castShadow = cast;
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.72), mats.sofaDark);
    armL.position.set(-1.05, 0.5, 0);
    const armR = armL.clone();
    armR.position.x = 1.05;
    sofa.add(cushion, back, armL, armR);
    this.scene.add(sofa);

    const table = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.08, 0.62), mats.wood);
    table.position.set(cx, 0.42, tableZ);
    table.castShadow = cast;
    table.receiveShadow = cast;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.4, 8), mats.woodDark);
    leg.position.set(cx, 0.2, tableZ);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.08, 10), mats.white);
    cup.position.set(cx + 0.18, 0.5, tableZ + 0.08);
    const rug = new THREE.Mesh(
      new THREE.CircleGeometry(1.2, 22),
      new THREE.MeshStandardMaterial({ color: 0xe7c3a4, roughness: 0.95 }),
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(cx, 0.045, tableZ);
    rug.receiveShadow = cast;
    this.themeRug = rug;
    this.scene.add(table, leg, cup, rug);
    this.addPlant(x + 0.48, z + 0.48, mats, seg, 1.05, cast);
    this.addPlant(x + w - 0.48, z + 4.9, mats, seg, 1.1, cast);
    this.addFloorLamp(x + w - 0.55, z + 0.75, mats);
    this.addCooler(x + 0.5, z + 4.85, mats);
  }

  addFloorLamp(x, z, mats) {
    const group = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.35, 8), mats.metal);
    pole.position.y = 0.68;
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.18, 12, 1, true), mats.shade);
    shade.position.y = 1.42;
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff4dd, emissive: 0xffd89a, emissiveIntensity: 1.5 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), bulbMat);
    bulb.position.y = 1.36;
    const light = new THREE.PointLight(0xffe0b0, 0.7, 5.5, 2);
    light.position.y = 1.25;
    this.themeLights.floorLamps.push({ bulb: bulbMat, light });
    group.add(pole, shade, bulb, light);
    group.position.set(x, 0, z);
    this.scene.add(group);
  }

  addCooler(x, z, mats) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.72, 0.34), mats.white);
    body.position.y = 0.5;
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.28, 10), new THREE.MeshStandardMaterial({
      color: 0x9fd8ea,
      roughness: 0.25,
      transparent: true,
      opacity: 0.85,
    }));
    bottle.position.y = 0.95;
    group.add(body, bottle);
    group.position.set(x, 0, z);
    this.scene.add(group);
  }

  buildWorkstation(agent, mats, cast) {
    const yaw = agent.seatYaw;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const seat = agent.seat;
    const ceo = agent.isCeo;
    const manager = agent.role === 'manager';
    const deskW = ceo ? 2.05 : manager ? 1.82 : 1.26;
    const deskD = ceo ? 0.9 : manager ? 0.8 : 0.66;
    const group = new THREE.Group();
    const reach = ceo ? 0.7 : manager ? 0.64 : 0.56;
    group.position.set(seat.x + fx * reach, 0, seat.z + fz * reach);
    group.rotation.y = yaw;

    if (manager) {
      const platform = new THREE.Mesh(
        new THREE.BoxGeometry(2.45, 0.04, 1.85),
        new THREE.MeshStandardMaterial({ color: 0xd5e4ef, roughness: 0.88 }),
      );
      platform.position.set(seat.x, 0.028, seat.z - 0.15);
      platform.receiveShadow = cast;
      this.themePlatforms.push(platform);
      this.scene.add(platform);
    }

    const top = new THREE.Mesh(new THREE.BoxGeometry(deskW, 0.07, deskD), mats.desk);
    top.position.y = 0.74;
    top.castShadow = cast;
    top.receiveShadow = cast;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(deskW * 0.92, 0.016, deskD * 0.7),
      new THREE.MeshStandardMaterial({
        color: agent.color,
        emissive: agent.color,
        emissiveIntensity: manager || ceo ? 0.16 : 0.05,
        roughness: 0.48,
      }),
    );
    stripe.position.y = 0.786;
    group.add(top, stripe);
    const edgeMat = () => new THREE.MeshStandardMaterial({ color: 0xd9ad50, emissive: 0x8a6216, emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.6 });
    for (const side of [-1, 1]) {
      const edgeX = new THREE.Mesh(new THREE.BoxGeometry(deskW + 0.03, 0.022, 0.03), edgeMat());
      edgeX.position.set(0, 0.772, side * (deskD / 2 + 0.005));
      const edgeZ = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.022, deskD + 0.03), edgeMat());
      edgeZ.position.set(side * (deskW / 2 + 0.005), 0.772, 0);
      for (const edge of [edgeX, edgeZ]) {
        edge.visible = false;
        edge.raycast = () => {};
        this.themeDeskEdges.push(edge);
        group.add(edge);
      }
    }
    for (const sideX of [-1, 1]) {
      for (const sideZ of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.72, 8), mats.woodDark);
        leg.position.set(sideX * (deskW / 2 - 0.12), 0.36, sideZ * (deskD / 2 - 0.1));
        leg.castShadow = cast;
        group.add(leg);
      }
    }
    if (manager || ceo) {
      const trim = new THREE.Mesh(new THREE.BoxGeometry(deskW + 0.05, 0.035, 0.045), mats.gold);
      trim.position.set(0, 0.78, -deskD / 2);
      group.add(trim);
    }
    const keys = new THREE.Mesh(new THREE.BoxGeometry(manager || ceo ? 0.48 : 0.34, 0.02, 0.14), mats.ink);
    keys.position.set(0, 0.8, -0.08);
    group.add(keys);

    const screenW = ceo ? 1.2 : manager ? 1.08 : 0.56;
    const screenH = ceo ? 0.46 : manager ? 0.4 : 0.34;
    const mount = new THREE.Group();
    mount.position.set(0, 0.78, deskD * 0.3);
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(screenW, screenH, 0.045), this.fx.bezel);
    bezel.position.y = 0.28;
    bezel.rotation.x = -0.5;
    bezel.castShadow = cast;
    const screenMat = new THREE.MeshStandardMaterial({
      color: 0x16303a,
      emissive: 0x16303a,
      emissiveIntensity: 0.16,
      roughness: 0.3,
      metalness: 0.04,
      side: THREE.DoubleSide,
      map: this.screenTexture,
      emissiveMap: this.screenTexture,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(screenW - 0.07, screenH - 0.07), screenMat);
    screen.position.set(0, 0.28, 0.03);
    screen.rotation.x = -0.5;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.16, 8), this.fx.bezel);
    neck.position.y = 0.08;
    const halo = makeGlowSprite(0xd7f7ff, ceo || manager ? 1.45 : 0.9);
    halo.material.map = this.glowTexture;
    halo.material.opacity = 0;
    halo.position.set(0, 0, 0.12);
    screen.add(halo);
    mount.add(bezel, screen, neck);
    group.add(mount);
    this.buildDeskKits({ group, mount, deskW, deskD, screenW, screenH, manager, ceo });
    this.scene.add(group);

    const chair = new THREE.Group();
    chair.position.copy(seat);
    chair.rotation.y = yaw;
    const cushionMat = ceo || manager ? this.fx.chairSeatMgr : this.fx.chairSeat;
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.07, 0.46), cushionMat);
    cushion.position.y = 0.46;
    cushion.castShadow = cast;
    const backH = ceo ? 0.7 : manager ? 0.58 : 0.4;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.48, backH, 0.07), cushionMat);
    back.position.set(0, 0.46 + backH / 2, -0.2);
    back.castShadow = cast;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.42, 8), mats.metal);
    base.position.y = 0.21;
    chair.add(cushion, back, base);
    this.buildChairKits({ chair, backH, manager, ceo });
    this.scene.add(chair);
    return { screenMat, halo };
  }

  buildAvatar(agent, mats, seg, cast) {
    const group = new THREE.Group();
    const shirt = new THREE.MeshStandardMaterial({ color: agent.color, roughness: 0.58, metalness: 0.03 });
    this.shirtMats.push({ material: shirt, color: agent.color });
    const hips = new THREE.Group();
    hips.position.y = 0.66;
    const torsoPivot = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.22), shirt);
    torso.position.y = 0.24;
    torso.castShadow = cast;
    torsoPivot.add(torso);
    if (agent.role === 'manager') {
      const badge = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.03), mats.gold);
      badge.position.set(0.1, 0.32, 0.12);
      torsoPivot.add(badge);
    }
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, seg, Math.max(8, seg - 2)), mats.skin);
    head.position.y = 0.58;
    head.castShadow = cast;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.168, seg, Math.max(8, seg - 2)), mats.hair);
    hair.position.y = 0.66;
    hair.scale.set(1, 0.62, 1);
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x241c18, roughness: 0.4 });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), eyeMat);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), eyeMat);
    eyeL.position.set(-0.055, 0.58, 0.14);
    eyeR.position.set(0.055, 0.58, 0.14);
    torsoPivot.add(head, hair, eyeL, eyeR);

    const armGeo = new THREE.CylinderGeometry(0.045, 0.04, 0.32, Math.max(6, Math.round(seg / 2)));
    const makeArm = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.24, 0.34, 0);
      const mesh = new THREE.Mesh(armGeo, shirt);
      mesh.position.y = -0.16;
      mesh.castShadow = cast;
      pivot.add(mesh);
      return pivot;
    };
    const armL = makeArm(-1);
    const armR = makeArm(1);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.07, 8), mats.white);
    cup.position.set(0, -0.34, 0.05);
    cup.visible = false;
    armR.add(cup);
    torsoPivot.add(armL, armR);
    hips.add(torsoPivot);
    this.buildAvatarKits({ agent, torsoPivot, armL, armR, shirt });

    const makeLeg = (side) => {
      const thigh = new THREE.Group();
      thigh.position.set(side * 0.09, 0, 0);
      const thighMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.06, 0.28, Math.max(6, Math.round(seg / 2))),
        mats.pants,
      );
      thighMesh.position.y = -0.14;
      thighMesh.castShadow = cast;
      thigh.add(thighMesh);
      const shin = new THREE.Group();
      shin.position.y = -0.28;
      const shinMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.045, 0.26, Math.max(6, Math.round(seg / 2))),
        mats.pants,
      );
      shinMesh.position.y = -0.13;
      shinMesh.castShadow = cast;
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.16), mats.ink);
      shoe.position.set(0, -0.28, 0.03);
      shin.add(shinMesh, shoe);
      thigh.add(shin);
      return { thigh, shin };
    };
    const left = makeLeg(-1);
    const right = makeLeg(1);
    hips.add(left.thigh, right.thigh);
    group.add(hips);

    const yellowMat = new THREE.MeshStandardMaterial({
      color: 0xffe08a,
      emissive: 0xffc107,
      emissiveIntensity: 2.6,
      roughness: 0.32,
    });
    const yellow = new THREE.Mesh(new THREE.SphereGeometry(0.1, seg, Math.max(8, seg - 2)), yellowMat);
    yellow.position.set(0, 0.34, 0);
    const yellowGlow = makeGlowSprite(0xffd54a, 0.78);
    yellowGlow.material.map = this.glowTexture;
    yellow.add(yellowGlow);
    const yellowLight = new THREE.PointLight(0xffcc33, 0, 3.4, 2);
    yellowLight.position.set(0, 0.34, 0);
    head.add(yellow, yellowLight);

    const redMat = new THREE.MeshStandardMaterial({
      color: 0xffb4b4,
      emissive: 0xff2a2a,
      emissiveIntensity: 2.4,
      roughness: 0.32,
    });
    const red = new THREE.Mesh(new THREE.SphereGeometry(0.1, seg, Math.max(8, seg - 2)), redMat);
    red.position.set(0, 0.34, 0);
    const redGlow = makeGlowSprite(0xff3b3b, 0.82);
    redGlow.material.map = this.glowTexture;
    red.add(redGlow);
    const redLight = new THREE.PointLight(0xff3333, 0, 3.6, 2);
    redLight.position.set(0, 0.34, 0);
    head.add(red, redLight);
    yellow.visible = false;
    red.visible = false;

    if (agent.role === 'manager') {
      const label = makeSprite(['主管席', agent.name], { accent: agent.color, width: 680, height: 210 });
      label.position.y = 1.85;
      group.add(label);
    } else if (agent.isCeo) {
      const label = makeSprite('執行長', { accent: agent.color, width: 360, height: 130 });
      label.position.y = 1.72;
      group.add(label);
    }

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(agent.role === 'manager' || agent.isCeo ? 0.34 : 0.26, agent.role === 'manager' || agent.isCeo ? 0.5 : 0.36, 24),
      new THREE.MeshBasicMaterial({ color: agent.color, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    group.add(ring);

    const proxy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 1.55, 10),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    );
    proxy.position.y = 0.78;
    proxy.userData.agentName = agent.name;
    group.add(proxy);
    group.position.copy(agent.pos);
    this.scene.add(group);
    return {
      group,
      bones: {
        hips,
        torso: torsoPivot,
        thighL: left.thigh,
        thighR: right.thigh,
        shinL: left.shin,
        shinR: right.shin,
        armL,
        armR,
      },
      yellow,
      red,
      yellowLight,
      redLight,
      redMat,
      cup,
      proxy,
    };
  }
}
