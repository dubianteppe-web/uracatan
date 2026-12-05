import React, { useState, useEffect, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged,
  signInWithCustomToken,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  onSnapshot,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import {
  Users,
  Shield,
  Hammer,
  Eye,
  Compass,
  Flame,
  Scale,
  Dice5,
  Award,
  AlertTriangle,
  Check,
  X,
  ArrowRightLeft,
  Crown,
  Sparkles,
  ScrollText,
  HelpCircle,
  Copy,
  RefreshCw,
  LogOut,
  Plus,
  Minus,
  Bot,
  Hourglass,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';

// ==========================================
// Firebase Initialization (Environment Safe)
// ==========================================
const defaultStandAloneConfig = {
  apiKey: "AIzaSyC640NLPgVKkhrw9Q66f6J7qgehl2t1Q0w",
  authDomain: "uracatan.firebaseapp.com",
  projectId: "uracatan",
  storageBucket: "uracatan.firebasestorage.app",
  messagingSenderId: "365390893213",
  appId: "1:365390893213:web:a9b8ceeb5d11fa22bf0474",
};

const firebaseConfig =
  typeof __firebase_config !== 'undefined'
    ? JSON.parse(__firebase_config)
    : defaultStandAloneConfig;

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'uracatan-v1';

// ==========================================
// Sound Effects (Web Audio API)
// ==========================================
const playWebAudioTone = (type) => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (type === 'turn') {
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        gain.gain.setValueAtTime(0.001, now + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.08 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.38);
      });
    } else if (type === 'burst') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.55);
      gain.gain.setValueAtTime(0.26, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.62);
    } else if (type === 'tick') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    } else if (type === 'urgent') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1180, now);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } else if (type === 'timeout') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(150, now + 0.45);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.5);
    }
  } catch (e) {
    // Ignore audio context autoplay restriction errors
  }
};

// ==========================================
// Game Constants & Role Definitions
// ==========================================
const RESOURCES = ['wood', 'brick', 'sheep', 'wheat', 'ore'];

const RESOURCE_LABELS = {
  wood: { name: '木材', icon: '🌲', color: '#2E7D32', bg: 'bg-emerald-100', text: 'text-emerald-900', border: 'border-emerald-400' },
  brick: { name: 'レンガ', icon: '🧱', color: '#C62828', bg: 'bg-red-100', text: 'text-red-900', border: 'border-red-400' },
  sheep: { name: '羊毛', icon: '🐑', color: '#689F38', bg: 'bg-lime-100', text: 'text-lime-900', border: 'border-lime-400' },
  wheat: { name: '小麦', icon: '🌾', color: '#F9A825', bg: 'bg-amber-100', text: 'text-amber-900', border: 'border-amber-400' },
  ore: { name: '鉱石', icon: '⛰️', color: '#546E7A', bg: 'bg-slate-200', text: 'text-slate-900', border: 'border-slate-400' },
};

const TERRAINS = {
  forest: { name: '森林', res: 'wood', fill: '#388E3C', stroke: '#1B5E20' },
  hills: { name: '丘陵', res: 'brick', fill: '#D84315', stroke: '#8D1E08' },
  pasture: { name: '牧草地', res: 'sheep', fill: '#8BC34A', stroke: '#558B2F' },
  fields: { name: '畑', res: 'wheat', fill: '#FBC02D', stroke: '#F57F17' },
  mountains: { name: '山地', res: 'ore', fill: '#78909C', stroke: '#37474F' },
  desert: { name: '砂漠', res: null, fill: '#E6CE9A', stroke: '#B2965D' },
};

const PLAYER_COLORS = [
  { name: '赤', hex: '#E53935', light: '#FFCDD2', dark: '#B71C1C', badge: 'bg-red-600 text-white' },
  { name: '青', hex: '#1E88E5', light: '#BBDEFB', dark: '#0D47A1', badge: 'bg-blue-600 text-white' },
  { name: '橙', hex: '#FB8C00', light: '#FFE0B2', dark: '#E65100', badge: 'bg-orange-500 text-white' },
  { name: '緑', hex: '#43A047', light: '#C8E6C9', dark: '#1B5E20', badge: 'bg-emerald-600 text-white' },
];

const MAX_SETTLEMENTS_PER_PLAYER = 5;
const MAX_CITIES_PER_PLAYER = 4;

const DEV_CARD_INFO = {
  knight: { name: '騎士', icon: '⚔️', desc: '盗賊を移動し、隣接プレイヤーから資源を1枚奪う（騎士は2d6で9以上なら2枚奪取）。' },
  vp: { name: '勝利点', icon: '🏛️', desc: '公開すると1勝利点（※占い師は0点・代わりに好きな資源2枚獲得）。' },
  road_building: { name: '街道建設', icon: '🛣️', desc: '無料で道を2本まで建設できる。' },
  year_of_plenty: { name: '発見', icon: '🎁', desc: '銀行から好きな資源を2枚獲得できる。' },
  monopoly: { name: '独占', icon: '💰', desc: '資源を1種類指定し、他プレイヤー全員からその資源をすべて奪う。' },
};

const ROLES = {
  fortuneteller: {
    id: 'fortuneteller',
    name: '占い師',
    icon: '🔮',
    merit: '他プレイヤーの開発カードをすべて透視できる（※貴族は除く）。さらに自分が「勝利点」開発カードを引いた時、勝利点にならない代わりに即座に銀行から好きな資源を2枚獲得できる！',
    demerit: '自分が持つ「勝利点」開発カードは勝利ポイントにカウントされない。',
  },
  knight: {
    id: 'knight',
    name: '騎士',
    icon: '⚔️',
    merit: '他プレイヤーの現在の手札枚数を常に把握できる（※貴族は除く）。さらに騎士カード使用時、2d6で9以上が出ると相手から資源を2枚奪える（※対象が貴族の場合は1枚）。',
    demerit: '自分以外が「騎士王」になると所持ポイントが -1点 される（※貴族が騎士王の場合は無効）。',
  },
  architect: {
    id: 'architect',
    name: '建築家',
    icon: '📐',
    merit: '通常建設で道を3本つくるごとに、追加で1本の道を無料で建設できる。',
    demerit: '自分以外が「街道王」になると所持ポイントが -1点 される（※貴族が街道王の場合は無効）。',
  },
  purist: {
    id: 'purist',
    name: '貴族',
    icon: '👑',
    merit: '他プレイヤーの役職能力（メリット・デメリット両方）の影響を一切受けない。初期配置の1つ目の開拓地からは好きな資源を1枚獲得し、2つ目は通常通り最大3枚獲得する。',
    demerit: '特殊な追加アクション能力はない（純粋なカタンの力で戦う）。',
  },
  saboteur: {
    id: 'saboteur',
    name: '破壊工作員',
    icon: '💣',
    merit: '自分が盗賊を置いている土地の数字が出た時、本来の持ち主の産出を止めつつ代わりに自分がその資源を1枚横取りできる（※貴族は不可）。さらに7が出た際のバースト判定が「9枚以上（手札8枚までセーフ）」に緩和される。',
    demerit: '自分の開拓地を都市にアップグレードするコストが「小麦2・鉱石4」になる（鉱石が1個多く必要）。',
  },
  alchemist: {
    id: 'alchemist',
    name: '錬金術師',
    icon: '🏛️',
    merit: 'ゲーム中2回まで、自分のターン開始時にサイコロを振る代わりに「7以外の好きな出目」を1つ宣言して出すことができる。',
    demerit: '「7」が出たとき（誰が出した場合でも）、手札枚数に関わらず必ず手札から1枚を銀行に捨てなければならない（※貴族が7を出した時は免除）。',
  },
};

const ALL_ROLE_KEYS = Object.keys(ROLES);

// ==========================================
// CPU Strategic Brain (Persistent Learning)
// ==========================================
const CPU_BRAIN_STORAGE_KEY = 'uracatan_cpu_brain_v1';

const DEFAULT_CPU_BRAIN = {
  gamesLearned: 0,
  pipWeight: 1.0,
  diversityWeight: 1.15,
  synergyWeight: 1.2,
  cityFocusWeight: 1.0,
  devFocusWeight: 1.0,
  roadFocusWeight: 1.0,
};

function loadCpuBrain() {
  try {
    const raw = localStorage.getItem(CPU_BRAIN_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CPU_BRAIN };
    return { ...DEFAULT_CPU_BRAIN, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_CPU_BRAIN };
  }
}

function recordCpuGameExperience(roomData, winnerIdx) {
  try {
    const brain = loadCpuBrain();
    const winner = roomData.players[winnerIdx];
    if (!winner) return;

    const myVertices = roomData.board.vertices.filter((v) => v.owner === winnerIdx);
    const cities = myVertices.filter((v) => v.building === 'city').length;
    const settlements = myVertices.filter((v) => v.building === 'settlement').length;
    const totalDev = (winner.devCards?.length || 0) + (winner.newDevCards?.length || 0) + (winner.knightsPlayed || 0);
    const roads = roomData.board.edges.filter((e) => e.owner === winnerIdx).length;

    const lr = 0.08;
    brain.gamesLearned += 1;
    if (cities >= 3) brain.cityFocusWeight = Math.min(1.8, brain.cityFocusWeight + lr);
    if (totalDev >= 3) brain.devFocusWeight = Math.min(1.8, brain.devFocusWeight + lr);
    if (roads >= 7 || roomData.longestRoadOwner === winnerIdx) {
      brain.roadFocusWeight = Math.min(1.8, brain.roadFocusWeight + lr);
    }
    if (settlements + cities >= 5) {
      brain.diversityWeight = Math.min(1.8, brain.diversityWeight + lr * 0.5);
    }
    localStorage.setItem(CPU_BRAIN_STORAGE_KEY, JSON.stringify(brain));
  } catch {
    // Ignore storage quota errors
  }
}

function getNumberPips(num) {
  if (!num) return 0;
  return 6 - Math.abs(7 - num);
}

function computeIslandScarcity(board) {
  const resPips = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
  board.hexes.forEach((h) => {
    const res = TERRAINS[h.terrain]?.res;
    if (res && h.number) {
      resPips[res] += getNumberPips(h.number);
    }
  });
  const avgPips = Object.values(resPips).reduce((a, b) => a + b, 0) / 5 || 10;
  const scarcity = {};
  RESOURCES.forEach((r) => {
    const ratio = avgPips / Math.max(3, resPips[r]);
    scarcity[r] = Math.max(0.75, Math.min(1.65, ratio));
  });
  return { resPips, scarcity };
}

function evaluateVertexStrategicValue(vertex, board, pIdx, existingVertices, scarcityMap, brain, role) {
  if (vertex.owner !== null) return -9999;
  const isBlocked = vertex.adjVertices.some((adjId) => {
    const adjV = board.vertices.find((v) => v.id === adjId);
    return adjV && adjV.owner !== null;
  });
  if (isBlocked) return -9999;

  const ownedResSet = new Set();
  const ownedNumSet = new Set();
  existingVertices.forEach((ev) => {
    ev.hexIds.forEach((hId) => {
      const h = board.hexes.find((x) => x.id === hId);
      if (h) {
        const r = TERRAINS[h.terrain]?.res;
        if (r) ownedResSet.add(r);
        if (h.number) ownedNumSet.add(h.number);
      }
    });
  });

  // Priority 1: Raw Total Probability Pips (最優先：盤上の確率ドットの合計値)
  let rawTotalPips = 0;
  // Priority 2: Island-wide Relative Resource Scarcity / Yield (第2優先：その島での資源の相対的な出やすさ・希少価値)
  let scarcityAdjustedScore = 0;
  const localRes = [];
  let newResBonus = 0;
  let newNumberBonus = 0;

  vertex.hexIds.forEach((hId) => {
    const h = board.hexes.find((x) => x.id === hId);
    if (!h) return;
    const res = TERRAINS[h.terrain]?.res;
    const pips = getNumberPips(h.number);
    if (res && pips > 0) {
      rawTotalPips += pips;
      const scarcityMult = scarcityMap[res] || 1.0;
      scarcityAdjustedScore += pips * scarcityMult;
      localRes.push(res);
      if (!ownedResSet.has(res)) {
        newResBonus += 1.4 * brain.diversityWeight;
        ownedResSet.add(res);
      }
    }
    if (h.number && !ownedNumSet.has(h.number)) {
      newNumberBonus += 0.45;
      ownedNumSet.add(h.number);
    }
  });

  const isCityDevRole = role === 'knight' || role === 'fortuneteller';
  const isRoadExpandRole = role === 'architect';
  const isAlchemistRole = role === 'alchemist';

  const existingNumCounts = {};
  existingVertices.forEach((ev) => {
    ev.hexIds.forEach((hId) => {
      const h = board.hexes.find((x) => x.id === hId);
      if (h && h.number) {
        existingNumCounts[h.number] = (existingNumCounts[h.number] || 0) + 1;
      }
    });
  });

  let roleTargetResPips = 0;
  let roleTargetResCount = 0;
  let alchemistOverlapBonus = 0;
  const localNumCounts = {};

  vertex.hexIds.forEach((hId) => {
    const h = board.hexes.find((x) => x.id === hId);
    if (!h) return;
    const res = TERRAINS[h.terrain]?.res;
    const pips = getNumberPips(h.number);
    if (!res || pips <= 0) return;

    if (isCityDevRole && (res === 'ore' || res === 'wheat' || res === 'sheep')) {
      roleTargetResPips += pips;
      roleTargetResCount += 1;
    } else if (isRoadExpandRole && (res === 'brick' || res === 'wood' || res === 'wheat' || res === 'sheep')) {
      roleTargetResPips += pips;
      roleTargetResCount += 1;
    }

    if (isAlchemistRole && h.number) {
      localNumCounts[h.number] = (localNumCounts[h.number] || 0) + 1;
      if ((existingNumCounts[h.number] || 0) > 0) {
        alchemistOverlapBonus += 13.5 * existingNumCounts[h.number];
      }
      if (localNumCounts[h.number] >= 2) {
        alchemistOverlapBonus += 13.5;
      }
    }
  });

  const priority1Score = isCityDevRole || isRoadExpandRole
    ? rawTotalPips * 7.5 * brain.pipWeight + roleTargetResPips * 5.5 + roleTargetResCount * 4.5
    : rawTotalPips * 11.5 * brain.pipWeight + alchemistOverlapBonus;
  const priority2Score = scarcityAdjustedScore * 3.2;

  const combinedRes = new Set([...ownedResSet, ...localRes]);
  let synergyScore = newResBonus + newNumberBonus;

  if (combinedRes.has('wood') && combinedRes.has('brick')) {
    synergyScore += (isRoadExpandRole ? 4.5 : 2.2) * brain.synergyWeight;
  }
  if (combinedRes.has('ore') && combinedRes.has('wheat') && combinedRes.has('sheep')) {
    synergyScore += (isCityDevRole ? 5.2 : 2.6) * brain.synergyWeight;
  }
  if (isRoadExpandRole && combinedRes.has('brick') && combinedRes.has('wood') && combinedRes.has('wheat') && combinedRes.has('sheep')) {
    synergyScore += 5.0 * brain.synergyWeight;
  }
  if (combinedRes.size >= 4) {
    synergyScore += 2.4 * brain.diversityWeight;
  }
  if (combinedRes.size === 5) {
    synergyScore += 1.5 * brain.diversityWeight;
  }

  let portBonus = 0;
  if (vertex.port) {
    if (vertex.port === '3:1') {
      portBonus += 1.2;
    } else if (combinedRes.has(vertex.port)) {
      portBonus += 2.2;
    } else {
      portBonus += 0.6;
    }
  }

  let roleBonus = 0;
  if (role === 'saboteur' && localRes.includes('ore')) roleBonus += 1.4;

  return priority1Score + priority2Score + synergyScore + portBonus + roleBonus;
}

// ==========================================
// Hexagonal Catan Board Generator (19 Hexes)
// ==========================================
const HEX_SIZE = 54;
const SQRT3 = Math.sqrt(3);

function generateBoard() {
  const axialCoords = [
    { q: 0, r: -2 }, { q: 1, r: -2 }, { q: 2, r: -2 },
    { q: -1, r: -1 }, { q: 0, r: -1 }, { q: 1, r: -1 }, { q: 2, r: -1 },
    { q: -2, r: 0 }, { q: -1, r: 0 }, { q: 0, r: 0 }, { q: 1, r: 0 }, { q: 2, r: 0 },
    { q: -2, r: 1 }, { q: -1, r: 1 }, { q: 0, r: 1 }, { q: 1, r: 1 },
    { q: -2, r: 2 }, { q: -1, r: 2 }, { q: 0, r: 2 },
  ];

  const terrainPool = [
    'forest', 'forest', 'forest', 'forest',
    'hills', 'hills', 'hills',
    'pasture', 'pasture', 'pasture', 'pasture',
    'fields', 'fields', 'fields', 'fields',
    'mountains', 'mountains', 'mountains',
    'desert',
  ].sort(() => Math.random() - 0.5);

  const numberPool = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];

  let robberHexId = 0;

  const hexes = axialCoords.map((coord, idx) => {
    const terrain = terrainPool[idx];
    const x = HEX_SIZE * (SQRT3 * coord.q + (SQRT3 / 2) * coord.r);
    const y = HEX_SIZE * ((3 / 2) * coord.r);
    if (terrain === 'desert') {
      robberHexId = idx;
    }
    return {
      id: idx,
      q: coord.q,
      r: coord.r,
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      terrain,
      number: null,
    };
  });

  const vertices = [];
  const edges = [];

  const getOrCreateVertex = (vx, vy, hexId) => {
    const existing = vertices.find((v) => Math.hypot(v.x - vx, v.y - vy) < 2.5);
    if (existing) {
      if (!existing.hexIds.includes(hexId)) existing.hexIds.push(hexId);
      return existing.id;
    }
    const id = vertices.length;
    vertices.push({
      id,
      x: Math.round(vx * 10) / 10,
      y: Math.round(vy * 10) / 10,
      hexIds: [hexId],
      adjVertices: [],
      adjEdges: [],
      owner: null,
      building: null,
      port: null,
    });
    return id;
  };

  const getOrCreateEdge = (v1, v2) => {
    const existing = edges.find(
      (e) => (e.v1 === v1 && e.v2 === v2) || (e.v1 === v2 && e.v2 === v1)
    );
    if (existing) return existing.id;
    const id = edges.length;
    const vert1 = vertices[v1];
    const vert2 = vertices[v2];
    edges.push({
      id,
      v1,
      v2,
      x1: vert1.x,
      y1: vert1.y,
      x2: vert2.x,
      y2: vert2.y,
      owner: null,
    });
    if (!vert1.adjVertices.includes(v2)) vert1.adjVertices.push(v2);
    if (!vert2.adjVertices.includes(v1)) vert2.adjVertices.push(v1);
    if (!vert1.adjEdges.includes(id)) vert1.adjEdges.push(id);
    if (!vert2.adjEdges.includes(id)) vert2.adjEdges.push(id);
    return id;
  };

  hexes.forEach((hex) => {
    const cornerIds = [];
    for (let i = 0; i < 6; i++) {
      const angleDeg = 60 * i - 30;
      const angleRad = (Math.PI / 180) * angleDeg;
      const vx = hex.x + HEX_SIZE * Math.cos(angleRad);
      const vy = hex.y + HEX_SIZE * Math.sin(angleRad);
      cornerIds.push(getOrCreateVertex(vx, vy, hex.id));
    }
    for (let i = 0; i < 6; i++) {
      const vA = cornerIds[i];
      const vB = cornerIds[(i + 1) % 6];
      getOrCreateEdge(vA, vB);
    }
  });

  // Assign numbers ensuring no vertex (up to 3 adjacent hexes) exceeds 13 total pips
  const nonDesertHexes = hexes.filter((h) => h.terrain !== 'desert');
  let bestAssignment = [...numberPool].sort(() => Math.random() - 0.5);
  let bestMaxPips = 999;

  for (let attempt = 0; attempt < 600; attempt++) {
    const candidate = [...numberPool].sort(() => Math.random() - 0.5);
    nonDesertHexes.forEach((h, i) => {
      h.number = candidate[i];
    });

    let maxVertexPips = 0;
    for (const v of vertices) {
      let sumPips = 0;
      for (const hId of v.hexIds) {
        sumPips += getNumberPips(hexes[hId].number);
      }
      if (sumPips > maxVertexPips) maxVertexPips = sumPips;
    }

    if (maxVertexPips < bestMaxPips) {
      bestMaxPips = maxVertexPips;
      bestAssignment = [...candidate];
    }
    if (maxVertexPips <= 13) {
      bestAssignment = [...candidate];
      break;
    }
  }

  nonDesertHexes.forEach((h, i) => {
    h.number = bestAssignment[i];
  });

  const coastalEdges = edges.filter((e) => {
    const v1Hexes = vertices[e.v1].hexIds;
    const v2Hexes = vertices[e.v2].hexIds;
    const shared = v1Hexes.filter((h) => v2Hexes.includes(h));
    return shared.length === 1;
  });

  coastalEdges.sort((a, b) => {
    const angA = Math.atan2((a.y1 + a.y2) / 2, (a.x1 + a.x2) / 2);
    const angB = Math.atan2((b.y1 + b.y2) / 2, (b.x1 + b.x2) / 2);
    return angA - angB;
  });

  const portTypes = ['3:1', 'wood', '3:1', 'brick', '3:1', 'sheep', '3:1', 'wheat', 'ore'];
  const ports = [];
  const step = Math.floor(coastalEdges.length / 9);
  for (let i = 0; i < 9; i++) {
    const edge = coastalEdges[(i * step) % coastalEdges.length];
    if (edge) {
      const pType = portTypes[i];
      vertices[edge.v1].port = pType;
      vertices[edge.v2].port = pType;
      const mx = (edge.x1 + edge.x2) / 2;
      const my = (edge.y1 + edge.y2) / 2;
      const dist = Math.hypot(mx, my) || 1;
      ports.push({
        id: i,
        type: pType,
        x: Math.round((mx + (mx / dist) * 24) * 10) / 10,
        y: Math.round((my + (my / dist) * 24) * 10) / 10,
        ex1: edge.x1,
        ey1: edge.y1,
        ex2: edge.x2,
        ey2: edge.y2,
      });
    }
  }

  return { hexes, vertices, edges, ports, robberHexId };
}

// ==========================================
// Longest Road & Victory Point Calculators
// ==========================================
function calculateLongestRoadForPlayer(playerIdx, board) {
  const playerEdges = board.edges.filter((e) => e.owner === playerIdx);
  if (playerEdges.length === 0) return 0;

  let maxLen = 0;

  const dfs = (currentVertexId, visitedEdgeIds) => {
    if (visitedEdgeIds.size > maxLen) {
      maxLen = visitedEdgeIds.size;
    }
    const vertex = board.vertices[currentVertexId];
    if (vertex.owner !== null && vertex.owner !== playerIdx && visitedEdgeIds.size > 0) {
      return;
    }
    for (const edgeId of vertex.adjEdges) {
      if (visitedEdgeIds.has(edgeId)) continue;
      const edge = board.edges[edgeId];
      if (edge.owner !== playerIdx) continue;
      const nextVertex = edge.v1 === currentVertexId ? edge.v2 : edge.v1;
      visitedEdgeIds.add(edgeId);
      dfs(nextVertex, visitedEdgeIds);
      visitedEdgeIds.delete(edgeId);
    }
  };

  for (const edge of playerEdges) {
    const visited1 = new Set([edge.id]);
    dfs(edge.v2, visited1);
    const visited2 = new Set([edge.id]);
    dfs(edge.v1, visited2);
  }

  return maxLen;
}

function calculatePlayerVP(playerIdx, roomState, includeHiddenVP = true) {
  const player = roomState.players[playerIdx];
  if (!player) return 0;

  const isNormal = roomState.gameMode === 'normal';
  let vp = 0;
  roomState.board.vertices.forEach((v) => {
    if (v.owner === playerIdx) {
      vp += v.building === 'city' ? 2 : 1;
    }
  });

  if (roomState.longestRoadOwner === playerIdx) {
    vp += 2;
  }

  if (roomState.largestArmyOwner === playerIdx) {
    vp += 2;
  }

  if (includeHiddenVP) {
    const vpCardsCount = (player.devCards || []).filter((c) => c === 'vp').length;
    if (isNormal || player.role !== 'fortuneteller') {
      vp += vpCardsCount;
    }
  }

  if (!isNormal) {
    if (player.role === 'knight') {
      const laOwner = roomState.largestArmyOwner;
      if (laOwner !== null && laOwner !== playerIdx) {
        const ownerRole = roomState.players[laOwner]?.role;
        if (ownerRole !== 'purist') {
          vp -= 1;
        }
      }
    }

    if (player.role === 'architect') {
      const lrOwner = roomState.longestRoadOwner;
      if (lrOwner !== null && lrOwner !== playerIdx) {
        const ownerRole = roomState.players[lrOwner]?.role;
        if (ownerRole !== 'purist') {
          vp -= 1;
        }
      }
    }
  }

  return Math.max(0, vp);
}

function calculateBankSupply(players) {
  const supply = { wood: 19, brick: 19, sheep: 19, wheat: 19, ore: 19 };
  (players || []).forEach((p) => {
    RESOURCES.forEach((r) => {
      supply[r] = Math.max(0, supply[r] - (p.resources?.[r] || 0));
    });
  });
  return supply;
}

function createInitialDevDeck() {
  const deck = [
    ...Array(14).fill('knight'),
    ...Array(5).fill('vp'),
    ...Array(2).fill('road_building'),
    ...Array(2).fill('year_of_plenty'),
    ...Array(2).fill('monopoly'),
  ];
  return deck.sort(() => Math.random() - 0.5);
}

// ==========================================
// Main Component
// ==========================================
export default function App() {
  const [user, setUser] = useState(null);
  const [playerName, setPlayerName] = useState(() => localStorage.getItem('uracatan_name') || '');
  const [roomInput, setRoomInput] = useState('');
  const [roomId, setRoomId] = useState('');
  const [roomData, setRoomData] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // Local UI states
  const [selectedRoleModal, setSelectedRoleModal] = useState(false);
  const [rulesModal, setRulesModal] = useState(false);
  const [buildMode, setBuildMode] = useState(null);
  const [previewTarget, setPreviewTarget] = useState(null);
  const [showBuildDrawer, setShowBuildDrawer] = useState(false);
  const [showTradeModal, setShowTradeModal] = useState(false);
  const [showDevModal, setShowDevModal] = useState(false);
  const [showPlayerScoreModal, setShowPlayerScoreModal] = useState(null);
  const [showSpyModal, setShowSpyModal] = useState(null);
  const [showDevSummaryModal, setShowDevSummaryModal] = useState(false);
  const [showLogsModal, setShowLogsModal] = useState(false);
  const [selectedPortInfo, setSelectedPortInfo] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem('uracatan_sound') !== 'off');

  // Board Zoom & Pan State (Mouse Wheel & Drag)
  const [boardZoom, setBoardZoom] = useState(1);
  const [boardPan, setBoardPan] = useState({ x: 0, y: 0 });
  const isPanningRef = useRef(false);
  const didPanDragRef = useRef(false);
  const panStartRef = useRef({ x: 0, y: 0 });

  // Trade Form State
  const [tradeTab, setTradeTab] = useState('bank');
  const [giveRes, setGiveRes] = useState('wood');
  const [wantRes, setWantRes] = useState('brick');
  const [p2pGive, setP2pGive] = useState({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
  const [p2pWant, setP2pWant] = useState({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
  const [p2pTargetIdx, setP2pTargetIdx] = useState(null);

  // Special Action Modals State
  const [discardSelection, setDiscardSelection] = useState({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
  const [plentyPick, setPlentyPick] = useState(['wood', 'brick']);
  const [monopolyPick, setMonopolyPick] = useState('wheat');
  const [alchemistRoll, setAlchemistRoll] = useState(6);
  const [diceToast, setDiceToast] = useState(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const [botStatusText, setBotStatusText] = useState('');
  const [botElapsedSec, setBotElapsedSec] = useState(0);
  const [puristFirstPickSelection, setPuristFirstPickSelection] = useState('wheat');
  const [ftVpPickSelection, setFtVpPickSelection] = useState(['ore', 'wheat']);
  const lastDiceRollIdRef = useRef(null);
  const lastPlayedSecondRef = useRef(null);
  const lastTurnKeyRef = useRef(null);
  const recordedWinRoomRef = useRef(null);
  const lastDiscardActiveRef = useRef(false);

  // Auth init
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (e) {
        console.error('Auth error:', e);
        setErrorMsg(`認証エラー: ${e?.code || e?.message || 'Firebase匿名ログインに失敗しました'}`);
      }
    };
    initAuth();
    const unsub = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsub();
  }, []);

  // Firestore Room Listener
  useEffect(() => {
    if (!user || !roomId) return;
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    const unsub = onSnapshot(
      roomRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setRoomData(data);
          if (data.lastDiceRoll && data.lastDiceRoll.id !== lastDiceRollIdRef.current) {
            lastDiceRollIdRef.current = data.lastDiceRoll.id;
            setDiceToast(data.lastDiceRoll);
            setTimeout(() => setDiceToast(null), 3200);
            if (data.lastDiceRoll.sum === 7 && localStorage.getItem('uracatan_sound') !== 'off') {
              playWebAudioTone('burst');
            }
          }
          if (data.status === 'finished' && data.winnerIdx !== null && recordedWinRoomRef.current !== `${roomId}_${data.winnerIdx}`) {
            recordedWinRoomRef.current = `${roomId}_${data.winnerIdx}`;
            recordCpuGameExperience(data, data.winnerIdx);
          }
        } else {
          setErrorMsg('ルームが見つかりません。');
          setRoomData(null);
        }
      },
      (err) => {
        console.error('Snapshot error:', err);
        setErrorMsg('通信エラーが発生しました。');
      }
    );
    return () => unsub();
  }, [user, roomId]);

  const myPlayerIdx = roomData?.players?.findIndex((p) => p.uid === user?.uid) ?? -1;
  const me = myPlayerIdx >= 0 ? roomData.players[myPlayerIdx] : null;
  const isNormalMode = roomData?.gameMode === 'normal';
  const myRoleObj = !isNormalMode && me?.role ? ROLES[me.role] : null;
  const isMyTurn = roomData?.currentTurn === myPlayerIdx && roomData?.status === 'playing';
  const activePlayer = roomData?.players?.[roomData?.currentTurn];
  const isHost = roomData?.hostUid === user?.uid;

  useEffect(() => {
    setPreviewTarget(null);
    setBuildMode(null);
  }, [roomData?.phase, roomData?.currentTurn]);

  useEffect(() => {
    if (showTradeModal) {
      setP2pGive({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
      setP2pWant({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
      setP2pTargetIdx(null);
      setGiveRes('wood');
      setWantRes('brick');
    }
  }, [showTradeModal, tradeTab, p2pTargetIdx]);

  useEffect(() => {
    if (!roomData || roomData.status !== 'playing' || myPlayerIdx < 0) return;
    const turnKey = `${roomData.currentTurn}_${roomData.phase}`;
    if (lastTurnKeyRef.current !== turnKey) {
      lastTurnKeyRef.current = turnKey;
      if (roomData.currentTurn === myPlayerIdx && roomData.phase === 'roll' && soundEnabled) {
        playWebAudioTone('turn');
      }
    }
  }, [roomData?.currentTurn, roomData?.phase, roomData?.status, myPlayerIdx, soundEnabled]);

  useEffect(() => {
    const isDiscardNow =
      roomData?.phase === 'discard' &&
      myPlayerIdx >= 0 &&
      (roomData?.pendingDiscards || []).includes(myPlayerIdx);

    if (isDiscardNow && !lastDiscardActiveRef.current) {
      setDiscardSelection({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
    }
    lastDiscardActiveRef.current = isDiscardNow;
  }, [roomData?.phase, roomData?.pendingDiscards, myPlayerIdx]);

  // Turn Countdown & Auto-Timeout Watchdog
  useEffect(() => {
    if (!roomData || roomData.status !== 'playing' || !roomData.turnDeadline) return;
    const interval = setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      const remaining = Math.ceil((roomData.turnDeadline - now) / 1000);

      const isMyActionNow =
        (roomData.phase === 'discard' && (roomData.pendingDiscards || []).includes(myPlayerIdx)) ||
        (roomData.phase !== 'discard' && roomData.currentTurn === myPlayerIdx);

      if (isMyActionNow && remaining > 0 && remaining <= 10 && lastPlayedSecondRef.current !== remaining) {
        lastPlayedSecondRef.current = remaining;
        if (soundEnabled) {
          playWebAudioTone(remaining <= 3 ? 'urgent' : 'tick');
        }
      }

      if (now >= roomData.turnDeadline) {
        if (lastPlayedSecondRef.current !== 0) {
          lastPlayedSecondRef.current = 0;
          if (isMyActionNow && soundEnabled) {
            playWebAudioTone('timeout');
          }
        }
        const activeP = roomData.players[roomData.currentTurn];
        const canTriggerTimeout =
          roomData.phase === 'discard'
            ? (roomData.pendingDiscards || []).includes(myPlayerIdx) || (isHost && activeP?.isBot)
            : activeP?.uid === user?.uid || (isHost && activeP?.isBot);
        if (canTriggerTimeout) {
          handleTurnTimeout();
        }
      }
    }, 300);
    return () => clearInterval(interval);
  }, [roomData, user, isHost, myPlayerIdx, soundEnabled]);

  // Bot (CPU) AI Execution Loop (Host-driven)
  useEffect(() => {
    if (!roomData || !user || roomData.hostUid !== user.uid) return;
    if (roomData.status !== 'playing' && roomData.status !== 'drafting') return;

    if (roomData.status === 'drafting') {
      const roundPicks = roomData.draftRoundPicks || {};
      const availableRoles = roomData.draftPool || [];
      const undecidedBots = roomData.players
        .map((p, idx) => ({ p, idx }))
        .filter(({ p, idx }) => p.isBot && !p.role && !roundPicks[idx] && availableRoles.length > 0);
      if (undecidedBots.length > 0) {
        const timer = setTimeout(() => {
          executeBotDraftPicks(undecidedBots, availableRoles);
        }, 550);
        return () => clearTimeout(timer);
      }
      return;
    }

    if (roomData.pendingTrade && roomData.players[roomData.pendingTrade.toIdx]?.isBot) {
      const timer = setTimeout(() => {
        evaluateBotTradeOffer();
      }, 650);
      return () => clearTimeout(timer);
    }

    if (roomData.phase === 'discard') {
      const botToDiscard = (roomData.pendingDiscards || []).find((idx) => roomData.players[idx]?.isBot);
      if (botToDiscard !== undefined) {
        setBotStatusText(`${roomData.players[botToDiscard].name} が手札破棄を選択中…`);
        const timer = setTimeout(() => {
          executeBotStep();
        }, 550);
        return () => clearTimeout(timer);
      }
      return;
    }

    const activeP = roomData.players[roomData.currentTurn];
    if (!activeP?.isBot) {
      setBotStatusText('');
      setBotElapsedSec(0);
      return;
    }

    const phaseLabelMap = {
      setup_settlement: '初期開拓地の好立地を探索中…',
      purist_first_res: '貴族の初回ボーナス資源を選択中…',
      setup_road: '初期街道のルートを選定中…',
      roll: 'サイコロ判定・錬金術判断中…',
      discard: 'バースト手札の整理中…',
      robber_move: '盗賊の配置先を計算中…',
      robber_steal: '奪取ターゲットを選定中…',
      knight_roll: '騎士の2d6能力判定を実行中…',
      free_roads: 'ボーナス街道の最適ルートを計算中…',
      ft_vp_reward: '占い師の勝利点変換資源を選択中…',
      main: '定石AIが建設・都市化・港貿易を思考中…',
    };
    setBotStatusText(`${activeP.name}：${phaseLabelMap[roomData.phase] || '思考中…'}`);
    setBotElapsedSec(0);

    const secTimer = setInterval(() => {
      setBotElapsedSec((prev) => prev + 1);
    }, 1000);

    const timer = setTimeout(() => {
      executeBotStep();
    }, 650);

    return () => {
      clearTimeout(timer);
      clearInterval(secTimer);
    };
  }, [
    roomData?.status,
    roomData?.phase,
    roomData?.currentTurn,
    roomData?.freeRoadsRemaining,
    roomData?.pendingTrade,
    roomData?.pendingDiscards,
    roomData?.draftRound,
    roomData?.draftRoundPicks,
    roomData?.players,
    user?.uid,
  ]);

  // ==========================================
  // Lobby & Setup Actions
  // ==========================================
  const ensureSignedInUser = async () => {
    if (user) return user;
    if (auth.currentUser) {
      setUser(auth.currentUser);
      return auth.currentUser;
    }
    const cred = await signInAnonymously(auth);
    setUser(cred.user);
    return cred.user;
  };

  const handleCreateRoom = async () => {
    if (!playerName.trim()) {
      setErrorMsg('プレイヤー名を入力してください。');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    localStorage.setItem('uracatan_name', playerName.trim());

    let currentUser = user;
    try {
      currentUser = await ensureSignedInUser();
    } catch (authErr) {
      console.error(authErr);
      setErrorMsg(`ログイン失敗（${authErr?.code || authErr?.message}）：Firebaseの匿名認証設定を確認してください。`);
      setLoading(false);
      return;
    }

    const code = Math.random().toString(36).substring(2, 7).toUpperCase();
    const initialRoom = {
      roomId: code,
      hostUid: currentUser.uid,
      status: 'lobby',
      gameMode: 'hidden',
      roleMode: 'random',
      turnTimeLimit: 60,
      players: [
        {
          uid: currentUser.uid,
          name: playerName.trim(),
          colorIdx: 0,
          role: null,
          draftOptions: [],
          draftPick: null,
          resources: { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 },
          devCards: [],
          newDevCards: [],
          knightsPlayed: 0,
          normalRoadsBuilt: 0,
          alchemistUsesLeft: 2,
          alchemistActiveRoll: null,
        },
      ],
      selectedRolesPool: [],
      draftPool: [],
      draftRound: 1,
      draftRoundPicks: {},
      board: null,
      devDeck: [],
      currentTurn: 0,
      setupOrder: [],
      setupStep: 0,
      lastSetupVertexId: null,
      phase: 'lobby',
      turnDeadline: null,
      longestRoadOwner: null,
      longestRoadLength: 4,
      largestArmyOwner: null,
      largestArmyCount: 2,
      playedDevThisTurn: false,
      freeRoadsRemaining: 0,
      robberFromKnight: false,
      robberReturnPhase: 'main',
      pendingDiscards: [],
      pendingTrade: null,
      diceStats: { 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0 },
      lastDiceRoll: null,
      winnerIdx: null,
      logs: [`ルーム「${code}」を作成しました。3〜4人揃うと開始できます。`],
      createdAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', code), initialRoom);
      setRoomId(code);
    } catch (e) {
      console.error(e);
      setErrorMsg(`ルーム作成失敗（${e?.code || e?.message || '通信エラー'}）`);
    } finally {
      setLoading(false);
    }
  };

  const handleJoinRoom = async () => {
    if (!playerName.trim()) {
      setErrorMsg('プレイヤー名を入力してください。');
      return;
    }
    const code = roomInput.trim().toUpperCase();
    if (!code) {
      setErrorMsg('ルームID（合言葉）を入力してください。');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    localStorage.setItem('uracatan_name', playerName.trim());

    let currentUser = user;
    try {
      currentUser = await ensureSignedInUser();
    } catch (authErr) {
      console.error(authErr);
      setErrorMsg(`ログイン失敗（${authErr?.code || authErr?.message}）`);
      setLoading(false);
      return;
    }

    try {
      const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', code);
      const snap = await getDoc(roomRef);
      if (!snap.exists()) {
        setErrorMsg('指定されたルームが見つかりません。');
        setLoading(false);
        return;
      }
      const data = snap.data();
      const existingIdx = data.players.findIndex((p) => p.uid === currentUser.uid);
      if (existingIdx >= 0) {
        setRoomId(code);
        setLoading(false);
        return;
      }
      if (data.status !== 'lobby') {
        setErrorMsg('このルームはすでにゲームが開始されています。');
        setLoading(false);
        return;
      }
      if (data.players.length >= 4) {
        setErrorMsg('このルームはすでに満員（4人）です。');
        setLoading(false);
        return;
      }

      const newPlayer = {
        uid: currentUser.uid,
        name: playerName.trim(),
        colorIdx: data.players.length,
        role: null,
        draftOptions: [],
        draftPick: null,
        resources: { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 },
        devCards: [],
        newDevCards: [],
        knightsPlayed: 0,
        normalRoadsBuilt: 0,
        alchemistUsesLeft: 2,
        alchemistActiveRoll: null,
      };

      await updateDoc(roomRef, {
        players: [...data.players, newPlayer],
        logs: [...data.logs, `${newPlayer.name} が入室しました（現在 ${data.players.length + 1}/4人）。`],
      });
      setRoomId(code);
    } catch (e) {
      console.error(e);
      setErrorMsg('入室処理に失敗しました。');
    } finally {
      setLoading(false);
    }
  };

  const handleAddBot = async () => {
    if (!isHost || !roomData || roomData.players.length >= 4) return;
    const botNames = ['開拓者ボットα', '戦略家ボットβ', '商人ボットγ', '探検家ボットδ'];
    const usedNames = new Set(roomData.players.map((p) => p.name));
    const availableName = botNames.find((n) => !usedNames.has(n)) || `CPU ${roomData.players.length + 1}`;
    const newBot = {
      uid: `bot_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: availableName,
      isBot: true,
      colorIdx: roomData.players.length,
      role: null,
      draftOptions: [],
      draftPick: null,
      resources: { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 },
      devCards: [],
      newDevCards: [],
      knightsPlayed: 0,
      normalRoadsBuilt: 0,
      alchemistUsesLeft: 2,
      alchemistActiveRoll: null,
    };
    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: [...roomData.players, newBot],
      logs: [...roomData.logs, `🤖 ${newBot.name} が参加しました（現在 ${roomData.players.length + 1}/4人）。`],
    });
  };

  const handleRemoveBot = async (botUid) => {
    if (!isHost || !roomData) return;
    const filtered = roomData.players
      .filter((p) => p.uid !== botUid)
      .map((p, idx) => ({ ...p, colorIdx: idx }));
    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: filtered,
      logs: [...roomData.logs, `🤖 CPUプレイヤーを1人退出させました（現在 ${filtered.length}/4人）。`],
    });
  };

  const handleStartMatch = async () => {
    const pCount = roomData?.players?.length || 0;
    if (!isHost || (pCount !== 3 && pCount !== 4)) return;
    const board = generateBoard();
    const devDeck = createInitialDevDeck();
    const gameMode = roomData.gameMode || 'hidden';

    if (gameMode === 'normal') {
      const updatedPlayers = roomData.players.map((p, idx) => ({
        ...p,
        colorIdx: idx,
        role: null,
        draftOptions: [],
        draftPick: null,
        resources: { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 },
        devCards: [],
        newDevCards: [],
        knightsPlayed: 0,
        normalRoadsBuilt: 0,
        alchemistUsesLeft: 2,
        alchemistActiveRoll: null,
      }));
      const setupOrder = pCount === 3 ? [0, 1, 2, 2, 1, 0] : [0, 1, 2, 3, 3, 2, 1, 0];
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        status: 'playing',
        selectedRolesPool: [],
        draftPool: [],
        draftRound: 1,
        draftRoundPicks: {},
        players: updatedPlayers,
        board,
        devDeck,
        setupOrder,
        setupStep: 0,
        currentTurn: 0,
        phase: 'setup_settlement',
        turnDeadline: Date.now() + (roomData.turnTimeLimit || 60) * 1000,
        diceStats: { 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0 },
        logs: [
          ...roomData.logs,
          `🏝️ 通常カタンモード（${pCount}人対戦・役職なし）でゲーム開始！初期配置フェイズに入ります。`,
        ],
      });
      return;
    }

    const shuffledRoles = [...ALL_ROLE_KEYS].sort(() => Math.random() - 0.5);
    const selectedPool = shuffledRoles.slice(0, pCount);

    if (roomData.roleMode === 'random') {
      const updatedPlayers = roomData.players.map((p, idx) => ({
        ...p,
        colorIdx: idx,
        role: selectedPool[idx],
        draftOptions: [],
        draftPick: selectedPool[idx],
        resources: { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 },
        devCards: [],
        newDevCards: [],
        knightsPlayed: 0,
        normalRoadsBuilt: 0,
        alchemistUsesLeft: 2,
        alchemistActiveRoll: null,
      }));
      const setupOrder = pCount === 3 ? [0, 1, 2, 2, 1, 0] : [0, 1, 2, 3, 3, 2, 1, 0];
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        status: 'playing',
        selectedRolesPool: selectedPool,
        players: updatedPlayers,
        board,
        devDeck,
        setupOrder,
        setupStep: 0,
        currentTurn: 0,
        phase: 'setup_settlement',
        turnDeadline: Date.now() + (roomData.turnTimeLimit || 60) * 1000,
        diceStats: { 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0 },
        logs: [
          ...roomData.logs,
          `🎲 ゲーム開始！（${pCount}人対戦・役職ランダム配布）初期配置フェイズに入ります。`,
        ],
      });
    } else {
      const updatedPlayers = roomData.players.map((p, idx) => ({
        ...p,
        colorIdx: idx,
        role: null,
        draftOptions: [],
        draftPick: null,
        resources: { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 },
        devCards: [],
        newDevCards: [],
        knightsPlayed: 0,
        normalRoadsBuilt: 0,
        alchemistUsesLeft: 2,
        alchemistActiveRoll: null,
      }));
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        status: 'drafting',
        selectedRolesPool: [...ALL_ROLE_KEYS],
        draftPool: [...ALL_ROLE_KEYS],
        draftRound: 1,
        draftRoundPicks: {},
        players: updatedPlayers,
        board,
        devDeck,
        diceStats: { 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0 },
        logs: [
          ...roomData.logs,
          `🃏 全6役職・一斉投票ドラフト（第1ラウンド）開始！全員が希望する役職を1つ選んでください。`,
        ],
      });
    }
  };

  const evaluateDraftRoundAndAdvance = async (currentRoom, updatedPicksMap) => {
    const undecidedIndices = currentRoom.players
      .map((p, idx) => (!p.role ? idx : -1))
      .filter((idx) => idx !== -1);

    const allVoted = undecidedIndices.every((idx) => Boolean(updatedPicksMap[idx]));
    if (!allVoted) {
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        draftRoundPicks: updatedPicksMap,
      });
      return;
    }

    const voteBuckets = {};
    undecidedIndices.forEach((idx) => {
      const chosenRole = updatedPicksMap[idx];
      if (!voteBuckets[chosenRole]) voteBuckets[chosenRole] = [];
      voteBuckets[chosenRole].push(idx);
    });

    const newlyAssigned = {};
    const conflictedRoleKeys = [];
    const roundLogs = [];

    Object.entries(voteBuckets).forEach(([roleKey, voters]) => {
      if (voters.length === 1) {
        newlyAssigned[voters[0]] = roleKey;
      } else {
        conflictedRoleKeys.push(roleKey);
        const names = voters.map((vIdx) => currentRoom.players[vIdx].name).join(' と ');
        roundLogs.push(`⚡ 第${currentRoom.draftRound || 1}ラウンド：${names} の希望役職が重複しました！（再抽選対象）`);
      }
    });

    const updatedPlayers = currentRoom.players.map((p, idx) => {
      if (newlyAssigned[idx]) {
        return { ...p, role: newlyAssigned[idx], draftPick: newlyAssigned[idx] };
      }
      return p;
    });

    const remainingUndecided = updatedPlayers.filter((p) => !p.role);
    const takenRolesSet = new Set(updatedPlayers.map((p) => p.role).filter(Boolean));
    const nextDraftPool = (currentRoom.draftPool || ALL_ROLE_KEYS).filter((rKey) => !takenRolesSet.has(rKey));

    if (remainingUndecided.length === 0) {
      const pCount = updatedPlayers.length;
      const setupOrder = pCount === 3 ? [0, 1, 2, 2, 1, 0] : [0, 1, 2, 3, 3, 2, 1, 0];
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        status: 'playing',
        players: updatedPlayers,
        draftPool: nextDraftPool,
        draftRoundPicks: {},
        setupOrder,
        setupStep: 0,
        currentTurn: 0,
        phase: 'setup_settlement',
        turnDeadline: Date.now() + (currentRoom.turnTimeLimit || 60) * 1000,
        logs: [
          ...currentRoom.logs,
          ...roundLogs,
          '✨ 全員の秘密役職が決定しました！初期配置フェイズに入ります。',
        ],
      });
    } else {
      const nextRound = (currentRoom.draftRound || 1) + 1;
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        players: updatedPlayers,
        draftPool: nextDraftPool,
        draftRound: nextRound,
        draftRoundPicks: {},
        logs: [
          ...currentRoom.logs,
          ...roundLogs,
          `🔄 第${nextRound}ラウンドへ移行！未決定の ${remainingUndecided.length}名 は残りの役職（${nextDraftPool.length}種）から再度選んでください。`,
        ],
      });
    }
  };

  const handleConfirmDraftPick = async (roleKey) => {
    if (!roomData || myPlayerIdx < 0 || me?.role) return;
    const nextPicks = { ...(roomData.draftRoundPicks || {}), [myPlayerIdx]: roleKey };
    await evaluateDraftRoundAndAdvance(roomData, nextPicks);
  };

  const executeBotDraftPicks = async (undecidedBots, availableRoles) => {
    if (!roomData || roomData.status !== 'drafting') return;
    const brain = loadCpuBrain();
    const { scarcity } = computeIslandScarcity(roomData.board);
    const nextPicks = { ...(roomData.draftRoundPicks || {}) };

    undecidedBots.forEach(({ idx }) => {
      const ranked = [...availableRoles].sort((a, b) => {
        let sA = Math.random() * 1.4;
        let sB = Math.random() * 1.4;
        if (a === 'architect') sA += brain.roadFocusWeight * 0.7;
        if (b === 'architect') sB += brain.roadFocusWeight * 0.7;
        if (a === 'saboteur') sA += (scarcity.ore > 1.2 ? -0.5 : 0.7) * brain.cityFocusWeight;
        if (b === 'saboteur') sB += (scarcity.ore > 1.2 ? -0.5 : 0.7) * brain.cityFocusWeight;
        if (a === 'knight') sA += brain.devFocusWeight * 0.7;
        if (b === 'knight') sB += brain.devFocusWeight * 0.7;
        if (a === 'fortuneteller') sA += brain.devFocusWeight * 0.75;
        if (b === 'fortuneteller') sB += brain.devFocusWeight * 0.75;
        if (a === 'alchemist') sA += 0.65;
        if (b === 'alchemist') sB += 0.65;
        if (a === 'purist') sA += 0.6;
        if (b === 'purist') sB += 0.6;
        return sB - sA;
      });
      nextPicks[idx] = ranked[0];
    });

    await evaluateDraftRoundAndAdvance(roomData, nextPicks);
  };

  // ==========================================
  // Turn Timer & Auto-Timeout Handler
  // ==========================================
  const getNextDeadline = () => Date.now() + (roomData?.turnTimeLimit || 60) * 1000;

  const handleTurnTimeout = async () => {
    if (!roomData || roomData.status !== 'playing') return;
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    const latestSnap = await getDoc(roomRef);
    const currentRoom = latestSnap.exists() ? latestSnap.data() : roomData;

    const pIdx = currentRoom.currentTurn;
    const activeP = currentRoom.players[pIdx];
    const phase = currentRoom.phase;

    if (phase === 'setup_settlement') {
      const validV = currentRoom.board.vertices.find(
        (v) =>
          v.owner === null &&
          !v.adjVertices.some((adjId) => currentRoom.board.vertices[adjId].owner !== null)
      );
      if (validV) await executeBuildSettlement(validV.id, true, pIdx);
    } else if (phase === 'purist_first_res') {
      await executePuristFirstResource('wheat', pIdx);
    } else if (phase === 'setup_road') {
      const lastV = currentRoom.board.vertices[currentRoom.lastSetupVertexId];
      const validE = currentRoom.board.edges.find(
        (e) => e.owner === null && lastV?.adjEdges.includes(e.id)
      );
      if (validE) await executeBuildRoad(validE.id, true, false, pIdx);
    } else if (phase === 'roll') {
      await handleRollDice(null, pIdx);
    } else if (phase === 'discard') {
      const updatedPlayers = [...currentRoom.players];
      const newLogs = [...currentRoom.logs];
      (currentRoom.pendingDiscards || []).forEach((targetIdx) => {
        const targetP = updatedPlayers[targetIdx];
        const total = RESOURCES.reduce((sum, r) => sum + (targetP.resources[r] || 0), 0);
        const needDiscard =
          !isNormalMode && targetP.role === 'alchemist' && total < 8 ? 1 : Math.floor(total / 2);
        let left = needDiscard;
        const newRes = { ...targetP.resources };
        for (const r of RESOURCES) {
          while (newRes[r] > 0 && left > 0) {
            newRes[r]--;
            left--;
          }
        }
        updatedPlayers[targetIdx] = { ...targetP, resources: newRes };
        newLogs.push(`⏰ 時間切れにより ${targetP.name} の手札から ${needDiscard}枚 が自動破棄されました。`);
      });
      await updateDoc(roomRef, {
        players: updatedPlayers,
        pendingDiscards: [],
        phase: 'robber_move',
        turnDeadline: Date.now() + (currentRoom.turnTimeLimit || 60) * 1000,
        logs: newLogs,
      });
    } else if (phase === 'robber_move') {
      const nextHex = currentRoom.board.hexes.find((h) => h.id !== currentRoom.board.robberHexId);
      if (nextHex) await executeMoveRobber(nextHex.id, pIdx);
    } else if (phase === 'robber_steal') {
      await updateDoc(roomRef, {
        phase: currentRoom.robberReturnPhase || 'main',
        robberReturnPhase: 'main',
        turnDeadline: Date.now() + (currentRoom.turnTimeLimit || 60) * 1000,
        logs: [...currentRoom.logs, `⏰ 時間切れにより ${activeP.name} の強奪フェイズがスキップされました。`],
      });
    } else if (phase === 'knight_roll') {
      await handleKnightBonusRoll(pIdx);
    } else if (phase === 'free_roads') {
      await updateDoc(roomRef, {
        freeRoadsRemaining: 0,
        phase: 'main',
        turnDeadline: Date.now() + (currentRoom.turnTimeLimit || 60) * 1000,
        logs: [...currentRoom.logs, `⏰ 時間切れにより ${activeP.name} の無料街道建設が終了しました。`],
      });
    } else if (phase === 'ft_vp_reward') {
      await executeFortuneTellerVpReward(['ore', 'wheat'], pIdx);
    } else if (phase === 'main') {
      await handleEndTurn(true, true);
    }
  };

  // ==========================================
  // Building & Validation Logic
  // ==========================================
  const bankSupply = roomData ? calculateBankSupply(roomData.players) : { wood: 19, brick: 19, sheep: 19, wheat: 19, ore: 19 };

  const canBuildSettlementAt = (vertex, pIdx, isSetup) => {
    if (!roomData || vertex.owner !== null) return false;
    const mySettlementCount = roomData.board.vertices.filter(
      (v) => v.owner === pIdx && v.building === 'settlement'
    ).length;
    if (mySettlementCount >= MAX_SETTLEMENTS_PER_PLAYER) return false;

    const tooClose = vertex.adjVertices.some((adjId) => {
      const adjV = roomData.board.vertices[adjId];
      return adjV && adjV.owner !== null;
    });
    if (tooClose) return false;

    if (isSetup) return true;

    return vertex.adjEdges.some((eId) => roomData.board.edges[eId].owner === pIdx);
  };

  const canUpgradeCityAt = (vertex, pIdx) => {
    if (!roomData) return false;
    const myCityCount = roomData.board.vertices.filter(
      (v) => v.owner === pIdx && v.building === 'city'
    ).length;
    if (myCityCount >= MAX_CITIES_PER_PLAYER) return false;
    return vertex.owner === pIdx && vertex.building === 'settlement';
  };

  const canBuildRoadAt = (edge, pIdx, setupVertexId = null) => {
    if (!roomData || edge.owner !== null) return false;
    if (setupVertexId !== null) {
      return edge.v1 === setupVertexId || edge.v2 === setupVertexId;
    }
    const endpoints = [edge.v1, edge.v2];
    return endpoints.some((vId) => {
      const v = roomData.board.vertices[vId];
      if (v.owner === pIdx) return true;
      if (v.owner !== null && v.owner !== pIdx) return false;
      return v.adjEdges.some((adjEId) => roomData.board.edges[adjEId].owner === pIdx);
    });
  };

  const updateTitlesAndCheckWin = (players, board, currentLrOwner, currentLrLen, currentLaOwner, currentLaCount, gameMode = 'hidden') => {
    let lrOwner = currentLrOwner;
    let lrLen = currentLrLen;
    players.forEach((_, idx) => {
      const len = calculateLongestRoadForPlayer(idx, board);
      if (len >= 5 && len > lrLen) {
        lrOwner = idx;
        lrLen = len;
      }
    });

    let laOwner = currentLaOwner;
    let laCount = currentLaCount;
    players.forEach((p, idx) => {
      const kCount = p.knightsPlayed || 0;
      if (kCount >= 3 && kCount > laCount) {
        laOwner = idx;
        laCount = kCount;
      }
    });

    const tempState = {
      players,
      board,
      gameMode,
      longestRoadOwner: lrOwner,
      largestArmyOwner: laOwner,
    };

    let winnerIdx = null;
    players.forEach((_, idx) => {
      if (calculatePlayerVP(idx, tempState, true) >= 10 && winnerIdx === null) {
        winnerIdx = idx;
      }
    });

    return {
      longestRoadOwner: lrOwner,
      longestRoadLength: lrLen,
      largestArmyOwner: laOwner,
      largestArmyCount: laCount,
      winnerIdx,
    };
  };

  const executeBuildSettlement = async (vertexId, isSetup, pIdx = myPlayerIdx) => {
    const player = roomData.players[pIdx];
    const vertex = roomData.board.vertices[vertexId];
    if (!canBuildSettlementAt(vertex, pIdx, isSetup)) return;

    const newResources = { ...player.resources };
    if (!isSetup) {
      if (newResources.wood < 1 || newResources.brick < 1 || newResources.sheep < 1 || newResources.wheat < 1) return;
      newResources.wood -= 1;
      newResources.brick -= 1;
      newResources.sheep -= 1;
      newResources.wheat -= 1;
    }

    const isSecondSetup = isSetup && roomData.setupStep >= roomData.players.length;
    const isFirstSetup = isSetup && roomData.setupStep < roomData.players.length;
    const isPurist = !isNormalMode && player.role === 'purist';
    const gainedList = [];

    if (isSecondSetup) {
      vertex.hexIds.forEach((hId) => {
        const hex = roomData.board.hexes[hId];
        const resType = TERRAINS[hex.terrain]?.res;
        if (resType && bankSupply[resType] > 0) {
          newResources[resType] = (newResources[resType] || 0) + 1;
          gainedList.push(RESOURCE_LABELS[resType].name);
        }
      });
    }

    const updatedVertices = roomData.board.vertices.map((v) =>
      v.id === vertexId ? { ...v, owner: pIdx, building: 'settlement' } : v
    );
    const updatedBoard = { ...roomData.board, vertices: updatedVertices };
    const updatedPlayers = roomData.players.map((p, idx) =>
      idx === pIdx ? { ...p, resources: newResources } : p
    );

    const titleCheck = updateTitlesAndCheckWin(
      updatedPlayers,
      updatedBoard,
      roomData.longestRoadOwner,
      roomData.longestRoadLength,
      roomData.largestArmyOwner,
      roomData.largestArmyCount,
      roomData.gameMode
    );

    let nextPhase = isSetup ? 'setup_road' : 'main';
    let logMsg = `${player.name} が開拓地を建設しました${gainedList.length > 0 ? `（初期資源: ${gainedList.join('・')} を獲得）` : ''}。`;

    if (isFirstSetup && isPurist) {
      nextPhase = 'purist_first_res';
      logMsg = `${player.name}（貴族）が1つ目の開拓地を配置しました。好きな資源を1枚選択してください。`;
    }

    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: updatedPlayers,
      board: updatedBoard,
      phase: nextPhase,
      lastSetupVertexId: isSetup ? vertexId : null,
      turnDeadline: getNextDeadline(),
      ...titleCheck,
      status: titleCheck.winnerIdx !== null ? 'finished' : 'playing',
      logs: [...roomData.logs, logMsg],
    });
    setBuildMode(null);
    setPreviewTarget(null);
  };

  const executePuristFirstResource = async (chosenRes, pIdx) => {
    const player = roomData.players[pIdx];
    const newResources = { ...player.resources };
    if (bankSupply[chosenRes] > 0) {
      newResources[chosenRes] = (newResources[chosenRes] || 0) + 1;
    }
    const updatedPlayers = roomData.players.map((p, idx) =>
      idx === pIdx ? { ...p, resources: newResources } : p
    );
    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: updatedPlayers,
      phase: 'setup_road',
      turnDeadline: getNextDeadline(),
      logs: [...roomData.logs, `${player.name}（貴族）が初回配置ボーナスで ${RESOURCE_LABELS[chosenRes].name} を獲得しました。`],
    });
  };

  const executeUpgradeCity = async (vertexId, pIdx = myPlayerIdx) => {
    const player = roomData.players[pIdx];
    const vertex = roomData.board.vertices[vertexId];
    if (!canUpgradeCityAt(vertex, pIdx)) return;

    const oreCost = !isNormalMode && player.role === 'saboteur' ? 4 : 3;
    const newResources = { ...player.resources };
    if (newResources.wheat < 2 || newResources.ore < oreCost) return;

    newResources.wheat -= 2;
    newResources.ore -= oreCost;

    const updatedVertices = roomData.board.vertices.map((v) =>
      v.id === vertexId ? { ...v, building: 'city' } : v
    );
    const updatedBoard = { ...roomData.board, vertices: updatedVertices };
    const updatedPlayers = roomData.players.map((p, idx) =>
      idx === pIdx ? { ...p, resources: newResources } : p
    );

    const titleCheck = updateTitlesAndCheckWin(
      updatedPlayers,
      updatedBoard,
      roomData.longestRoadOwner,
      roomData.longestRoadLength,
      roomData.largestArmyOwner,
      roomData.largestArmyCount,
      roomData.gameMode
    );

    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: updatedPlayers,
      board: updatedBoard,
      turnDeadline: getNextDeadline(),
      ...titleCheck,
      status: titleCheck.winnerIdx !== null ? 'finished' : 'playing',
      logs: [...roomData.logs, `🏰 ${player.name} が開拓地を都市にアップグレードしました！`],
    });
    setBuildMode(null);
    setPreviewTarget(null);
  };

  const executeBuildRoad = async (edgeId, isSetup, isFree, pIdx = myPlayerIdx) => {
    const player = roomData.players[pIdx];
    const edge = roomData.board.edges[edgeId];
    if (!canBuildRoadAt(edge, pIdx, isSetup ? roomData.lastSetupVertexId : null)) return;

    const newResources = { ...player.resources };
    let nextNormalRoadsBuilt = player.normalRoadsBuilt || 0;
    let grantedFreeRoads = roomData.freeRoadsRemaining || 0;

    if (!isSetup && !isFree) {
      if (newResources.wood < 1 || newResources.brick < 1) return;
      newResources.wood -= 1;
      newResources.brick -= 1;
      nextNormalRoadsBuilt += 1;

      if (!isNormalMode && player.role === 'architect' && nextNormalRoadsBuilt % 3 === 0) {
        grantedFreeRoads += 1;
      }
    } else if (isFree) {
      grantedFreeRoads = Math.max(0, grantedFreeRoads - 1);
    }

    const updatedEdges = roomData.board.edges.map((e) =>
      e.id === edgeId ? { ...e, owner: pIdx } : e
    );
    const updatedBoard = { ...roomData.board, edges: updatedEdges };
    const updatedPlayers = roomData.players.map((p, idx) =>
      idx === pIdx
        ? { ...p, resources: newResources, normalRoadsBuilt: nextNormalRoadsBuilt }
        : p
    );

    const titleCheck = updateTitlesAndCheckWin(
      updatedPlayers,
      updatedBoard,
      roomData.longestRoadOwner,
      roomData.longestRoadLength,
      roomData.largestArmyOwner,
      roomData.largestArmyCount,
      roomData.gameMode
    );

    if (isSetup) {
      const nextStep = roomData.setupStep + 1;
      if (nextStep >= roomData.setupOrder.length) {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
          players: updatedPlayers,
          board: updatedBoard,
          setupStep: nextStep,
          currentTurn: 0,
          phase: 'roll',
          lastSetupVertexId: null,
          turnDeadline: getNextDeadline(),
          logs: [...roomData.logs, `${player.name} が初期街道を配置しました。全員の初期配置完了！第1ターン開始です！`],
        });
      } else {
        const nextTurnPlayer = roomData.setupOrder[nextStep];
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
          players: updatedPlayers,
          board: updatedBoard,
          setupStep: nextStep,
          currentTurn: nextTurnPlayer,
          phase: 'setup_settlement',
          lastSetupVertexId: null,
          turnDeadline: getNextDeadline(),
          logs: [
            ...roomData.logs,
            `${player.name} が初期街道を配置しました。次は ${updatedPlayers[nextTurnPlayer].name} の初期配置です。`,
          ],
        });
      }
      setBuildMode(null);
      setPreviewTarget(null);
      return;
    }

    const hasMoreFreeRoads = grantedFreeRoads > 0 && updatedBoard.edges.some((e) => canBuildRoadAt(e, pIdx, null));
    const nextPhase = hasMoreFreeRoads ? 'free_roads' : 'main';
    const bonusLog =
      !isNormalMode && !isFree && player.role === 'architect' && nextNormalRoadsBuilt % 3 === 0
        ? `（建築家ボーナス発動！無料街道 +1本）`
        : '';

    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: updatedPlayers,
      board: updatedBoard,
      phase: nextPhase,
      freeRoadsRemaining: hasMoreFreeRoads ? grantedFreeRoads : 0,
      turnDeadline: getNextDeadline(),
      ...titleCheck,
      status: titleCheck.winnerIdx !== null ? 'finished' : 'playing',
      logs: [...roomData.logs, `🛣️ ${player.name} が街道を建設しました${bonusLog}。`],
    });
    if (!hasMoreFreeRoads) setBuildMode(null);
    setPreviewTarget(null);
  };

  // ==========================================
  // Dice Roll, Resource Distribution & 7 Burst
  // ==========================================
  const handleRollDice = async (forcedSum = null, pIdx = myPlayerIdx) => {
    if (!roomData || roomData.phase !== 'roll') return;
    const roller = roomData.players[pIdx];
    let d1, d2, sum;
    let isAlchemistUsed = false;

    if (forcedSum !== null && !isNormalMode && roller.role === 'alchemist' && (roller.alchemistUsesLeft || 0) > 0 && forcedSum !== 7) {
      sum = forcedSum;
      d1 = Math.floor(sum / 2);
      d2 = sum - d1;
      isAlchemistUsed = true;
    } else {
      d1 = Math.floor(Math.random() * 6) + 1;
      d2 = Math.floor(Math.random() * 6) + 1;
      sum = d1 + d2;
    }

    const rollRecord = {
      id: `${Date.now()}_${Math.random()}`,
      d1,
      d2,
      sum,
      rollerName: roller.name,
      isAlchemist: isAlchemistUsed,
    };

    let updatedPlayers = roomData.players.map((p, idx) => {
      if (idx === pIdx && isAlchemistUsed) {
        return { ...p, alchemistUsesLeft: (p.alchemistUsesLeft || 0) - 1 };
      }
      return p;
    });

    const newLogs = [
      ...roomData.logs,
      `🎲 ${roller.name} のダイス: 「${sum}」 (${d1} + ${d2})${isAlchemistUsed ? '【🏛️ 錬金術師の能力宣言！】' : ''}`,
    ];

    const updatedDiceStats = {
      2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0, 11: 0, 12: 0,
      ...(roomData.diceStats || {}),
    };
    updatedDiceStats[sum] = (updatedDiceStats[sum] || 0) + 1;

    if (sum === 7) {
      const pendingDiscards = [];
      updatedPlayers.forEach((p, idx) => {
        const totalCards = RESOURCES.reduce((acc, r) => acc + (p.resources[r] || 0), 0);
        const burstLimit = !isNormalMode && p.role === 'saboteur' ? 9 : 8;
        const isBurst = totalCards >= burstLimit;
        const isAlchemistPenalty =
          !isNormalMode && p.role === 'alchemist' && roller.role !== 'purist' && totalCards >= 1;

        if (isBurst || isAlchemistPenalty) {
          pendingDiscards.push(idx);
          if (isBurst) {
            newLogs.push(
              `💥 ${p.name} は手札が${totalCards}枚あるためバースト！半分（${Math.floor(totalCards / 2)}枚）を破棄してください。`
            );
          } else {
            newLogs.push(`🏛️ ${p.name}（錬金術師）は7が出たため代償として手札を1枚破棄してください。`);
          }
        }
      });

      const nextPhase = pendingDiscards.length > 0 ? 'discard' : 'robber_move';
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        players: updatedPlayers,
        phase: nextPhase,
        pendingDiscards,
        robberFromKnight: false,
        robberReturnPhase: 'main',
        lastDiceRoll: rollRecord,
        diceStats: updatedDiceStats,
        turnDeadline: getNextDeadline(),
        logs: newLogs,
      });
      return;
    }

    const robberHexId = roomData.board.robberHexId;
    const robberPlacerIdx = roomData.robberPlacerIdx ?? null;
    const robberPlacer = robberPlacerIdx !== null ? updatedPlayers[robberPlacerIdx] : null;
    const isSaboteurRobber = !isNormalMode && robberPlacer?.role === 'saboteur';

    const needed = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
    const perPlayerGain = updatedPlayers.map(() => ({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 }));

    roomData.board.hexes.forEach((hex) => {
      if (hex.number !== sum) return;
      const resType = TERRAINS[hex.terrain]?.res;
      if (!resType) return;

      if (hex.id === robberHexId) {
        if (isSaboteurRobber) {
          let blockedNormalVictim = false;
          roomData.board.vertices.forEach((v) => {
            if (v.owner !== null && v.owner !== robberPlacerIdx && v.hexIds.includes(hex.id)) {
              const victim = updatedPlayers[v.owner];
              if (victim.role !== 'purist') {
                blockedNormalVictim = true;
              } else {
                const amt = v.building === 'city' ? 2 : 1;
                perPlayerGain[v.owner][resType] += amt;
                needed[resType] += amt;
              }
            }
          });
          if (blockedNormalVictim) {
            const stealAmt = Math.min(1, bankSupply[resType] || 0);
            if (stealAmt > 0) {
              perPlayerGain[robberPlacerIdx][resType] += stealAmt;
              needed[resType] += stealAmt;
              newLogs.push(`💣 ${robberPlacer.name}（破壊工作員）が盗賊マスから ${RESOURCE_LABELS[resType].name} を1枚横取りしました！`);
            }
          }
        }
        return;
      }

      roomData.board.vertices.forEach((v) => {
        if (v.owner !== null && v.hexIds.includes(hex.id)) {
          const amt = v.building === 'city' ? 2 : 1;
          perPlayerGain[v.owner][resType] += amt;
          needed[resType] += amt;
        }
      });
    });

    RESOURCES.forEach((r) => {
      if (needed[r] > 0 && needed[r] > bankSupply[r]) {
        newLogs.push(`⚠️ 銀行の「${RESOURCE_LABELS[r].name}」が不足しているため（必要${needed[r]}枚 / 在庫${bankSupply[r]}枚）、この資源は誰にも配られません！`);
        perPlayerGain.forEach((gain) => {
          gain[r] = 0;
        });
      }
    });

    updatedPlayers = updatedPlayers.map((p, idx) => {
      const gain = perPlayerGain[idx];
      const hasAny = RESOURCES.some((r) => gain[r] > 0);
      if (!hasAny) return p;
      const newRes = { ...p.resources };
      RESOURCES.forEach((r) => {
        newRes[r] = (newRes[r] || 0) + gain[r];
      });
      return { ...p, resources: newRes };
    });

    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: updatedPlayers,
      phase: 'main',
      lastDiceRoll: rollRecord,
      diceStats: updatedDiceStats,
      turnDeadline: getNextDeadline(),
      logs: newLogs,
    });
  };

  // ==========================================
  // Discard, Robber & Knight Steal
  // ==========================================
  const handleConfirmDiscard = async () => {
    if (!roomData || myPlayerIdx < 0) return;
    const totalCards = RESOURCES.reduce((acc, r) => acc + (me.resources[r] || 0), 0);
    const burstLimit = !isNormalMode && me.role === 'saboteur' ? 9 : 8;
    const requiredDiscard =
      !isNormalMode && me.role === 'alchemist' && totalCards < burstLimit ? 1 : Math.floor(totalCards / 2);

    const chosenCount = RESOURCES.reduce((acc, r) => acc + (discardSelection[r] || 0), 0);
    if (chosenCount !== requiredDiscard) return;

    const newRes = { ...me.resources };
    RESOURCES.forEach((r) => {
      newRes[r] -= discardSelection[r] || 0;
    });

    const updatedPlayers = roomData.players.map((p, idx) =>
      idx === myPlayerIdx ? { ...p, resources: newRes } : p
    );
    const remainingPending = (roomData.pendingDiscards || []).filter((idx) => idx !== myPlayerIdx);
    const nextPhase = remainingPending.length === 0 ? 'robber_move' : 'discard';

    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: updatedPlayers,
      pendingDiscards: remainingPending,
      phase: nextPhase,
      turnDeadline: getNextDeadline(),
      logs: [...roomData.logs, `🗑️ ${me.name} が手札から ${requiredDiscard}枚 を破棄しました。`],
    });
    setDiscardSelection({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
  };

  const executeMoveRobber = async (hexId, pIdx = myPlayerIdx) => {
    if (hexId === roomData.board.robberHexId) return;
    const mover = roomData.players[pIdx];
    const updatedBoard = { ...roomData.board, robberHexId: hexId };

    const adjacentVictims = new Set();
    roomData.board.vertices.forEach((v) => {
      if (v.owner !== null && v.owner !== pIdx && v.hexIds.includes(hexId)) {
        const victim = roomData.players[v.owner];
        const victimCardCount = RESOURCES.reduce((sum, r) => sum + (victim.resources[r] || 0), 0);
        if (victimCardCount > 0) {
          adjacentVictims.add(v.owner);
        }
      }
    });

    const victimsArr = Array.from(adjacentVictims);
    const isKnightBonusEligible = !isNormalMode && mover.role === 'knight' && roomData.robberFromKnight;

    if (victimsArr.length === 0) {
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        board: updatedBoard,
        robberPlacerIdx: pIdx,
        phase: roomData.robberReturnPhase || 'main',
        robberFromKnight: false,
        robberReturnPhase: 'main',
        turnDeadline: getNextDeadline(),
        logs: [...roomData.logs, `🦹 ${mover.name} が盗賊を移動しました（奪える相手なし）。`],
      });
      return;
    }

    if (victimsArr.length === 1) {
      const targetIdx = victimsArr[0];
      const targetPlayer = roomData.players[targetIdx];
      if (isKnightBonusEligible && targetPlayer.role !== 'purist') {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
          board: updatedBoard,
          robberPlacerIdx: pIdx,
          phase: 'knight_roll',
          knightStealTargetIdx: targetIdx,
          robberFromKnight: false,
          turnDeadline: getNextDeadline(),
          logs: [...roomData.logs, `⚔️ ${mover.name}（騎士）の能力発動！2d6で9以上が出れば ${targetPlayer.name} から2枚奪取できます！`],
        });
      } else {
        await executeStealResource(pIdx, targetIdx, 1, updatedBoard);
      }
      return;
    }

    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      board: updatedBoard,
      robberPlacerIdx: pIdx,
      phase: 'robber_steal',
      stealCandidates: victimsArr,
      turnDeadline: getNextDeadline(),
      logs: [...roomData.logs, `🦹 ${mover.name} が盗賊を移動しました。資源を奪う相手を選んでください。`],
    });
  };

  const handleSelectStealVictim = async (targetIdx) => {
    const mover = roomData.players[myPlayerIdx];
    const targetPlayer = roomData.players[targetIdx];
    const isKnightBonusEligible = !isNormalMode && mover.role === 'knight' && roomData.robberFromKnight;

    if (isKnightBonusEligible && targetPlayer.role !== 'purist') {
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        phase: 'knight_roll',
        knightStealTargetIdx: targetIdx,
        robberFromKnight: false,
        turnDeadline: getNextDeadline(),
        logs: [...roomData.logs, `⚔️ ${mover.name}（騎士）の能力発動！2d6で9以上が出れば ${targetPlayer.name} から2枚奪取できます！`],
      });
    } else {
      await executeStealResource(myPlayerIdx, targetIdx, 1, roomData.board);
    }
  };

  const handleKnightBonusRoll = async (pIdx = myPlayerIdx) => {
    const targetIdx = roomData.knightStealTargetIdx;
    const d1 = Math.floor(Math.random() * 6) + 1;
    const d2 = Math.floor(Math.random() * 6) + 1;
    const sum = d1 + d2;
    const stealCount = sum >= 9 ? 2 : 1;
    const extraLog = `⚔️ 騎士能力判定ダイス: 「${sum}」 (${d1}+${d2}) → ${sum >= 9 ? '9以上成功！2枚強奪！' : '9未満のため通常通り1枚奪取。'}`;
    await executeStealResource(pIdx, targetIdx, stealCount, roomData.board, extraLog);
  };

  const executeStealResource = async (thiefIdx, victimIdx, maxCount, boardToSave, extraLog = null) => {
    const thief = roomData.players[thiefIdx];
    const victim = roomData.players[victimIdx];
    const victimPool = [];
    RESOURCES.forEach((r) => {
      for (let i = 0; i < (victim.resources[r] || 0); i++) {
        victimPool.push(r);
      }
    });
    victimPool.sort(() => Math.random() - 0.5);
    const stolen = victimPool.slice(0, maxCount);

    const newVictimRes = { ...victim.resources };
    const newThiefRes = { ...thief.resources };
    stolen.forEach((r) => {
      newVictimRes[r] -= 1;
      newThiefRes[r] = (newThiefRes[r] || 0) + 1;
    });

    const updatedPlayers = roomData.players.map((p, idx) => {
      if (idx === thiefIdx) return { ...p, resources: newThiefRes };
      if (idx === victimIdx) return { ...p, resources: newVictimRes };
      return p;
    });

    const logsToAdd = [];
    if (extraLog) logsToAdd.push(extraLog);
    logsToAdd.push(`🦹 ${thief.name} が ${victim.name} から資源を ${stolen.length}枚 奪いました！`);

    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: updatedPlayers,
      board: boardToSave,
      phase: roomData.robberReturnPhase || 'main',
      robberFromKnight: false,
      robberReturnPhase: 'main',
      stealCandidates: [],
      knightStealTargetIdx: null,
      turnDeadline: getNextDeadline(),
      logs: [...roomData.logs, ...logsToAdd],
    });
  };

  // ==========================================
  // Development Cards & Role Resource Rewards
  // ==========================================
  const handleBuyDevCard = async (pIdx = myPlayerIdx) => {
    if (!roomData || roomData.phase !== 'main') return;
    if (!roomData.devDeck || roomData.devDeck.length === 0) return;
    const buyer = roomData.players[pIdx];
    const res = { ...buyer.resources };
    if (res.sheep < 1 || res.wheat < 1 || res.ore < 1) return;

    res.sheep -= 1;
    res.wheat -= 1;
    res.ore -= 1;

    const newDeck = [...roomData.devDeck];
    const drawnCard = newDeck.pop();

    const updatedNewDev = [...(buyer.newDevCards || [])];
    const updatedDev = [...(buyer.devCards || [])];
    const isFtVpBonus = !isNormalMode && buyer.role === 'fortuneteller' && drawnCard === 'vp';

    if (drawnCard === 'vp') {
      updatedDev.push(drawnCard);
    } else {
      updatedNewDev.push(drawnCard);
    }

    const updatedPlayers = roomData.players.map((p, idx) =>
      idx === pIdx
        ? { ...p, resources: res, devCards: updatedDev, newDevCards: updatedNewDev }
        : p
    );

    const titleCheck = updateTitlesAndCheckWin(
      updatedPlayers,
      roomData.board,
      roomData.longestRoadOwner,
      roomData.longestRoadLength,
      roomData.largestArmyOwner,
      roomData.largestArmyCount,
      roomData.gameMode
    );

    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: updatedPlayers,
      devDeck: newDeck,
      phase: isFtVpBonus ? 'ft_vp_reward' : 'main',
      turnDeadline: getNextDeadline(),
      ...titleCheck,
      status: titleCheck.winnerIdx !== null ? 'finished' : 'playing',
      logs: [
        ...roomData.logs,
        isFtVpBonus
          ? `🔮 ${buyer.name}（占い師）が「勝利点」カードを引きました！勝利点にならない代わりに銀行から好きな資源を2枚獲得します。`
          : `📜 ${buyer.name} が開発カードを1枚引きました。`,
      ],
    });
  };

  const executeFortuneTellerVpReward = async (chosenList, pIdx = myPlayerIdx) => {
    const player = roomData.players[pIdx];
    const picks = Array.isArray(chosenList) ? chosenList : [chosenList, chosenList];
    const newResources = { ...player.resources };
    const gainedNames = [];
    const tempSupply = { ...bankSupply };

    picks.forEach((rKey) => {
      if (rKey && (tempSupply[rKey] || 0) > 0) {
        newResources[rKey] = (newResources[rKey] || 0) + 1;
        tempSupply[rKey] -= 1;
        gainedNames.push(RESOURCE_LABELS[rKey].name);
      }
    });

    const updatedPlayers = roomData.players.map((p, idx) =>
      idx === pIdx ? { ...p, resources: newResources } : p
    );
    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: updatedPlayers,
      phase: 'main',
      turnDeadline: getNextDeadline(),
      logs: [
        ...roomData.logs,
        `🔮 ${player.name}（占い師）が勝利点カード効果で銀行から ${gainedNames.join(' と ')}（計${gainedNames.length}枚）を獲得しました！`,
      ],
    });
  };

  const handlePlayDevCard = async (cardType, pIdx = myPlayerIdx, extraParam = null) => {
    if (!roomData || roomData.playedDevThisTurn || cardType === 'vp') return;
    const isPreRoll = roomData.phase === 'roll';
    if (isPreRoll && cardType !== 'knight') return;
    if (!isPreRoll && roomData.phase !== 'main') return;

    const player = roomData.players[pIdx];
    const idxInHand = (player.devCards || []).indexOf(cardType);
    if (idxInHand < 0) return;

    const updatedDevCards = [...player.devCards];
    updatedDevCards.splice(idxInHand, 1);

    if (cardType === 'knight') {
      const nextKnights = (player.knightsPlayed || 0) + 1;
      const updatedPlayers = roomData.players.map((p, idx) =>
        idx === pIdx ? { ...p, devCards: updatedDevCards, knightsPlayed: nextKnights } : p
      );
      const titleCheck = updateTitlesAndCheckWin(
        updatedPlayers,
        roomData.board,
        roomData.longestRoadOwner,
        roomData.longestRoadLength,
        roomData.largestArmyOwner,
        roomData.largestArmyCount,
        roomData.gameMode
      );
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        players: updatedPlayers,
        playedDevThisTurn: true,
        phase: titleCheck.winnerIdx !== null ? 'main' : 'robber_move',
        robberFromKnight: true,
        robberReturnPhase: isPreRoll ? 'roll' : 'main',
        turnDeadline: getNextDeadline(),
        ...titleCheck,
        status: titleCheck.winnerIdx !== null ? 'finished' : 'playing',
        logs: [
          ...roomData.logs,
          `⚔️ ${player.name} が${isPreRoll ? 'ダイスを振る前に' : ''}「騎士」カードを使用しました（累計${nextKnights}枚目）！盗賊を移動させてください。`,
        ],
      });
      setShowDevModal(false);
      return;
    }

    if (cardType === 'road_building') {
      const updatedPlayers = roomData.players.map((p, idx) =>
        idx === pIdx ? { ...p, devCards: updatedDevCards } : p
      );
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        players: updatedPlayers,
        playedDevThisTurn: true,
        phase: 'free_roads',
        freeRoadsRemaining: 2,
        turnDeadline: getNextDeadline(),
        logs: [...roomData.logs, `🛣️ ${player.name} が「街道建設」を使用！無料で2本まで道を配置できます。`],
      });
      setShowDevModal(false);
      setBuildMode('road');
      return;
    }

    if (cardType === 'year_of_plenty') {
      const picks = extraParam || plentyPick;
      const newRes = { ...player.resources };
      const gained = [];
      const tempSupply = { ...bankSupply };
      picks.forEach((r) => {
        if (tempSupply[r] > 0) {
          newRes[r] = (newRes[r] || 0) + 1;
          tempSupply[r] -= 1;
          gained.push(RESOURCE_LABELS[r].name);
        }
      });
      const updatedPlayers = roomData.players.map((p, idx) =>
        idx === pIdx ? { ...p, devCards: updatedDevCards, resources: newRes } : p
      );
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        players: updatedPlayers,
        playedDevThisTurn: true,
        turnDeadline: getNextDeadline(),
        logs: [...roomData.logs, `🎁 ${player.name} が「発見」を使用し、銀行から ${gained.join('・')} を獲得しました！`],
      });
      setShowDevModal(false);
      return;
    }

    if (cardType === 'monopoly') {
      const targetRes = extraParam || monopolyPick;
      let totalTaken = 0;
      const updatedPlayers = roomData.players.map((p, idx) => {
        if (idx === pIdx) return p;
        const amt = p.resources[targetRes] || 0;
        totalTaken += amt;
        return { ...p, resources: { ...p.resources, [targetRes]: 0 } };
      });
      updatedPlayers[pIdx] = {
        ...updatedPlayers[pIdx],
        devCards: updatedDevCards,
        resources: {
          ...updatedPlayers[pIdx].resources,
          [targetRes]: (updatedPlayers[pIdx].resources[targetRes] || 0) + totalTaken,
        },
      };
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        players: updatedPlayers,
        playedDevThisTurn: true,
        turnDeadline: getNextDeadline(),
        logs: [
          ...roomData.logs,
          `💰 ${player.name} が「独占」で【${RESOURCE_LABELS[targetRes].name}】を指定し、全員から計 ${totalTaken}枚 奪い取りました！`,
        ],
      });
      setShowDevModal(false);
    }
  };

  // ==========================================
  // Bank/Port Trade & Player-to-Player Trade
  // ==========================================
  const getBestTradeRateForPlayer = (playerIdx, resType) => {
    if (!roomData) return 4;
    let rate = 4;
    roomData.board.vertices.forEach((v) => {
      if (v.owner === playerIdx && v.port) {
        if (v.port === '3:1' && rate > 3) rate = 3;
        if (v.port === resType && rate > 2) rate = 2;
      }
    });
    return rate;
  };

  const handleBankTrade = async (pIdx = myPlayerIdx, customGive = giveRes, customWant = wantRes) => {
    if (!roomData || roomData.phase !== 'main') return;
    if (customGive === customWant) return;
    const trader = roomData.players[pIdx];
    const rate = getBestTradeRateForPlayer(pIdx, customGive);
    if ((trader.resources[customGive] || 0) < rate) return;
    if ((bankSupply[customWant] || 0) < 1) return;

    const newRes = { ...trader.resources };
    newRes[customGive] -= rate;
    newRes[customWant] = (newRes[customWant] || 0) + 1;

    const updatedPlayers = roomData.players.map((p, idx) =>
      idx === pIdx ? { ...p, resources: newRes } : p
    );

    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: updatedPlayers,
      turnDeadline: getNextDeadline(),
      logs: [
        ...roomData.logs,
        `⚓ ${trader.name} が銀行/港貿易（${rate}:1）で ${RESOURCE_LABELS[customGive].name}${rate}枚 → ${RESOURCE_LABELS[customWant].name}1枚 と交換しました。`,
      ],
    });
    setShowTradeModal(false);
  };

  const formatTradeBundle = (bundle) => {
    const parts = [];
    RESOURCES.forEach((r) => {
      if ((bundle?.[r] || 0) > 0) {
        parts.push(`${RESOURCE_LABELS[r].icon}${RESOURCE_LABELS[r].name}${bundle[r]}枚`);
      }
    });
    return parts.length > 0 ? parts.join('・') : 'なし';
  };

  const handleProposePlayerTrade = async () => {
    if (!roomData || roomData.phase !== 'main' || p2pTargetIdx === null) return;
    const hasGive = RESOURCES.some((r) => p2pGive[r] > 0);
    const hasWant = RESOURCES.some((r) => p2pWant[r] > 0);
    if (!hasGive || !hasWant) return;
    const canAfford = RESOURCES.every((r) => (me.resources[r] || 0) >= p2pGive[r]);
    if (!canAfford) return;

    const targetPlayer = roomData.players[p2pTargetIdx];
    const offerDesc = `${me.name} が ${targetPlayer.name} に交易を提案しました（提供: ${formatTradeBundle(p2pGive)} ⇄ 希望: ${formatTradeBundle(p2pWant)}）`;

    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      pendingTrade: {
        fromIdx: myPlayerIdx,
        toIdx: p2pTargetIdx,
        give: p2pGive,
        want: p2pWant,
      },
      logs: [...roomData.logs, `🤝 ${offerDesc}`],
    });
    setShowTradeModal(false);
  };

  const handleRespondPlayerTrade = async (accept) => {
    if (!roomData?.pendingTrade) return;
    const { fromIdx, toIdx, give, want } = roomData.pendingTrade;
    const sender = roomData.players[fromIdx];
    const receiver = roomData.players[toIdx];
    const tradeSummary = `（${sender.name}の提供: ${formatTradeBundle(give)} ⇄ ${receiver.name}の提供: ${formatTradeBundle(want)}）`;

    if (!accept) {
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        pendingTrade: null,
        logs: [...roomData.logs, `❌ ${receiver.name} が ${sender.name} からの交易提案を断りました${tradeSummary}。`],
      });
      return;
    }

    const senderCanAfford = RESOURCES.every((r) => (sender.resources[r] || 0) >= (give[r] || 0));
    const receiverCanAfford = RESOURCES.every((r) => (receiver.resources[r] || 0) >= (want[r] || 0));

    if (!senderCanAfford || !receiverCanAfford) {
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        pendingTrade: null,
        logs: [...roomData.logs, `⚠️ 資源が不足しているため、${sender.name} と ${receiver.name} の交易は不成立となりました${tradeSummary}。`],
      });
      return;
    }

    const newSenderRes = { ...sender.resources };
    const newReceiverRes = { ...receiver.resources };
    RESOURCES.forEach((r) => {
      newSenderRes[r] = newSenderRes[r] - (give[r] || 0) + (want[r] || 0);
      newReceiverRes[r] = newReceiverRes[r] - (want[r] || 0) + (give[r] || 0);
    });

    const updatedPlayers = roomData.players.map((p, idx) => {
      if (idx === fromIdx) return { ...p, resources: newSenderRes };
      if (idx === toIdx) return { ...p, resources: newReceiverRes };
      return p;
    });

    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: updatedPlayers,
      pendingTrade: null,
      logs: [...roomData.logs, `🤝 交易成立！${sender.name} と ${receiver.name} が資源を交換しました${tradeSummary}。`],
    });
  };

  // ==========================================
  // End Turn & Rematch
  // ==========================================
  const handleEndTurn = async (isAuto = false, skipCheck = false) => {
    if (!roomData) return;
    if (!skipCheck && (roomData.phase !== 'main' || (!isMyTurn && !isAuto))) return;

    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    const latestSnap = await getDoc(roomRef);
    const currentRoom = latestSnap.exists() ? latestSnap.data() : roomData;

    const endingIdx = currentRoom.currentTurn;
    const endingPlayer = currentRoom.players[endingIdx];
    const nextTurnIdx = (endingIdx + 1) % currentRoom.players.length;

    const updatedPlayers = currentRoom.players.map((p, idx) => {
      if (idx !== endingIdx) return p;
      const mergedDev = [...(p.devCards || []), ...(p.newDevCards || [])];
      return { ...p, devCards: mergedDev, newDevCards: [] };
    });

    await updateDoc(roomRef, {
      players: updatedPlayers,
      currentTurn: nextTurnIdx,
      phase: 'roll',
      playedDevThisTurn: false,
      freeRoadsRemaining: 0,
      robberFromKnight: false,
      robberReturnPhase: 'main',
      pendingTrade: null,
      turnDeadline: Date.now() + (currentRoom.turnTimeLimit || 60) * 1000,
      logs: [
        ...currentRoom.logs,
        `${isAuto ? '⏰ 時間切れにより ' : ''}${endingPlayer.name} のターン終了。次は ${updatedPlayers[nextTurnIdx].name} のターンです。`,
      ],
    });
    setBuildMode(null);
    setPreviewTarget(null);
  };

  const handleResetToLobby = async () => {
    if (!isHost || !roomData) return;
    const resetPlayers = roomData.players.map((p, idx) => ({
      ...p,
      colorIdx: idx,
      role: null,
      draftOptions: [],
      draftPick: null,
      resources: { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 },
      devCards: [],
      newDevCards: [],
      knightsPlayed: 0,
      normalRoadsBuilt: 0,
      alchemistUsesLeft: 2,
      alchemistActiveRoll: null,
    }));
    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      status: 'lobby',
      players: resetPlayers,
      board: null,
      devDeck: [],
      longestRoadOwner: null,
      longestRoadLength: 4,
      largestArmyOwner: null,
      largestArmyCount: 2,
      winnerIdx: null,
      pendingTrade: null,
      logs: [...roomData.logs, '🔄 ホストがロビーに戻しました。次の試合設定を行ってください。'],
    });
  };

  // ==========================================
  // Bot (CPU) Strategic Decision Engine
  // ==========================================
  const evaluateBotTradeOffer = async () => {
    if (!roomData?.pendingTrade) return;
    const { fromIdx, toIdx, give, want } = roomData.pendingTrade;
    const bot = roomData.players[toIdx];
    const brain = loadCpuBrain();
    const { scarcity } = computeIslandScarcity(roomData.board);
    const canAfford = RESOURCES.every((r) => (bot.resources[r] || 0) >= (want[r] || 0));
    if (!canAfford) {
      await handleRespondPlayerTrade(false);
      return;
    }

    const botProd = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
    roomData.board.vertices.forEach((v) => {
      if (v.owner === toIdx) {
        const mult = v.building === 'city' ? 2 : 1;
        v.hexIds.forEach((hId) => {
          const hex = roomData.board.hexes[hId];
          const res = hex ? TERRAINS[hex.terrain]?.res : null;
          if (res && hex.id !== roomData.board.robberHexId) {
            botProd[res] += getNumberPips(hex.number) * mult;
          }
        });
      }
    });

    const oreReq = !isNormalMode && bot.role === 'saboteur' ? 4 : 3;
    const canActImmediatelyBefore =
      (bot.resources.wood >= 1 && bot.resources.brick >= 1 && bot.resources.sheep >= 1 && bot.resources.wheat >= 1) ||
      (bot.resources.wheat >= 2 && bot.resources.ore >= oreReq);

    const postRes = { ...bot.resources };
    RESOURCES.forEach((r) => {
      postRes[r] = (postRes[r] || 0) - (want[r] || 0) + (give[r] || 0);
    });

    const canSettleAfter = postRes.wood >= 1 && postRes.brick >= 1 && postRes.sheep >= 1 && postRes.wheat >= 1;
    const canCityAfter = postRes.wheat >= 2 && postRes.ore >= oreReq;
    const canDevAfter = postRes.sheep >= 1 && postRes.wheat >= 1 && postRes.ore >= 1;
    const enablesImmediateAction = !canActImmediatelyBefore && (canSettleAfter || canCityAfter || canDevAfter);

    const isReceivingUnproducedRes = RESOURCES.some((r) => (give[r] || 0) > 0 && botProd[r] === 0);
    const isGivingRareUnproducedRes = RESOURCES.some((r) => (want[r] || 0) > 0 && botProd[r] <= 2);

    const senderPublicVP = calculatePlayerVP(fromIdx, roomData, false);
    const leaderVP = Math.max(...roomData.players.map((_, idx) => calculatePlayerVP(idx, roomData, false)));
    const isAntiLeaderPlay =
      leaderVP >= 8 &&
      senderPublicVP < leaderVP &&
      (roomData.longestRoadOwner !== fromIdx || roomData.largestArmyOwner !== fromIdx);

    let netValue = 0;
    RESOURCES.forEach((r) => {
      const gained = give[r] || 0;
      const lost = want[r] || 0;
      const sc = scarcity[r] || 1.0;
      const gainMult = botProd[r] === 0 ? 1.45 : 1.0;
      const lossMult = (bot.resources[r] || 0) - lost === 0 && botProd[r] <= 3 ? 1.4 : 1.0;
      netValue += gained * sc * gainMult;
      netValue -= lost * sc * lossMult;
    });

    if (enablesImmediateAction) netValue += 1.4 * brain.synergyWeight;
    if (isReceivingUnproducedRes) netValue += 0.8;
    if (isGivingRareUnproducedRes) netValue -= 1.1;
    if (senderPublicVP >= 8) netValue -= 3.5;

    const shouldAccept =
      (isAntiLeaderPlay && netValue >= -0.8) ||
      (senderPublicVP < 8 && (enablesImmediateAction || isReceivingUnproducedRes) && netValue >= 0.15);

    await handleRespondPlayerTrade(shouldAccept);
  };

  const executeBotStep = async () => {
    if (!roomData || roomData.status !== 'playing') return;
    const pIdx = roomData.currentTurn;
    const bot = roomData.players[pIdx];
    const phase = roomData.phase;
    const board = roomData.board;
    const brain = loadCpuBrain();
    const { scarcity, resPips } = computeIslandScarcity(board);

    if (phase === 'setup_settlement') {
      const myExisting = board.vertices.filter((v) => v.owner === pIdx);
      const isSecondPick = myExisting.length >= 1;

      const candidates = board.vertices
        .filter((v) => canBuildSettlementAt(v, pIdx, true))
        .map((v) => {
          let score = evaluateVertexStrategicValue(v, board, pIdx, myExisting, scarcity, brain, bot.role);

          if (!isSecondPick) {
            const simulatedExisting = [...myExisting, v];
            const futurePool = board.vertices.filter(
              (fv) =>
                fv.id !== v.id &&
                fv.owner === null &&
                !fv.adjVertices.includes(v.id) &&
                !fv.adjVertices.some((a) => board.vertices[a].owner !== null)
            );
            const futureScores = futurePool
              .map((fv) => evaluateVertexStrategicValue(fv, board, pIdx, simulatedExisting, scarcity, brain, bot.role))
              .sort((a, b) => b - a);
            const likelySecondBest = futureScores[Math.min(3, futureScores.length - 1)] || 0;
            score += likelySecondBest * 0.25;
          } else {
            const combinedRes = new Set();
            [...myExisting, v].forEach((sv) => {
              sv.hexIds.forEach((hId) => {
                const r = TERRAINS[board.hexes[hId]?.terrain]?.res;
                if (r) combinedRes.add(r);
              });
            });
            if (combinedRes.size < 4) score -= 4.5;
          }
          return { v, score };
        })
        .sort((a, b) => b.score - a.score);

      if (candidates[0]) await executeBuildSettlement(candidates[0].v.id, true, pIdx);
      return;
    }

    if (phase === 'purist_first_res') {
      const myV = board.vertices.find((v) => v.owner === pIdx);
      const ownedRes = new Set();
      myV?.hexIds.forEach((hId) => {
        const hex = board.hexes.find((h) => h.id === hId);
        const rType = hex ? TERRAINS[hex.terrain]?.res : null;
        if (rType) ownedRes.add(rType);
      });
      const priority = ['brick', 'wood', 'wheat', 'sheep', 'ore'].find(
        (r) => !ownedRes.has(r) && bankSupply[r] > 0
      ) || RESOURCES.find((r) => bankSupply[r] > 0) || 'wheat';
      await executePuristFirstResource(priority, pIdx);
      return;
    }

    if (phase === 'setup_road') {
      const lastV = board.vertices[roomData.lastSetupVertexId];
      const candidates = board.edges
        .filter((e) => canBuildRoadAt(e, pIdx, roomData.lastSetupVertexId))
        .map((e) => {
          const nextVId = e.v1 === lastV?.id ? e.v2 : e.v1;
          const nextV = board.vertices[nextVId];
          let edgeScore = 0;
          if (nextV?.port) edgeScore += 2.5;
          nextV?.adjVertices.forEach((adjId) => {
            const adjV = board.vertices[adjId];
            if (adjV && adjV.owner === null) {
              edgeScore += evaluateVertexStrategicValue(adjV, board, pIdx, [], scarcity, brain, bot.role) * 0.25;
            }
          });
          return { e, edgeScore };
        })
        .sort((a, b) => b.edgeScore - a.edgeScore);

      if (candidates[0]) await executeBuildRoad(candidates[0].e.id, true, false, pIdx);
      return;
    }

    if (phase === 'roll') {
      if (
        !roomData.playedDevThisTurn &&
        (bot.devCards || []).includes('knight') &&
        board.vertices.some((v) => v.owner === pIdx && v.hexIds.includes(board.robberHexId))
      ) {
        await handlePlayDevCard('knight', pIdx);
        return;
      }

      if (!isNormalMode && bot.role === 'alchemist' && (bot.alchemistUsesLeft || 0) > 0) {
        const myVP = calculatePlayerVP(pIdx, roomData, true);
        let bestNum = null;
        let bestGainScore = 0;
        [6, 8, 5, 9, 4, 10].forEach((num) => {
          let gainScore = 0;
          board.hexes.forEach((h) => {
            if (h.number === num && h.id !== board.robberHexId) {
              board.vertices.forEach((v) => {
                if (v.owner === pIdx && v.hexIds.includes(h.id)) {
                  gainScore += v.building === 'city' ? 2 : 1;
                } else if (v.owner !== null && v.hexIds.includes(h.id)) {
                  gainScore -= 0.4;
                }
              });
            }
          });
          if (gainScore > bestGainScore) {
            bestGainScore = gainScore;
            bestNum = num;
          }
        });
        if (bestNum && (bestGainScore >= 3 || (myVP >= 8 && bestGainScore >= 2))) {
          await handleRollDice(bestNum, pIdx);
          return;
        }
      }
      await handleRollDice(null, pIdx);
      return;
    }

    if (phase === 'discard') {
      const updatedPlayers = [...roomData.players];
      const newLogs = [...roomData.logs];
      (roomData.pendingDiscards || []).forEach((targetIdx) => {
        const targetP = updatedPlayers[targetIdx];
        if (!targetP.isBot) return;
        const total = RESOURCES.reduce((sum, r) => sum + (targetP.resources[r] || 0), 0);
        const burstLimit = !isNormalMode && targetP.role === 'saboteur' ? 9 : 8;
        const needDiscard =
          !isNormalMode && targetP.role === 'alchemist' && total < burstLimit ? 1 : Math.floor(total / 2);
        let left = needDiscard;
        const newRes = { ...targetP.resources };
        const sortedRes = [...RESOURCES].sort((a, b) => (newRes[b] || 0) - (newRes[a] || 0));
        while (left > 0) {
          sortedRes.sort((a, b) => (newRes[b] || 0) - (newRes[a] || 0));
          const pick = sortedRes.find((r) => newRes[r] > 0);
          if (!pick) break;
          newRes[pick] -= 1;
          left -= 1;
        }
        updatedPlayers[targetIdx] = { ...targetP, resources: newRes };
        newLogs.push(`🤖 ${targetP.name} が手札から ${needDiscard}枚 を破棄しました。`);
      });

      const stillWaitingHuman = (roomData.pendingDiscards || []).filter((idx) => !updatedPlayers[idx]?.isBot);
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        players: updatedPlayers,
        pendingDiscards: stillWaitingHuman,
        phase: stillWaitingHuman.length === 0 ? 'robber_move' : 'discard',
        turnDeadline: getNextDeadline(),
        logs: newLogs,
      });
      return;
    }

    if (phase === 'robber_move') {
      const validHexes = board.hexes.filter((h) => h.id !== board.robberHexId);
      const leaderIdx = roomData.players.reduce(
        (bestIdx, _, idx) =>
          calculatePlayerVP(idx, roomData, false) > calculatePlayerVP(bestIdx, roomData, false) ? idx : bestIdx,
        0
      );

      const scoredHexes = validHexes
        .map((h) => {
          let score = 0;
          const pips = getNumberPips(h.number);
          board.vertices.forEach((v) => {
            if (v.owner !== null && v.hexIds.includes(h.id)) {
              const mult = v.building === 'city' ? 2 : 1;
              if (v.owner === pIdx) {
                score -= 25 * mult;
              } else {
                const isLeader = v.owner === leaderIdx ? 1.6 : 1.0;
                score += (pips + 2) * mult * isLeader;
              }
            }
          });
          if (!isNormalMode && bot.role === 'saboteur' && h.number) {
            score += pips * 1.4;
          }
          return { h, score };
        })
        .sort((a, b) => b.score - a.score);

      await executeMoveRobber(scoredHexes[0].h.id, pIdx);
      return;
    }

    if (phase === 'robber_steal') {
      const cands = roomData.stealCandidates || [];
      const bestVictim =
        cands.sort((a, b) => calculatePlayerVP(b, roomData, false) - calculatePlayerVP(a, roomData, false))[0] ?? cands[0];
      if (bestVictim !== undefined) {
        await handleSelectStealVictim(bestVictim);
      }
      return;
    }

    if (phase === 'knight_roll') {
      await handleKnightBonusRoll(pIdx);
      return;
    }

    if (phase === 'ft_vp_reward') {
      const neededOrder = ['ore', 'wheat', 'brick', 'wood', 'sheep'].sort(
        (a, b) => (bot.resources[a] || 0) - (bot.resources[b] || 0)
      );
      const pick1 = neededOrder.find((r) => bankSupply[r] > 0) || 'ore';
      const pick2 =
        neededOrder.find((r) => r !== pick1 && bankSupply[r] > 0) ||
        (bankSupply[pick1] >= 2 ? pick1 : 'wheat');
      await executeFortuneTellerVpReward([pick1, pick2], pIdx);
      return;
    }

    if (phase === 'free_roads') {
      const validEdges = board.edges
        .filter((e) => canBuildRoadAt(e, pIdx, null))
        .map((e) => {
          let s = 0;
          [e.v1, e.v2].forEach((vId) => {
            const v = board.vertices[vId];
            if (v && v.owner === null && !v.adjVertices.some((a) => board.vertices[a].owner !== null)) {
              s += 5;
            }
            if (v?.port) s += 3;
          });
          return { e, s };
        })
        .sort((a, b) => b.s - a.s);

      if (validEdges[0]) {
        await executeBuildRoad(validEdges[0].e.id, false, true, pIdx);
      } else {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
          freeRoadsRemaining: 0,
          phase: 'main',
          turnDeadline: getNextDeadline(),
        });
      }
      return;
    }

    if (phase === 'main') {
      const myVertices = board.vertices.filter((v) => v.owner === pIdx);
      const myCities = myVertices.filter((v) => v.building === 'city').length;
      const mySettlements = myVertices.filter((v) => v.building === 'settlement').length;
      const myTotalDevCount = (bot.devCards?.length || 0) + (bot.newDevCards?.length || 0) + (bot.knightsPlayed || 0);
      const myLongestRoad = calculateLongestRoadForPlayer(pIdx, board);
      const maxOtherRoad = Math.max(
        4,
        ...roomData.players.map((_, idx) => (idx === pIdx ? 0 : calculateLongestRoadForPlayer(idx, board)))
      );

      const myRoadProdScore = resPips.wood + resPips.brick;
      const isStrongestRoadBuilder =
        myRoadProdScore >= 14 ||
        (!isNormalMode && bot.role === 'architect') ||
        myLongestRoad >= maxOtherRoad;

      const preferCityDevRoute =
        brain.cityFocusWeight >= brain.roadFocusWeight ||
        (!isNormalMode && (bot.role === 'knight' || bot.role === 'fortuneteller')) ||
        myCities >= 2;
      const preferRoadRoute =
        (!isNormalMode && bot.role === 'architect') ||
        (roomData.longestRoadOwner === pIdx && myLongestRoad >= 5);

      const oreReq = !isNormalMode && bot.role === 'saboteur' ? 4 : 3;

      if (!roomData.playedDevThisTurn && (bot.devCards || []).length > 0) {
        if ((bot.devCards || []).includes('knight')) {
          const robberOnMe = board.vertices.some((v) => v.owner === pIdx && v.hexIds.includes(board.robberHexId));
          const closeToLargestArmy = (bot.knightsPlayed || 0) >= 2 && roomData.largestArmyOwner !== pIdx;
          if (robberOnMe || closeToLargestArmy || (!isNormalMode && bot.role === 'knight')) {
            await handlePlayDevCard('knight', pIdx);
            return;
          }
        }
        if ((bot.devCards || []).includes('road_building') && board.edges.some((e) => canBuildRoadAt(e, pIdx, null))) {
          await handlePlayDevCard('road_building', pIdx);
          return;
        }
        if ((bot.devCards || []).includes('year_of_plenty')) {
          const picks = [];
          if (bot.resources.ore < oreReq && bankSupply.ore > 0) picks.push('ore');
          if (bot.resources.wheat < 2 && bankSupply.wheat > 0) picks.push('wheat');
          while (picks.length < 2) {
            const fallback = ['brick', 'wood', 'sheep', 'wheat', 'ore'].find((r) => bankSupply[r] > 0) || 'wood';
            picks.push(fallback);
          }
          await handlePlayDevCard('year_of_plenty', pIdx, picks);
          return;
        }
        if ((bot.devCards || []).includes('monopoly')) {
          let bestRes = 'ore';
          let bestAvail = 0;
          RESOURCES.forEach((r) => {
            const avail = roomData.players.reduce((sum, p, idx) => (idx === pIdx ? sum : sum + (p.resources[r] || 0)), 0);
            if (avail > bestAvail) {
              bestAvail = avail;
              bestRes = r;
            }
          });
          if (bestAvail >= 2) {
            await handlePlayDevCard('monopoly', pIdx, bestRes);
            return;
          }
        }
      }

      if (bot.resources.wood >= 1 && bot.resources.brick >= 1 && bot.resources.sheep >= 1 && bot.resources.wheat >= 1) {
        const settleSpots = board.vertices
          .filter((v) => canBuildSettlementAt(v, pIdx, false))
          .map((v) => ({
            v,
            score: evaluateVertexStrategicValue(v, board, pIdx, myVertices, scarcity, brain, bot.role),
          }))
          .sort((a, b) => b.score - a.score);
        if (settleSpots[0]) {
          await executeBuildSettlement(settleSpots[0].v.id, false, pIdx);
          return;
        }
      }

      if (bot.resources.wheat >= 2 && bot.resources.ore >= oreReq && myCities < MAX_CITIES_PER_PLAYER) {
        const cityTargets = board.vertices
          .filter((v) => canUpgradeCityAt(v, pIdx))
          .map((v) => {
            let yieldScore = 0;
            v.hexIds.forEach((hId) => {
              const h = board.hexes[hId];
              if (h && TERRAINS[h.terrain]?.res) yieldScore += getNumberPips(h.number);
            });
            return { v, yieldScore };
          })
          .sort((a, b) => b.yieldScore - a.yieldScore);
        if (cityTargets[0]) {
          await executeUpgradeCity(cityTargets[0].v.id, pIdx);
          return;
        }
      }

      const isEarlyOpening = mySettlements + myCities <= 2 && myTotalDevCount === 0;
      const shouldInvestDevCard =
        !isEarlyOpening ||
        preferCityDevRoute ||
        (bot.resources.ore >= 2 && bot.resources.wheat >= 2);

      if (
        shouldInvestDevCard &&
        bot.resources.sheep >= 1 &&
        bot.resources.wheat >= 1 &&
        bot.resources.ore >= 1 &&
        roomData.devDeck.length > 0
      ) {
        await handleBuyDevCard(pIdx);
        return;
      }

      if (bot.resources.wood >= 1 && bot.resources.brick >= 1) {
        const canStillSettle = mySettlements < MAX_SETTLEMENTS_PER_PLAYER;
        const hasOpenSettleSlot = board.vertices.some((v) => canBuildSettlementAt(v, pIdx, false));
        const canTakeLongestRoad =
          isStrongestRoadBuilder && myLongestRoad + 1 >= 5 && myLongestRoad + 1 > maxOtherRoad;

        const roadSpots = board.edges
          .filter((e) => canBuildRoadAt(e, pIdx, null))
          .map((e) => {
            let roadScore = 0;
            let contestedByOpponent = false;

            [e.v1, e.v2].forEach((vId) => {
              const v = board.vertices[vId];
              if (!v) return;
              const oppNearby = v.adjEdges.some((adjEId) => {
                const adjE = board.edges[adjEId];
                return adjE && adjE.owner !== null && adjE.owner !== pIdx;
              });
              if (oppNearby) contestedByOpponent = true;

              if (canStillSettle && v.owner === null && !v.adjVertices.some((a) => board.vertices[a].owner !== null)) {
                roadScore += 8.0 + evaluateVertexStrategicValue(v, board, pIdx, myVertices, scarcity, brain, bot.role) * 0.4;
              }
              if (v.port && v.owner === null) {
                roadScore += 4.5;
              }
              v.adjVertices.forEach((adjId) => {
                const adjV = board.vertices[adjId];
                if (canStillSettle && adjV && adjV.owner === null && !adjV.adjVertices.some((a) => board.vertices[a].owner !== null)) {
                  roadScore += 3.0;
                }
              });
            });

            if (contestedByOpponent && !isStrongestRoadBuilder) {
              roadScore -= 12.0;
            }
            return { e, roadScore };
          })
          .sort((a, b) => b.roadScore - a.roadScore);

        const bestRoad = roadSpots[0];
        const shouldBuildRoad =
          bestRoad &&
          bestRoad.roadScore > 0 &&
          ((!canStillSettle && hasOpenSettleSlot) ||
            canTakeLongestRoad ||
            (preferRoadRoute && myLongestRoad < 7) ||
            (!isNormalMode && bot.role === 'architect' && ((bot.normalRoadsBuilt || 0) + 1) % 3 === 0));

        if (shouldBuildRoad) {
          await executeBuildRoad(bestRoad.e.id, false, false, pIdx);
          return;
        }
      }

      for (const giveR of RESOURCES) {
        const rate = getBestTradeRateForPlayer(pIdx, giveR);
        if ((bot.resources[giveR] || 0) >= rate + 1) {
          const priorityWants =
            mySettlements < MAX_SETTLEMENTS_PER_PLAYER && !preferCityDevRoute
              ? ['brick', 'wood', 'wheat', 'sheep', 'ore']
              : ['ore', 'wheat', 'sheep', 'brick', 'wood'];
          const neededR = priorityWants.find(
            (r) => r !== giveR && (bot.resources[r] || 0) === 0 && (bankSupply[r] || 0) > 0
          );
          if (neededR) {
            await handleBankTrade(pIdx, giveR, neededR);
            return;
          }
        }
      }

      await handleEndTurn(false, true);
    }
  };

  // ==========================================
  // Render Helpers
  // ==========================================
  const timeLeftSec = roomData?.turnDeadline ? Math.max(0, Math.ceil((roomData.turnDeadline - nowMs) / 1000)) : 0;
  const isMyActiveCountdown =
    roomData?.status === 'playing' &&
    roomData?.turnDeadline &&
    ((roomData.phase === 'discard' && (roomData.pendingDiscards || []).includes(myPlayerIdx)) ||
      (roomData.phase !== 'discard' && roomData.currentTurn === myPlayerIdx));
  const isHumanTurnCountdown =
    roomData?.status === 'playing' &&
    roomData?.turnDeadline &&
    (roomData.phase === 'discard' || !activePlayer?.isBot);
  const isUrgentTenSec = isMyActiveCountdown && timeLeftSec > 0 && timeLeftSec <= 10;

  // ==========================================
  // Screen 1: Title & Room Lobby Entry
  // ==========================================
  if (!roomId || !roomData) {
    return (
      <div className="min-h-screen w-full bg-gradient-to-b from-[#0D47A1] via-[#1565C0] to-[#1976D2] flex flex-col items-center justify-center p-4 text-stone-800">
        <div className="max-w-md w-full bg-[#FDFBF7] rounded-3xl shadow-2xl border-4 border-amber-400 p-6 sm:p-8">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-100 border-2 border-amber-400 text-4xl mb-3 shadow-inner">
              🏝️
            </div>
            <h1 className="text-3xl font-black tracking-tight text-stone-900">
              裏カタン <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-amber-500 text-white align-middle">正式版 v1.0</span>
            </h1>
            <p className="text-sm font-bold text-amber-700 mt-1">〜正体隠匿の開拓者たち〜</p>
            <p className="text-xs text-stone-500 mt-2">
              3〜4人対戦対応・秘密の役職（メリット＆デメリット）を巡る心理戦カタン
            </p>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 rounded-xl bg-red-100 border border-red-300 text-red-800 text-xs font-bold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-extrabold text-stone-700 mb-1">プレイヤー名（必須）</label>
              <input
                type="text"
                maxLength={12}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="例：開拓王タロウ"
                className="w-full px-4 py-3 rounded-xl border-2 border-stone-300 focus:border-amber-500 focus:outline-none font-bold text-base bg-white"
              />
            </div>

            <button
              onClick={handleCreateRoom}
              disabled={loading}
              className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-black text-base shadow-lg active:scale-[0.98] transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Sparkles className="w-5 h-5" />
              {loading ? '通信中…' : '新しいルームを作成する'}
            </button>

            <div className="relative flex py-2 items-center">
              <div className="flex-grow border-t border-stone-300"></div>
              <span className="flex-shrink mx-3 text-xs font-bold text-stone-400">または友達の部屋へ</span>
              <div className="flex-grow border-t border-stone-300"></div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                maxLength={8}
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                placeholder="合言葉 (例: A7B9X)"
                className="flex-1 px-4 py-3 rounded-xl border-2 border-stone-300 focus:border-blue-500 focus:outline-none font-mono font-bold text-base uppercase bg-white"
              />
              <button
                onClick={handleJoinRoom}
                disabled={loading}
                className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-sm shadow-md active:scale-[0.98] transition disabled:opacity-50"
              >
                参加する
              </button>
            </div>

            <button
              onClick={() => setRulesModal(true)}
              className="w-full py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs flex items-center justify-center gap-1.5 border border-stone-300"
            >
              <HelpCircle className="w-4 h-4" />
              全6役職の能力・ゲームルールを確認する
            </button>
          </div>
        </div>

        {/* All Roles & Rules Reference Modal */}
        {rulesModal && (
          <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
            <div className="bg-[#FDFBF7] rounded-3xl max-w-lg w-full max-h-[85vh] flex flex-col border-4 border-amber-400 shadow-2xl overflow-hidden">
              <div className="p-4 bg-amber-100 border-b border-amber-300 flex items-center justify-between">
                <h3 className="font-black text-lg text-stone-900 flex items-center gap-2">
                  <ScrollText className="w-5 h-5 text-amber-700" />
                  『裏カタン』全6役職 能力一覧
                </h3>
                <button onClick={() => setRulesModal(false)} className="p-1.5 rounded-full bg-white/80 hover:bg-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-4 overflow-y-auto space-y-3 text-sm">
                <p className="text-xs text-stone-600 bg-amber-50 p-3 rounded-xl border border-amber-200">
                  <strong>基本ルール：</strong>10勝利点先取で即勝利。3人または4人で対戦でき、各プレイヤーに非公開の「秘密役職」が1つ与えられます（ランダム配布の場合は人数分の役職をランダム選出、一斉投票ドラフトの場合は全6役職から選択）。
                </p>
                {ALL_ROLE_KEYS.map((key) => {
                  const r = ROLES[key];
                  return (
                    <div key={key} className="p-3.5 rounded-2xl bg-white border-2 border-stone-200 shadow-sm">
                      <div className="font-black text-base text-stone-900 flex items-center gap-2 mb-1.5">
                        <span className="text-xl">{r.icon}</span>
                        <span>{r.name}</span>
                      </div>
                      <div className="text-xs space-y-1">
                        <p className="text-emerald-800 font-semibold">
                          <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 font-black mr-1">＋メリット</span>
                          {r.merit}
                        </p>
                        <p className="text-rose-800 font-semibold">
                          <span className="inline-block px-1.5 py-0.5 rounded bg-rose-100 text-rose-900 font-black mr-1">ーデメリット</span>
                          {r.demerit}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==========================================
  // Screen 2: Waiting Lobby
  // ==========================================
  if (roomData.status === 'lobby') {
    const canStart = roomData.players.length === 3 || roomData.players.length === 4;
    return (
      <div className="min-h-screen w-full bg-gradient-to-b from-[#0D47A1] to-[#1976D2] flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#FDFBF7] rounded-3xl shadow-2xl border-4 border-amber-400 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <span className="text-xs font-bold text-stone-500">ルームID（合言葉）</span>
              <div className="flex items-center gap-2">
                <span className="text-2xl font-mono font-black tracking-widest text-blue-700">{roomId}</span>
                <button
                  onClick={() => navigator.clipboard?.writeText(roomId)}
                  className="p-1.5 rounded-lg bg-blue-100 text-blue-700 hover:bg-blue-200"
                  title="コピー"
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
            </div>
            <button
              onClick={() => {
                setRoomId('');
                setRoomData(null);
              }}
              className="px-3 py-1.5 rounded-xl bg-stone-200 text-stone-700 text-xs font-bold flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" />
              退出
            </button>
          </div>

          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-extrabold text-stone-700 flex items-center gap-1">
                <Users className="w-4 h-4" />
                参加プレイヤー ({roomData.players.length} / 4人・3人から開始可)
              </span>
              {isHost && roomData.players.length < 4 && (
                <button
                  onClick={handleAddBot}
                  className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center gap-1 shadow-sm"
                >
                  <Bot className="w-3.5 h-3.5" />
                  + CPU追加
                </button>
              )}
            </div>
            <div className="space-y-2">
              {[0, 1, 2, 3].map((slot) => {
                const p = roomData.players[slot];
                const col = PLAYER_COLORS[slot];
                return (
                  <div
                    key={slot}
                    className={`p-3 rounded-xl border-2 flex items-center justify-between ${
                      p ? 'bg-white border-stone-300' : 'bg-stone-100/70 border-dashed border-stone-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-black shadow"
                        style={{ backgroundColor: col.hex }}
                      >
                        {slot + 1}
                      </span>
                      <span className={`font-bold text-sm flex items-center gap-1.5 ${p ? 'text-stone-900' : 'text-stone-400'}`}>
                        {p ? (
                          <>
                            {p.isBot && <Bot className="w-4 h-4 text-indigo-600 shrink-0" />}
                            <span>{p.name}</span>
                          </>
                        ) : (
                          '待機中…（3人でも開始可能）'
                        )}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {p?.uid === roomData.hostUid && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                          ホスト
                        </span>
                      )}
                      {p?.isBot && isHost && (
                        <button
                          onClick={() => handleRemoveBot(p.uid)}
                          className="p-1 rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200"
                          title="CPUを削除"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {isHost ? (
            <div className="space-y-3 bg-amber-50 p-4 rounded-2xl border border-amber-200 mb-4">
              <div>
                <label className="block text-xs font-extrabold text-stone-700 mb-1">ゲームモード</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'hidden', label: '🎭 裏カタンモード', desc: '秘密の役職あり' },
                    { id: 'normal', label: '🏝️ 通常カタンモード', desc: '役職なし・王道ルール' },
                  ].map((gm) => (
                    <button
                      key={gm.id}
                      onClick={() =>
                        updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
                          gameMode: gm.id,
                        })
                      }
                      className={`p-2 rounded-xl border-2 text-left transition ${
                        (roomData.gameMode || 'hidden') === gm.id
                          ? 'border-amber-500 bg-white shadow-sm'
                          : 'border-transparent bg-amber-100/50 text-stone-600'
                      }`}
                    >
                      <div className="text-xs font-black">{gm.label}</div>
                      <div className="text-[10px] text-stone-500">{gm.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {(roomData.gameMode || 'hidden') === 'hidden' && (
                <div>
                  <label className="block text-xs font-extrabold text-stone-700 mb-1">役職の決定方式</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'random', label: '🎲 ランダム配布', desc: '人数分の役職をランダム配布' },
                      { id: 'draft', label: '🃏 一斉投票ドラフト', desc: '全6役職から希望選択（重複時再抽選）' },
                    ].map((m) => (
                      <button
                        key={m.id}
                        onClick={() =>
                          updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
                            roleMode: m.id,
                          })
                        }
                        className={`p-2 rounded-xl border-2 text-left transition ${
                          roomData.roleMode === m.id
                            ? 'border-amber-500 bg-white shadow-sm'
                            : 'border-transparent bg-amber-100/50 text-stone-600'
                        }`}
                      >
                        <div className="text-xs font-black">{m.label}</div>
                        <div className="text-[10px] text-stone-500">{m.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-extrabold text-stone-700 mb-1">ターン制限時間</label>
                <div className="grid grid-cols-3 gap-2">
                  {[45, 60, 90].map((sec) => (
                    <button
                      key={sec}
                      onClick={() =>
                        updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
                          turnTimeLimit: sec,
                        })
                      }
                      className={`py-1.5 rounded-xl border-2 text-xs font-black ${
                        roomData.turnTimeLimit === sec
                          ? 'border-amber-500 bg-white text-amber-800'
                          : 'border-transparent bg-amber-100/50 text-stone-600'
                      }`}
                    >
                      {sec}秒
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200 text-xs text-blue-900 font-bold mb-4 text-center">
              ホストが開始するのを待っています…（モード：{roomData.gameMode === 'normal' ? '🏝️ 通常カタン' : '🎭 裏カタン'}）
            </div>
          )}

          {isHost && (
            <button
              onClick={handleStartMatch}
              disabled={!canStart}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-black text-base shadow-lg disabled:opacity-40 transition"
            >
              {canStart ? `${roomData.players.length}人でゲームを開始する！` : `あと ${3 - roomData.players.length} 人必要です（CPU追加可）`}
            </button>
          )}
        </div>
      </div>
    );
  }

  // ==========================================
  // Screen 3: Simultaneous Voting Role Draft
  // ==========================================
  if (roomData.status === 'drafting' && me) {
    const roundPicks = roomData.draftRoundPicks || {};
    const myCurrentVote = roundPicks[myPlayerIdx] || null;
    const availablePool = roomData.draftPool || ALL_ROLE_KEYS;
    const votedCount = roomData.players.filter((p, idx) => Boolean(p.role) || Boolean(roundPicks[idx])).length;

    return (
      <div className="min-h-screen w-full bg-gradient-to-b from-[#0D47A1] to-[#1565C0] flex flex-col items-center justify-center p-4">
        <div className="max-w-lg w-full bg-[#FDFBF7] rounded-3xl shadow-2xl border-4 border-amber-400 p-5 sm:p-6 max-h-[92vh] overflow-y-auto">
          <div className="text-center mb-4">
            <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-black mb-1.5">
              🃏 全6役職 一斉投票ドラフト（第{roomData.draftRound || 1}ラウンド）
            </span>
            <h2 className="text-xl font-black text-stone-900">
              {me.role ? 'あなたの役職が確定しました！' : '希望する役職を1つ選んでください'}
            </h2>
            <p className="text-xs text-stone-500 mt-1">
              全員が同時に選択します。同じ役職を選んだ人がいた場合は、その人たちだけで残りの役職から再選択になります！
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mb-4">
            {roomData.players.map((p, idx) => {
              const isConfirmed = Boolean(p.role);
              const hasVotedThisRound = Boolean(roundPicks[idx]);
              return (
                <div
                  key={p.uid}
                  className={`px-2 py-1.5 rounded-xl border text-center text-[11px] font-bold ${
                    isConfirmed
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                      : hasVotedThisRound
                      ? 'bg-amber-50 border-amber-300 text-amber-800'
                      : 'bg-stone-100 border-stone-200 text-stone-500'
                  }`}
                >
                  <div className="truncate font-black">{p.name}</div>
                  <div>{isConfirmed ? '✅ 確定済' : hasVotedThisRound ? '🔒 投票済' : '⏳ 選択中'}</div>
                </div>
              );
            })}
          </div>

          {me.role ? (
            <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-400 text-center space-y-2 mb-3">
              <div className="text-4xl">{ROLES[me.role].icon}</div>
              <div className="text-lg font-black text-emerald-950">確定役職：{ROLES[me.role].name}</div>
              <p className="text-xs text-emerald-800 font-bold">
                他プレイヤーの再選択が完了するまでお待ちください（{votedCount}/{roomData.players.length}人完了）…
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {availablePool.map((rKey) => {
                const r = ROLES[rKey];
                const isSelected = myCurrentVote === rKey;
                return (
                  <button
                    key={rKey}
                    onClick={() => handleConfirmDraftPick(rKey)}
                    className={`w-full p-3.5 rounded-2xl border-2 text-left transition ${
                      isSelected
                        ? 'border-amber-500 bg-amber-50 shadow-md ring-2 ring-amber-300'
                        : 'border-stone-200 bg-white hover:border-amber-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-black text-base text-stone-900 flex items-center gap-2">
                        <span className="text-xl">{r.icon}</span>
                        {r.name}
                      </span>
                      {isSelected ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-white text-xs font-black">
                          投票済み（変更可）
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-600 text-xs font-bold">
                          これを選ぶ
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-emerald-800 font-semibold mb-1">＋ {r.merit}</p>
                    <p className="text-xs text-rose-800 font-semibold">ー {r.demerit}</p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==========================================
  // Screen 4: Main Game Board (100dvh Viewport)
  // ==========================================
  const board = roomData.board;
  const mySettlementCount = board.vertices.filter((v) => v.owner === myPlayerIdx && v.building === 'settlement').length;
  const myCityCount = board.vertices.filter((v) => v.owner === myPlayerIdx && v.building === 'city').length;
  const remainingSettlements = Math.max(0, MAX_SETTLEMENTS_PER_PLAYER - mySettlementCount);
  const remainingCities = Math.max(0, MAX_CITIES_PER_PLAYER - myCityCount);

  return (
    <div className="h-[100dvh] w-full overflow-hidden flex flex-col bg-[#0D47A1] select-none">
      {/* ========================================== */}
      {/* Top 1/4: Compact Player Summary & Header   */}
      {/* ========================================== */}
      <header className="w-full shrink-0 bg-[#FDFBF7] border-b-2 border-amber-400 px-2 py-1.5 sm:px-4 shadow-md z-20">
        <div className="flex items-center justify-between gap-1 mb-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-xs sm:text-sm font-black text-stone-900 truncate">
              {isNormalMode ? '🏝️ 通常カタン' : '🏝️ 裏カタン'}
            </span>
            <span className="text-[10px] font-mono bg-stone-200 px-1.5 py-0.5 rounded font-bold text-stone-700 shrink-0">
              ID:{roomId}
            </span>
            <span className="text-[10px] font-bold text-stone-500 hidden sm:inline">
              山札残り:{roomData.devDeck?.length || 0}枚
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => setShowDevSummaryModal(true)}
              className="px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-900 text-[10px] sm:text-xs font-black flex items-center gap-1"
              title="全体の資材流通数および開発カード割合を確認"
            >
              <ScrollText className="w-3.5 h-3.5" />
              <span>内訳</span>
            </button>
            <button
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                localStorage.setItem('uracatan_sound', next ? 'on' : 'off');
              }}
              className={`p-1.5 rounded-lg border text-xs font-bold ${
                soundEnabled ? 'bg-amber-100 border-amber-300 text-amber-800' : 'bg-stone-100 border-stone-300 text-stone-400'
              }`}
              title={soundEnabled ? '通知音 ON' : '通知音 OFF'}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => setRulesModal(true)}
              className="px-2 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 border border-stone-300 text-[10px] sm:text-xs font-bold text-stone-700 flex items-center gap-1"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">役職一覧</span>
            </button>
          </div>
        </div>

        {/* Dynamic 3 or 4 Player Summary Bar */}
        <div className={`grid ${roomData.players.length === 3 ? 'grid-cols-3' : 'grid-cols-4'} gap-1.5`}>
          {roomData.players.map((p, idx) => {
            const col = PLAYER_COLORS[p.colorIdx];
            const isActive = roomData.currentTurn === idx;
            const totalCards = RESOURCES.reduce((s, r) => s + (p.resources[r] || 0), 0);
            const publicVP = calculatePlayerVP(idx, roomData, false);
            const trueVP = idx === myPlayerIdx ? calculatePlayerVP(idx, roomData, true) : publicVP;
            const canSpy = !isNormalMode && me?.role === 'fortuneteller' && idx !== myPlayerIdx && p.role !== 'purist';
            const canSeeExactCardCount =
              idx === myPlayerIdx || (!isNormalMode && me?.role === 'knight' && p.role !== 'purist');
            const longestRoadLen = calculateLongestRoadForPlayer(idx, board);

            return (
              <div
                key={p.uid}
                onClick={() => setShowPlayerScoreModal(idx)}
                className={`rounded-xl px-2 py-1.5 border-2 transition relative cursor-pointer hover:border-amber-400 active:scale-[0.98] ${
                  isActive
                    ? 'bg-amber-50 border-amber-500 shadow-sm ring-2 ring-amber-300'
                    : 'bg-white border-stone-200'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-0.5">
                  <span
                    className="w-3 h-3 rounded-full shrink-0 shadow-xs"
                    style={{ backgroundColor: col.hex }}
                  />
                  <span className="text-xs sm:text-sm font-black text-stone-900 truncate flex-1 flex items-center gap-0.5">
                    {p.isBot && <Bot className="w-3.5 h-3.5 text-indigo-600 shrink-0" />}
                    <span className="truncate">{p.name}</span>
                  </span>
                  <span className="text-xs sm:text-sm font-black text-amber-800 shrink-0 bg-amber-100/80 px-1.5 rounded">
                    {idx === myPlayerIdx ? `${trueVP}VP` : `${publicVP}VP`}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[10px] text-stone-600 font-bold">
                  <span title={canSeeExactCardCount ? '手札枚数' : '他プレイヤーの手札枚数は非公開'}>
                    🃏{canSeeExactCardCount ? totalCards : '？'}
                  </span>
                  <span
                    className={
                      roomData.longestRoadOwner === idx
                        ? 'text-amber-700 font-black'
                        : 'text-stone-600'
                    }
                    title="現在の最長連続道路の長さ"
                  >
                    🛣️{longestRoadLen}
                  </span>
                  <span>⚔️{p.knightsPlayed || 0}</span>
                  {roomData.longestRoadOwner === idx && <span title="街道王 (+2VP)">👑</span>}
                  {roomData.largestArmyOwner === idx && <span title="騎士王 (+2VP)">🛡️</span>}
                  {canSpy && (
                    <span className="text-purple-600" title="占い師：開発カード透視">
                      <Eye className="w-3 h-3 inline" />
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </header>

      {/* ========================================== */}
      {/* Middle 2/4: Full-Width Scalable SVG Board  */}
      {/* ========================================== */}
      <main className="flex-1 w-full min-h-0 relative flex flex-col items-center justify-between overflow-hidden bg-gradient-to-b from-[#1565C0] to-[#0D47A1] px-2 pt-1.5 pb-1 sm:px-4">
        {/* Turn Status & Timer Bar */}
        <div className="w-full shrink-0 z-20 flex flex-col items-center gap-1 mb-0.5">
          <div className="bg-[#FDFBF7]/95 backdrop-blur-md border-2 border-amber-400 shadow-md rounded-2xl px-3 py-1 flex items-center justify-between gap-2 max-w-full">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: PLAYER_COLORS[activePlayer?.colorIdx ?? roomData.currentTurn]?.hex }}
              />
              <span className="text-xs sm:text-sm font-black text-stone-800 truncate">
                {roomData.phase === 'setup_settlement' && `${activePlayer?.name}：開拓地を配置（2回タップ確定）`}
                {roomData.phase === 'purist_first_res' && `${activePlayer?.name}：初回ボーナス資源を1枚選択`}
                {roomData.phase === 'setup_road' && `${activePlayer?.name}：開拓地に隣接する道を配置`}
                {roomData.phase === 'roll' && `${activePlayer?.name} のターン：サイコロを振ってください`}
                {roomData.phase === 'discard' && '💥 バースト発生！対象者は手札を破棄してください'}
                {roomData.phase === 'robber_move' &&
                  (previewTarget?.type === 'robber_move'
                    ? `🦹 ${activePlayer?.name}：このマスへ移動しますか？（もう一度タップで確定）`
                    : `${activePlayer?.name}：盗賊を移動させる土地をタップ（2回タップ確定）`)}
                {roomData.phase === 'robber_steal' && `${activePlayer?.name}：資源を奪う相手を選択`}
                {roomData.phase === 'knight_roll' && '⚔️ 騎士能力判定：2d6で9以上なら2枚強奪！'}
                {roomData.phase === 'free_roads' && `🛣️ ボーナス街道を配置（残り ${roomData.freeRoadsRemaining}本）`}
                {roomData.phase === 'ft_vp_reward' && '🔮 占い師効果：銀行から好きな資源を2枚獲得'}
                {roomData.phase === 'main' &&
                  (buildMode
                    ? `🔨 建設モード（${buildMode === 'road' ? '街道' : buildMode === 'settlement' ? '開拓地' : '都市'}）：光る場所を2回タップ`
                    : `${activePlayer?.name} のメインフェイズ`)}
              </span>
            </div>

            {isHumanTurnCountdown && (
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-mono font-black flex items-center gap-1 shrink-0 ${
                  isUrgentTenSec
                    ? timeLeftSec <= 3
                      ? 'bg-red-600 text-white ring-2 ring-yellow-300 animate-bounce'
                      : 'bg-rose-600 text-white animate-pulse'
                    : 'bg-stone-800 text-amber-300'
                }`}
              >
                <Hourglass className="w-3.5 h-3.5" />
                {isUrgentTenSec ? `残り${timeLeftSec}秒！` : `${timeLeftSec}s`}
              </span>
            )}
          </div>

          {activePlayer?.isBot && roomData.status === 'playing' && (
            <div className="bg-indigo-950/90 text-indigo-100 border border-indigo-400/60 shadow-md rounded-full px-3 py-0.5 flex items-center gap-2 text-[11px] font-bold">
              <Bot className="w-3.5 h-3.5 text-amber-300 animate-bounce shrink-0" />
              <span>{botStatusText || 'CPU思考中…'}</span>
              {botElapsedSec >= 3 && roomData.hostUid === user?.uid && (
                <button
                  onClick={() => handleTurnTimeout()}
                  className="ml-1 px-2 py-0.5 rounded-full bg-amber-500 hover:bg-amber-600 text-stone-950 font-black text-[10px]"
                >
                  進行する
                </button>
              )}
            </div>
          )}
        </div>

        {/* Dice Roll Result Toast */}
        {diceToast && (
          <div className="absolute top-12 z-30 bg-stone-900/95 text-white px-4 py-2 rounded-2xl border-2 border-amber-400 shadow-2xl flex items-center gap-3 animate-bounce pointer-events-none">
            <span className="text-2xl font-black text-amber-400">{diceToast.sum}</span>
            <div className="text-xs">
              <div className="font-bold">{diceToast.rollerName} の出目</div>
              <div className="text-stone-300">🎲 {diceToast.d1} + 🎲 {diceToast.d2}</div>
            </div>
          </div>
        )}

        {/* Interactive SVG Catan Island */}
        <div
          onWheel={(e) => {
            e.preventDefault();
            const delta = e.deltaY < 0 ? 0.18 : -0.18;
            setBoardZoom((prev) => {
              const next = Math.min(2.6, Math.max(1, Math.round((prev + delta) * 100) / 100));
              if (next === 1) {
                setBoardPan({ x: 0, y: 0 });
              }
              return next;
            });
          }}
          onMouseDown={(e) => {
            if (boardZoom <= 1) return;
            isPanningRef.current = true;
            didPanDragRef.current = false;
            panStartRef.current = { x: e.clientX - boardPan.x, y: e.clientY - boardPan.y };
          }}
          onMouseMove={(e) => {
            if (!isPanningRef.current) return;
            const nextX = e.clientX - panStartRef.current.x;
            const nextY = e.clientY - panStartRef.current.y;
            if (Math.hypot(nextX - boardPan.x, nextY - boardPan.y) > 4) {
              didPanDragRef.current = true;
            }
            const maxOffset = (boardZoom - 1) * 220;
            setBoardPan({
              x: Math.max(-maxOffset, Math.min(maxOffset, nextX)),
              y: Math.max(-maxOffset, Math.min(maxOffset, nextY)),
            });
          }}
          onMouseUp={() => {
            isPanningRef.current = false;
          }}
          onMouseLeave={() => {
            isPanningRef.current = false;
          }}
          onClickCapture={(e) => {
            if (didPanDragRef.current) {
              e.stopPropagation();
              didPanDragRef.current = false;
            }
          }}
          className={`flex-1 w-full min-h-0 flex items-center justify-center relative overflow-hidden ${
            boardZoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''
          }`}
        >
          {boardZoom > 1 && (
            <button
              onClick={() => {
                setBoardZoom(1);
                setBoardPan({ x: 0, y: 0 });
              }}
              className="absolute bottom-2 right-2 z-20 px-2.5 py-1 rounded-full bg-stone-900/90 hover:bg-stone-800 text-amber-300 border border-amber-400/70 text-[11px] font-black shadow-lg flex items-center gap-1"
              title="ズームを元のサイズに戻す"
            >
              <span>🔍 {Math.round(boardZoom * 100)}%</span>
              <span className="text-white/80 text-[10px]">(リセット)</span>
            </button>
          )}
          <svg
            viewBox="-280 -248 560 496"
            preserveAspectRatio="xMidYMid meet"
            style={{
              transform: `translate(${boardPan.x}px, ${boardPan.y}px) scale(${boardZoom})`,
              transformOrigin: 'center center',
            }}
            className="w-[95%] h-[96%] max-w-[580px] max-h-[500px] touch-manipulation transition-transform duration-75 ease-out"
          >
            <defs>
              <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="2" stdDeviation="2" floodOpacity="0.4" />
              </filter>
            </defs>

            {/* Ports (Tappable for detailed explanation) */}
            {board.ports.map((port) => {
              const pLabel = port.type === '3:1' ? '3:1' : `2:1 ${RESOURCE_LABELS[port.type]?.icon || ''}`;
              return (
                <g
                  key={`port-${port.id}`}
                  onClick={() => setSelectedPortInfo(port)}
                  className="cursor-pointer"
                >
                  <line x1={port.ex1} y1={port.ey1} x2={port.x} y2={port.y} stroke="#FFE082" strokeWidth="2.5" strokeDasharray="3,3" />
                  <line x1={port.ex2} y1={port.ey2} x2={port.x} y2={port.y} stroke="#FFE082" strokeWidth="2.5" strokeDasharray="3,3" />
                  <circle cx={port.x} cy={port.y} r="15" fill="#FFF8E1" stroke="#FFA000" strokeWidth="2" />
                  <text
                    x={port.x}
                    y={port.y + 3.5}
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="900"
                    fill="#5D4037"
                  >
                    {pLabel}
                  </text>
                  <circle cx={port.x} cy={port.y} r="20" fill="transparent" />
                </g>
              );
            })}

            {/* 19 Hex Tiles */}
            {board.hexes.map((hex) => {
              const t = TERRAINS[hex.terrain];
              const points = [];
              for (let i = 0; i < 6; i++) {
                const rad = (Math.PI / 180) * (60 * i - 30);
                points.push(`${hex.x + HEX_SIZE * Math.cos(rad)},${hex.y + HEX_SIZE * Math.sin(rad)}`);
              }
              const isRobberHere = board.robberHexId === hex.id;
              const isRobberTargetable = isMyTurn && roomData.phase === 'robber_move' && !isRobberHere;
              const isRobberPreviewed =
                isRobberTargetable && previewTarget?.type === 'robber_move' && previewTarget?.id === hex.id;
              const isHighProb = hex.number === 6 || hex.number === 8;

              return (
                <g
                  key={`hex-${hex.id}`}
                  onClick={() => {
                    if (isRobberTargetable) {
                      if (previewTarget?.type === 'robber_move' && previewTarget?.id === hex.id) {
                        executeMoveRobber(hex.id);
                      } else {
                        setPreviewTarget({ type: 'robber_move', id: hex.id });
                      }
                    }
                  }}
                  className={isRobberTargetable ? 'cursor-pointer' : ''}
                >
                  <polygon
                    points={points.join(' ')}
                    fill={t.fill}
                    stroke={isRobberPreviewed ? '#00E676' : isRobberTargetable ? '#FFEB3B' : '#FFF8E1'}
                    strokeWidth={isRobberPreviewed ? 5 : isRobberTargetable ? 3.5 : 2.5}
                  />
                  {isRobberPreviewed && (
                    <polygon
                      points={points.join(' ')}
                      fill="#00E676"
                      fillOpacity="0.24"
                      pointerEvents="none"
                    />
                  )}
                  <text
                    x={hex.x}
                    y={hex.y - 20}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="bold"
                    fill="rgba(255,255,255,0.9)"
                  >
                    {t.name}
                  </text>

                  {hex.number && (
                    <g>
                      <circle
                        cx={hex.x}
                        cy={hex.y + 4}
                        r="16.5"
                        fill="#FDFBF7"
                        stroke={isHighProb ? '#D32F2F' : '#8D6E63'}
                        strokeWidth={isHighProb ? 2.5 : 1.5}
                      />
                      <text
                        x={hex.x}
                        y={hex.y + 6.5}
                        textAnchor="middle"
                        fontSize="13.5"
                        fontWeight="900"
                        fill={isHighProb ? '#D32F2F' : '#212121'}
                      >
                        {hex.number}
                      </text>
                      {(() => {
                        const pips = getNumberPips(hex.number);
                        const dotSpacing = 3.4;
                        const startX = hex.x - ((pips - 1) * dotSpacing) / 2;
                        return Array.from({ length: pips }).map((_, dotIdx) => (
                          <circle
                            key={`pip-${hex.id}-${dotIdx}`}
                            cx={startX + dotIdx * dotSpacing}
                            cy={hex.y + 13}
                            r="1.25"
                            fill={isHighProb ? '#D32F2F' : '#5D4037'}
                          />
                        ));
                      })()}
                    </g>
                  )}

                  {isRobberHere && (
                    <g filter="url(#shadow)">
                      <circle cx={hex.x} cy={hex.y + 4} r="17" fill="#212121" stroke="#FF5252" strokeWidth="2.5" />
                      <text x={hex.x} y={hex.y + 10} textAnchor="middle" fontSize="16">
                        🦹
                      </text>
                    </g>
                  )}

                  {isRobberPreviewed && (
                    <g pointerEvents="none">
                      <circle cx={hex.x} cy={hex.y + 4} r="18" fill="#1B5E20" fillOpacity="0.92" stroke="#00E676" strokeWidth="2.5" strokeDasharray="3,2" />
                      <text x={hex.x} y={hex.y + 9} textAnchor="middle" fontSize="14">
                        🦹?
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* 72 Edges (Roads) */}
            {board.edges.map((edge) => {
              const vStart = board.vertices[edge.v1] || { x: edge.x1, y: edge.y1 };
              const vEnd = board.vertices[edge.v2] || { x: edge.x2, y: edge.y2 };
              const hasOwner = typeof edge.owner === 'number' && edge.owner >= 0;
              const isRoadPhase =
                isMyTurn &&
                (roomData.phase === 'setup_road' ||
                  roomData.phase === 'free_roads' ||
                  (roomData.phase === 'main' && buildMode === 'road'));

              const isValid =
                isRoadPhase &&
                canBuildRoadAt(edge, myPlayerIdx, roomData.phase === 'setup_road' ? roomData.lastSetupVertexId : null);
              const isPreview = previewTarget?.type === 'road' && previewTarget?.id === edge.id;

              if (!hasOwner && !isValid) return null;

              const ownerPlayer = hasOwner ? roomData.players[edge.owner] : null;
              const ownerCol = ownerPlayer ? PLAYER_COLORS[ownerPlayer.colorIdx] : null;
              return (
                <g
                  key={`edge-${edge.id}`}
                  onClick={() => {
                    if (!isValid) return;
                    if (isPreview) {
                      executeBuildRoad(edge.id, roomData.phase === 'setup_road', roomData.phase === 'free_roads');
                    } else {
                      setPreviewTarget({ type: 'road', id: edge.id });
                    }
                  }}
                  className={isValid ? 'cursor-pointer' : ''}
                >
                  {hasOwner && ownerCol ? (
                    <g>
                      <line
                        x1={vStart.x}
                        y1={vStart.y}
                        x2={vEnd.x}
                        y2={vEnd.y}
                        stroke="#111827"
                        strokeWidth="12"
                        strokeLinecap="round"
                      />
                      <line
                        x1={vStart.x}
                        y1={vStart.y}
                        x2={vEnd.x}
                        y2={vEnd.y}
                        stroke="#FFFFFF"
                        strokeWidth="9.2"
                        strokeLinecap="round"
                      />
                      <line
                        x1={vStart.x}
                        y1={vStart.y}
                        x2={vEnd.x}
                        y2={vEnd.y}
                        stroke={ownerCol.hex}
                        strokeWidth="6.5"
                        strokeLinecap="round"
                      />
                    </g>
                  ) : (
                    <g>
                      <line
                        x1={vStart.x}
                        y1={vStart.y}
                        x2={vEnd.x}
                        y2={vEnd.y}
                        stroke={isPreview ? '#00E676' : 'rgba(255, 235, 59, 0.85)'}
                        strokeWidth={isPreview ? '10' : '7'}
                        strokeLinecap="round"
                        strokeDasharray={isPreview ? 'none' : '4,4'}
                      />
                      <line
                        x1={vStart.x}
                        y1={vStart.y}
                        x2={vEnd.x}
                        y2={vEnd.y}
                        stroke="transparent"
                        strokeWidth="22"
                      />
                    </g>
                  )}
                </g>
              );
            })}

            {/* 54 Vertices (Settlements & Cities) */}
            {board.vertices.map((v) => {
              const isSettlePhase =
                isMyTurn &&
                (roomData.phase === 'setup_settlement' || (roomData.phase === 'main' && buildMode === 'settlement'));
              const isCityPhase = isMyTurn && roomData.phase === 'main' && buildMode === 'city';

              const validSettle = isSettlePhase && canBuildSettlementAt(v, myPlayerIdx, roomData.phase === 'setup_settlement');
              const validCity = isCityPhase && canUpgradeCityAt(v, myPlayerIdx);
              const isValid = validSettle || validCity;
              const isPreview =
                (previewTarget?.type === 'settlement' || previewTarget?.type === 'city') && previewTarget?.id === v.id;

              if (v.owner === null && !isValid) return null;

              const ownerCol = v.owner !== null ? PLAYER_COLORS[roomData.players[v.owner]?.colorIdx] : null;

              return (
                <g
                  key={`vertex-${v.id}`}
                  onClick={() => {
                    if (!isValid) return;
                    const tType = validCity ? 'city' : 'settlement';
                    if (isPreview) {
                      if (validCity) {
                        executeUpgradeCity(v.id);
                      } else {
                        executeBuildSettlement(v.id, roomData.phase === 'setup_settlement');
                      }
                    } else {
                      setPreviewTarget({ type: tType, id: v.id });
                    }
                  }}
                  className={isValid ? 'cursor-pointer' : ''}
                >
                  {v.owner !== null && ownerCol && v.building === 'settlement' && (
                    <g filter="url(#shadow)">
                      <polygon
                        points={`${v.x},${v.y - 12} ${v.x + 11},${v.y - 3} ${v.x + 11},${v.y + 10} ${v.x - 11},${v.y + 10} ${v.x - 11},${v.y - 3}`}
                        fill={ownerCol.hex}
                        stroke="#111827"
                        strokeWidth="4.2"
                        strokeLinejoin="round"
                      />
                      <polygon
                        points={`${v.x},${v.y - 11} ${v.x + 10},${v.y - 2} ${v.x + 10},${v.y + 9} ${v.x - 10},${v.y + 9} ${v.x - 10},${v.y - 2}`}
                        fill={ownerCol.hex}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                    </g>
                  )}

                  {v.owner !== null && ownerCol && v.building === 'city' && (
                    <g filter="url(#shadow)">
                      <rect
                        x={v.x - 13}
                        y={v.y - 11}
                        width="26"
                        height="22"
                        rx="4"
                        fill={ownerCol.hex}
                        stroke="#111827"
                        strokeWidth="4.5"
                      />
                      <rect
                        x={v.x - 12}
                        y={v.y - 10}
                        width="24"
                        height="20"
                        rx="3.5"
                        fill={ownerCol.hex}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <text x={v.x} y={v.y + 4.5} textAnchor="middle" fontSize="12" fontWeight="900" fill="#FFF">
                        🏰
                      </text>
                    </g>
                  )}

                  {isValid && (
                    <circle
                      cx={v.x}
                      cy={v.y}
                      r={isPreview ? '13' : '10'}
                      fill={isPreview ? '#00E676' : 'rgba(255, 235, 59, 0.9)'}
                      stroke="#1B5E20"
                      strokeWidth="2.5"
                    />
                  )}
                  {isValid && (
                    <circle cx={v.x} cy={v.y} r="18" fill="transparent" />
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </main>

      {/* ========================================== */}
      {/* Bottom 1/4: Hand Cards, Role & Action Dock */}
      {/* ========================================== */}
      <footer className="w-full shrink-0 bg-[#FDFBF7] border-t-2 border-amber-400 px-2.5 py-2 sm:px-4 shadow-2xl z-20">
        {/* Compact Latest Log Strip & Remaining Pieces Counter */}
        <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px] bg-stone-100 px-2.5 py-1 rounded-lg border border-stone-200">
          <button
            onClick={() => setShowLogsModal(true)}
            className="truncate font-semibold text-stone-700 hover:text-amber-900 flex-1 text-left flex items-center gap-1.5 min-w-0"
            title="タップして全ログ履歴を表示"
          >
            <span className="truncate flex-1">
              📜 {roomData.logs?.[roomData.logs.length - 1] || 'ゲーム進行中'}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-stone-200 hover:bg-amber-200 text-stone-700 font-black text-[9px] shrink-0">
              履歴({roomData.logs?.length || 0})
            </span>
          </button>
          <div className="flex items-center gap-1.5 shrink-0 font-black text-[10px]">
            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300">
              🏠残り{remainingSettlements}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900 border border-indigo-300">
              🏰残り{remainingCities}
            </span>
          </div>
        </div>

        {/* 5 Resource Cards Row */}
        {me && (
          <div className="grid grid-cols-5 gap-1.5 mb-2">
            {RESOURCES.map((r) => {
              const info = RESOURCE_LABELS[r];
              const count = me.resources?.[r] || 0;
              return (
                <div
                  key={r}
                  className={`rounded-xl py-1 px-1 border-2 ${info.bg} ${info.border} flex flex-col items-center justify-center shadow-xs`}
                >
                  <div className="flex items-center gap-0.5">
                    <span className="text-sm sm:text-base">{info.icon}</span>
                    <span className={`text-sm sm:text-base font-black ${info.text}`}>{count}</span>
                  </div>
                  <span className={`text-[9px] font-extrabold ${info.text}`}>{info.name}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Primary Action Buttons Dock (5 Separate Buttons) */}
        <div className="grid grid-cols-5 gap-1.5">
          {/* 1. Secret Role Check Button */}
          <button
            onClick={() => setSelectedRoleModal(true)}
            className="py-2.5 px-1 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-black text-[10px] sm:text-xs shadow flex flex-col items-center justify-center gap-0.5 active:scale-95 transition"
          >
            <span>{isNormalMode ? '🏝️ 通常' : `${myRoleObj?.icon || '🎭'} 役職`}</span>
            <span className="text-[9px] text-purple-200 truncate max-w-full">
              {isNormalMode ? 'ルール' : myRoleObj?.name || '確認'}
            </span>
          </button>

          {/* 2. Trade Button */}
          <button
            disabled={!isMyTurn || roomData.phase !== 'main'}
            onClick={() => setShowTradeModal(true)}
            className="py-2.5 px-1 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-[10px] sm:text-xs shadow flex flex-col items-center justify-center gap-0.5 disabled:opacity-40 active:scale-95 transition"
          >
            <ArrowRightLeft className="w-4 h-4" />
            <span>交易</span>
          </button>

          {/* 3. Build Menu Button */}
          <button
            disabled={!isMyTurn || roomData.phase !== 'main'}
            onClick={() => setShowBuildDrawer(true)}
            className="py-2.5 px-1 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-[10px] sm:text-xs shadow flex flex-col items-center justify-center gap-0.5 disabled:opacity-40 active:scale-95 transition"
          >
            <Hammer className="w-4 h-4" />
            <span>建設</span>
          </button>

          {/* 4. Development Cards Button */}
          <button
            onClick={() => setShowDevModal(true)}
            className="py-2.5 px-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-[10px] sm:text-xs shadow flex flex-col items-center justify-center gap-0.5 active:scale-95 transition relative"
          >
            <ScrollText className="w-4 h-4" />
            <span>開発札</span>
            {((me?.devCards?.length || 0) + (me?.newDevCards?.length || 0)) > 0 && (
              <span className="absolute -top-1 -right-1 px-1.5 py-0.2 rounded-full bg-amber-400 text-stone-950 font-black text-[9px] border border-white shadow">
                {(me?.devCards?.length || 0) + (me?.newDevCards?.length || 0)}
              </span>
            )}
          </button>

          {/* 5. Dice Roll / End Turn Primary Button */}
          {isMyTurn && roomData.phase === 'roll' ? (
            <button
              onClick={() => handleRollDice(null)}
              className="py-2.5 px-1 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-black text-[10px] sm:text-xs shadow-lg flex flex-col items-center justify-center gap-0.5 animate-pulse active:scale-95"
            >
              <Dice5 className="w-4 h-4" />
              <span>振る！</span>
            </button>
          ) : isMyTurn && roomData.phase === 'main' ? (
            <button
              onClick={() => handleEndTurn(false)}
              className="py-2.5 px-1 rounded-xl bg-stone-800 hover:bg-stone-900 text-amber-300 font-black text-[10px] sm:text-xs shadow flex flex-col items-center justify-center gap-0.5 active:scale-95"
            >
              <Check className="w-4 h-4" />
              <span>終了</span>
            </button>
          ) : (
            <button
              disabled
              className="py-2.5 px-1 rounded-xl bg-stone-200 text-stone-400 font-black text-[10px] sm:text-xs flex flex-col items-center justify-center gap-0.5 opacity-60"
            >
              <Hourglass className="w-4 h-4" />
              <span>待機中</span>
            </button>
          )}
        </div>
      </footer>

      {/* ========================================== */}
      {/* Modals & Drawers                           */}
      {/* ========================================== */}

      {/* Port Explanation Modal */}
      {selectedPortInfo && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#FDFBF7] rounded-3xl max-w-sm w-full p-5 border-4 border-amber-500 shadow-2xl">
            {(() => {
              const isGeneral = selectedPortInfo.type === '3:1';
              const resInfo = !isGeneral ? RESOURCE_LABELS[selectedPortInfo.type] : null;
              const connectedOwners = new Set();
              board.vertices.forEach((v) => {
                if (
                  v.owner !== null &&
                  ((Math.hypot(v.x - selectedPortInfo.ex1, v.y - selectedPortInfo.ey1) < 2) ||
                    (Math.hypot(v.x - selectedPortInfo.ex2, v.y - selectedPortInfo.ey2) < 2))
                ) {
                  connectedOwners.add(v.owner);
                }
              });
              const ownerList = Array.from(connectedOwners);

              return (
                <>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-black px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                      ⚓ 港（貿易ボーナス）の説明
                    </span>
                    <button
                      onClick={() => setSelectedPortInfo(null)}
                      className="p-1 rounded-full bg-stone-200 hover:bg-stone-300"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="text-center mb-3">
                    <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-amber-100 border-4 border-amber-500 text-2xl font-black text-stone-900 shadow-inner mb-2">
                      {isGeneral ? '3:1' : `2:1 ${resInfo?.icon}`}
                    </div>
                    <h3 className="text-xl font-black text-stone-900">
                      {isGeneral ? '一般港（3：1 貿易）' : `${resInfo?.name}の専門港（2：1 貿易）`}
                    </h3>
                  </div>

                  <div className="space-y-2.5 text-xs mb-4">
                    <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-stone-800 leading-relaxed">
                      <span className="font-black text-amber-950 block mb-1">📜 効果と使い方</span>
                      {isGeneral ? (
                        <p>
                          この港と点線でつながっている<strong>2つの頂点のどちらか</strong>に自分の開拓地または都市を建てると、通常の「4：1貿易」が<strong>「同じ資源 3枚 → 好きな資源 1枚」</strong>に割引されます！
                        </p>
                      ) : (
                        <p>
                          この港と点線でつながっている<strong>2つの頂点のどちらか</strong>に自分の開拓地または都市を建てると、<strong>「{resInfo?.icon}{resInfo?.name} 2枚 → 好きな資源 1枚」</strong>の超お得レートで銀行と交換できるようになります！
                        </p>
                      )}
                    </div>

                    <div className="p-2.5 rounded-2xl bg-white border border-stone-200 flex items-center justify-between">
                      <span className="font-bold text-stone-600">現在の港の利用者</span>
                      {ownerList.length > 0 ? (
                        <div className="flex items-center gap-1.5">
                          {ownerList.map((oIdx) => {
                            const ownerP = roomData.players[oIdx];
                            const col = PLAYER_COLORS[ownerP?.colorIdx ?? oIdx];
                            return (
                              <span
                                key={oIdx}
                                className="px-2 py-0.5 rounded-full text-white font-black text-[11px] flex items-center gap-1"
                                style={{ backgroundColor: col?.hex }}
                              >
                                {ownerP?.name}
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <span className="font-black text-stone-400">未所有（誰でも建設可能）</span>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={() => setSelectedPortInfo(null)}
                    className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-sm shadow"
                  >
                    閉じる
                  </button>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Alchemist Special Roll Bar */}
      {isMyTurn &&
        roomData.phase === 'roll' &&
        !isNormalMode &&
        me?.role === 'alchemist' &&
        (me.alchemistUsesLeft || 0) > 0 && (
          <div className="fixed bottom-32 left-1/2 -translate-x-1/2 z-30 bg-indigo-950/95 text-white border-2 border-indigo-400 rounded-2xl p-3 shadow-2xl max-w-sm w-[92%]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-black text-indigo-200">
                🏛️ 錬金術師の能力（残り {me.alchemistUsesLeft}回）
              </span>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={alchemistRoll}
                onChange={(e) => setAlchemistRoll(Number(e.target.value))}
                className="bg-indigo-900 border border-indigo-400 rounded-xl px-3 py-2 text-sm font-black text-white"
              >
                {[2, 3, 4, 5, 6, 8, 9, 10, 11, 12].map((n) => (
                  <option key={n} value={n}>
                    出目「{n}」を錬成
                  </option>
                ))}
              </select>
              <button
                onClick={() => handleRollDice(alchemistRoll)}
                className="flex-1 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-stone-950 font-black text-xs shadow"
              >
                この出目で確定！
              </button>
            </div>
          </div>
        )}

      {/* Secret Role Modal */}
      {selectedRoleModal && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#FDFBF7] rounded-3xl max-w-sm w-full p-5 border-4 border-purple-500 shadow-2xl">
            {isNormalMode ? (
              <>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-black px-2.5 py-1 rounded-full bg-blue-100 text-blue-800">
                    🏝️ 通常カタンモード
                  </span>
                  <button onClick={() => setSelectedRoleModal(false)} className="p-1 rounded-full bg-stone-200">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="text-center mb-4">
                  <div className="text-5xl mb-2">🏆</div>
                  <h3 className="text-xl font-black text-stone-900">役職なし・王道10点勝負</h3>
                  <p className="text-xs text-stone-600 mt-2">
                    このルームは通常カタンモードです。特殊能力や役職デメリットはなく、開拓・都市化・交易・最長交易路・最大騎士力で10勝利点を目指します！
                  </p>
                </div>
                <button
                  onClick={() => setSelectedRoleModal(false)}
                  className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-black text-sm"
                >
                  閉じる
                </button>
              </>
            ) : myRoleObj ? (
              <>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-black px-2.5 py-1 rounded-full bg-purple-100 text-purple-800">
                    🎭 あなたの秘密役職（他者非公開）
                  </span>
                  <button onClick={() => setSelectedRoleModal(false)} className="p-1 rounded-full bg-stone-200">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="text-center mb-4">
                  <div className="text-5xl mb-2">{myRoleObj.icon}</div>
                  <h3 className="text-2xl font-black text-stone-900">{myRoleObj.name}</h3>
                </div>
                <div className="space-y-2.5 text-xs mb-4">
                  <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold">
                    <span className="font-black block mb-0.5">＋ メリット能力</span>
                    {myRoleObj.merit}
                  </div>
                  <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 font-semibold">
                    <span className="font-black block mb-0.5">ー デメリット制約</span>
                    {myRoleObj.demerit}
                  </div>
                </div>
                <button
                  onClick={() => setSelectedRoleModal(false)}
                  className="w-full py-2.5 rounded-xl bg-purple-700 text-white font-black text-sm"
                >
                  閉じる
                </button>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Purist (貴族) First Settlement Resource Choice Modal */}
      {isMyTurn && roomData.phase === 'purist_first_res' && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#FDFBF7] rounded-3xl max-w-sm w-full p-5 border-4 border-emerald-500 shadow-2xl">
            <h3 className="font-black text-lg text-emerald-900 flex items-center gap-2 mb-1">
              👑 貴族：初回資源選択
            </h3>
            <p className="text-xs text-stone-600 mb-3">
              1つ目の開拓地配置ボーナスとして、銀行から好きな資源を1枚獲得できます。
            </p>
            <div className="grid grid-cols-5 gap-1.5 mb-4">
              {RESOURCES.map((r) => (
                <button
                  key={r}
                  disabled={bankSupply[r] === 0}
                  onClick={() => setPuristFirstPickSelection(r)}
                  className={`py-2 rounded-xl border-2 font-black text-xs flex flex-col items-center ${
                    puristFirstPickSelection === r
                      ? 'border-emerald-600 bg-emerald-100 text-emerald-900'
                      : 'border-stone-200 bg-white text-stone-700'
                  } disabled:opacity-35`}
                >
                  <span className="text-base">{RESOURCE_LABELS[r].icon}</span>
                  <span className="text-[10px]">{RESOURCE_LABELS[r].name}</span>
                </button>
              ))}
            </div>
            <button
              onClick={() => executePuristFirstResource(puristFirstPickSelection, myPlayerIdx)}
              className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm shadow-lg"
            >
              {RESOURCE_LABELS[puristFirstPickSelection].name} を獲得する
            </button>
          </div>
        </div>
      )}

      {/* Fortune Teller (占い師) Victory Point Card 2-Resource Conversion Modal */}
      {isMyTurn && roomData.phase === 'ft_vp_reward' && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#FDFBF7] rounded-3xl max-w-sm w-full p-5 border-4 border-purple-500 shadow-2xl">
            <h3 className="font-black text-lg text-purple-900 flex items-center gap-2 mb-1">
              🔮 占い師：勝利点カード変換（2枚獲得）
            </h3>
            <p className="text-xs text-stone-600 mb-3">
              「勝利点」開発カードを引いたため、勝利点にならない代わりに銀行から好きな資源を<strong>2枚</strong>獲得できます（同じ資源2枚も選択可能）。
            </p>
            <div className="space-y-2.5 mb-4">
              {[0, 1].map((slot) => (
                <div key={slot}>
                  <span className="text-[11px] font-black text-purple-800 block mb-1">
                    {slot === 0 ? '1枚目の資源' : '2枚目の資源'}
                  </span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {RESOURCES.map((r) => {
                      const alreadyPicked = slot === 1 && ftVpPickSelection[0] === r ? 1 : 0;
                      const outOfStock = (bankSupply[r] || 0) <= alreadyPicked;
                      return (
                        <button
                          key={r}
                          disabled={outOfStock}
                          onClick={() => {
                            const next = [...ftVpPickSelection];
                            next[slot] = r;
                            setFtVpPickSelection(next);
                          }}
                          className={`py-2 rounded-xl border-2 font-black text-xs flex flex-col items-center ${
                            ftVpPickSelection[slot] === r
                              ? 'border-purple-600 bg-purple-100 text-purple-900'
                              : 'border-stone-200 bg-white text-stone-700'
                          } disabled:opacity-35`}
                        >
                          <span className="text-base">{RESOURCE_LABELS[r].icon}</span>
                          <span className="text-[10px]">{RESOURCE_LABELS[r].name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <button
              onClick={() => executeFortuneTellerVpReward(ftVpPickSelection, myPlayerIdx)}
              className="w-full py-3 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-black text-sm shadow-lg"
            >
              {RESOURCE_LABELS[ftVpPickSelection[0]].name} と {RESOURCE_LABELS[ftVpPickSelection[1]].name} を獲得する
            </button>
          </div>
        </div>
      )}

      {/* Discard Modal on 7 Burst */}
      {roomData.phase === 'discard' && (roomData.pendingDiscards || []).includes(myPlayerIdx) && me && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-[#FDFBF7] rounded-3xl max-w-sm w-full p-5 border-4 border-red-500 shadow-2xl">
            <div className="flex items-center justify-between mb-1">
              <h3 className="font-black text-lg text-red-700 flex items-center gap-1.5">
                💥 手札を破棄してください
              </h3>
              {isHumanTurnCountdown && (
                <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-xs font-mono font-black">
                  残り{timeLeftSec}秒
                </span>
              )}
            </div>
            {(() => {
              const totalCards = RESOURCES.reduce((acc, r) => acc + (me.resources[r] || 0), 0);
              const burstLimit = !isNormalMode && me.role === 'saboteur' ? 9 : 8;
              const req = !isNormalMode && me.role === 'alchemist' && totalCards < burstLimit ? 1 : Math.floor(totalCards / 2);
              const cur = RESOURCES.reduce((acc, r) => acc + (discardSelection[r] || 0), 0);
              return (
                <>
                  <p className="text-xs text-stone-600 mb-3">
                    {roomData.lastDiceRoll?.rollerName ? `🎲 ${roomData.lastDiceRoll.rollerName} が「7」を出しました！` : '「7」が出ました！'}
                    <br />
                    破棄する資材を自分で選んでください（<strong>{cur} / {req}枚</strong> 選択中）
                  </p>
                  <div className="space-y-2 mb-4">
                    {RESOURCES.map((r) => {
                      const info = RESOURCE_LABELS[r];
                      const have = me.resources[r] || 0;
                      const sel = discardSelection[r] || 0;
                      return (
                        <div key={r} className="flex items-center justify-between bg-white p-2 rounded-xl border border-stone-200">
                          <span className="text-xs font-black">
                            {info.icon} {info.name}（所持: {have}）
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => setDiscardSelection({ ...discardSelection, [r]: Math.max(0, sel - 1) })}
                              className="w-7 h-7 rounded-lg bg-stone-200 font-black flex items-center justify-center"
                            >
                              -
                            </button>
                            <span className="w-5 text-center font-black text-sm">{sel}</span>
                            <button
                              disabled={sel >= have || cur >= req}
                              onClick={() => setDiscardSelection({ ...discardSelection, [r]: sel + 1 })}
                              className="w-7 h-7 rounded-lg bg-red-500 text-white font-black flex items-center justify-center disabled:opacity-30"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <button
                    disabled={cur !== req}
                    onClick={handleConfirmDiscard}
                    className="w-full py-3 rounded-xl bg-red-600 text-white font-black text-sm disabled:opacity-40"
                  >
                    選択した {req}枚 を捨てる
                  </button>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Robber Steal Target Selection Modal */}
      {isMyTurn && roomData.phase === 'robber_steal' && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#FDFBF7] rounded-3xl max-w-sm w-full p-5 border-4 border-amber-500 shadow-2xl">
            <h3 className="font-black text-lg text-stone-900 mb-2">🦹 資源を奪う相手を選択</h3>
            <div className="space-y-2">
              {(roomData.stealCandidates || []).map((candIdx) => {
                const cand = roomData.players[candIdx];
                const canSeeCount = !isNormalMode && me?.role === 'knight' && cand.role !== 'purist';
                const cardCnt = RESOURCES.reduce((s, r) => s + (cand.resources[r] || 0), 0);
                return (
                  <button
                    key={candIdx}
                    onClick={() => handleSelectStealVictim(candIdx)}
                    className="w-full p-3 rounded-2xl bg-white hover:bg-amber-50 border-2 border-stone-300 flex items-center justify-between font-black text-sm"
                  >
                    <span>{cand.name}</span>
                    <span className="text-xs text-stone-500">手札 {canSeeCount ? `${cardCnt}枚` : '？枚'}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Knight Bonus 2d6 Roll Modal */}
      {isMyTurn && roomData.phase === 'knight_roll' && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#FDFBF7] rounded-3xl max-w-sm w-full p-5 border-4 border-red-500 shadow-2xl text-center">
            <div className="text-4xl mb-2">⚔️</div>
            <h3 className="font-black text-lg text-stone-800 mb-1">騎士の固有能力発動！</h3>
            <p className="text-xs text-stone-600 mb-4">
              2d6を振り、<strong>9以上</strong>が出ると相手から資源を<strong>2枚</strong>奪えます！
            </p>
            <button
              onClick={() => handleKnightBonusRoll(myPlayerIdx)}
              className="w-full py-3.5 rounded-2xl bg-red-600 text-white font-black text-base shadow-lg"
            >
              🎲 判定ダイスを振る！
            </button>
          </div>
        </div>
      )}

      {/* Build & Development Card Drawer */}
      {showBuildDrawer && me && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-[#FDFBF7] rounded-t-3xl sm:rounded-3xl max-w-md w-full p-5 border-t-4 sm:border-4 border-amber-400 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-black text-lg text-stone-900">🔨 建設・開発カード購入</h3>
              <button onClick={() => setShowBuildDrawer(false)} className="p-1 rounded-full bg-stone-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            {(() => {
              const oreReq = !isNormalMode && me.role === 'saboteur' ? 4 : 3;
              const canRoad = me.resources.wood >= 1 && me.resources.brick >= 1;
              const canSettle =
                remainingSettlements > 0 &&
                me.resources.wood >= 1 &&
                me.resources.brick >= 1 &&
                me.resources.sheep >= 1 &&
                me.resources.wheat >= 1;
              const canCity =
                remainingCities > 0 && me.resources.wheat >= 2 && me.resources.ore >= oreReq;
              const canDev =
                me.resources.sheep >= 1 &&
                me.resources.wheat >= 1 &&
                me.resources.ore >= 1 &&
                (roomData.devDeck?.length || 0) > 0;

              return (
                <div className="space-y-2.5">
                  <button
                    disabled={!canRoad}
                    onClick={() => {
                      setBuildMode('road');
                      setShowBuildDrawer(false);
                    }}
                    className="w-full p-3 rounded-2xl bg-white border-2 border-stone-200 hover:border-amber-500 flex items-center justify-between disabled:opacity-40"
                  >
                    <div className="text-left">
                      <div className="font-black text-sm">🛣️ 街道を建設</div>
                      <div className="text-[11px] text-stone-500">コスト：🌲木1・🧱レンガ1</div>
                    </div>
                    <span className="px-3 py-1 rounded-xl bg-amber-100 text-amber-900 text-xs font-black">盤面で選択</span>
                  </button>

                  <button
                    disabled={!canSettle}
                    onClick={() => {
                      setBuildMode('settlement');
                      setShowBuildDrawer(false);
                    }}
                    className="w-full p-3 rounded-2xl bg-white border-2 border-stone-200 hover:border-amber-500 flex items-center justify-between disabled:opacity-40"
                  >
                    <div className="text-left">
                      <div className="font-black text-sm">
                        🏠 開拓地を建設（+1VP / 残り{remainingSettlements}個）
                      </div>
                      <div className="text-[11px] text-stone-500">コスト：🌲木1・🧱レンガ1・🐑羊1・🌾麦1</div>
                    </div>
                    <span className="px-3 py-1 rounded-xl bg-amber-100 text-amber-900 text-xs font-black">盤面で選択</span>
                  </button>

                  <button
                    disabled={!canCity}
                    onClick={() => {
                      setBuildMode('city');
                      setShowBuildDrawer(false);
                    }}
                    className="w-full p-3 rounded-2xl bg-white border-2 border-stone-200 hover:border-amber-500 flex items-center justify-between disabled:opacity-40"
                  >
                    <div className="text-left">
                      <div className="font-black text-sm">
                        🏰 都市へアップグレード（+1VP / 残り{remainingCities}個）
                      </div>
                      <div className="text-[11px] text-stone-500">
                        コスト：🌾麦2・⛰️鉱石{oreReq} {!isNormalMode && me.role === 'saboteur' && '（※破壊工作員効果）'}
                      </div>
                    </div>
                    <span className="px-3 py-1 rounded-xl bg-amber-100 text-amber-900 text-xs font-black">盤面で選択</span>
                  </button>

                  <button
                    disabled={!canDev}
                    onClick={() => {
                      handleBuyDevCard();
                      setShowBuildDrawer(false);
                    }}
                    className="w-full p-3 rounded-2xl bg-indigo-50 border-2 border-indigo-300 hover:border-indigo-500 flex items-center justify-between disabled:opacity-40"
                  >
                    <div className="text-left">
                      <div className="font-black text-sm text-indigo-950">
                        📜 開発カードを引く（残り {roomData.devDeck?.length || 0}枚）
                      </div>
                      <div className="text-[11px] text-indigo-700">コスト：🐑羊1・🌾麦1・⛰️鉱石1</div>
                    </div>
                    <span className="px-3 py-1 rounded-xl bg-indigo-600 text-white text-xs font-black">購入する</span>
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Development Cards Hand & Play Modal */}
      {showDevModal && me && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#FDFBF7] rounded-3xl max-w-md w-full p-5 border-4 border-indigo-500 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-black text-lg text-stone-900">📜 所持している開発カード</h3>
              <button onClick={() => setShowDevModal(false)} className="p-1 rounded-full bg-stone-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            {roomData.playedDevThisTurn && (
              <p className="text-xs font-bold text-amber-800 bg-amber-100 p-2 rounded-xl mb-3">
                ※このターンはすでに開発カードを1枚使用しました。
              </p>
            )}

            <div className="space-y-2.5">
              {(me.devCards || []).length === 0 && (me.newDevCards || []).length === 0 && (
                <p className="text-center text-xs text-stone-500 py-6">開発カードを所持していません。</p>
              )}

              {(me.devCards || []).map((cType, idx) => {
                const info = DEV_CARD_INFO[cType];
                const isPlayableNow =
                  isMyTurn &&
                  !roomData.playedDevThisTurn &&
                  cType !== 'vp' &&
                  (roomData.phase === 'main' || (roomData.phase === 'roll' && cType === 'knight'));
                return (
                  <div key={`dev-${idx}`} className="p-3 rounded-2xl bg-white border-2 border-indigo-200">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-black text-sm">
                        {info.icon} {info.name}
                      </span>
                      {cType !== 'vp' ? (
                        <button
                          disabled={!isPlayableNow}
                          onClick={() => handlePlayDevCard(cType)}
                          className="px-3 py-1 rounded-xl bg-indigo-600 text-white text-xs font-black disabled:opacity-40"
                        >
                          使用する
                        </button>
                      ) : (
                        <span className="text-[11px] font-black text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                          {!isNormalMode && me.role === 'fortuneteller' ? '0点（占い師効果）' : '+1勝利点（常時有効）'}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-stone-600">{info.desc}</p>

                    {cType === 'year_of_plenty' && isPlayableNow && (
                      <div className="mt-2 pt-2 border-t border-stone-100 flex items-center gap-2">
                        <span className="text-[10px] font-bold">獲得2枚:</span>
                        {[0, 1].map((slot) => (
                          <select
                            key={slot}
                            value={plentyPick[slot]}
                            onChange={(e) => {
                              const next = [...plentyPick];
                              next[slot] = e.target.value;
                              setPlentyPick(next);
                            }}
                            className="text-xs font-bold border rounded-lg px-2 py-1 bg-stone-50"
                          >
                            {RESOURCES.map((r) => (
                              <option key={r} value={r}>
                                {RESOURCE_LABELS[r].name}
                              </option>
                            ))}
                          </select>
                        ))}
                      </div>
                    )}

                    {cType === 'monopoly' && isPlayableNow && (
                      <div className="mt-2 pt-2 border-t border-stone-100 flex items-center gap-2">
                        <span className="text-[10px] font-bold">独占する資源:</span>
                        <select
                          value={monopolyPick}
                          onChange={(e) => setMonopolyPick(e.target.value)}
                          className="text-xs font-bold border rounded-lg px-2 py-1 bg-stone-50"
                        >
                          {RESOURCES.map((r) => (
                            <option key={r} value={r}>
                              {RESOURCE_LABELS[r].name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                );
              })}

              {(me.newDevCards || []).map((cType, idx) => {
                const info = DEV_CARD_INFO[cType];
                return (
                  <div key={`newdev-${idx}`} className="p-3 rounded-2xl bg-stone-100 border border-stone-300 opacity-75">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-sm text-stone-700">
                        {info.icon} {info.name}
                      </span>
                      <span className="text-[10px] font-bold text-stone-500">次のターンから使用可能</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Trade Modal (Bank/Port & Player-to-Player) */}
      {showTradeModal && me && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#FDFBF7] rounded-3xl max-w-md w-full p-5 border-4 border-blue-500 shadow-2xl max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-black text-lg text-stone-900">⚖️ 資源の交易</h3>
              <button onClick={() => setShowTradeModal(false)} className="p-1 rounded-full bg-stone-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 mb-4">
              <button
                onClick={() => setTradeTab('bank')}
                className={`py-2 rounded-xl font-black text-xs border-2 ${
                  tradeTab === 'bank' ? 'border-blue-600 bg-blue-50 text-blue-900' : 'border-stone-200 text-stone-500'
                }`}
              >
                ⚓ 銀行・港と貿易
              </button>
              <button
                onClick={() => setTradeTab('player')}
                className={`py-2 rounded-xl font-black text-xs border-2 ${
                  tradeTab === 'player' ? 'border-blue-600 bg-blue-50 text-blue-900' : 'border-stone-200 text-stone-500'
                }`}
              >
                🤝 他プレイヤーと交渉
              </button>
            </div>

            {tradeTab === 'bank' ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-black text-stone-700 mb-1">差し出す資源（あなたの港レート適用）</label>
                  <div className="grid grid-cols-5 gap-1.5">
                    {RESOURCES.map((r) => {
                      const rate = getBestTradeRateForPlayer(myPlayerIdx, r);
                      const have = me.resources[r] || 0;
                      return (
                        <button
                          key={r}
                          onClick={() => setGiveRes(r)}
                          className={`p-2 rounded-xl border-2 text-center ${
                            giveRes === r ? 'border-blue-600 bg-blue-50' : 'border-stone-200 bg-white'
                          }`}
                        >
                          <div className="text-base">{RESOURCE_LABELS[r].icon}</div>
                          <div className="text-[10px] font-black">{rate}:1</div>
                          <div className="text-[9px] text-stone-500">所持{have}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-black text-stone-700 mb-1">欲しい資源（1枚獲得）</label>
                  <div className="grid grid-cols-5 gap-1.5">
                    {RESOURCES.map((r) => (
                      <button
                        key={r}
                        disabled={r === giveRes || (bankSupply[r] || 0) === 0}
                        onClick={() => setWantRes(r)}
                        className={`p-2 rounded-xl border-2 text-center disabled:opacity-30 ${
                          wantRes === r ? 'border-emerald-600 bg-emerald-50' : 'border-stone-200 bg-white'
                        }`}
                      >
                        <div className="text-base">{RESOURCE_LABELS[r].icon}</div>
                        <div className="text-[10px] font-black">{RESOURCE_LABELS[r].name}</div>
                        <div className="text-[9px] text-stone-500">残{bankSupply[r]}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  disabled={
                    giveRes === wantRes ||
                    (me.resources[giveRes] || 0) < getBestTradeRateForPlayer(myPlayerIdx, giveRes) ||
                    (bankSupply[wantRes] || 0) < 1
                  }
                  onClick={() => handleBankTrade()}
                  className="w-full py-3 rounded-xl bg-blue-600 text-white font-black text-sm disabled:opacity-40"
                >
                  {RESOURCE_LABELS[giveRes].name} {getBestTradeRateForPlayer(myPlayerIdx, giveRes)}枚 →{' '}
                  {RESOURCE_LABELS[wantRes].name} 1枚 と交換する
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-black text-stone-700 mb-1">交渉相手を選択</label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {roomData.players.map((p, idx) => {
                      if (idx === myPlayerIdx) return null;
                      return (
                        <button
                          key={idx}
                          onClick={() => setP2pTargetIdx(idx)}
                          className={`py-2 px-2 rounded-xl border-2 text-xs font-black truncate ${
                            p2pTargetIdx === idx ? 'border-blue-600 bg-blue-50 text-blue-900' : 'border-stone-200 bg-white'
                          }`}
                        >
                          {p.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-amber-50 p-2.5 rounded-2xl border border-amber-200">
                    <div className="text-xs font-black text-amber-900 mb-1.5">あなたが渡す資源</div>
                    {RESOURCES.map((r) => (
                      <div key={r} className="flex items-center justify-between text-xs mb-1">
                        <span>
                          {RESOURCE_LABELS[r].icon} ({me.resources[r] || 0})
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setP2pGive({ ...p2pGive, [r]: Math.max(0, p2pGive[r] - 1) })}
                            className="w-5 h-5 bg-white rounded border font-black"
                          >
                            -
                          </button>
                          <span className="w-4 text-center font-black">{p2pGive[r]}</span>
                          <button
                            disabled={p2pGive[r] >= (me.resources[r] || 0)}
                            onClick={() => setP2pGive({ ...p2pGive, [r]: p2pGive[r] + 1 })}
                            className="w-5 h-5 bg-amber-500 text-white rounded font-black disabled:opacity-30"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="bg-emerald-50 p-2.5 rounded-2xl border border-emerald-200">
                    <div className="text-xs font-black text-emerald-900 mb-1.5">相手から欲しい資源</div>
                    {RESOURCES.map((r) => (
                      <div key={r} className="flex items-center justify-between text-xs mb-1">
                        <span>{RESOURCE_LABELS[r].icon}</span>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setP2pWant({ ...p2pWant, [r]: Math.max(0, p2pWant[r] - 1) })}
                            className="w-5 h-5 bg-white rounded border font-black"
                          >
                            -
                          </button>
                          <span className="w-4 text-center font-black">{p2pWant[r]}</span>
                          <button
                            onClick={() => setP2pWant({ ...p2pWant, [r]: p2pWant[r] + 1 })}
                            className="w-5 h-5 bg-emerald-600 text-white rounded font-black"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  disabled={
                    p2pTargetIdx === null ||
                    !RESOURCES.some((r) => p2pGive[r] > 0) ||
                    !RESOURCES.some((r) => p2pWant[r] > 0)
                  }
                  onClick={handleProposePlayerTrade}
                  className="w-full py-3 rounded-xl bg-blue-600 text-white font-black text-sm disabled:opacity-40"
                >
                  相手に交易提案を送る！
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Incoming Player-to-Player Trade Offer Modal */}
      {roomData.pendingTrade && roomData.pendingTrade.toIdx === myPlayerIdx && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
          <div className="bg-[#FDFBF7] rounded-3xl max-w-sm w-full p-5 border-4 border-blue-500 shadow-2xl">
            <h3 className="font-black text-lg text-blue-900 mb-2">
              🤝 {roomData.players[roomData.pendingTrade.fromIdx]?.name} からの交易提案
            </h3>
            <div className="space-y-2 text-xs mb-4">
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <span className="font-black text-emerald-900 block mb-1">相手がくれる資源：</span>
                {RESOURCES.filter((r) => roomData.pendingTrade.give[r] > 0).map((r) => (
                  <span key={r} className="inline-block mr-2 font-bold">
                    {RESOURCE_LABELS[r].icon} {RESOURCE_LABELS[r].name} ×{roomData.pendingTrade.give[r]}
                  </span>
                ))}
              </div>
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                <span className="font-black text-amber-900 block mb-1">あなたが渡す資源：</span>
                {RESOURCES.filter((r) => roomData.pendingTrade.want[r] > 0).map((r) => (
                  <span key={r} className="inline-block mr-2 font-bold">
                    {RESOURCE_LABELS[r].icon} {RESOURCE_LABELS[r].name} ×{roomData.pendingTrade.want[r]}
                  </span>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleRespondPlayerTrade(false)}
                className="py-2.5 rounded-xl bg-stone-200 text-stone-800 font-black text-sm"
              >
                断る
              </button>
              <button
                onClick={() => handleRespondPlayerTrade(true)}
                className="py-2.5 rounded-xl bg-blue-600 text-white font-black text-sm"
              >
                交換する！
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fortune Teller Spy Modal */}
      {showSpyModal !== null && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#FDFBF7] rounded-3xl max-w-sm w-full p-5 border-4 border-purple-500 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-black text-base text-purple-900 flex items-center gap-1.5">
                <Eye className="w-5 h-5" />
                🔮 占い師透視：{roomData.players[showSpyModal]?.name}
              </h3>
              <button onClick={() => setShowSpyModal(null)} className="p-1 rounded-full bg-stone-200">
                <X className="w-5 h-5" />
              </button>
            </div>
            {(() => {
              const target = roomData.players[showSpyModal];
              const allDev = [...(target?.devCards || []), ...(target?.newDevCards || [])];
              return (
                <div className="space-y-2">
                  {allDev.length === 0 ? (
                    <p className="text-xs text-stone-500 text-center py-4">未使用の開発カードは持っていません。</p>
                  ) : (
                    allDev.map((c, i) => (
                      <div key={i} className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 text-xs font-black">
                        {DEV_CARD_INFO[c]?.icon} {DEV_CARD_INFO[c]?.name}
                      </div>
                    ))
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Player Public Score Breakdown Modal */}
      {showPlayerScoreModal !== null && roomData.players[showPlayerScoreModal] && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#FDFBF7] rounded-3xl max-w-sm w-full p-5 border-4 border-amber-400 shadow-2xl">
            {(() => {
              const targetIdx = showPlayerScoreModal;
              const target = roomData.players[targetIdx];
              const col = PLAYER_COLORS[target.colorIdx];
              const settleCount = board.vertices.filter(
                (v) => v.owner === targetIdx && v.building === 'settlement'
              ).length;
              const cityCount = board.vertices.filter(
                (v) => v.owner === targetIdx && v.building === 'city'
              ).length;
              const hasLongestRoad = roomData.longestRoadOwner === targetIdx;
              const hasLargestArmy = roomData.largestArmyOwner === targetIdx;
              const longestRoadLen = calculateLongestRoadForPlayer(targetIdx, board);
              const knightsCount = target.knightsPlayed || 0;
              const publicTotalVP =
                settleCount * 1 +
                cityCount * 2 +
                (hasLongestRoad ? 2 : 0) +
                (hasLargestArmy ? 2 : 0);
              const canSpy =
                !isNormalMode &&
                me?.role === 'fortuneteller' &&
                targetIdx !== myPlayerIdx &&
                target.role !== 'purist';

              return (
                <>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-4 h-4 rounded-full shrink-0 shadow-xs"
                        style={{ backgroundColor: col.hex }}
                      />
                      <h3 className="font-black text-base text-stone-900 truncate">
                        📊 {target.name} の公開得点内訳
                      </h3>
                    </div>
                    <button
                      onClick={() => setShowPlayerScoreModal(null)}
                      className="p-1 rounded-full bg-stone-200 hover:bg-stone-300 shrink-0"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="p-3 rounded-2xl bg-amber-50 border-2 border-amber-300 flex items-center justify-between mb-3">
                    <span className="text-xs font-black text-amber-900">公開されている合計ポイント</span>
                    <span className="text-xl font-black text-amber-800">{publicTotalVP} VP</span>
                  </div>

                  <div className="space-y-2 text-xs mb-3">
                    <div className="p-2.5 rounded-xl bg-white border border-stone-200 flex items-center justify-between">
                      <span className="font-bold text-stone-700">🏠 開拓地（{settleCount}軒 × 1点）</span>
                      <span className="font-black text-stone-900">{settleCount * 1} VP</span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-white border border-stone-200 flex items-center justify-between">
                      <span className="font-bold text-stone-700">🏰 都市（{cityCount}軒 × 2点）</span>
                      <span className="font-black text-stone-900">{cityCount * 2} VP</span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-white border border-stone-200 flex items-center justify-between">
                      <div>
                        <span className="font-bold text-stone-700 block">👑 最長交易路（街道王）</span>
                        <span className="text-[10px] text-stone-500">現在の最長連続道路：{longestRoadLen}本</span>
                      </div>
                      <span className="font-black text-stone-900">{hasLongestRoad ? '+2 VP' : '0 VP'}</span>
                    </div>

                    <div className="p-2.5 rounded-xl bg-white border border-stone-200 flex items-center justify-between">
                      <div>
                        <span className="font-bold text-stone-700 block">🛡️ 最大騎士力（騎士王）</span>
                        <span className="text-[10px] text-stone-500">使用済み騎士カード：{knightsCount}枚</span>
                      </div>
                      <span className="font-black text-stone-900">{hasLargestArmy ? '+2 VP' : '0 VP'}</span>
                    </div>
                  </div>

                  {canSpy && (
                    <button
                      onClick={() => {
                        setShowPlayerScoreModal(null);
                        setShowSpyModal(targetIdx);
                      }}
                      className="w-full py-2.5 mb-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-black text-xs flex items-center justify-center gap-1.5"
                    >
                      <Eye className="w-4 h-4" />
                      🔮 占い師の透視：開発カードを見る
                    </button>
                  )}

                  <button
                    onClick={() => setShowPlayerScoreModal(null)}
                    className="w-full py-2.5 rounded-xl bg-stone-800 text-white font-black text-xs"
                  >
                    閉じる
                  </button>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Public Development Card & Resource Supply Breakdown Modal */}
      {showDevSummaryModal && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#FDFBF7] rounded-3xl max-w-md w-full p-5 border-4 border-amber-400 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-black text-base text-stone-900 flex items-center gap-1.5">
                <ScrollText className="w-5 h-5 text-amber-700" />
                資材＆開発カード 内訳状況
              </h3>
              <button onClick={() => setShowDevSummaryModal(false)} className="p-1 rounded-full bg-stone-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Resource Cards Supply Section (19 per resource) */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-black text-stone-800">📦 全体の資材流通状況（各19枚・計95枚）</span>
                <span className="text-[11px] font-black text-amber-900 bg-amber-100 px-2 py-0.5 rounded-full">
                  場に出ている計 {95 - RESOURCES.reduce((sum, r) => sum + (bankSupply[r] ?? 19), 0)} / 95枚
                </span>
              </div>
              <div className="space-y-1.5">
                {RESOURCES.map((r) => {
                  const info = RESOURCE_LABELS[r];
                  const remainingInBank = bankSupply[r] ?? 19;
                  const inPlayCount = 19 - remainingInBank;
                  const inPlayPct = Math.round((inPlayCount / 19) * 100);
                  return (
                    <div key={`res-stat-${r}`} className="p-2.5 rounded-2xl bg-white border border-stone-200 text-xs">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-black text-stone-900 flex items-center gap-1">
                          <span>{info.icon}</span>
                          <span>{info.name}</span>
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 font-black">
                            場に出ている：{inPlayCount} / 19枚
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-black ${
                              remainingInBank === 0
                                ? 'bg-red-100 text-red-700'
                                : 'bg-stone-100 text-stone-700'
                            }`}
                          >
                            銀行残 {remainingInBank}枚
                          </span>
                        </div>
                      </div>
                      <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${inPlayPct}%`, backgroundColor: info.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Development Cards Section (25 total) */}
            <div className="mb-1.5">
              <span className="text-xs font-black text-stone-800 block mb-1.5">
                📜 開発カード初期枚数・種類別割合（全25枚・残り {roomData.devDeck?.length || 0}枚）
              </span>
            </div>

            <div className="space-y-2 mb-3">
              {[
                { type: 'knight', count: 14, pct: '56.0%', barColor: 'bg-red-500' },
                { type: 'vp', count: 5, pct: '20.0%', barColor: 'bg-amber-500' },
                { type: 'road_building', count: 2, pct: '8.0%', barColor: 'bg-emerald-500' },
                { type: 'year_of_plenty', count: 2, pct: '8.0%', barColor: 'bg-blue-500' },
                { type: 'monopoly', count: 2, pct: '8.0%', barColor: 'bg-purple-500' },
              ].map((item) => {
                const info = DEV_CARD_INFO[item.type];
                return (
                  <div key={item.type} className="p-3 rounded-2xl bg-white border border-stone-200 text-xs">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-black text-sm text-stone-900">
                        {info.icon} {info.name}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-800 font-black">
                          初期 {item.count}枚
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-black">
                          {item.pct}
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden mb-1.5">
                      <div className={`h-full ${item.barColor} rounded-full`} style={{ width: item.pct }} />
                    </div>
                    <p className="text-[11px] text-stone-600">{info.desc}</p>
                  </div>
                );
              })}
            </div>

            <button
              onClick={() => setShowDevSummaryModal(false)}
              className="w-full py-2.5 rounded-xl bg-stone-800 text-white font-black text-xs"
            >
              閉じる
            </button>
          </div>
        </div>
      )}

      {/* Full Game Log History Modal */}
      {showLogsModal && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#FDFBF7] rounded-3xl max-w-md w-full p-5 border-4 border-amber-400 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between mb-3 shrink-0">
              <h3 className="font-black text-base text-stone-900 flex items-center gap-1.5">
                <ScrollText className="w-5 h-5 text-amber-700" />
                ゲームログ履歴（全{roomData.logs?.length || 0}件）
              </h3>
              <button
                onClick={() => setShowLogsModal(false)}
                className="p-1 rounded-full bg-stone-200 hover:bg-stone-300"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 mb-3 text-xs">
              {[...(roomData.logs || [])].reverse().map((logText, idx) => {
                const logNumber = (roomData.logs?.length || 0) - idx;
                const isLatest = idx === 0;
                return (
                  <div
                    key={logNumber}
                    className={`p-2.5 rounded-xl border ${
                      isLatest
                        ? 'bg-amber-50 border-amber-400 text-stone-900 font-bold'
                        : 'bg-white border-stone-200 text-stone-700 font-medium'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <span className="text-[10px] font-mono font-black text-stone-400 shrink-0 mt-0.5">
                        #{logNumber}
                      </span>
                      <span className="leading-relaxed break-words">{logText}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              onClick={() => setShowLogsModal(false)}
              className="w-full py-2.5 rounded-xl bg-stone-800 text-white font-black text-xs shrink-0"
            >
              閉じる
            </button>
          </div>
        </div>
      )}

      {/* All Roles Reference Modal */}
      {rulesModal && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#FDFBF7] rounded-3xl max-w-lg w-full max-h-[85vh] flex flex-col border-4 border-amber-400 shadow-2xl overflow-hidden">
            <div className="p-4 bg-amber-100 border-b border-amber-300 flex items-center justify-between">
              <h3 className="font-black text-lg text-stone-900">📜 全6役職 能力一覧</h3>
              <button onClick={() => setRulesModal(false)} className="p-1.5 rounded-full bg-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2.5 text-xs">
              {ALL_ROLE_KEYS.map((key) => {
                const r = ROLES[key];
                return (
                  <div key={key} className="p-3 rounded-2xl bg-white border border-stone-200">
                    <div className="font-black text-sm text-stone-900 mb-1">
                      {r.icon} {r.name}
                    </div>
                    <p className="text-emerald-800 font-semibold mb-0.5">＋ {r.merit}</p>
                    <p className="text-rose-800 font-semibold">ー {r.demerit}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ========================================== */}
      {/* Victory Result Screen Overlay              */}
      {/* ========================================== */}
      {roomData.status === 'finished' && roomData.winnerIdx !== null && (
        <div className="fixed inset-0 bg-black/85 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FDFBF7] rounded-3xl max-w-lg w-full p-5 sm:p-6 border-4 border-amber-400 shadow-2xl text-center max-h-[92vh] overflow-y-auto">
            <div className="text-4xl mb-1">🏆</div>
            <span className="inline-block px-3 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-black mb-1">
              GAME SET！ 10勝利点到達
            </span>
            <h2 className="text-2xl font-black text-stone-900 mb-3">
              勝者：{roomData.players[roomData.winnerIdx]?.name}！
            </h2>

            <div className="space-y-2 text-left mb-4">
              {roomData.players
                .map((p, idx) => ({ p, idx, finalVP: calculatePlayerVP(idx, roomData, true) }))
                .sort((a, b) => b.finalVP - a.finalVP)
                .map(({ p, idx, finalVP }, rank) => {
                  const rObj = !isNormalMode && p.role ? ROLES[p.role] : null;
                  const col = PLAYER_COLORS[p.colorIdx];
                  const settles = board.vertices.filter((v) => v.owner === idx && v.building === 'settlement').length;
                  const cities = board.vertices.filter((v) => v.owner === idx && v.building === 'city').length;
                  const vpCards = (p.devCards || []).filter((c) => c === 'vp').length;
                  return (
                    <div
                      key={p.uid}
                      className={`p-3 rounded-2xl border-2 flex items-center justify-between ${
                        idx === roomData.winnerIdx ? 'bg-amber-50 border-amber-400' : 'bg-white border-stone-200'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="text-sm font-black text-stone-500">#{rank + 1}</span>
                        <span className="w-4 h-4 rounded-full" style={{ backgroundColor: col.hex }} />
                        <div>
                          <div className="font-black text-sm text-stone-900">{p.name}</div>
                          <div className="text-xs font-bold text-purple-800">
                            {isNormalMode ? '🏝️ 通常カタン' : `正体：${rObj?.icon} ${rObj?.name}`}
                          </div>
                          <div className="text-[10px] text-stone-500 font-bold">
                            🏠開拓地{settles} / 🏰都市{cities} / 🏛️VP札{vpCards} / ⚔️騎士{p.knightsPlayed || 0}
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-black text-amber-700">{finalVP} VP</div>
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Dice Roll Frequency Stats */}
            <div className="bg-white rounded-2xl border-2 border-stone-200 p-3 mb-4 text-left">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-black text-stone-800 flex items-center gap-1">
                  <Dice5 className="w-4 h-4 text-amber-600" />
                  サイコロ出目統計（全{Object.values(roomData.diceStats || {}).reduce((a, b) => a + b, 0)}回）
                </span>
              </div>
              <div className="grid grid-cols-11 gap-1 items-end h-20 pt-2">
                {[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((num) => {
                  const cnt = roomData.diceStats?.[num] || 0;
                  const maxCnt = Math.max(1, ...Object.values(roomData.diceStats || { 7: 1 }));
                  const heightPct = Math.round((cnt / maxCnt) * 100);
                  const isSeven = num === 7;
                  const isHot = num === 6 || num === 8;
                  return (
                    <div key={num} className="flex flex-col items-center h-full justify-end">
                      <span className="text-[9px] font-black text-stone-600 mb-0.5">{cnt}</span>
                      <div
                        className={`w-full rounded-t ${
                          isSeven ? 'bg-red-500' : isHot ? 'bg-amber-500' : 'bg-blue-500'
                        }`}
                        style={{ height: `${Math.max(8, heightPct)}%` }}
                      />
                      <span className={`text-[10px] font-black mt-1 ${isSeven ? 'text-red-600' : isHot ? 'text-amber-700' : 'text-stone-700'}`}>
                        {num}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {isHost ? (
              <button
                onClick={handleResetToLobby}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-black text-base shadow-lg flex items-center justify-center gap-2"
              >
                <RefreshCw className="w-5 h-5" />
                同じメンバーでロビーに戻る
              </button>
            ) : (
              <p className="text-xs font-bold text-stone-500">ホストが次のゲームを開始するのを待っています…</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}