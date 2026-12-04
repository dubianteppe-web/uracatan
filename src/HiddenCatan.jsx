import React, { useState, useEffect, useMemo, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, setDoc, getDoc, onSnapshot, updateDoc } from 'firebase/firestore';
import {
  Dices, Eye, Hammer, Trophy, AlertCircle,
  HelpCircle, Copy, Check, Bot, Play, X, ScrollText,
  Settings, Info, Hourglass, Clock, Volume2, VolumeX,
  BarChart3, Brain
} from 'lucide-react';

// ==========================================
// Firebase Initialization (Configured for uracatan)
// ==========================================
const defaultStandAloneConfig = {
  apiKey: "AIzaSyC640NLPgVKkhrw9Q66f6J7qgehl2t1Q0w",
  authDomain: "uracatan.firebaseapp.com",
  projectId: "uracatan",
  storageBucket: "uracatan.firebasestorage.app",
  messagingSenderId: "365390893213",
  appId: "1:365390893213:web:a9b8ceeb5d11fa22bf0474"
};
const firebaseConfig = typeof __firebase_config !== 'undefined'
  ? JSON.parse(__firebase_config)
  : defaultStandAloneConfig;
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'hidden-catan-prod';

// ==========================================
// Web Audio API Sound Effects Synthesizer
// ==========================================
function playSoundEffect(type, isMuted) {
  if (isMuted) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!window._uracatanAudioCtx) {
      window._uracatanAudioCtx = new AudioCtx();
    }
    const ctx = window._uracatanAudioCtx;
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    const now = ctx.currentTime;

    if (type === 'turn') {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.085);
        gain.gain.setValueAtTime(0.001, now + i * 0.085);
        gain.gain.exponentialRampToValueAtTime(0.22, now + i * 0.085 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.085 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.085);
        osc.stop(now + i * 0.085 + 0.38);
      });
    } else if (type === 'explosion') {
      const bufferSize = Math.floor(ctx.sampleRate * 0.85);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.22));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(650, now);
      filter.frequency.exponentialRampToValueAtTime(55, now + 0.8);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.65, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.82);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now);

      const subOsc = ctx.createOscillator();
      const subGain = ctx.createGain();
      subOsc.type = 'sawtooth';
      subOsc.frequency.setValueAtTime(115, now);
      subOsc.frequency.exponentialRampToValueAtTime(26, now + 0.6);
      subGain.gain.setValueAtTime(0.55, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      subOsc.connect(subGain);
      subGain.connect(ctx.destination);
      subOsc.start(now);
      subOsc.stop(now + 0.62);
    } else if (type === 'countdown') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.18, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (type === 'countdown_urgent') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1180, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.2, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (type === 'timeout') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(165, now);
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.46);
    }
  } catch (e) {
    console.warn('Audio playback skipped:', e);
  }
}

// ==========================================
// Self-Learning CPU Heuristic Memory (localStorage)
// ==========================================
const CPU_MEMORY_KEY = 'uracatan_cpu_brain_v1';

function loadCpuBrain() {
  try {
    const raw = localStorage.getItem(CPU_MEMORY_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch {
    // ignore storage errors
  }
  return {
    gamesLearned: 0,
    pipWeight: 2.3,
    synergyWeight: 4.5,
    portWeight: 4.0,
    recentStrategyNote: '初期定石モデル（期待値・資源バランス・2軒目先読み・無冠10点ルート対応）',
  };
}

function learnFromFinishedMatch(roomData, scores) {
  try {
    const current = loadCpuBrain();
    const winnerIdx = roomData.winnerIdx;
    const winner = roomData.players?.[winnerIdx];
    const winnerScore = scores?.[winnerIdx];
    if (!winner || !winnerScore) return current;

    const nextGames = current.gamesLearned + 1;
    const nextPipWeight = Math.min(3.2, Math.max(1.8, current.pipWeight + (winnerScore.cities >= 2 ? 0.05 : -0.02)));
    const nextSynergyWeight = Math.min(6.0, Math.max(3.5, current.synergyWeight + 0.06));
    const nextPortWeight = Math.min(5.5, Math.max(3.0, current.portWeight + 0.04));

    const nextBrain = {
      gamesLearned: nextGames,
      pipWeight: Number(nextPipWeight.toFixed(2)),
      synergyWeight: Number(nextSynergyWeight.toFixed(2)),
      portWeight: Number(nextPortWeight.toFixed(2)),
      recentStrategyNote: `直近勝者「${winner.name}」(開拓地${winnerScore.settlements}/都市${winnerScore.cities})の展開パターンを学習済み`,
    };
    localStorage.setItem(CPU_MEMORY_KEY, JSON.stringify(nextBrain));
    return nextBrain;
  } catch {
    return loadCpuBrain();
  }
}

// ==========================================
// Game Constants & Secret Roles (v1.0 Official)
// ==========================================
const TERRAINS = {
  wood: { name: '森林', res: 'wood', resName: '木材', color: '#2e8b57', stroke: '#1b5e20', icon: '🌲' },
  brick: { name: '丘陵', res: 'brick', resName: 'レンガ', color: '#d9534f', stroke: '#8e2424', icon: '🧱' },
  sheep: { name: '牧草地', res: 'sheep', resName: '羊毛', color: '#8bc34a', stroke: '#558b2f', icon: '🐑' },
  wheat: { name: '畑', res: 'wheat', resName: '小麦', color: '#f4c430', stroke: '#b28900', icon: '🌾' },
  ore: { name: '山地', res: 'ore', resName: '鉱石', color: '#78909c', stroke: '#455a64', icon: '⛰️' },
  desert: { name: '砂漠', res: null, resName: 'なし', color: '#e6ccb2', stroke: '#b08968', icon: '🌵' },
};

const RESOURCES = ['wood', 'brick', 'sheep', 'wheat', 'ore'];
const MAX_SETTLEMENTS_PER_PLAYER = 5;
const MAX_CITIES_PER_PLAYER = 4;
const RESOURCE_LABELS = {
  wood: { name: '木材', icon: '🌲', bg: 'bg-[#2e8b57]', text: 'text-white', border: 'border-[#1b5e20]' },
  brick: { name: 'レンガ', icon: '🧱', bg: 'bg-[#d9534f]', text: 'text-white', border: 'border-[#8e2424]' },
  sheep: { name: '羊毛', icon: '🐑', bg: 'bg-[#8bc34a]', text: 'text-stone-900', border: 'border-[#558b2f]' },
  wheat: { name: '小麦', icon: '🌾', bg: 'bg-[#f4c430]', text: 'text-stone-900', border: 'border-[#b28900]' },
  ore: { name: '鉱石', icon: '⛰️', bg: 'bg-[#78909c]', text: 'text-white', border: 'border-[#455a64]' },
};

const NUMBER_STARS = {
  2: { count: 1, stars: '★', hot: false },
  3: { count: 2, stars: '★★', hot: false },
  4: { count: 3, stars: '★★★', hot: false },
  5: { count: 4, stars: '★★★★', hot: false },
  6: { count: 5, stars: '★★★★★', hot: true },
  8: { count: 5, stars: '★★★★★', hot: true },
  9: { count: 4, stars: '★★★★', hot: false },
  10: { count: 3, stars: '★★★', hot: false },
  11: { count: 2, stars: '★★', hot: false },
  12: { count: 1, stars: '★', hot: false },
};

const ALL_DICE_NUMBERS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

const PLAYER_COLORS = [
  { name: '赤', hex: '#e53935', headerBg: 'bg-[#e53935]', text: 'text-[#e53935]', border: 'border-[#e53935]' },
  { name: '緑', hex: '#43a047', headerBg: 'bg-[#43a047]', text: 'text-[#43a047]', border: 'border-[#43a047]' },
  { name: '橙', hex: '#fb8c00', headerBg: 'bg-[#fb8c00]', text: 'text-[#fb8c00]', border: 'border-[#fb8c00]' },
  { name: '青', hex: '#1e88e5', headerBg: 'bg-[#1e88e5]', text: 'text-[#1e88e5]', border: 'border-[#1e88e5]' },
];

const ROLES = {
  fortuneteller: {
    id: 'fortuneteller',
    name: '占い師',
    icon: '🔮',
    merit: '他プレイヤーが所持する開発カードの種類をすべて透視できる（※貴族は除く）。さらに「勝利点」開発カードを引いた際、勝利点にならない代わりに即座に銀行から好きな資源を2枚獲得する。',
    demerit: '自分が持つ「勝利点」開発カードは勝利ポイントにカウントされない。',
  },
  knight: {
    id: 'knight',
    name: '騎士',
    icon: '⚔️',
    merit: '他プレイヤーの現在の手札枚数を常に把握できる（※貴族は除く）。さらに騎士カード使用時に2d6を振り、9以上が出ると相手から資源を2枚奪える（※対象が貴族の場合は1枚）。',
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

const DEV_CARDS = {
  knight: { id: 'knight', name: '騎士', icon: '⚔️', desc: '盗賊を移動し、隣接プレイヤーから資源を1枚奪う。', totalCount: 14 },
  vp: { id: 'vp', name: '勝利点', icon: '🏛️', desc: '勝利ポイント +1点（公開不要・勝利時に自動計算）。', totalCount: 5 },
  road_building: { id: 'road_building', name: '街道建設', icon: '🛣️', desc: '無料で道を2本まで建設できる。', totalCount: 2 },
  year_of_plenty: { id: 'year_of_plenty', name: '収穫', icon: '🌾', desc: '銀行から好きな資源を2枚獲得する。', totalCount: 2 },
  monopoly: { id: 'monopoly', name: '独占', icon: '💰', desc: '資源を1種類指定し、他プレイヤー全員からその資源をすべて奪う。', totalCount: 2 },
};

// ==========================================
// Board Geometry Generator (19-Hex Catan)
// ==========================================
function generateBoard() {
  const HEX_SIZE = 54;
  const axialCoords = [
    { q: 0, r: -2 }, { q: 1, r: -2 }, { q: 2, r: -2 },
    { q: -1, r: -1 }, { q: 0, r: -1 }, { q: 1, r: -1 }, { q: 2, r: -1 },
    { q: -2, r: 0 }, { q: -1, r: 0 }, { q: 0, r: 0 }, { q: 1, r: 0 }, { q: 2, r: 0 },
    { q: -2, r: 1 }, { q: -1, r: 1 }, { q: 0, r: 1 }, { q: 1, r: 1 },
    { q: -2, r: 2 }, { q: -1, r: 2 }, { q: 0, r: 2 }
  ];

  const terrainPool = [
    'wood', 'wood', 'wood', 'wood',
    'sheep', 'sheep', 'sheep', 'sheep',
    'wheat', 'wheat', 'wheat', 'wheat',
    'brick', 'brick', 'brick',
    'ore', 'ore', 'ore',
    'desert'
  ].sort(() => Math.random() - 0.5);

  const hexCenters = axialCoords.map((coord) => ({
    q: coord.q,
    r: coord.r,
    cx: HEX_SIZE * Math.sqrt(3) * (coord.q + coord.r / 2),
    cy: HEX_SIZE * (3 / 2) * coord.r,
  }));

  const adjHexPairs = [];
  for (let i = 0; i < hexCenters.length; i++) {
    for (let j = i + 1; j < hexCenters.length; j++) {
      const dist = Math.hypot(hexCenters[i].cx - hexCenters[j].cx, hexCenters[i].cy - hexCenters[j].cy);
      if (dist < HEX_SIZE * 2) {
        adjHexPairs.push([i, j]);
      }
    }
  }

  const baseNumbers = [2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12];
  let bestNumberAssign = null;
  let bestBalanceScore = -Infinity;

  for (let attempt = 0; attempt < 250; attempt++) {
    const shuffled = [...baseNumbers].sort(() => Math.random() - 0.5);
    let idx = 0;
    const assigned = terrainPool.map((t) => (t === 'desert' ? null : shuffled[idx++]));

    const hasAdjacentHot = adjHexPairs.some(([a, b]) => {
      const na = assigned[a];
      const nb = assigned[b];
      return (na === 6 || na === 8) && (nb === 6 || nb === 8);
    });
    if (hasAdjacentHot) continue;

    let maxTripleStars = 0;
    let tripleViolations = 0;
    let goodSpotsCount = 0;
    for (let i = 0; i < hexCenters.length; i++) {
      for (let j = i + 1; j < hexCenters.length; j++) {
        if (Math.hypot(hexCenters[i].cx - hexCenters[j].cx, hexCenters[i].cy - hexCenters[j].cy) > HEX_SIZE * 2) continue;
        for (let k = j + 1; k < hexCenters.length; k++) {
          if (
            Math.hypot(hexCenters[i].cx - hexCenters[k].cx, hexCenters[i].cy - hexCenters[k].cy) < HEX_SIZE * 2 &&
            Math.hypot(hexCenters[j].cx - hexCenters[k].cx, hexCenters[j].cy - hexCenters[k].cy) < HEX_SIZE * 2
          ) {
            const sSum =
              (assigned[i] ? NUMBER_STARS[assigned[i]].count : 0) +
              (assigned[j] ? NUMBER_STARS[assigned[j]].count : 0) +
              (assigned[k] ? NUMBER_STARS[assigned[k]].count : 0);
            if (sSum > maxTripleStars) maxTripleStars = sSum;
            if (sSum > 12 || sSum < 4) tripleViolations++;
            if (sSum >= 9 && sSum <= 11) goodSpotsCount++;
          }
        }
      }
    }

    const balanceScore = goodSpotsCount * 5 - tripleViolations * 15 - Math.max(0, maxTripleStars - 12) * 20;
    if (balanceScore > bestBalanceScore) {
      bestBalanceScore = balanceScore;
      bestNumberAssign = assigned;
    }
    if (tripleViolations === 0 && goodSpotsCount >= 6) break;
  }

  const finalNumbers = bestNumberAssign || (() => {
    let idx = 0;
    const fallback = [...baseNumbers].sort(() => Math.random() - 0.5);
    return terrainPool.map((t) => (t === 'desert' ? null : fallback[idx++]));
  })();

  const hexes = hexCenters.map((coord, idx) => {
    const terrain = terrainPool[idx];
    return {
      id: idx,
      q: coord.q,
      r: coord.r,
      cx: coord.cx,
      cy: coord.cy,
      terrain,
      number: finalNumbers[idx],
    };
  });

  const vertexMap = new Map();
  const edgeMap = new Map();
  const roundKey = (x, y) => `${Math.round(x)}_${Math.round(y)}`;

  const findOrCreateVertex = (vx, vy, hexId) => {
    for (const existing of vertexMap.values()) {
      if (Math.hypot(existing.x - vx, existing.y - vy) < 2.0) {
        if (!existing.hexIds.includes(hexId)) existing.hexIds.push(hexId);
        return existing;
      }
    }
    const key = roundKey(vx, vy);
    const vObj = {
      id: `v_${vertexMap.size}`,
      key,
      x: Math.round(vx * 100) / 100,
      y: Math.round(vy * 100) / 100,
      hexIds: [hexId],
      adjVertexIds: [],
      edgeIds: [],
      owner: null,
      building: null,
      port: null,
    };
    vertexMap.set(vObj.id, vObj);
    return vObj;
  };

  hexes.forEach((hex) => {
    const corners = [];
    for (let i = 0; i < 6; i++) {
      const angleDeg = 60 * i - 30;
      const angleRad = (Math.PI / 180) * angleDeg;
      const vx = hex.cx + HEX_SIZE * Math.cos(angleRad);
      const vy = hex.cy + HEX_SIZE * Math.sin(angleRad);
      corners.push(findOrCreateVertex(vx, vy, hex.id));
    }

    for (let i = 0; i < 6; i++) {
      const v1 = corners[i];
      const v2 = corners[(i + 1) % 6];
      if (v1.id === v2.id) continue;
      const edgeKey = [v1.id, v2.id].sort().join('__');
      if (!edgeMap.has(edgeKey)) {
        edgeMap.set(edgeKey, {
          id: `e_${edgeMap.size}`,
          key: edgeKey,
          v1: v1.id,
          v2: v2.id,
          x1: v1.x,
          y1: v1.y,
          x2: v2.x,
          y2: v2.y,
          owner: null,
        });
      }
      const eObj = edgeMap.get(edgeKey);
      if (!v1.adjVertexIds.includes(v2.id)) v1.adjVertexIds.push(v2.id);
      if (!v2.adjVertexIds.includes(v1.id)) v2.adjVertexIds.push(v1.id);
      if (!v1.edgeIds.includes(eObj.id)) v1.edgeIds.push(eObj.id);
      if (!v2.edgeIds.includes(eObj.id)) v2.edgeIds.push(eObj.id);
    }
  });

  const vertices = Array.from(vertexMap.values());
  const edges = Array.from(edgeMap.values());

  const outerEdges = edges.filter((e) => {
    const v1 = vertices.find((v) => v.id === e.v1);
    const v2 = vertices.find((v) => v.id === e.v2);
    const sharedHexes = v1.hexIds.filter((h) => v2.hexIds.includes(h));
    return sharedHexes.length === 1;
  });

  outerEdges.sort((a, b) => {
    const angA = Math.atan2((a.y1 + a.y2) / 2, (a.x1 + a.x2) / 2);
    const angB = Math.atan2((b.y1 + b.y2) / 2, (b.x1 + b.x2) / 2);
    return angA - angB;
  });

  const portTypes = ['3:1', 'wood', '3:1', 'brick', '3:1', 'sheep', '3:1', 'wheat', 'ore']
    .sort(() => Math.random() - 0.5);
  const ports = [];
  const step = Math.floor(outerEdges.length / 9);
  for (let i = 0; i < 9; i++) {
    const edge = outerEdges[(i * step) % outerEdges.length];
    const pType = portTypes[i];
    const v1 = vertices.find((v) => v.id === edge.v1);
    const v2 = vertices.find((v) => v.id === edge.v2);
    v1.port = pType;
    v2.port = pType;
    const mx = (edge.x1 + edge.x2) / 2;
    const my = (edge.y1 + edge.y2) / 2;
    const dist = Math.hypot(mx, my);
    ports.push({
      id: `p_${i}`,
      type: pType,
      x: mx + (mx / dist) * 26,
      y: my + (my / dist) * 26,
      vx1: v1.x,
      vy1: v1.y,
      vx2: v2.x,
      vy2: v2.y,
    });
  }

  const desertHex = hexes.find((h) => h.terrain === 'desert');

  return {
    hexes,
    vertices,
    edges,
    ports,
    robberHexId: desertHex ? desertHex.id : 0,
    robberPlacedByIdx: null,
  };
}

// ==========================================
// Longest Road & Victory Point Calculators
// ==========================================
function calculatePlayerLongestRoad(playerIdx, vertices, edges) {
  const playerEdges = edges.filter((e) => e.owner === playerIdx);
  if (playerEdges.length === 0) return 0;

  const vMap = new Map(vertices.map((v) => [v.id, v]));
  let maxLen = 0;

  function dfs(currVertexId, visitedEdgeIds) {
    if (visitedEdgeIds.size > maxLen) {
      maxLen = visitedEdgeIds.size;
    }
    const currV = vMap.get(currVertexId);
    if (currV.owner !== null && currV.owner !== playerIdx && visitedEdgeIds.size > 0) {
      return;
    }
    for (const e of playerEdges) {
      if (visitedEdgeIds.has(e.id)) continue;
      if (e.v1 === currVertexId || e.v2 === currVertexId) {
        const nextV = e.v1 === currVertexId ? e.v2 : e.v1;
        const nextVisited = new Set(visitedEdgeIds);
        nextVisited.add(e.id);
        dfs(nextV, nextVisited);
      }
    }
  }

  for (const e of playerEdges) {
    dfs(e.v1, new Set([e.id]));
    dfs(e.v2, new Set([e.id]));
  }
  return maxLen;
}

function calculatePlayerScores(gameState) {
  const { players, board, longestRoadOwner, largestArmyOwner, gameMode } = gameState;
  const isNormalMode = gameMode === 'normal';
  const lrHolderRole = !isNormalMode && longestRoadOwner !== null ? players[longestRoadOwner]?.role : null;
  const laHolderRole = !isNormalMode && largestArmyOwner !== null ? players[largestArmyOwner]?.role : null;

  return players.map((p, idx) => {
    let settlements = 0;
    let cities = 0;
    board.vertices.forEach((v) => {
      if (v.owner === idx) {
        if (v.building === 'settlement') settlements++;
        if (v.building === 'city') cities++;
      }
    });

    const baseVP = settlements * 1 + cities * 2;
    const lrBonus = longestRoadOwner === idx ? 2 : 0;
    const laBonus = largestArmyOwner === idx ? 2 : 0;

    // Public VP NEVER includes hidden Victory Point cards!
    const publicVP = baseVP + lrBonus + laBonus;

    const rawVpCards = (p.devCards || []).filter((c) => c === 'vp').length;
    const validVpCards = !isNormalMode && p.role === 'fortuneteller' ? 0 : rawVpCards;

    let rolePenalty = 0;
    if (!isNormalMode) {
      if (p.role === 'knight' && largestArmyOwner !== null && largestArmyOwner !== idx && laHolderRole !== 'purist') {
        rolePenalty -= 1;
      }
      if (p.role === 'architect' && longestRoadOwner !== null && longestRoadOwner !== idx && lrHolderRole !== 'purist') {
        rolePenalty -= 1;
      }
    }

    const totalPrivateVP = publicVP + validVpCards + rolePenalty;

    return {
      settlements,
      cities,
      baseVP,
      lrBonus,
      laBonus,
      publicVP,
      rawVpCards,
      validVpCards,
      rolePenalty,
      totalPrivateVP,
    };
  });
}

function createInitialDeck() {
  const deck = [
    ...Array(14).fill('knight'),
    ...Array(5).fill('vp'),
    ...Array(2).fill('road_building'),
    ...Array(2).fill('year_of_plenty'),
    ...Array(2).fill('monopoly'),
  ];
  return deck.sort(() => Math.random() - 0.5);
}

function createEmptyDiceStats() {
  const stats = {};
  ALL_DICE_NUMBERS.forEach((n) => {
    stats[n] = 0;
  });
  return stats;
}

// ==========================================
// Main Application Component (Official v1.0)
// ==========================================
export default function App() {
  const [user, setUser] = useState(null);
  const [playerName, setPlayerName] = useState('');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [roomId, setRoomId] = useState(null);
  const [roomData, setRoomData] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);

  // Audio & Learning States
  const [isMuted, setIsMuted] = useState(false);
  const [cpuBrain, setCpuBrain] = useState(() => loadCpuBrain());

  // Interactive UI States
  const [buildMode, setBuildMode] = useState(null);
  const [previewTarget, setPreviewTarget] = useState(null);
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [showTradeModal, setShowTradeModal] = useState(false);
  const [showBuildMenu, setShowBuildMenu] = useState(false);
  const [showDevModal, setShowDevModal] = useState(false);
  const [showDeckBreakdownModal, setShowDeckBreakdownModal] = useState(false);
  const [showRulesHelp, setShowRulesHelp] = useState(false);
  const [showLogDrawer, setShowLogDrawer] = useState(false);
  const [showScoreModal, setShowScoreModal] = useState(false);
  const [showAlchemistModal, setShowAlchemistModal] = useState(false);
  const [selectedPort, setSelectedPort] = useState(null);
  const [inspectDevPlayerIdx, setInspectDevPlayerIdx] = useState(null);
  const [diceToast, setDiceToast] = useState(null);
  const [turnTimeLimitInput, setTurnTimeLimitInput] = useState(60);
  const [timeLeftSec, setTimeLeftSec] = useState(60);
  const [botStatusText, setBotStatusText] = useState('');
  const [botElapsedSec, setBotElapsedSec] = useState(0);
  const [puristFirstPickRes, setPuristFirstPickRes] = useState('wheat');
  const [ftVpPickSelection, setFtVpPickSelection] = useState(['ore', 'wheat']);
  const lastDiceRollIdRef = useRef(null);
  const prevIsMyTurnRef = useRef(false);
  const lastCountdownSecRef = useRef(null);
  const matchLearnedIdRef = useRef(null);
  const timeoutHandledRef = useRef(null);
  const botRunningRef = useRef(false);
  const botActionStepCountRef = useRef(0);
  const latestRoomDataRef = useRef(null);
  const latestHandleTurnTimeoutRef = useRef(null);

  useEffect(() => {
    latestRoomDataRef.current = roomData;
  }, [roomData]);

  // Trade & Discard Modal States
  const [tradeTab, setTradeTab] = useState('bank');
  const [bankGive, setBankGive] = useState('wood');
  const [bankGet, setBankGet] = useState('brick');
  const [targetPlayerIdx, setTargetPlayerIdx] = useState(null);
  const [offerGive, setOfferGive] = useState({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
  const [offerWant, setOfferWant] = useState({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
  const [discardSelection, setDiscardSelection] = useState({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
  const [devActionType, setDevActionType] = useState(null);
  const [yopSelection, setYopSelection] = useState(['wood', 'brick']);
  const [monoSelection, setMonoSelection] = useState('ore');

  // Firebase Auth Initialization
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error('Auth error:', err);
        setErrorMsg('認証の初期化に失敗しました。Firebase Authenticationの「匿名」ログインが有効か確認してください。');
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  // Firestore Room Realtime Subscription + Sound Event Triggers
  useEffect(() => {
    if (!user || !roomId) return;
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    const unsubscribe = onSnapshot(
      roomRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setRoomData(data);
          if (data.lastDiceRoll && data.lastDiceRoll.id !== lastDiceRollIdRef.current) {
            lastDiceRollIdRef.current = data.lastDiceRoll.id;
            setDiceToast(data.lastDiceRoll);
            if (data.lastDiceRoll.sum === 7) {
              playSoundEffect('explosion', isMuted);
            }
            setTimeout(() => {
              setDiceToast((prev) => (prev?.id === data.lastDiceRoll.id ? null : prev));
            }, 3500);
          }
        }
      },
      (err) => {
        console.error('Room snapshot error:', err);
        setErrorMsg('ルームデータの同期に失敗しました。');
      }
    );
    return () => unsubscribe();
  }, [user, roomId, isMuted]);

  const myPlayerIdx = useMemo(() => {
    if (!roomData?.players || !user) return -1;
    return roomData.players.findIndex((p) => p.uid === user.uid);
  }, [roomData?.players, user]);

  const myPlayer = myPlayerIdx >= 0 ? roomData?.players?.[myPlayerIdx] : null;
  const isMyTurn = roomData?.status === 'playing' && roomData?.currentTurn === myPlayerIdx;
  const isNormalMode = roomData?.gameMode === 'normal';

  // Helper: Can the current user see target player's hand resource count?
  const canSeePlayerHandCount = (targetIdx) => {
    if (targetIdx === myPlayerIdx) return true;
    if (isNormalMode) return false;
    if (myPlayer?.role !== 'knight') return false;
    const targetP = roomData?.players?.[targetIdx];
    if (!targetP || targetP.role === 'purist') return false;
    return true;
  };

  // Play turn notification chime when it becomes my turn
  useEffect(() => {
    if (isMyTurn && !prevIsMyTurnRef.current) {
      playSoundEffect('turn', isMuted);
    }
    prevIsMyTurnRef.current = isMyTurn;
  }, [isMyTurn, isMuted]);

  const myPendingDiscard = (roomData?.pendingDiscards || []).find((pd) => pd.playerIdx === myPlayerIdx);
  const myPendingDiscardKey = myPendingDiscard
    ? `${myPendingDiscard.playerIdx}_${myPendingDiscard.count}_${myPendingDiscard.reason}`
    : null;

  useEffect(() => {
    if (myPendingDiscardKey) {
      setDiscardSelection({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
    }
  }, [myPendingDiscardKey]);

  const scores = useMemo(() => {
    if (!roomData || roomData.status === 'lobby' || !roomData.board) return [];
    return calculatePlayerScores(roomData);
  }, [roomData]);

  // Learn from finished match once
  useEffect(() => {
    if (roomData?.status === 'finished' && roomData.winnerIdx !== null && scores.length > 0) {
      const matchKey = `${roomData.roomId}_${roomData.winnerIdx}_${roomData.logs?.length || 0}`;
      if (matchLearnedIdRef.current !== matchKey) {
        matchLearnedIdRef.current = matchKey;
        const updatedBrain = learnFromFinishedMatch(roomData, scores);
        if (updatedBrain) setCpuBrain(updatedBrain);
      }
    }
  }, [roomData?.status, roomData?.winnerIdx, scores]);

  const bankSupply = useMemo(() => {
    const supply = { wood: 19, brick: 19, sheep: 19, wheat: 19, ore: 19 };
    if (!roomData?.players) return supply;
    roomData.players.forEach((p) => {
      if (!p.resources) return;
      RESOURCES.forEach((r) => {
        supply[r] = Math.max(0, supply[r] - (p.resources[r] || 0));
      });
    });
    return supply;
  }, [roomData?.players]);

  // Turn Countdown Timer (Human turns only)
  useEffect(() => {
    if (!roomData || roomData.status !== 'playing') return;
    const activePlayerObj = roomData.players?.[roomData.currentTurn];
    if (activePlayerObj?.isBot) {
      setTimeLeftSec(roomData.turnTimeLimit || 60);
      lastCountdownSecRef.current = null;
      return;
    }

    const limit = roomData.turnTimeLimit || 60;
    const deadline = roomData.turnDeadline || Date.now() + limit * 1000;

    const updateTimer = () => {
      const rem = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setTimeLeftSec(rem);

      const tickKey = `${roomData.currentTurn}_${roomData.phase}_${deadline}_${rem}`;
      if (rem <= 10 && lastCountdownSecRef.current !== tickKey) {
        lastCountdownSecRef.current = tickKey;
        if (rem === 0) {
          playSoundEffect('timeout', isMuted);
        } else if (rem <= 3) {
          playSoundEffect('countdown_urgent', isMuted);
        } else {
          playSoundEffect('countdown', isMuted);
        }
      } else if (rem > 10) {
        lastCountdownSecRef.current = null;
      }

      if (rem === 0 && roomData.hostUid === user?.uid) {
        const timeoutKey = `${roomData.currentTurn}_${roomData.phase}_${deadline}`;
        if (timeoutHandledRef.current !== timeoutKey) {
          timeoutHandledRef.current = timeoutKey;
          if (latestHandleTurnTimeoutRef.current) {
            latestHandleTurnTimeoutRef.current();
          }
        }
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 250);
    return () => clearInterval(interval);
  }, [roomData?.status, roomData?.turnDeadline, roomData?.currentTurn, roomData?.phase, roomData?.hostUid, user?.uid, isMuted]);

  // Bot Draft Selection Handler
  useEffect(() => {
    if (!roomData || roomData.status !== 'draft' || roomData.hostUid !== user?.uid) return;
    const unpickedBotIdx = roomData.players.findIndex((p) => p.isBot && !p.draftPick);
    if (unpickedBotIdx < 0) return;

    const timer = setTimeout(async () => {
      const available = roomData.draftAvailableRoles || ALL_ROLE_KEYS;
      if (available.length === 0) return;
      const chosen = available[Math.floor(Math.random() * available.length)];
      await submitDraftChoice(unpickedBotIdx, chosen);
    }, 500);

    return () => clearTimeout(timer);
  }, [roomData?.status, roomData?.players, roomData?.draftAvailableRoles, roomData?.draftRound, roomData?.hostUid, user?.uid]);

  // Smart Bot Execution Loop
  useEffect(() => {
    if (!roomData || roomData.status !== 'playing' || !user) return;
    if (roomData.hostUid !== user.uid) return;

    const activePlayerObj = roomData.players?.[roomData.currentTurn];
    if (!activePlayerObj?.isBot) {
      botRunningRef.current = false;
      botActionStepCountRef.current = 0;
      setBotStatusText('');
      setBotElapsedSec(0);
      return;
    }

    const phaseLabelMap = {
      setup_settlement: `定石AI（学習Lv.${cpuBrain.gamesLearned + 1}）が初期開拓地の期待値を計算中…`,
      purist_first_res: '貴族の初回資源ボーナスを選択中…',
      setup_road: '初期街道の拡張ルートを計算中…',
      roll: 'サイコロを振る準備中…',
      discard: 'バースト手札の破棄枚数を計算中…',
      robber_move: '盗賊の移動先（トップ目妨害期待値）を計算中…',
      robber_steal: '資源を奪う相手を選択中…',
      knight_roll: '騎士固有能力の判定ダイスを振っています…',
      free_roads: 'ボーナス街道の最適ルートを計算中…',
      ft_vp_reward: '占い師の勝利点カード変換資源（2枚）を選択中…',
      main: `定石AI（学習Lv.${cpuBrain.gamesLearned + 1}）が建設・都市化・港貿易を思考中…`,
    };
    setBotStatusText(phaseLabelMap[roomData.phase] || '次の行動を思考中…');

    const timer = setTimeout(async () => {
      if (botRunningRef.current) return;
      botRunningRef.current = true;
      botActionStepCountRef.current += 1;
      try {
        if (botActionStepCountRef.current > 8 && roomData.phase === 'main') {
          botActionStepCountRef.current = 0;
          await handleEndTurn(true, false);
        } else {
          await executeBotStep();
        }
      } catch (err) {
        console.error('Bot step error:', err);
        setBotStatusText('⚠️ 思考エラーを検知・自動リカバリ中…');
      } finally {
        botRunningRef.current = false;
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [
    roomData?.status,
    roomData?.currentTurn,
    roomData?.phase,
    roomData?.setupStep,
    roomData?.freeRoadsRemaining,
    roomData?.playedDevThisTurn,
    roomData?.logs?.length,
    roomData?.hostUid,
    user?.uid,
  ]);

  // Watchdog for CPU turn
  useEffect(() => {
    if (!roomData || roomData.status !== 'playing') return;
    const activePlayerObj = roomData.players?.[roomData.currentTurn];
    if (!activePlayerObj?.isBot) {
      setBotElapsedSec(0);
      return;
    }

    setBotElapsedSec(0);
    const interval = setInterval(() => {
      setBotElapsedSec((prev) => {
        const next = prev + 1;
        if (next >= 6 && roomData.hostUid === user?.uid && !botRunningRef.current) {
          botRunningRef.current = true;
          executeBotStep()
            .catch(() => handleTurnTimeout())
            .finally(() => {
              botRunningRef.current = false;
            });
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [
    roomData?.status,
    roomData?.currentTurn,
    roomData?.phase,
    roomData?.setupStep,
    roomData?.logs?.length,
    roomData?.hostUid,
    user?.uid,
  ]);

  // ==========================================
  // Catan Strategy & Learned Heuristic AI
  // ==========================================
  const analyzeIslandResourceScarcity = (board) => {
    const islandPips = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
    board.hexes.forEach((hex) => {
      const rType = TERRAINS[hex.terrain]?.res;
      if (rType && hex.number) {
        islandPips[rType] += NUMBER_STARS[hex.number]?.count || 0;
      }
    });
    const avgPips = Object.values(islandPips).reduce((a, b) => a + b, 0) / 5 || 10;
    const scarcityMultiplier = {};
    RESOURCES.forEach((r) => {
      const pips = Math.max(2, islandPips[r]);
      scarcityMultiplier[r] = Math.min(1.65, Math.max(0.75, avgPips / pips));
    });
    return { islandPips, scarcityMultiplier };
  };

  const getPlayersWoodBrickPower = (board, players) => {
    return players.map((_, idx) => {
      let wbPips = 0;
      board.vertices.forEach((v) => {
        if (v.owner !== idx) return;
        const mult = v.building === 'city' ? 2 : 1;
        v.hexIds.forEach((hId) => {
          const hex = board.hexes.find((h) => h.id === hId);
          const rType = hex ? TERRAINS[hex.terrain]?.res : null;
          if ((rType === 'wood' || rType === 'brick') && hex.number) {
            wbPips += (NUMBER_STARS[hex.number]?.count || 0) * mult;
          }
        });
      });
      return wbPips;
    });
  };

  const evaluateVertexScore = (vertex, board, botRole, existingVertices = []) => {
    const { islandPips, scarcityMultiplier } = analyzeIslandResourceScarcity(board);
    let numberScore = 0;
    const resCounts = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
    const resYield = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
    const numbersOnVertex = [];
    const existingNumbers = [];

    existingVertices.forEach((ev) => {
      ev.hexIds.forEach((hId) => {
        const hex = board.hexes.find((h) => h.id === hId);
        const rType = hex ? TERRAINS[hex.terrain]?.res : null;
        const st = hex?.number ? NUMBER_STARS[hex.number]?.count || 0 : 0;
        if (hex?.number) existingNumbers.push({ num: hex.number, res: rType });
        if (rType) {
          resCounts[rType] += 1;
          resYield[rType] += st;
        }
      });
    });

    vertex.hexIds.forEach((hId) => {
      const hex = board.hexes.find((h) => h.id === hId);
      if (!hex || hex.terrain === 'desert') return;
      const st = hex.number ? NUMBER_STARS[hex.number]?.count || 0 : 0;
      const rType = TERRAINS[hex.terrain]?.res;
      const relMult = rType ? scarcityMultiplier[rType] : 1.0;

      numberScore += st * cpuBrain.pipWeight * relMult + (st === 5 ? 2.6 : st === 4 ? 1.1 : 0);

      if (hex.number && rType) {
        numbersOnVertex.push({ num: hex.number, res: rType });
      }
      if (rType) {
        resCounts[rType] += 1;
        resYield[rType] += st;
        if (!isNormalMode) {
          if (botRole === 'architect' && (rType === 'wood' || rType === 'brick')) numberScore += 1.7;
          if (botRole === 'saboteur' && rType === 'ore') numberScore += 1.9;
          if ((botRole === 'knight' || botRole === 'fortuneteller') && (rType === 'ore' || rType === 'wheat' || rType === 'sheep')) {
            numberScore += 1.5;
          }
        }
      }
    });

    let sameNumberComboBonus = 0;
    const allNums = [...existingNumbers, ...numbersOnVertex];
    for (let i = 0; i < allNums.length; i++) {
      for (let j = i + 1; j < allNums.length; j++) {
        if (allNums[i].num === allNums[j].num) {
          const pair = new Set([allNums[i].res, allNums[j].res]);
          if (pair.has('wood') && pair.has('brick')) sameNumberComboBonus += 3.6;
          if (pair.has('ore') && pair.has('wheat')) sameNumberComboBonus += 3.6;
        }
      }
    }

    let synergyBonus = 0;
    const hasBrickWood = resYield.brick > 0 && resYield.wood > 0;
    const hasExpansionSet = hasBrickWood && resYield.sheep > 0 && resYield.wheat > 0;
    const hasCityDevSet = resYield.ore > 0 && resYield.wheat > 0 && resYield.sheep > 0;

    const roadIslandStrength = (islandPips.wood + islandPips.brick) / 2;
    const cityIslandStrength = (islandPips.ore + islandPips.wheat) / 2;

    if (hasExpansionSet) {
      synergyBonus += (cpuBrain.synergyWeight + 3.2) * (roadIslandStrength >= cityIslandStrength ? 1.15 : 0.95);
    } else if (hasBrickWood) {
      synergyBonus += cpuBrain.synergyWeight + Math.min(resYield.wood, resYield.brick) * 0.65;
    } else if (existingVertices.length > 0 && (resYield.wood > 0) !== (resYield.brick > 0)) {
      synergyBonus -= 2.8;
    }

    if (hasCityDevSet) {
      synergyBonus += (cpuBrain.synergyWeight + 3.8) * (cityIslandStrength >= roadIslandStrength ? 1.18 : 1.02);
    } else if (resYield.ore > 0 && resYield.wheat > 0) {
      synergyBonus += 3.2;
    }

    const uniqueResCount = RESOURCES.filter((r) => resCounts[r] > 0).length;
    let diversityBonus = uniqueResCount * 3.1;
    if (existingVertices.length >= 1) {
      if (uniqueResCount >= 4) {
        diversityBonus += 14.0;
      } else {
        diversityBonus -= 16.0;
      }
    }

    let portBonus = 0;
    if (vertex.port) {
      if (vertex.port === '3:1') {
        portBonus += cpuBrain.portWeight;
      } else if (resYield[vertex.port] >= 4) {
        portBonus += cpuBrain.portWeight + 4.8;
      } else {
        portBonus += 1.8;
      }
    }

    const coastPenalty = vertex.hexIds.length === 3 ? 3.2 : vertex.hexIds.length === 2 ? 0.5 : -2.5;

    return numberScore + sameNumberComboBonus + synergyBonus + diversityBonus + portBonus + coastPenalty;
  };

  const evaluateFirstSettlementWithLookahead = (candidateV, board, botRole, currentPlayers) => {
    const baseScore = evaluateVertexScore(candidateV, board, botRole, []);
    const allOpen = board.vertices.filter(
      (v) =>
        v.id !== candidateV.id &&
        v.owner === null &&
        !v.adjVertexIds.some((adjId) => adjId === candidateV.id || board.vertices.find((av) => av.id === adjId)?.owner !== null)
    );
    if (allOpen.length === 0) return baseScore;

    const alreadyPlacedCount = board.vertices.filter((v) => v.owner !== null).length;
    const totalPlayers = currentPlayers.length;
    const picksBeforeSecondTurn = Math.max(0, (totalPlayers - 1 - alreadyPlacedCount) * 2);

    const rankedForOpponents = allOpen
      .map((v) => ({ v, oppScore: evaluateVertexScore(v, board, 'purist', []) }))
      .sort((a, b) => b.oppScore - a.oppScore);

    const likelyTakenIds = new Set(rankedForOpponents.slice(0, picksBeforeSecondTurn).map((item) => item.v.id));
    const remainingForSecond = allOpen.filter(
      (v) => !likelyTakenIds.has(v.id) && !v.adjVertexIds.some((adjId) => likelyTakenIds.has(adjId))
    );
    const poolForSecond = remainingForSecond.length > 0 ? remainingForSecond : allOpen;

    let bestSecondCombined = -Infinity;
    const topSecondCandidates = poolForSecond.slice(0, 12);
    for (const v2 of topSecondCandidates) {
      const combinedScore = evaluateVertexScore(v2, board, botRole, [candidateV]);
      if (combinedScore > bestSecondCombined) {
        bestSecondCombined = combinedScore;
      }
    }

    return baseScore * 0.45 + (bestSecondCombined > -Infinity ? bestSecondCombined * 0.55 : baseScore * 0.55);
  };

  const evaluateRoadEdgeScore = (edge, board, playerIdx, botRole, currentPlayers = []) => {
    const v1 = board.vertices.find((v) => v.id === edge.v1);
    const v2 = board.vertices.find((v) => v.id === edge.v2);
    const endpoints = [v1, v2];
    let score = 0;

    const wbPowers = getPlayersWoodBrickPower(board, currentPlayers);
    const myWbPower = wbPowers[playerIdx] || 0;
    const maxOtherWbPower = Math.max(0, ...wbPowers.filter((_, i) => i !== playerIdx));
    const hasAbsoluteWoodBrickDominance = myWbPower > maxOtherWbPower && myWbPower >= 5;

    const myOwnedVertices = board.vertices.filter((v) => v.owner === playerIdx);
    const myPortCount = myOwnedVertices.filter((v) => v.port !== null).length;
    const myTotalBuildings = myOwnedVertices.length;

    const canSettleAt = (v) =>
      v && v.owner === null && !v.adjVertexIds.some((adjId) => board.vertices.find((av) => av.id === adjId)?.owner !== null);

    endpoints.forEach((ep) => {
      if (!ep) return;

      const rivalNearby = ep.adjVertexIds.some((adjId) => {
        const av = board.vertices.find((v) => v.id === adjId);
        return av && av.owner !== null && av.owner !== playerIdx;
      }) || ep.edgeIds.some((eId) => {
        const ae = board.edges.find((e) => e.id === eId);
        return ae && ae.owner !== null && ae.owner !== playerIdx;
      });

      if (canSettleAt(ep)) {
        const siteVal = evaluateVertexScore(ep, board, botRole, myOwnedVertices);
        if (rivalNearby && !hasAbsoluteWoodBrickDominance) {
          score -= 18;
        } else {
          score += 22 + siteVal * 0.65;
          if (ep.port && myPortCount === 0) score += 10;
        }
      }

      ep.adjVertexIds.forEach((nextVId) => {
        const nextV = board.vertices.find((v) => v.id === nextVId);
        if (!nextV || nextV.id === v1.id || nextV.id === v2.id) return;

        const nextRivalNearby = nextV.edgeIds.some((eId) => {
          const ae = board.edges.find((e) => e.id === eId);
          return ae && ae.owner !== null && ae.owner !== playerIdx;
        });

        if (canSettleAt(nextV)) {
          const futureVal = evaluateVertexScore(nextV, board, botRole, myOwnedVertices);
          if (nextRivalNearby && !hasAbsoluteWoodBrickDominance) {
            score -= 12;
          } else {
            score += 13 + futureVal * 0.45;
            if (nextV.port && (myPortCount === 0 || myTotalBuildings >= 3)) {
              score += 9.5;
            }
          }
        }
      });

      if (ep.owner === null) {
        const otherPlayerEdges = ep.edgeIds.filter((eId) => {
          const eObj = board.edges.find((e) => e.id === eId);
          return eObj && eObj.id !== edge.id && eObj.owner === playerIdx;
        });
        if (otherPlayerEdges.length > 0) {
          score += 6.5;
        }
      }
    });

    return score + Math.random() * 0.4;
  };

  // ==========================================
  // Room Creation & Lobby Management
  // ==========================================
  const generateRoomCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 5; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  };

  const handleCreateRoom = async () => {
    if (!user) return;
    const name = playerName.trim() || 'プレイヤー1';
    const newRoomId = generateRoomCode();
    const initialRoom = {
      roomId: newRoomId,
      hostUid: user.uid,
      status: 'lobby',
      gameMode: 'hidden',
      roleMode: 'random',
      turnTimeLimit: 60,
      turnDeadline: null,
      players: [
        {
          uid: user.uid,
          name,
          colorIdx: 0,
          isBot: false,
          role: null,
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
      board: null,
      devDeck: [],
      diceStats: createEmptyDiceStats(),
      currentTurn: 0,
      setupStep: 0,
      phase: 'setup_settlement',
      robberReturnPhase: 'main',
      lastDiceRoll: null,
      longestRoadOwner: null,
      longestRoadLength: 0,
      largestArmyOwner: null,
      largestArmyCount: 0,
      pendingDiscards: [],
      freeRoadsRemaining: 0,
      playedDevThisTurn: false,
      winnerIdx: null,
      pendingTrade: null,
      logs: [`${name} がルーム「${newRoomId}」を作成しました。`],
    };

    try {
      await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', newRoomId), initialRoom);
      setRoomId(newRoomId);
      setErrorMsg('');
    } catch (err) {
      console.error(err);
      setErrorMsg('ルームの作成に失敗しました。Firebaseの設定を確認してください。');
    }
  };

  const handleJoinRoom = async () => {
    if (!user) return;
    const code = roomCodeInput.trim().toUpperCase();
    if (!code) {
      setErrorMsg('合言葉（ルームID）を入力してください。');
      return;
    }
    const name = playerName.trim() || 'ゲスト';
    try {
      const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', code);
      const snap = await getDoc(roomRef);
      if (!snap.exists()) {
        setErrorMsg('指定された合言葉のルームが見つかりません。');
        return;
      }
      const data = snap.data();
      const existingIdx = data.players.findIndex((p) => p.uid === user.uid);
      if (existingIdx >= 0) {
        setRoomId(code);
        setErrorMsg('');
        return;
      }
      if (data.status !== 'lobby') {
        setErrorMsg('このルームはすでにゲームが開始されています。');
        return;
      }
      if (data.players.length >= 4) {
        setErrorMsg('このルームはすでに満員（4人）です。');
        return;
      }
      const usedColors = data.players.map((p) => p.colorIdx);
      const nextColor = [0, 1, 2, 3].find((c) => !usedColors.includes(c)) ?? data.players.length;
      const updatedPlayers = [
        ...data.players,
        {
          uid: user.uid,
          name,
          colorIdx: nextColor,
          isBot: false,
          role: null,
          draftPick: null,
          resources: { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 },
          devCards: [],
          newDevCards: [],
          knightsPlayed: 0,
          normalRoadsBuilt: 0,
          alchemistUsesLeft: 2,
          alchemistActiveRoll: null,
        },
      ];
      await updateDoc(roomRef, {
        players: updatedPlayers,
        logs: [...data.logs, `${name} が入室しました。`],
      });
      setRoomId(code);
      setErrorMsg('');
    } catch (err) {
      console.error(err);
      setErrorMsg('ルームへの参加に失敗しました。');
    }
  };

  const handleAddBot = async () => {
    if (!roomData || roomData.players.length >= 4) return;
    const usedColors = roomData.players.map((p) => p.colorIdx);
    const nextColor = [0, 1, 2, 3].find((c) => !usedColors.includes(c)) ?? roomData.players.length;
    const botNames = ['開拓者ボットα', '戦略家ボットβ', '商人ボットγ', '探検家ボットδ'];
    const botName = botNames[nextColor] || `CPU ${nextColor + 1}`;
    const updatedPlayers = [
      ...roomData.players,
      {
        uid: `bot_${Date.now()}_${nextColor}`,
        name: botName,
        colorIdx: nextColor,
        isBot: true,
        role: null,
        draftPick: null,
        resources: { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 },
        devCards: [],
        newDevCards: [],
        knightsPlayed: 0,
        normalRoadsBuilt: 0,
        alchemistUsesLeft: 2,
        alchemistActiveRoll: null,
      },
    ];
    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: updatedPlayers,
      logs: [...roomData.logs, `${botName}（CPU）が参加しました。`],
    });
  };

  const handleUpdateLobbySettings = async (updates) => {
    if (!roomData || roomData.hostUid !== user?.uid) return;
    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), updates);
  };

  const handleStartGame = async () => {
    const playerCount = roomData?.players?.length || 0;
    if (!roomData || playerCount < 3 || playerCount > 4) return;
    const gMode = roomData.gameMode || 'hidden';
    const rMode = roomData.roleMode || 'random';
    const limit = turnTimeLimitInput || roomData.turnTimeLimit || 60;
    const board = generateBoard();
    const deck = createInitialDeck();

    if (gMode === 'normal') {
      const updatedPlayers = roomData.players.map((p) => ({
        ...p,
        role: 'purist',
        draftPick: null,
        resources: { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 },
        devCards: [],
        newDevCards: [],
        knightsPlayed: 0,
        normalRoadsBuilt: 0,
        alchemistUsesLeft: 0,
        alchemistActiveRoll: null,
      }));
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        status: 'playing',
        gameMode: 'normal',
        turnTimeLimit: limit,
        turnDeadline: Date.now() + limit * 1000,
        players: updatedPlayers,
        board,
        devDeck: deck,
        diceStats: createEmptyDiceStats(),
        currentTurn: 0,
        setupStep: 0,
        phase: 'setup_settlement',
        logs: [...roomData.logs, `🏝️ ${playerCount}人対戦・通常カタンモードで開拓が始まりました！初期配置（1つ目の開拓地）を行ってください。`],
      });
      return;
    }

    const activeRoles = [...ALL_ROLE_KEYS].sort(() => Math.random() - 0.5).slice(0, playerCount);

    if (rMode === 'random') {
      const shuffledRoles = [...activeRoles].sort(() => Math.random() - 0.5);
      const updatedPlayers = roomData.players.map((p, idx) => ({
        ...p,
        role: shuffledRoles[idx],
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
        status: 'playing',
        gameMode: 'hidden',
        turnTimeLimit: limit,
        turnDeadline: Date.now() + limit * 1000,
        players: updatedPlayers,
        board,
        devDeck: deck,
        diceStats: createEmptyDiceStats(),
        currentTurn: 0,
        setupStep: 0,
        phase: 'setup_settlement',
        logs: [
          ...roomData.logs,
          `🎭 全6役職からランダムに${playerCount}つの秘密役職が選出・配布されました！`,
          'ゲーム開始！初期配置（1つ目の開拓地）を行ってください。',
        ],
      });
    } else {
      const updatedPlayers = roomData.players.map((p) => ({
        ...p,
        role: null,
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
        status: 'draft',
        gameMode: 'hidden',
        turnTimeLimit: limit,
        players: updatedPlayers,
        board,
        devDeck: deck,
        diceStats: createEmptyDiceStats(),
        draftRound: 1,
        draftAvailableRoles: [...ALL_ROLE_KEYS],
        logs: [...roomData.logs, '🎭 全員一斉役職ドラフト（第1ラウンド）開始！6つの役職から第1希望を選択してください。'],
      });
    }
  };

  const submitDraftChoice = async (pIdx, chosenRoleId) => {
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    const snap = await getDoc(roomRef);
    if (!snap.exists()) return;
    const latest = snap.data();
    if (latest.status !== 'draft') return;

    const available = latest.draftAvailableRoles || ALL_ROLE_KEYS;
    if (!available.includes(chosenRoleId)) return;
    if (latest.players[pIdx]?.role || latest.players[pIdx]?.draftPick) return;

    const updatedPlayers = latest.players.map((p, idx) =>
      idx === pIdx ? { ...p, draftPick: chosenRoleId } : p
    );

    const allDecided = updatedPlayers.every((p) => Boolean(p.role) || Boolean(p.draftPick));
    if (!allDecided) {
      await updateDoc(roomRef, { players: updatedPlayers });
      return;
    }

    const pickCounts = {};
    updatedPlayers.forEach((p) => {
      if (!p.role && p.draftPick) {
        pickCounts[p.draftPick] = (pickCounts[p.draftPick] || 0) + 1;
      }
    });

    const newlyLockedRoles = new Set();
    const resolvedPlayers = updatedPlayers.map((p) => {
      if (p.role) return p;
      if (p.draftPick && pickCounts[p.draftPick] === 1) {
        newlyLockedRoles.add(p.draftPick);
        return { ...p, role: p.draftPick, draftPick: null };
      }
      return { ...p, draftPick: null };
    });

    const everyoneHasRole = resolvedPlayers.every((p) => Boolean(p.role));
    if (everyoneHasRole) {
      const limit = latest.turnTimeLimit || 60;
      await updateDoc(roomRef, {
        status: 'playing',
        turnDeadline: Date.now() + limit * 1000,
        players: resolvedPlayers,
        draftAvailableRoles: [],
        currentTurn: 0,
        setupStep: 0,
        phase: 'setup_settlement',
        logs: [...latest.logs, '✨ 全員の秘密役職が重複なく決定しました！初期配置（1つ目の開拓地）から開始します。'],
      });
    } else {
      const nextAvailable = available.filter((rId) => !newlyLockedRoles.has(rId));
      const nextRound = (latest.draftRound || 1) + 1;
      const lockedCount = newlyLockedRoles.size;
      const unresolvedCount = resolvedPlayers.filter((p) => !p.role).length;
      await updateDoc(roomRef, {
        players: resolvedPlayers,
        draftRound: nextRound,
        draftAvailableRoles: nextAvailable,
        logs: [
          ...latest.logs,
          `⚔️ 第${latest.draftRound || 1}ラウンド結果：${lockedCount}名が確定、希望が重複した${unresolvedCount}名で残りの役職から再選択（第${nextRound}ラウンド）に入ります！`,
        ],
      });
    }
  };

  // ==========================================
  // Board Action Validators & Helpers
  // ==========================================
  const getPlayerBuildingCounts = (playerIdx, vertices) => {
    let settlements = 0;
    let cities = 0;
    (vertices || []).forEach((v) => {
      if (v.owner === playerIdx) {
        if (v.building === 'settlement') settlements++;
        if (v.building === 'city') cities++;
      }
    });
    return { settlements, cities };
  };

  const canBuildSettlementAt = (vertex, playerIdx, isSetup = false) => {
    if (!roomData?.board || vertex.owner !== null) return false;
    const { settlements } = getPlayerBuildingCounts(playerIdx, roomData.board.vertices);
    if (settlements >= MAX_SETTLEMENTS_PER_PLAYER) return false;

    const hasAdjacentBuilding = vertex.adjVertexIds.some((adjId) => {
      const adjV = roomData.board.vertices.find((v) => v.id === adjId);
      return adjV && adjV.owner !== null;
    });
    if (hasAdjacentBuilding) return false;
    if (isSetup) return true;

    return vertex.edgeIds.some((eId) => {
      const edge = roomData.board.edges.find((e) => e.id === eId);
      return edge && edge.owner === playerIdx;
    });
  };

  const canBuildCityAt = (vertex, playerIdx) => {
    if (!roomData?.board) return false;
    const { cities } = getPlayerBuildingCounts(playerIdx, roomData.board.vertices);
    if (cities >= MAX_CITIES_PER_PLAYER) return false;
    return vertex.owner === playerIdx && vertex.building === 'settlement';
  };

  const canBuildRoadAt = (edge, playerIdx, setupVertexId = null) => {
    if (!roomData?.board || edge.owner !== null) return false;
    if (setupVertexId) {
      return edge.v1 === setupVertexId || edge.v2 === setupVertexId;
    }
    const endpoints = [edge.v1, edge.v2];
    return endpoints.some((vId) => {
      const v = roomData.board.vertices.find((vert) => vert.id === vId);
      if (!v) return false;
      if (v.owner === playerIdx) return true;
      if (v.owner !== null && v.owner !== playerIdx) return false;
      return v.edgeIds.some((otherEdgeId) => {
        if (otherEdgeId === edge.id) return false;
        const otherE = roomData.board.edges.find((e) => e.id === otherEdgeId);
        return otherE && otherE.owner === playerIdx;
      });
    });
  };

  const getPlayerTradeRates = (playerIdx) => {
    const rates = { wood: 4, brick: 4, sheep: 4, wheat: 4, ore: 4 };
    if (!roomData?.board) return rates;
    roomData.board.vertices.forEach((v) => {
      if (v.owner === playerIdx && v.port) {
        if (v.port === '3:1') {
          RESOURCES.forEach((r) => {
            rates[r] = Math.min(rates[r], 3);
          });
        } else if (rates[v.port]) {
          rates[v.port] = 2;
        }
      }
    });
    return rates;
  };

  const updateTitlesAndCheckWin = (players, board, prevLrOwner, prevLrLen, prevLaOwner, prevLaCount, gMode = 'hidden') => {
    let lrOwner = prevLrOwner;
    let lrLen = prevLrLen;
    players.forEach((_, idx) => {
      const len = calculatePlayerLongestRoad(idx, board.vertices, board.edges);
      if (len >= 5 && len > lrLen) {
        lrLen = len;
        lrOwner = idx;
      }
    });
    if (lrOwner !== null) {
      const currentHolderLen = calculatePlayerLongestRoad(lrOwner, board.vertices, board.edges);
      if (currentHolderLen < 5) {
        lrOwner = null;
        lrLen = 0;
        players.forEach((_, idx) => {
          const l = calculatePlayerLongestRoad(idx, board.vertices, board.edges);
          if (l >= 5 && l > lrLen) {
            lrLen = l;
            lrOwner = idx;
          }
        });
      } else {
        lrLen = currentHolderLen;
      }
    }

    let laOwner = prevLaOwner;
    let laCount = prevLaCount;
    players.forEach((p, idx) => {
      const kCount = p.knightsPlayed || 0;
      if (kCount >= 3 && kCount > laCount) {
        laCount = kCount;
        laOwner = idx;
      }
    });

    const tempScores = calculatePlayerScores({
      players,
      board,
      longestRoadOwner: lrOwner,
      largestArmyOwner: laOwner,
      gameMode: gMode,
    });
    const winnerIdx = tempScores.findIndex((s) => s.totalPrivateVP >= 10);

    return {
      longestRoadOwner: lrOwner,
      longestRoadLength: lrLen,
      largestArmyOwner: laOwner,
      largestArmyCount: laCount,
      winnerIdx: winnerIdx >= 0 ? winnerIdx : null,
    };
  };

  // ==========================================
  // Turn Timer & Timeout Handlers
  // ==========================================
  const getNextDeadline = () => Date.now() + (roomData?.turnTimeLimit || 60) * 1000;

  const handleTurnTimeout = async () => {
    const currentRoom = latestRoomDataRef.current;
    if (!currentRoom || currentRoom.status !== 'playing') return;
    const pIdx = currentRoom.currentTurn;
    const activeP = currentRoom.players[pIdx];
    const phase = currentRoom.phase;

    if (phase === 'setup_settlement') {
      const validVerts = currentRoom.board.vertices.filter((v) => canBuildSettlementAt(v, pIdx, true));
      if (validVerts.length > 0) {
        validVerts.sort((a, b) => evaluateVertexScore(b, currentRoom.board, activeP.role) - evaluateVertexScore(a, currentRoom.board, activeP.role));
        await executeBuildSettlement(validVerts[0].id, pIdx, true);
      }
    } else if (phase === 'purist_first_res') {
      await executePuristFirstResource('wheat', pIdx);
    } else if (phase === 'setup_road') {
      const validEdges = currentRoom.board.edges.filter((e) => canBuildRoadAt(e, pIdx, currentRoom.lastSetupVertexId));
      if (validEdges.length > 0) {
        await executeBuildRoad(validEdges[0].id, pIdx, true);
      }
    } else if (phase === 'roll') {
      await handleRollDice(pIdx, null, true);
    } else if (phase === 'discard') {
      const updatedPlayers = currentRoom.players.map((p) => {
        const actualIdx = currentRoom.players.findIndex((pl) => pl.uid === p.uid);
        const targetPending = (currentRoom.pendingDiscards || []).find((pd) => pd.playerIdx === actualIdx);
        if (!targetPending) return p;
        let rem = targetPending.count;
        const newRes = { ...p.resources };
        for (const r of RESOURCES) {
          while (newRes[r] > 0 && rem > 0) {
            newRes[r]--;
            rem--;
          }
        }
        return { ...p, resources: newRes };
      });
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        players: updatedPlayers,
        pendingDiscards: [],
        phase: 'robber_move',
        turnDeadline: Date.now() + (currentRoom.turnTimeLimit || 60) * 1000,
        logs: [...currentRoom.logs, '⏰ 制限時間切れのため、バースト破棄対象者の手札が自動破棄されました。'],
      });
    } else if (phase === 'robber_move') {
      const otherHexes = currentRoom.board.hexes.filter((h) => h.id !== currentRoom.board.robberHexId);
      const targetHex = otherHexes[0] || currentRoom.board.hexes[0];
      await executeMoveRobber(targetHex.id, pIdx, false);
    } else if (phase === 'robber_steal') {
      await handleEndTurn(true, true);
    } else if (phase === 'knight_roll') {
      await handleKnightBonusRoll(pIdx);
    } else if (phase === 'free_roads') {
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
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

  useEffect(() => {
    latestHandleTurnTimeoutRef.current = handleTurnTimeout;
  });

  // ==========================================
  // Building & Setup Execution
  // ==========================================
  const handleVertexClick = async (vertex) => {
    if (!isMyTurn) return;
    if (roomData.phase === 'setup_settlement') {
      if (!canBuildSettlementAt(vertex, myPlayerIdx, true)) return;
      if (previewTarget?.type === 'setup_settlement' && previewTarget.id === vertex.id) {
        setPreviewTarget(null);
        await executeBuildSettlement(vertex.id, myPlayerIdx, true);
      } else {
        setPreviewTarget({ type: 'setup_settlement', id: vertex.id });
      }
      return;
    }

    if (roomData.phase === 'main' && buildMode === 'settlement') {
      if (!canBuildSettlementAt(vertex, myPlayerIdx, false)) return;
      if (previewTarget?.type === 'settlement' && previewTarget.id === vertex.id) {
        setPreviewTarget(null);
        await executeBuildSettlement(vertex.id, myPlayerIdx, false);
      } else {
        setPreviewTarget({ type: 'settlement', id: vertex.id });
      }
      return;
    }

    if (roomData.phase === 'main' && buildMode === 'city') {
      if (!canBuildCityAt(vertex, myPlayerIdx)) return;
      if (previewTarget?.type === 'city' && previewTarget.id === vertex.id) {
        setPreviewTarget(null);
        await executeBuildCity(vertex.id, myPlayerIdx);
      } else {
        setPreviewTarget({ type: 'city', id: vertex.id });
      }
    }
  };

  const executeBuildSettlement = async (vertexId, pIdx, isSetup) => {
    const player = roomData.players[pIdx];
    const playerCount = roomData.players.length;
    const isSecondSetup = isSetup && roomData.setupStep >= playerCount;
    const isFirstSetup = isSetup && roomData.setupStep < playerCount;
    const isPurist = !isNormalMode && player.role === 'purist';
    const newResources = { ...player.resources };

    if (!isSetup) {
      if (newResources.wood < 1 || newResources.brick < 1 || newResources.sheep < 1 || newResources.wheat < 1) return;
      newResources.wood -= 1;
      newResources.brick -= 1;
      newResources.sheep -= 1;
      newResources.wheat -= 1;
    }

    const updatedVertices = roomData.board.vertices.map((v) =>
      v.id === vertexId ? { ...v, owner: pIdx, building: 'settlement' } : v
    );
    const placedVertex = updatedVertices.find((v) => v.id === vertexId);

    const gainedList = [];
    if (isSecondSetup) {
      placedVertex.hexIds.forEach((hId) => {
        const hex = roomData.board.hexes.find((h) => h.id === hId);
        const resType = hex ? TERRAINS[hex.terrain]?.res : null;
        if (resType && bankSupply[resType] > 0) {
          newResources[resType] = (newResources[resType] || 0) + 1;
          gainedList.push(RESOURCE_LABELS[resType].name);
        }
      });
    }

    const updatedPlayers = roomData.players.map((p, idx) =>
      idx === pIdx ? { ...p, resources: newResources } : p
    );
    const updatedBoard = { ...roomData.board, vertices: updatedVertices };

    const titleCheck = isSetup
      ? { longestRoadOwner: roomData.longestRoadOwner, longestRoadLength: roomData.longestRoadLength, largestArmyOwner: roomData.largestArmyOwner, largestArmyCount: roomData.largestArmyCount, winnerIdx: null }
      : updateTitlesAndCheckWin(updatedPlayers, updatedBoard, roomData.longestRoadOwner, roomData.longestRoadLength, roomData.largestArmyOwner, roomData.largestArmyCount, roomData.gameMode);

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

  const executePuristFirstResource = async (resKey, pIdx) => {
    const player = roomData.players[pIdx];
    const newResources = { ...player.resources };
    if (bankSupply[resKey] > 0) {
      newResources[resKey] = (newResources[resKey] || 0) + 1;
    }
    const updatedPlayers = roomData.players.map((p, idx) =>
      idx === pIdx ? { ...p, resources: newResources } : p
    );
    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: updatedPlayers,
      phase: 'setup_road',
      turnDeadline: getNextDeadline(),
      logs: [...roomData.logs, `${player.name} が初回配置ボーナスで ${RESOURCE_LABELS[resKey].name} を1枚獲得しました。`],
    });
  };

  const executeBuildCity = async (vertexId, pIdx) => {
    const player = roomData.players[pIdx];
    const oreCost = !isNormalMode && player.role === 'saboteur' ? 4 : 3;
    const newResources = { ...player.resources };
    if (newResources.wheat < 2 || newResources.ore < oreCost) return;

    newResources.wheat -= 2;
    newResources.ore -= oreCost;

    const updatedVertices = roomData.board.vertices.map((v) =>
      v.id === vertexId ? { ...v, building: 'city' } : v
    );
    const updatedPlayers = roomData.players.map((p, idx) =>
      idx === pIdx ? { ...p, resources: newResources } : p
    );
    const updatedBoard = { ...roomData.board, vertices: updatedVertices };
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
      logs: [...roomData.logs, `${player.name} が開拓地を都市にアップグレードしました！`],
    });
    setBuildMode(null);
    setPreviewTarget(null);
  };

  const handleEdgeClick = async (edge) => {
    if (!isMyTurn) return;
    if (roomData.phase === 'setup_road') {
      if (!canBuildRoadAt(edge, myPlayerIdx, roomData.lastSetupVertexId)) return;
      if (previewTarget?.type === 'setup_road' && previewTarget.id === edge.id) {
        setPreviewTarget(null);
        await executeBuildRoad(edge.id, myPlayerIdx, true);
      } else {
        setPreviewTarget({ type: 'setup_road', id: edge.id });
      }
      return;
    }

    if (roomData.phase === 'free_roads') {
      if (!canBuildRoadAt(edge, myPlayerIdx, null)) return;
      if (previewTarget?.type === 'free_road' && previewTarget.id === edge.id) {
        setPreviewTarget(null);
        await executeBuildRoad(edge.id, myPlayerIdx, false, true);
      } else {
        setPreviewTarget({ type: 'free_road', id: edge.id });
      }
      return;
    }

    if (roomData.phase === 'main' && buildMode === 'road') {
      if (!canBuildRoadAt(edge, myPlayerIdx, null)) return;
      if (previewTarget?.type === 'road' && previewTarget.id === edge.id) {
        setPreviewTarget(null);
        await executeBuildRoad(edge.id, myPlayerIdx, false, false);
      } else {
        setPreviewTarget({ type: 'road', id: edge.id });
      }
    }
  };

  const executeBuildRoad = async (edgeId, pIdx, isSetup, isFree = false) => {
    const player = roomData.players[pIdx];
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
      idx === pIdx ? { ...p, resources: newResources, normalRoadsBuilt: nextNormalRoadsBuilt } : p
    );

    if (isSetup) {
      const nextStep = roomData.setupStep + 1;
      const playerCount = updatedPlayers.length;
      const snakeOrder = playerCount === 3 ? [0, 1, 2, 2, 1, 0] : [0, 1, 2, 3, 3, 2, 1, 0];
      if (nextStep < snakeOrder.length) {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
          players: updatedPlayers,
          board: updatedBoard,
          setupStep: nextStep,
          currentTurn: snakeOrder[nextStep],
          phase: 'setup_settlement',
          lastSetupVertexId: null,
          turnDeadline: getNextDeadline(),
          logs: [...roomData.logs, `${player.name} が初期街道を配置しました。次は ${updatedPlayers[snakeOrder[nextStep]].name} の配置です。`],
        });
      } else {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
          players: updatedPlayers,
          board: updatedBoard,
          setupStep: snakeOrder.length,
          currentTurn: 0,
          phase: 'roll',
          lastSetupVertexId: null,
          turnDeadline: getNextDeadline(),
          logs: [...roomData.logs, `${player.name} が初期街道を配置しました。全員の初期配置が完了！${updatedPlayers[0].name} のターンから本番開始です！`],
        });
      }
      setBuildMode(null);
      setPreviewTarget(null);
      return;
    }

    const titleCheck = updateTitlesAndCheckWin(
      updatedPlayers,
      updatedBoard,
      roomData.longestRoadOwner,
      roomData.longestRoadLength,
      roomData.largestArmyOwner,
      roomData.largestArmyCount,
      roomData.gameMode
    );

    const hasMoreFreeRoads = grantedFreeRoads > 0 && updatedBoard.edges.some((e) => canBuildRoadAt(e, pIdx, null));
    const nextPhase = hasMoreFreeRoads ? 'free_roads' : 'main';
    const bonusLog =
      !isNormalMode && !isFree && player.role === 'architect' && nextNormalRoadsBuilt % 3 === 0
        ? `（建築家ボーナス発動！無料街道 +1本）`
        : '';

    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: updatedPlayers,
      board: updatedBoard,
      freeRoadsRemaining: hasMoreFreeRoads ? grantedFreeRoads : 0,
      phase: nextPhase,
      turnDeadline: getNextDeadline(),
      ...titleCheck,
      status: titleCheck.winnerIdx !== null ? 'finished' : 'playing',
      logs: [...roomData.logs, `${player.name} が街道を建設しました${bonusLog}。`],
    });
    setBuildMode(null);
    setPreviewTarget(null);
  };

  // ==========================================
  // Dice Roll, Alchemist Override, Robber & Saboteur Steal
  // ==========================================
  const handleRollDice = async (pIdx = myPlayerIdx, forcedSum = null, isAutoTimeout = false) => {
    if (!roomData || roomData.phase !== 'roll') return;
    const roller = roomData.players[pIdx];
    const isRollerPurist = !isNormalMode && roller.role === 'purist';

    let d1, d2, sum;
    let isAlchemistUsed = false;
    if (forcedSum && !isNormalMode && roller.role === 'alchemist' && (roller.alchemistUsesLeft || 0) > 0 && forcedSum !== 7) {
      sum = forcedSum;
      d1 = Math.max(1, Math.min(6, Math.floor(sum / 2)));
      d2 = sum - d1;
      isAlchemistUsed = true;
    } else {
      d1 = Math.floor(Math.random() * 6) + 1;
      d2 = Math.floor(Math.random() * 6) + 1;
      sum = d1 + d2;
    }

    const rollPayload = { id: `${Date.now()}_${Math.random()}`, d1, d2, sum, rollerName: roller.name };
    const nextDiceStats = { ...(roomData.diceStats || createEmptyDiceStats()) };
    nextDiceStats[sum] = (nextDiceStats[sum] || 0) + 1;

    const updatedPlayers = roomData.players.map((p, idx) =>
      idx === pIdx && isAlchemistUsed ? { ...p, alchemistUsesLeft: (p.alchemistUsesLeft || 0) - 1 } : { ...p, resources: { ...p.resources } }
    );

    const newLogs = [
      ...roomData.logs,
      isAlchemistUsed
        ? `🏛️ ${roller.name}（錬金術師）が能力を発動し、出目「${sum}」を錬成しました！`
        : `${isAutoTimeout ? '⏰ 時間切れ自動ロール: ' : '🎲 '}${roller.name} がサイコロを振りました → 「${sum}」 (${d1} + ${d2})`,
    ];

    if (sum === 7) {
      const pendingDiscards = [];

      updatedPlayers.forEach((p, idx) => {
        const totalCards = RESOURCES.reduce((acc, r) => acc + (p.resources[r] || 0), 0);
        const burstThreshold = !isNormalMode && p.role === 'saboteur' ? 9 : 8;
        const isAlchemist = !isNormalMode && p.role === 'alchemist';

        if (totalCards >= burstThreshold) {
          const half = Math.floor(totalCards / 2);
          if (p.isBot) {
            let rem = half;
            const sortedR = [...RESOURCES].sort((a, b) => p.resources[b] - p.resources[a]);
            for (const r of sortedR) {
              while (p.resources[r] > 0 && rem > 0) {
                p.resources[r]--;
                rem--;
              }
            }
            newLogs.push(`💥 ${p.name}（CPU）は手札が${totalCards}枚あったためバーストし、半分の${half}枚を破棄しました。`);
          } else {
            pendingDiscards.push({ playerIdx: idx, count: half, reason: 'burst' });
          }
        } else if (isAlchemist && !isRollerPurist && totalCards > 0) {
          if (p.isBot) {
            const maxR = RESOURCES.reduce((a, b) => (p.resources[a] >= p.resources[b] ? a : b));
            p.resources[maxR] -= 1;
            newLogs.push(`🏛️ ${p.name}（錬金術師の代償）は7が出たため手札から1枚破棄しました。`);
          } else {
            pendingDiscards.push({ playerIdx: idx, count: 1, reason: 'alchemist' });
          }
        }
      });

      const nextPhase = pendingDiscards.length > 0 ? 'discard' : 'robber_move';
      if (pendingDiscards.length > 0) {
        const targetNames = pendingDiscards.map((pd) => updatedPlayers[pd.playerIdx]?.name).join('・');
        newLogs.push(`💥 7が出ました！対象者（${targetNames}）は手札の破棄を行ってください。`);
      } else {
        newLogs.push(`🦹 ${roller.name} は盗賊を移動させてください。`);
      }

      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        players: updatedPlayers,
        lastDiceRoll: rollPayload,
        diceStats: nextDiceStats,
        pendingDiscards,
        phase: nextPhase,
        turnDeadline: getNextDeadline(),
        logs: newLogs,
      });
      setShowAlchemistModal(false);
      return;
    }

    const matchingHexes = roomData.board.hexes.filter((h) => h.number === sum);
    const needed = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
    const perPlayerGain = updatedPlayers.map(() => ({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 }));

    const robberPlacerIdx = roomData.board.robberPlacedByIdx;
    const robberPlacer = robberPlacerIdx !== null ? updatedPlayers[robberPlacerIdx] : null;
    const isSaboteurRobberActive = !isNormalMode && robberPlacer && robberPlacer.role === 'saboteur';

    matchingHexes.forEach((hex) => {
      const resType = TERRAINS[hex.terrain]?.res;
      if (!resType) return;

      if (hex.id === roomData.board.robberHexId) {
        if (isSaboteurRobberActive) {
          let blockedNormalVictim = false;
          roomData.board.vertices.forEach((v) => {
            if (v.owner !== null && v.owner !== robberPlacerIdx && v.hexIds.includes(hex.id)) {
              const victim = updatedPlayers[v.owner];
              if (victim && victim.role !== 'purist') {
                blockedNormalVictim = true;
              }
            }
          });
          if (blockedNormalVictim) {
            perPlayerGain[robberPlacerIdx][resType] += 1;
            needed[resType] += 1;
            newLogs.push(`💣 ${robberPlacer.name}（破壊工作員）が盗賊マスから ${RESOURCE_LABELS[resType].name} を1枚横取りしました！`);
          }
        }
        return;
      }

      roomData.board.vertices.forEach((v) => {
        if (v.owner !== null && v.hexIds.includes(hex.id)) {
          const amount = v.building === 'city' ? 2 : 1;
          perPlayerGain[v.owner][resType] += amount;
          needed[resType] += amount;
        }
      });
    });

    const gainSummaries = [];
    RESOURCES.forEach((r) => {
      if (needed[r] > 0 && needed[r] <= bankSupply[r]) {
        updatedPlayers.forEach((p, idx) => {
          const amt = perPlayerGain[idx][r];
          if (amt > 0) {
            p.resources[r] += amt;
            gainSummaries.push(`${p.name}: ${RESOURCE_LABELS[r].name}+${amt}`);
          }
        });
      } else if (needed[r] > bankSupply[r]) {
        newLogs.push(`⚠️ 銀行の ${RESOURCE_LABELS[r].name} が不足しているため配布されませんでした。`);
      }
    });

    if (gainSummaries.length > 0) {
      newLogs.push(`📦 資源産出: ${gainSummaries.join(' / ')}`);
    } else {
      newLogs.push('📦 今回の出目による資源産出はありませんでした。');
    }

    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: updatedPlayers,
      lastDiceRoll: rollPayload,
      diceStats: nextDiceStats,
      phase: 'main',
      turnDeadline: getNextDeadline(),
      logs: newLogs,
    });
  };

  const handleConfirmDiscard = async () => {
    const myPending = (roomData.pendingDiscards || []).find((pd) => pd.playerIdx === myPlayerIdx);
    if (!myPending) return;
    const totalSelected = RESOURCES.reduce((acc, r) => acc + discardSelection[r], 0);
    if (totalSelected !== myPending.count) return;

    const newResources = { ...myPlayer.resources };
    RESOURCES.forEach((r) => {
      newResources[r] -= discardSelection[r];
    });

    const updatedPlayers = roomData.players.map((p, idx) =>
      idx === myPlayerIdx ? { ...p, resources: newResources } : p
    );
    const remainingPending = roomData.pendingDiscards.filter((pd) => pd.playerIdx !== myPlayerIdx);
    const nextPhase = remainingPending.length === 0 ? 'robber_move' : 'discard';

    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: updatedPlayers,
      pendingDiscards: remainingPending,
      phase: nextPhase,
      turnDeadline: getNextDeadline(),
      logs: [...roomData.logs, `${myPlayer.name} が手札から${myPending.count}枚を破棄しました。`],
    });
    setDiscardSelection({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
  };

  const handleHexClick = async (hex) => {
    if (!isMyTurn || roomData.phase !== 'robber_move') return;
    if (hex.id === roomData.board.robberHexId) return;
    if (previewTarget?.type === 'robber_move' && previewTarget.id === hex.id) {
      setPreviewTarget(null);
      await executeMoveRobber(hex.id, myPlayerIdx, roomData.robberFromKnight || false);
    } else {
      setPreviewTarget({ type: 'robber_move', id: hex.id });
    }
  };

  const executeMoveRobber = async (hexId, pIdx, isFromKnight = false) => {
    const mover = roomData.players[pIdx];
    const updatedBoard = {
      ...roomData.board,
      robberHexId: hexId,
      robberPlacedByIdx: pIdx,
    };

    const victimIndices = new Set();
    updatedBoard.vertices.forEach((v) => {
      if (v.owner !== null && v.owner !== pIdx && v.hexIds.includes(hexId)) {
        const vPlayer = roomData.players[v.owner];
        const totalRes = RESOURCES.reduce((sum, r) => sum + (vPlayer.resources[r] || 0), 0);
        if (totalRes > 0) victimIndices.add(v.owner);
      }
    });

    const victimsArr = Array.from(victimIndices);
    const isKnightBonusEligible = !isNormalMode && isFromKnight && mover.role === 'knight';
    const postRobberPhase = roomData.robberReturnPhase || 'main';

    if (victimsArr.length === 0) {
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        board: updatedBoard,
        phase: postRobberPhase,
        robberFromKnight: false,
        robberReturnPhase: 'main',
        turnDeadline: getNextDeadline(),
        logs: [
          ...roomData.logs,
          `🦹 ${mover.name} が盗賊を移動しました（奪える資源を持つ相手はいませんでした）。${postRobberPhase === 'roll' ? '続けてサイコロを振ってください。' : ''}`,
        ],
      });
      return;
    }

    if (victimsArr.length === 1) {
      const targetIdx = victimsArr[0];
      const targetPlayer = roomData.players[targetIdx];
      if (isKnightBonusEligible && targetPlayer.role !== 'purist') {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
          board: updatedBoard,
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
      phase: 'robber_steal',
      stealCandidates: victimsArr,
      robberFromKnight: isFromKnight,
      turnDeadline: getNextDeadline(),
      logs: [...roomData.logs, `🦹 ${mover.name} が盗賊を移動しました。資源を奪う相手を選んでください。`],
    });
  };

  const handleSelectStealVictim = async (victimIdx) => {
    const mover = roomData.players[myPlayerIdx];
    const targetPlayer = roomData.players[victimIdx];
    const isKnightBonusEligible = !isNormalMode && roomData.robberFromKnight && mover.role === 'knight';
    if (isKnightBonusEligible && targetPlayer.role !== 'purist') {
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        phase: 'knight_roll',
        knightStealTargetIdx: victimIdx,
        robberFromKnight: false,
        turnDeadline: getNextDeadline(),
        logs: [...roomData.logs, `⚔️ ${mover.name}（騎士）が ${targetPlayer.name} を標的指定！判定ダイスを振ります。`],
      });
    } else {
      await executeStealResource(myPlayerIdx, victimIdx, 1, roomData.board);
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

  const executeStealResource = async (thiefIdx, victimIdx, count, boardOverride, prefixLog = null) => {
    const thief = roomData.players[thiefIdx];
    const victim = roomData.players[victimIdx];
    const victimRes = { ...victim.resources };
    const thiefRes = { ...thief.resources };

    const stolenNames = [];
    for (let i = 0; i < count; i++) {
      const pool = [];
      RESOURCES.forEach((r) => {
        for (let c = 0; c < (victimRes[r] || 0); c++) pool.push(r);
      });
      if (pool.length === 0) break;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      victimRes[picked] -= 1;
      thiefRes[picked] = (thiefRes[picked] || 0) + 1;
      stolenNames.push(RESOURCE_LABELS[picked].name);
    }

    const updatedPlayers = roomData.players.map((p, idx) => {
      if (idx === thiefIdx) return { ...p, resources: thiefRes };
      if (idx === victimIdx) return { ...p, resources: victimRes };
      return p;
    });

    const logsToAdd = prefixLog ? [prefixLog] : [];
    const postRobberPhase = roomData.robberReturnPhase || 'main';
    logsToAdd.push(
      `🦹 ${thief.name} が ${victim.name} から資源を ${stolenNames.length}枚 奪いました！${postRobberPhase === 'roll' ? '続けてサイコロを振ってください。' : ''}`
    );

    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: updatedPlayers,
      board: boardOverride,
      phase: postRobberPhase,
      stealCandidates: [],
      knightStealTargetIdx: null,
      robberFromKnight: false,
      robberReturnPhase: 'main',
      turnDeadline: getNextDeadline(),
      logs: [...roomData.logs, ...logsToAdd],
    });
  };

  // ==========================================
  // Development Cards & Fortune Teller VP Reward (2 Resources!)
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
    if (drawnCard === 'vp') {
      updatedDev.push(drawnCard);
    } else {
      updatedNewDev.push(drawnCard);
    }

    const updatedPlayers = roomData.players.map((p, idx) =>
      idx === pIdx ? { ...p, resources: res, devCards: updatedDev, newDevCards: updatedNewDev } : p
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

    const isFtVpHit = !isNormalMode && buyer.role === 'fortuneteller' && drawnCard === 'vp';

    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: updatedPlayers,
      devDeck: newDeck,
      phase: isFtVpHit ? 'ft_vp_reward' : 'main',
      turnDeadline: getNextDeadline(),
      ...titleCheck,
      status: titleCheck.winnerIdx !== null ? 'finished' : 'playing',
      logs: [
        ...roomData.logs,
        isFtVpHit
          ? `🔮 ${buyer.name}（占い師）が「勝利点」カードを引きました！勝利点にならない代わりに銀行から好きな資源を2枚獲得します。`
          : `📜 ${buyer.name} が開発カードを1枚引きました。`,
      ],
    });
  };

  const executeFortuneTellerVpReward = async (chosenPair, pIdx = myPlayerIdx) => {
    const player = roomData.players[pIdx];
    const [r1, r2] = Array.isArray(chosenPair) ? chosenPair : [chosenPair, chosenPair];
    const newResources = { ...player.resources };
    const gainedNames = [];

    if (r1 && bankSupply[r1] > 0) {
      newResources[r1] = (newResources[r1] || 0) + 1;
      gainedNames.push(RESOURCE_LABELS[r1].name);
    }
    const remSupplyR2 = r2 ? bankSupply[r2] - (r1 === r2 ? 1 : 0) : 0;
    if (r2 && remSupplyR2 > 0) {
      newResources[r2] = (newResources[r2] || 0) + 1;
      gainedNames.push(RESOURCE_LABELS[r2].name);
    }

    const updatedPlayers = roomData.players.map((p, idx) =>
      idx === pIdx ? { ...p, resources: newResources } : p
    );
    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: updatedPlayers,
      phase: 'main',
      turnDeadline: getNextDeadline(),
      logs: [
        ...roomData.logs,
        `🔮 ${player.name} が占い師効果で銀行から ${gainedNames.join(' と ')}（計${gainedNames.length}枚）を獲得しました！`,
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
        logs: [...roomData.logs, `🛣️ ${player.name} が「街道建設」を使用！無料で道を2本まで配置できます。`],
      });
      setShowDevModal(false);
      return;
    }

    if (cardType === 'year_of_plenty') {
      const [r1, r2] = extraParam || yopSelection;
      const newRes = { ...player.resources };
      const gained = [];
      if (bankSupply[r1] > 0) {
        newRes[r1] += 1;
        gained.push(RESOURCE_LABELS[r1].name);
      }
      const remSupplyR2 = bankSupply[r2] - (r1 === r2 ? 1 : 0);
      if (remSupplyR2 > 0) {
        newRes[r2] += 1;
        gained.push(RESOURCE_LABELS[r2].name);
      }
      const updatedPlayers = roomData.players.map((p, idx) =>
        idx === pIdx ? { ...p, devCards: updatedDevCards, resources: newRes } : p
      );
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        players: updatedPlayers,
        playedDevThisTurn: true,
        turnDeadline: getNextDeadline(),
        logs: [...roomData.logs, `🌾 ${player.name} が「収穫」を使用し、${gained.join(' と ')} を獲得しました！`],
      });
      setDevActionType(null);
      setShowDevModal(false);
      return;
    }

    if (cardType === 'monopoly') {
      const targetRes = extraParam || monoSelection;
      let totalCollected = 0;
      const updatedPlayers = roomData.players.map((p, idx) => {
        if (idx === pIdx) return p;
        const amt = p.resources[targetRes] || 0;
        totalCollected += amt;
        return { ...p, resources: { ...p.resources, [targetRes]: 0 } };
      });
      updatedPlayers[pIdx] = {
        ...updatedPlayers[pIdx],
        devCards: updatedDevCards,
        resources: {
          ...updatedPlayers[pIdx].resources,
          [targetRes]: (updatedPlayers[pIdx].resources[targetRes] || 0) + totalCollected,
        },
      };
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        players: updatedPlayers,
        playedDevThisTurn: true,
        turnDeadline: getNextDeadline(),
        logs: [...roomData.logs, `💰 ${player.name} が「独占」を発動！全員から ${RESOURCE_LABELS[targetRes].name} を合計 ${totalCollected}枚 独占しました！`],
      });
      setDevActionType(null);
      setShowDevModal(false);
    }
  };

  // ==========================================
  // Trading & End Turn
  // ==========================================
  const handleBankTrade = async (giveRes = bankGive, getRes = bankGet, pIdx = myPlayerIdx) => {
    if (giveRes === getRes) return;
    const trader = roomData.players[pIdx];
    const rates = getPlayerTradeRates(pIdx);
    const cost = rates[giveRes];
    if ((trader.resources[giveRes] || 0) < cost) return;
    if ((bankSupply[getRes] || 0) < 1) return;

    const newRes = { ...trader.resources };
    newRes[giveRes] -= cost;
    newRes[getRes] += 1;

    const updatedPlayers = roomData.players.map((p, idx) =>
      idx === pIdx ? { ...p, resources: newRes } : p
    );
    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: updatedPlayers,
      turnDeadline: getNextDeadline(),
      logs: [...roomData.logs, `🏦 ${trader.name} が銀行貿易（${RESOURCE_LABELS[giveRes].name}×${cost} → ${RESOURCE_LABELS[getRes].name}×1）を行いました。`],
    });
    setBankGive('wood');
    setBankGet('brick');
    setShowTradeModal(false);
  };

  const formatResourceBundle = (bundle) => {
    const items = [];
    RESOURCES.forEach((r) => {
      const cnt = bundle?.[r] || 0;
      if (cnt > 0) {
        items.push(`${RESOURCE_LABELS[r].name}×${cnt}`);
      }
    });
    return items.length > 0 ? items.join('・') : 'なし';
  };

  const resetPlayerTradeSelection = () => {
    setOfferGive({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
    setOfferWant({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
  };

  const evaluateBotTradeOffer = (botIdx, proposerIdx, giveBundle, wantBundle) => {
    const bot = roomData.players[botIdx];
    const currentScores = calculatePlayerScores(roomData);
    const botScore = currentScores[botIdx]?.totalPrivateVP || 0;
    const proposerScore = currentScores[proposerIdx]?.totalPrivateVP || 0;

    let highestOtherScore = 0;
    let leaderIdx = -1;
    currentScores.forEach((s, i) => {
      if (i !== botIdx && s.totalPrivateVP > highestOtherScore) {
        highestOtherScore = s.totalPrivateVP;
        leaderIdx = i;
      }
    });

    const isLeaderNearWin = highestOtherScore >= 8 && leaderIdx !== proposerIdx;
    const proposerCanChallengeLeaderTitle =
      isLeaderNearWin &&
      ((roomData.longestRoadOwner === leaderIdx &&
        calculatePlayerLongestRoad(proposerIdx, roomData.board.vertices, roomData.board.edges) >= (roomData.longestRoadLength || 5) - 1) ||
        (roomData.largestArmyOwner === leaderIdx &&
          (roomData.players[proposerIdx].knightsPlayed || 0) >= (roomData.largestArmyCount || 3) - 1));

    const myResPips = { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 };
    roomData.board.vertices.forEach((v) => {
      if (v.owner !== botIdx) return;
      const mult = v.building === 'city' ? 2 : 1;
      v.hexIds.forEach((hId) => {
        const hex = roomData.board.hexes.find((h) => h.id === hId);
        const rType = hex ? TERRAINS[hex.terrain]?.res : null;
        if (rType && hex.number) {
          myResPips[rType] += (NUMBER_STARS[hex.number]?.count || 0) * mult;
        }
      });
    });

    let receivesUnproducedRes = false;
    RESOURCES.forEach((r) => {
      if ((giveBundle[r] || 0) > 0 && myResPips[r] === 0) {
        receivesUnproducedRes = true;
      }
    });

    const afterRes = { ...bot.resources };
    RESOURCES.forEach((r) => {
      afterRes[r] = (afterRes[r] || 0) + (giveBundle[r] || 0) - (wantBundle[r] || 0);
    });

    const oreCost = !isNormalMode && bot.role === 'saboteur' ? 4 : 3;
    const { settlements: botSettles, cities: botCities } = getPlayerBuildingCounts(botIdx, roomData.board.vertices);
    const hasOpenSettleSpot = roomData.board.vertices.some((v) => canBuildSettlementAt(v, botIdx, false));
    const hasOpenCitySpot = roomData.board.vertices.some((v) => canBuildCityAt(v, botIdx));

    const canBuildAfter =
      (botCities < MAX_CITIES_PER_PLAYER && hasOpenCitySpot && afterRes.wheat >= 2 && afterRes.ore >= oreCost) ||
      (botSettles < MAX_SETTLEMENTS_PER_PLAYER && hasOpenSettleSpot && afterRes.wood >= 1 && afterRes.brick >= 1 && afterRes.sheep >= 1 && afterRes.wheat >= 1) ||
      ((roomData.devDeck?.length || 0) > 0 && afterRes.sheep >= 1 && afterRes.wheat >= 1 && afterRes.ore >= 1);

    const canBuildBefore =
      (botCities < MAX_CITIES_PER_PLAYER && hasOpenCitySpot && bot.resources.wheat >= 2 && bot.resources.ore >= oreCost) ||
      (botSettles < MAX_SETTLEMENTS_PER_PLAYER && hasOpenSettleSpot && bot.resources.wood >= 1 && bot.resources.brick >= 1 && bot.resources.sheep >= 1 && bot.resources.wheat >= 1) ||
      ((roomData.devDeck?.length || 0) > 0 && bot.resources.sheep >= 1 && bot.resources.wheat >= 1 && bot.resources.ore >= 1);

    const unlocksDirectPointAction = canBuildAfter && !canBuildBefore;

    if (!receivesUnproducedRes && !unlocksDirectPointAction && !proposerCanChallengeLeaderTitle) {
      return false;
    }

    if (proposerScore >= 9 && !proposerCanChallengeLeaderTitle) {
      return false;
    }

    let gainValue = 0;
    let lossValue = 0;
    RESOURCES.forEach((r) => {
      const g = giveBundle[r] || 0;
      const w = wantBundle[r] || 0;
      const cur = bot.resources[r] || 0;
      const scarcityBonus = myResPips[r] === 0 ? 1.5 : myResPips[r] <= 2 ? 1.2 : 1.0;
      gainValue += g * scarcityBonus;
      lossValue += w * (cur <= w ? 1.35 : 0.95);
    });

    if (proposerCanChallengeLeaderTitle && botScore < highestOtherScore) {
      return gainValue >= lossValue * 0.7;
    }

    return gainValue >= lossValue;
  };

  const handleSendPlayerTrade = async () => {
    if (targetPlayerIdx === null) return;
    const targetP = roomData.players[targetPlayerIdx];
    const giveTotal = RESOURCES.reduce((a, r) => a + offerGive[r], 0);
    const wantTotal = RESOURCES.reduce((a, r) => a + offerWant[r], 0);
    if (giveTotal === 0 || wantTotal === 0) return;

    const giveText = formatResourceBundle(offerGive);
    const wantText = formatResourceBundle(offerWant);
    const offerLog = `🤝 ${myPlayer.name} が ${targetP.name} にトレードを申し込みました（提示: ${giveText} ⇄ 希望: ${wantText}）。`;

    if (targetP.isBot) {
      const hasEnough = RESOURCES.every((r) => (targetP.resources[r] || 0) >= offerWant[r]);
      const isAcceptable = hasEnough && evaluateBotTradeOffer(targetPlayerIdx, myPlayerIdx, offerGive, offerWant);
      if (isAcceptable) {
        const updatedPlayers = roomData.players.map((p, idx) => {
          if (idx === myPlayerIdx) {
            const res = { ...p.resources };
            RESOURCES.forEach((r) => {
              res[r] = res[r] - offerGive[r] + offerWant[r];
            });
            return { ...p, resources: res };
          }
          if (idx === targetPlayerIdx) {
            const res = { ...p.resources };
            RESOURCES.forEach((r) => {
              res[r] = res[r] - offerWant[r] + offerGive[r];
            });
            return { ...p, resources: res };
          }
          return p;
        });
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
          players: updatedPlayers,
          turnDeadline: getNextDeadline(),
          logs: [...roomData.logs, offerLog, `✅ ${targetP.name} がトレードを承諾しました！`],
        });
      } else {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
          turnDeadline: getNextDeadline(),
          logs: [...roomData.logs, offerLog, `❌ ${targetP.name} はトレードを断りました。`],
        });
      }
      resetPlayerTradeSelection();
      setShowTradeModal(false);
      return;
    }

    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      pendingTrade: {
        fromIdx: myPlayerIdx,
        toIdx: targetPlayerIdx,
        give: { ...offerGive },
        want: { ...offerWant },
      },
      turnDeadline: getNextDeadline(),
      logs: [...roomData.logs, offerLog],
    });
    resetPlayerTradeSelection();
    setShowTradeModal(false);
  };

  const handleRespondTrade = async (accept) => {
    const trade = roomData.pendingTrade;
    if (!trade || trade.toIdx !== myPlayerIdx) return;

    const fromP = roomData.players[trade.fromIdx];
    const toP = roomData.players[trade.toIdx];

    if (!accept) {
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        pendingTrade: null,
        turnDeadline: getNextDeadline(),
        logs: [...roomData.logs, `❌ ${toP.name} は ${fromP.name} からのトレードを断りました。`],
      });
      return;
    }

    const fromValid = RESOURCES.every((r) => (fromP.resources[r] || 0) >= trade.give[r]);
    const toValid = RESOURCES.every((r) => (toP.resources[r] || 0) >= trade.want[r]);
    if (!fromValid || !toValid) {
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        pendingTrade: null,
        turnDeadline: getNextDeadline(),
        logs: [...roomData.logs, `⚠️ 資源が不足しているため、${fromP.name} と ${toP.name} のトレードは不成立となりました。`],
      });
      return;
    }

    const updatedPlayers = roomData.players.map((p, idx) => {
      if (idx === trade.fromIdx) {
        const res = { ...p.resources };
        RESOURCES.forEach((r) => {
          res[r] = res[r] - trade.give[r] + trade.want[r];
        });
        return { ...p, resources: res };
      }
      if (idx === trade.toIdx) {
        const res = { ...p.resources };
        RESOURCES.forEach((r) => {
          res[r] = res[r] - trade.want[r] + trade.give[r];
        });
        return { ...p, resources: res };
      }
      return p;
    });

    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
      players: updatedPlayers,
      pendingTrade: null,
      turnDeadline: getNextDeadline(),
      logs: [...roomData.logs, `✅ ${toP.name} が ${fromP.name} からのトレードを承諾しました！`],
    });
  };

  const handleEndTurn = async (forceEnd = false, isTimeout = false) => {
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    const snap = await getDoc(roomRef);
    const currentRoom = snap.exists() ? snap.data() : latestRoomDataRef.current;
    if (!currentRoom || currentRoom.status !== 'playing') return;

    const currentTurnIdx = currentRoom.currentTurn;
    const isActuallyMyTurn = currentTurnIdx === myPlayerIdx;
    if (!forceEnd && !isActuallyMyTurn) return;

    const activePlayer = currentRoom.players[currentTurnIdx];
    const nextTurn = (currentTurnIdx + 1) % currentRoom.players.length;
    const updatedPlayers = currentRoom.players.map((p, idx) => {
      if (idx === currentTurnIdx) {
        return {
          ...p,
          devCards: [...(p.devCards || []), ...(p.newDevCards || [])],
          newDevCards: [],
        };
      }
      return p;
    });

    await updateDoc(roomRef, {
      players: updatedPlayers,
      currentTurn: nextTurn,
      phase: 'roll',
      playedDevThisTurn: false,
      freeRoadsRemaining: 0,
      pendingTrade: null,
      turnDeadline: Date.now() + (currentRoom.turnTimeLimit || 60) * 1000,
      logs: [
        ...currentRoom.logs,
        `${isTimeout ? '⏰ 時間切れ自動終了: ' : ''}${activePlayer.name} がターンを終了しました。次は ${updatedPlayers[nextTurn].name} のターンです。`,
      ],
    });
    setBuildMode(null);
    setPreviewTarget(null);
  };

  // ==========================================
  // Strategic Bot Execution Step (Catan Expert AI)
  // ==========================================
  const executeBotStep = async () => {
    const pIdx = roomData.currentTurn;
    const bot = roomData.players[pIdx];
    if (!bot?.isBot) return;

    const { phase, board } = roomData;

    if (phase === 'setup_settlement') {
      const validVerts = board.vertices.filter((v) => canBuildSettlementAt(v, pIdx, true));
      if (validVerts.length > 0) {
        const myExistingVerts = board.vertices.filter((v) => v.owner === pIdx);
        if (myExistingVerts.length === 0) {
          validVerts.sort(
            (a, b) =>
              evaluateFirstSettlementWithLookahead(b, board, bot.role, roomData.players) -
              evaluateFirstSettlementWithLookahead(a, board, bot.role, roomData.players)
          );
        } else {
          validVerts.sort(
            (a, b) =>
              evaluateVertexScore(b, board, bot.role, myExistingVerts) -
              evaluateVertexScore(a, board, bot.role, myExistingVerts)
          );
        }
        await executeBuildSettlement(validVerts[0].id, pIdx, true);
      }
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
      const priority = ['brick', 'wood', 'wheat', 'sheep', 'ore'];
      const bestPick = priority.find((r) => !ownedRes.has(r) && bankSupply[r] > 0) || 'wheat';
      await executePuristFirstResource(bestPick, pIdx);
      return;
    }

    if (phase === 'setup_road') {
      const validEdges = board.edges.filter((e) => canBuildRoadAt(e, pIdx, roomData.lastSetupVertexId));
      if (validEdges.length > 0) {
        validEdges.sort(
          (a, b) =>
            evaluateRoadEdgeScore(b, board, pIdx, bot.role, roomData.players) -
            evaluateRoadEdgeScore(a, board, pIdx, bot.role, roomData.players)
        );
        await executeBuildRoad(validEdges[0].id, pIdx, true);
      }
      return;
    }

    if (phase === 'roll') {
      if (!roomData.playedDevThisTurn && (bot.devCards || []).includes('knight')) {
        const currentRobberHex = board.hexes.find((h) => h.id === board.robberHexId);
        const robberBlocksMe =
          currentRobberHex &&
          board.vertices.some((v) => v.owner === pIdx && v.hexIds.includes(currentRobberHex.id));
        if (robberBlocksMe) {
          await handlePlayDevCard('knight', pIdx);
          return;
        }
      }
      if (!isNormalMode && bot.role === 'alchemist' && (bot.alchemistUsesLeft || 0) > 0) {
        const numberValues = {};
        board.vertices.forEach((v) => {
          if (v.owner !== pIdx) return;
          const mult = v.building === 'city' ? 2 : 1;
          v.hexIds.forEach((hId) => {
            const hex = board.hexes.find((h) => h.id === hId);
            if (hex && hex.number && hex.id !== board.robberHexId && TERRAINS[hex.terrain]?.res) {
              numberValues[hex.number] = (numberValues[hex.number] || 0) + mult;
            }
          });
        });
        const bestEntry = Object.entries(numberValues).sort((a, b) => b[1] - a[1])[0];
        if (bestEntry && Number(bestEntry[1]) >= 3 && Math.random() < 0.45) {
          await handleRollDice(pIdx, Number(bestEntry[0]));
          return;
        }
      }
      await handleRollDice(pIdx, null);
      return;
    }

    if (phase === 'discard') {
      const pendingList = roomData.pendingDiscards || [];
      const pendingBots = pendingList.filter((pd) => roomData.players[pd.playerIdx]?.isBot);
      const pendingHumans = pendingList.filter((pd) => !roomData.players[pd.playerIdx]?.isBot);

      // If no bots need to discard and human players are still choosing, wait for them!
      if (pendingBots.length === 0) {
        if (pendingHumans.length > 0) {
          setBotStatusText('バーストしたプレイヤーが破棄する資源を選択中…');
        }
        return;
      }

      const updatedPlayers = roomData.players.map((p, idx) => {
        const targetPending = pendingBots.find((pd) => pd.playerIdx === idx);
        if (!targetPending) return p;
        let rem = targetPending.count;
        const newRes = { ...p.resources };
        const sortedR = [...RESOURCES].sort((a, b) => newRes[b] - newRes[a]);
        for (const r of sortedR) {
          while (newRes[r] > 0 && rem > 0) {
            newRes[r]--;
            rem--;
          }
        }
        return { ...p, resources: newRes };
      });

      const remainingPending = pendingList.filter((pd) => !roomData.players[pd.playerIdx]?.isBot);
      const nextPhase = remainingPending.length === 0 ? 'robber_move' : 'discard';

      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
        players: updatedPlayers,
        pendingDiscards: remainingPending,
        phase: nextPhase,
        turnDeadline: getNextDeadline(),
        logs: [...roomData.logs, '💥 バースト対象CPUが手札を破棄しました。'],
      });
      return;
    }

    if (phase === 'robber_move') {
      const currentScores = calculatePlayerScores(roomData);
      const validHexes = board.hexes.filter((h) => h.id !== board.robberHexId);
      validHexes.sort((a, b) => {
        const scoreHex = (h) => {
          let s = 0;
          const pips = h.number ? NUMBER_STARS[h.number]?.count || 0 : 0;
          board.vertices.forEach((v) => {
            if (v.owner !== null && v.hexIds.includes(h.id)) {
              const targetScore = currentScores[v.owner]?.totalPrivateVP || 0;
              if (v.owner === pIdx) s -= 60;
              else s += pips * (1 + targetScore * 0.4) + (v.building === 'city' ? 6 : 3);
            }
          });
          return s;
        };
        return scoreHex(b) - scoreHex(a);
      });
      const targetHex = validHexes[0] || board.hexes[0];
      await executeMoveRobber(targetHex.id, pIdx, roomData.robberFromKnight || false);
      return;
    }

    if (phase === 'robber_steal') {
      const candidates = roomData.stealCandidates || [];
      if (candidates.length > 0) {
        const currentScores = calculatePlayerScores(roomData);
        candidates.sort((a, b) => (currentScores[b]?.totalPrivateVP || 0) - (currentScores[a]?.totalPrivateVP || 0));
        const victimIdx = candidates[0];
        const targetPlayer = roomData.players[victimIdx];
        if (!isNormalMode && roomData.robberFromKnight && bot.role === 'knight' && targetPlayer.role !== 'purist') {
          await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
            phase: 'knight_roll',
            knightStealTargetIdx: victimIdx,
            robberFromKnight: false,
          });
        } else {
          await executeStealResource(pIdx, victimIdx, 1, board);
        }
      } else {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), { phase: 'main' });
      }
      return;
    }

    if (phase === 'knight_roll') {
      await handleKnightBonusRoll(pIdx);
      return;
    }

    if (phase === 'ft_vp_reward') {
      const neededOrder = ['ore', 'wheat', 'brick', 'wood', 'sheep'].sort((a, b) => (bot.resources[a] || 0) - (bot.resources[b] || 0));
      const pick1 = neededOrder.find((r) => bankSupply[r] > 0) || 'ore';
      const pick2 = neededOrder.find((r) => r !== pick1 && bankSupply[r] > 0) || (bankSupply[pick1] >= 2 ? pick1 : 'wheat');
      await executeFortuneTellerVpReward([pick1, pick2], pIdx);
      return;
    }

    if (phase === 'free_roads') {
      const validEdges = board.edges.filter((e) => canBuildRoadAt(e, pIdx, null));
      if (validEdges.length > 0) {
        validEdges.sort(
          (a, b) =>
            evaluateRoadEdgeScore(b, board, pIdx, bot.role, roomData.players) -
            evaluateRoadEdgeScore(a, board, pIdx, bot.role, roomData.players)
        );
        await executeBuildRoad(validEdges[0].id, pIdx, false, true);
      } else {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId), {
          freeRoadsRemaining: 0,
          phase: 'main',
        });
      }
      return;
    }

    if (phase === 'main') {
      const res = { ...bot.resources };
      const oreCost = !isNormalMode && bot.role === 'saboteur' ? 4 : 3;
      const myScores = calculatePlayerScores(roomData)[pIdx] || {};
      const myTotalBuildings = (myScores.settlements || 0) + (myScores.cities || 0);
      const myCurrentVP = myScores.totalPrivateVP || 2;
      const isEarlyGame = myTotalBuildings <= 3 && myCurrentVP < 5;

      const myLongestRoad = calculatePlayerLongestRoad(pIdx, board.vertices, board.edges);
      const currentMaxRoad = roomData.longestRoadLength || 4;
      const wbPowers = getPlayersWoodBrickPower(board, roomData.players);
      const isWoodBrickLeader = (wbPowers[pIdx] || 0) >= Math.max(...wbPowers);

      const preferKnightRoute =
        !isEarlyGame &&
        ((!isNormalMode && (bot.role === 'knight' || bot.role === 'fortuneteller')) ||
          (bot.knightsPlayed || 0) >= 2 ||
          ((myScores.cities || 0) >= 2 && (roomData.largestArmyOwner === null || roomData.largestArmyOwner === pIdx)));
      const preferRoadRoute =
        (!isNormalMode && bot.role === 'architect') ||
        (isWoodBrickLeader && (myLongestRoad >= 4 || (myScores.settlements || 0) >= 3));

      if (!roomData.playedDevThisTurn && (bot.devCards || []).length > 0) {
        if (bot.devCards.includes('knight')) {
          const currentRobberHex = board.hexes.find((h) => h.id === board.robberHexId);
          const robberBlocksMe =
            currentRobberHex &&
            board.vertices.some((v) => v.owner === pIdx && v.hexIds.includes(currentRobberHex.id));
          if (robberBlocksMe || (bot.knightsPlayed || 0) >= 2 || preferKnightRoute) {
            await handlePlayDevCard('knight', pIdx);
            return;
          }
        }
        if (bot.devCards.includes('road_building') && board.edges.some((e) => canBuildRoadAt(e, pIdx, null))) {
          await handlePlayDevCard('road_building', pIdx);
          return;
        }
        if (bot.devCards.includes('year_of_plenty')) {
          await handlePlayDevCard('year_of_plenty', pIdx, ['ore', 'wheat']);
          return;
        }
        if (bot.devCards.includes('monopoly')) {
          const targetR = res.ore < oreCost ? 'ore' : 'wheat';
          await handlePlayDevCard('monopoly', pIdx, targetR);
          return;
        }
      }

      const cityCandidates = board.vertices.filter((v) => canBuildCityAt(v, pIdx));
      if (cityCandidates.length > 0 && res.wheat >= 2 && res.ore >= oreCost) {
        cityCandidates.sort(
          (a, b) => evaluateVertexScore(b, board, bot.role) - evaluateVertexScore(a, board, bot.role)
        );
        await executeBuildCity(cityCandidates[0].id, pIdx);
        return;
      }

      const settleCandidates = board.vertices.filter((v) => canBuildSettlementAt(v, pIdx, false));
      if (settleCandidates.length > 0 && res.wood >= 1 && res.brick >= 1 && res.sheep >= 1 && res.wheat >= 1) {
        const myOwned = board.vertices.filter((v) => v.owner === pIdx);
        settleCandidates.sort(
          (a, b) =>
            evaluateVertexScore(b, board, bot.role, myOwned) -
            evaluateVertexScore(a, board, bot.role, myOwned)
        );
        await executeBuildSettlement(settleCandidates[0].id, pIdx, false);
        return;
      }

      const validEdges = board.edges.filter((e) => canBuildRoadAt(e, pIdx, null));
      if (validEdges.length > 0 && res.wood >= 1 && res.brick >= 1) {
        const canStillSettle = settleCandidates.length > 0;
        const canTakeLongestRoad = myLongestRoad + 1 >= 5 && myLongestRoad + 1 > currentMaxRoad;
        const hasOpenSettleSlot = (myScores.settlements || 0) < MAX_SETTLEMENTS_PER_PLAYER;
        const shouldBuildRoad =
          (!canStillSettle && hasOpenSettleSlot) ||
          canTakeLongestRoad ||
          (preferRoadRoute && myLongestRoad < 7) ||
          (!isNormalMode && bot.role === 'architect' && ((bot.normalRoadsBuilt || 0) + 1) % 3 === 0);

        if (shouldBuildRoad) {
          validEdges.sort(
            (a, b) =>
              evaluateRoadEdgeScore(b, board, pIdx, bot.role, roomData.players) -
              evaluateRoadEdgeScore(a, board, pIdx, bot.role, roomData.players)
          );
          if (evaluateRoadEdgeScore(validEdges[0], board, pIdx, bot.role, roomData.players) > 0 || canTakeLongestRoad) {
            await executeBuildRoad(validEdges[0].id, pIdx, false, false);
            return;
          }
        }
      }

      if (!isEarlyGame && (roomData.devDeck?.length || 0) > 0 && res.sheep >= 1 && res.wheat >= 1 && res.ore >= 1) {
        const canUpgradeCitySoon = cityCandidates.length > 0 && res.wheat >= 2 && res.ore >= oreCost - 1;
        const shouldBuyDev =
          preferKnightRoute ||
          !canUpgradeCitySoon ||
          (res.sheep >= 2 && res.wheat >= 2 && res.ore >= 2);
        if (shouldBuyDev) {
          await handleBuyDevCard(pIdx);
          return;
        }
      }

      const rates = getPlayerTradeRates(pIdx);
      const totalCards = RESOURCES.reduce((a, r) => a + res[r], 0);
      const burstLimit = !isNormalMode && bot.role === 'saboteur' ? 9 : 8;
      for (const giveR of RESOURCES) {
        const rate = rates[giveR];
        if (res[giveR] >= rate) {
          let desiredGet = null;
          if (cityCandidates.length > 0 && res.wheat >= 2 && res.ore === oreCost - 1 && giveR !== 'wheat' && giveR !== 'ore') {
            desiredGet = 'ore';
          } else if (cityCandidates.length > 0 && res.ore >= oreCost && res.wheat === 1 && giveR !== 'wheat' && giveR !== 'ore') {
            desiredGet = 'wheat';
          } else if (settleCandidates.length > 0) {
            const missing = ['wood', 'brick', 'sheep', 'wheat'].filter((r) => res[r] === 0 && r !== giveR);
            if (missing.length === 1) desiredGet = missing[0];
          } else if (totalCards >= burstLimit) {
            desiredGet = RESOURCES.find((r) => r !== giveR && res[r] === 0 && bankSupply[r] > 0) || null;
          }

          if (desiredGet && bankSupply[desiredGet] > 0) {
            await handleBankTrade(giveR, desiredGet, pIdx);
            return;
          }
        }
      }

      await handleEndTurn(true, false);
    }
  };

  // ==========================================
  // Render Helpers
  // ==========================================
  const copyRoomCode = () => {
    if (!roomId) return;
    navigator.clipboard?.writeText(roomId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const renderHexPolygon = (cx, cy, size) => {
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 180) * (60 * i - 30);
      pts.push(`${cx + size * Math.cos(angle)},${cy + size * Math.sin(angle)}`);
    }
    return pts.join(' ');
  };

  // ==========================================
  // Screen 1: Lobby & Room Entry
  // ==========================================
  if (!roomId || !roomData) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#0D47A1] via-[#1565C0] to-[#1976D2] text-stone-900 flex flex-col items-center justify-center p-4 font-sans select-none">
        <div className="max-w-md w-full bg-[#FDFBF7] rounded-3xl shadow-2xl border-4 border-[#F9A825] p-6 sm:p-8">
          <div className="text-center mb-5">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-amber-100 border-2 border-amber-400 text-3xl mb-3 shadow-inner">
              🏝️
            </div>
            <div className="flex items-center justify-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-stone-800">
                裏カタン
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[11px] font-black shadow-sm">
                正式版 v1.0
              </span>
            </div>
            <p className="text-xs sm:text-sm font-bold text-amber-700 mt-1">
              〜正体隠匿・定石学習AI搭載 3〜4人対戦開拓ゲーム〜
            </p>
            <div className="mt-2 inline-flex items-center gap-1.5 bg-indigo-50 border border-indigo-200 px-3 py-1 rounded-full text-[11px] font-bold text-indigo-800">
              <Brain className="w-3.5 h-3.5 text-indigo-600" />
              CPU定石AI 学習レベル: Lv.{cpuBrain.gamesLearned + 1}（累計 {cpuBrain.gamesLearned}戦学習）
            </div>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-300 text-red-700 text-xs font-bold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-extrabold text-stone-600 uppercase tracking-wider mb-1">
                あなたのプレイヤー名
              </label>
              <input
                type="text"
                maxLength={12}
                placeholder="例：開拓王タロウ"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border-2 border-stone-300 bg-white font-bold text-stone-800 focus:outline-none focus:border-amber-500 transition"
              />
            </div>

            <button
              onClick={handleCreateRoom}
              disabled={!user}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-black text-base shadow-lg active:scale-[0.98] transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Play className="w-5 h-5 fill-current" />
              新しいルームを作成する
            </button>

            <div className="relative flex py-2 items-center">
              <div className="flex-grow border-t border-stone-300"></div>
              <span className="flex-shrink mx-3 text-xs font-bold text-stone-400">または合言葉で参加</span>
              <div className="flex-grow border-t border-stone-300"></div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                maxLength={8}
                placeholder="合言葉 (例: A7B9X)"
                value={roomCodeInput}
                onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                className="flex-1 px-4 py-3 rounded-xl border-2 border-stone-300 bg-white font-mono font-black text-center text-lg tracking-widest uppercase focus:outline-none focus:border-blue-500"
              />
              <button
                onClick={handleJoinRoom}
                disabled={!user}
                className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-sm shadow-md active:scale-95 transition disabled:opacity-50"
              >
                参加する
              </button>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-stone-200 flex justify-between items-center text-xs text-stone-500">
            <button
              onClick={() => setShowRulesHelp(true)}
              className="inline-flex items-center gap-1 font-bold text-amber-700 hover:underline"
            >
              <HelpCircle className="w-4 h-4" />
              ゲームモード＆全6役職の解説
            </button>
            <span className="font-mono text-[10px]">Official v1.0 • 3-4P</span>
          </div>
        </div>

        {showRulesHelp && (
          <RulesHelpModal onClose={() => setShowRulesHelp(false)} />
        )}
      </div>
    );
  }

  // ==========================================
  // Screen 2: Waiting Lobby (3-4 Players Setup)
  // ==========================================
  if (roomData.status === 'lobby') {
    const isHost = roomData.hostUid === user?.uid;
    const currentGameMode = roomData.gameMode || 'hidden';

    return (
      <div className="min-h-screen bg-gradient-to-b from-[#0D47A1] to-[#1976D2] flex items-center justify-center p-4 font-sans select-none">
        <div className="max-w-lg w-full bg-[#FDFBF7] rounded-3xl shadow-2xl border-4 border-[#F9A825] p-6">
          <div className="flex items-center justify-between border-b border-stone-200 pb-4 mb-4">
            <div>
              <span className="text-[11px] font-bold text-stone-500 block">友達に教える合言葉（ルームID）</span>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-2xl font-mono font-black tracking-widest text-blue-700 bg-blue-50 px-3 py-1 rounded-xl border border-blue-200">
                  {roomId}
                </span>
                <button
                  onClick={copyRoomCode}
                  className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 transition"
                  title="合言葉をコピー"
                >
                  {copied ? <Check className="w-5 h-5 text-emerald-600" /> : <Copy className="w-5 h-5" />}
                </button>
              </div>
            </div>
            <button
              onClick={() => setShowRulesHelp(true)}
              className="px-3 py-2 rounded-xl bg-amber-100 text-amber-800 text-xs font-extrabold flex items-center gap-1"
            >
              <Info className="w-4 h-4" />
              役職一覧
            </button>
          </div>

          <div className="mb-4">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs font-extrabold text-stone-600">
                参加プレイヤー ({roomData.players.length} / 4人・3人から開始可)
              </span>
              {isHost && roomData.players.length < 4 && (
                <button
                  onClick={handleAddBot}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow active:scale-95 transition"
                >
                  <Bot className="w-4 h-4" />
                  学習CPUを追加
                </button>
              )}
            </div>

            <div className="space-y-2">
              {[0, 1, 2, 3].map((slotIdx) => {
                const p = roomData.players[slotIdx];
                const pColor = PLAYER_COLORS[slotIdx];
                return (
                  <div
                    key={slotIdx}
                    className={`flex items-center justify-between p-3 rounded-2xl border-2 ${
                      p ? 'bg-white border-stone-200 shadow-sm' : 'bg-stone-100/60 border-dashed border-stone-300'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="w-4 h-4 rounded-full shadow-inner shrink-0"
                        style={{ backgroundColor: pColor.hex }}
                      />
                      {p ? (
                        <div>
                          <span className="font-black text-stone-800 text-sm">{p.name}</span>
                          {p.uid === user?.uid && (
                            <span className="ml-2 text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                              あなた
                            </span>
                          )}
                          {p.isBot && (
                            <span className="ml-2 text-[10px] font-bold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full">
                              定石AI Lv.{cpuBrain.gamesLearned + 1}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs font-bold text-stone-400">
                          {slotIdx === 3 ? '4人目（任意・3人でも開始可）' : '参加者を待機中…'}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-extrabold text-stone-400">{pColor.name}担当</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mb-4 p-3.5 rounded-2xl bg-amber-50/90 border border-amber-200 space-y-3">
            <div>
              <span className="block text-xs font-extrabold text-amber-900 mb-1.5">
                🎮 ゲームモード選択（裏カタン / 通常カタン）
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  disabled={!isHost}
                  onClick={() => handleUpdateLobbySettings({ gameMode: 'hidden' })}
                  className={`py-2.5 px-2.5 rounded-xl text-xs font-black border-2 transition text-left ${
                    currentGameMode === 'hidden'
                      ? 'bg-amber-600 text-white border-amber-700 shadow'
                      : 'bg-white text-stone-700 border-stone-200'
                  }`}
                >
                  <div>🎭 裏カタンモード</div>
                  <div className={`text-[10px] font-normal mt-0.5 ${currentGameMode === 'hidden' ? 'text-amber-100' : 'text-stone-500'}`}>
                    全6種から秘密役職を配布
                  </div>
                </button>
                <button
                  disabled={!isHost}
                  onClick={() => handleUpdateLobbySettings({ gameMode: 'normal' })}
                  className={`py-2.5 px-2.5 rounded-xl text-xs font-black border-2 transition text-left ${
                    currentGameMode === 'normal'
                      ? 'bg-emerald-600 text-white border-emerald-700 shadow'
                      : 'bg-white text-stone-700 border-stone-200'
                  }`}
                >
                  <div>🏝️ 通常カタンモード</div>
                  <div className={`text-[10px] font-normal mt-0.5 ${currentGameMode === 'normal' ? 'text-emerald-100' : 'text-stone-500'}`}>
                    特殊役職なし・王道10点先取
                  </div>
                </button>
              </div>
            </div>

            {currentGameMode === 'hidden' && (
              <div>
                <span className="block text-xs font-extrabold text-amber-900 mb-1.5">
                  🎭 秘密役職の配布ルール（全6種から参加人数分を選出）
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    disabled={!isHost}
                    onClick={() => handleUpdateLobbySettings({ roleMode: 'random' })}
                    className={`py-2 px-3 rounded-xl text-xs font-black border-2 transition ${
                      (roomData.roleMode || 'random') === 'random'
                        ? 'bg-amber-500 text-white border-amber-600 shadow'
                        : 'bg-white text-stone-700 border-stone-200'
                    }`}
                  >
                    🎲 ランダム配布
                  </button>
                  <button
                    disabled={!isHost}
                    onClick={() => handleUpdateLobbySettings({ roleMode: 'draft' })}
                    className={`py-2 px-3 rounded-xl text-xs font-black border-2 transition ${
                      roomData.roleMode === 'draft'
                        ? 'bg-amber-500 text-white border-amber-600 shadow'
                        : 'bg-white text-stone-700 border-stone-200'
                    }`}
                  >
                    🃏 ドラフト選択（一斉投票）
                  </button>
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-extrabold text-amber-900 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  1ターンの制限時間（自動進行タイマー）
                </span>
                <span className="text-xs font-black text-amber-800">{roomData.turnTimeLimit || turnTimeLimitInput}秒</span>
              </div>
              {isHost ? (
                <div className="grid grid-cols-4 gap-1.5">
                  {[30, 60, 90, 120].map((sec) => (
                    <button
                      key={sec}
                      onClick={() => {
                        setTurnTimeLimitInput(sec);
                        handleUpdateLobbySettings({ turnTimeLimit: sec });
                      }}
                      className={`py-1.5 rounded-lg text-xs font-black border transition ${
                        (roomData.turnTimeLimit || turnTimeLimitInput) === sec
                          ? 'bg-blue-600 text-white border-blue-700'
                          : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      {sec}秒
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-stone-600">ホストが設定した制限時間で自動進行します。</p>
              )}
            </div>
          </div>

          {isHost ? (
            <button
              onClick={handleStartGame}
              disabled={roomData.players.length < 3 || roomData.players.length > 4}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-black text-base shadow-xl active:scale-[0.98] transition disabled:opacity-40"
            >
              {roomData.players.length >= 3 && roomData.players.length <= 4
                ? currentGameMode === 'normal'
                  ? `🏝️ ${roomData.players.length}人で通常カタンを開始する！`
                  : `🎭 ${roomData.players.length}人で裏カタンを開始する！`
                : `あと ${3 - roomData.players.length}人 揃うと開始できます（3〜4人対応）`}
            </button>
          ) : (
            <div className="text-center py-3 rounded-2xl bg-stone-100 text-stone-600 text-xs font-bold">
              ホストがゲームを開始するのを待っています…
            </div>
          )}
        </div>

        {showRulesHelp && <RulesHelpModal onClose={() => setShowRulesHelp(false)} />}
      </div>
    );
  }

  // ==========================================
  // Screen 3: Simultaneous Round-Based Role Draft
  // ==========================================
  if (roomData.status === 'draft') {
    const myDraftPicked = myPlayer?.draftPick;
    const myLockedRole = myPlayer?.role;
    const availableRoles = roomData.draftAvailableRoles || ALL_ROLE_KEYS;
    const currentRound = roomData.draftRound || 1;

    return (
      <div className="min-h-screen bg-gradient-to-b from-[#0D47A1] to-[#1976D2] flex items-center justify-center p-4 font-sans select-none">
        <div className="max-w-xl w-full bg-[#FDFBF7] rounded-3xl shadow-2xl border-4 border-[#F9A825] p-6">
          <div className="text-center mb-4">
            <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-black mb-1">
              🎭 全員一斉 秘密役職ドラフト（第{currentRound}ラウンド）
            </span>
            <h2 className="text-xl font-black text-stone-800">
              {myLockedRole
                ? 'あなたの秘密役職が確定しました！'
                : '残っている役職から希望を1つ選んでください'}
            </h2>
            <p className="text-xs text-stone-500 mt-1">
              全員一斉に選択し、1人だけが選んだ役職は確定！希望がかぶった人同士は残りの役職から再選択します。
            </p>
          </div>

          <div className={`mb-4 grid ${roomData.players.length === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'} gap-2`}>
            {roomData.players.map((p, idx) => {
              const pColor = PLAYER_COLORS[p.colorIdx ?? idx];
              const isLocked = Boolean(p.role);
              const isPickedThisRound = Boolean(p.draftPick);
              return (
                <div
                  key={p.uid}
                  className={`p-2 rounded-xl border text-center ${
                    isLocked
                      ? 'bg-emerald-50 border-emerald-300'
                      : isPickedThisRound
                      ? 'bg-amber-50 border-amber-300'
                      : 'bg-stone-50 border-stone-200'
                  }`}
                >
                  <div className="flex items-center justify-center gap-1 text-xs font-black text-stone-800 truncate">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: pColor.hex }} />
                    <span className="truncate">{p.name}</span>
                  </div>
                  <div className="text-[10px] font-bold mt-1">
                    {isLocked ? (
                      <span className="text-emerald-700">✅ 役職確定済み</span>
                    ) : isPickedThisRound ? (
                      <span className="text-amber-700">📩 選択完了（開票待ち）</span>
                    ) : (
                      <span className="text-stone-400">🤔 選択中…</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {myLockedRole ? (
            <div className="p-5 rounded-2xl bg-emerald-50 border-2 border-emerald-300 text-center space-y-2">
              <div className="text-4xl">{ROLES[myLockedRole]?.icon}</div>
              <div className="font-black text-lg text-emerald-900">
                あなたの役職：{ROLES[myLockedRole]?.name}
              </div>
              <p className="text-xs text-stone-700 leading-relaxed">{ROLES[myLockedRole]?.merit}</p>
              <p className="text-xs text-rose-700 font-bold">⚠️ {ROLES[myLockedRole]?.demerit}</p>
              <div className="pt-2 text-xs font-bold text-emerald-700 animate-pulse">
                他のプレイヤーの役職がすべて決まるのを待っています…
              </div>
            </div>
          ) : myDraftPicked ? (
            <div className="text-center py-8 bg-amber-50 rounded-2xl border border-amber-200">
              <p className="font-black text-amber-900 text-base">
                「{ROLES[myDraftPicked]?.icon} {ROLES[myDraftPicked]?.name}」に投票しました！
              </p>
              <p className="text-xs text-stone-500 mt-1">
                全員が選び終わると一斉開票されます（他プレイヤーと重複した場合は再選択になります）
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[55vh] overflow-y-auto pr-1">
              {ALL_ROLE_KEYS.map((rKey) => {
                const role = ROLES[rKey];
                const isAvailable = availableRoles.includes(rKey);
                return (
                  <button
                    key={rKey}
                    disabled={!isAvailable}
                    onClick={() => submitDraftChoice(myPlayerIdx, rKey)}
                    className={`text-left p-3.5 rounded-2xl border-2 transition ${
                      isAvailable
                        ? 'bg-white border-stone-200 hover:border-amber-500 hover:bg-amber-50/60 shadow-sm active:scale-[0.99]'
                        : 'bg-stone-100 border-stone-200 opacity-45 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">{role.icon}</span>
                        <span className="font-black text-base text-stone-800">{role.name}</span>
                      </div>
                      {!isAvailable && (
                        <span className="text-[10px] font-black bg-stone-300 text-stone-700 px-2 py-0.5 rounded-full">
                          確定済み
                        </span>
                      )}
                    </div>
                    <div className="space-y-1 text-[11px]">
                      <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                        <span className="font-black">＋ メリット：</span>
                        {role.merit}
                      </div>
                      <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-900">
                        <span className="font-black">ー デメリット：</span>
                        {role.demerit}
                      </div>
                    </div>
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
  // Screen 4: Main Active Game Board (Mobile & PC Optimized)
  // ==========================================
  const activePlayer = roomData.players[roomData.currentTurn];
  const myRoleObj = myPlayer?.role ? ROLES[myPlayer.role] : null;
  const myOreCost = !isNormalMode && myPlayer?.role === 'saboteur' ? 4 : 3;
  const myRates = myPlayerIdx >= 0 ? getPlayerTradeRates(myPlayerIdx) : { wood: 4, brick: 4, sheep: 4, wheat: 4, ore: 4 };
  const myBuildingCounts = myPlayerIdx >= 0 ? getPlayerBuildingCounts(myPlayerIdx, roomData.board?.vertices) : { settlements: 0, cities: 0 };
  const remainingSettlements = Math.max(0, MAX_SETTLEMENTS_PER_PLAYER - myBuildingCounts.settlements);
  const remainingCities = Math.max(0, MAX_CITIES_PER_PLAYER - myBuildingCounts.cities);

  const canAffordRoad = (myPlayer?.resources?.wood || 0) >= 1 && (myPlayer?.resources?.brick || 0) >= 1;
  const canAffordSettlement =
    remainingSettlements > 0 &&
    (myPlayer?.resources?.wood || 0) >= 1 &&
    (myPlayer?.resources?.brick || 0) >= 1 &&
    (myPlayer?.resources?.sheep || 0) >= 1 &&
    (myPlayer?.resources?.wheat || 0) >= 1;
  const canAffordCity =
    remainingCities > 0 &&
    (myPlayer?.resources?.wheat || 0) >= 2 &&
    (myPlayer?.resources?.ore || 0) >= myOreCost;
  const canAffordDev =
    (myPlayer?.resources?.sheep || 0) >= 1 &&
    (myPlayer?.resources?.wheat || 0) >= 1 &&
    (myPlayer?.resources?.ore || 0) >= 1 &&
    (roomData.devDeck?.length || 0) > 0;

  const isHumanTurnCountdown = !activePlayer?.isBot && roomData.status === 'playing';
  const isUrgentTenSec = isHumanTurnCountdown && timeLeftSec <= 10;

  return (
    <div className="h-[100dvh] w-full max-w-full bg-[#0D47A1] flex flex-col overflow-x-hidden overflow-y-hidden font-sans select-none">
      {/* ========================================== */}
      {/* Top 1/4: Compact Header & 3-4 Player Summary */}
      {/* ========================================== */}
      <header className="shrink-0 w-full bg-[#0A367A] text-white px-2 sm:px-3 py-1.5 shadow-md z-20 border-b border-blue-800">
        {/* Top Utility Row */}
        <div className="flex items-center justify-between gap-1.5 mb-1.5">
          <div className="flex items-center gap-1.5">
            <span className="font-black text-xs sm:text-sm tracking-tight text-amber-300 flex items-center gap-1">
              {isNormalMode ? '🏝️ 通常カタン' : '🎭 裏カタン'}
              <span className="text-[9px] font-bold bg-amber-500/25 text-amber-200 border border-amber-400/40 px-1.5 py-0.2 rounded">
                v1.0
              </span>
            </span>
            <button
              onClick={copyRoomCode}
              className="text-[10px] font-mono bg-blue-900/90 hover:bg-blue-800 px-2 py-0.5 rounded-md border border-blue-700 flex items-center gap-1"
            >
              ID:{roomId}
              {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-blue-300" />}
            </button>
            <button
              onClick={() => setIsMuted((m) => !m)}
              className={`p-1 rounded-md border transition ${
                isMuted
                  ? 'bg-rose-900/70 border-rose-600 text-rose-200'
                  : 'bg-blue-900/90 border-blue-700 text-amber-300 hover:bg-blue-800'
              }`}
              title={isMuted ? 'サウンドOFF（タップでON）' : 'サウンドON（タップでミュート）'}
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Bank Supply & Tappable Dev Deck Counter */}
          <div className="hidden md:flex items-center gap-1.5 bg-blue-950/70 px-2.5 py-0.5 rounded-full border border-blue-800 text-[10px]">
            <span className="text-blue-300 font-bold">銀行残:</span>
            {RESOURCES.map((r) => (
              <span key={r} className="font-bold">
                {RESOURCE_LABELS[r].icon}{bankSupply[r]}
              </span>
            ))}
            <button
              onClick={() => setShowDeckBreakdownModal(true)}
              className="ml-1 pl-1.5 border-l border-blue-700 font-bold text-amber-300 hover:text-amber-200 hover:underline flex items-center gap-0.5 cursor-pointer"
              title="開発カード山札の構成内訳を見る（残り枚数は非公開）"
            >
              📜 内訳
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowDeckBreakdownModal(true)}
              className="md:hidden px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-[11px] font-bold text-amber-200 flex items-center gap-1"
              title="開発カード山札の構成内訳を見る"
            >
              📜 内訳
            </button>
            <button
              onClick={() => setShowScoreModal(true)}
              className="px-2 py-1 rounded-lg bg-blue-800 hover:bg-blue-700 text-[11px] font-bold flex items-center gap-1"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">得点表</span>
            </button>
            <button
              onClick={() => setShowLogDrawer(true)}
              className="px-2 py-1 rounded-lg bg-blue-800 hover:bg-blue-700 text-[11px] font-bold flex items-center gap-1 relative"
            >
              <ScrollText className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">ログ</span>
            </button>
            <button
              onClick={() => setShowRulesHelp(true)}
              className="p-1 rounded-lg bg-blue-800 hover:bg-blue-700 text-blue-200"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Players Compact Summary Bar (3 or 4 Players) */}
        <div className={`grid ${roomData.players.length === 3 ? 'grid-cols-3' : 'grid-cols-4'} gap-1.5`}>
          {roomData.players.map((p, idx) => {
            const pColor = PLAYER_COLORS[p.colorIdx ?? idx];
            const pScore = scores[idx] || { publicVP: 0, totalPrivateVP: 0, settlements: 0, cities: 0 };
            const isActive = roomData.currentTurn === idx;
            const isMe = idx === myPlayerIdx;
            const resCount = RESOURCES.reduce((acc, r) => acc + (p.resources?.[r] || 0), 0);
            const showHandCount = canSeePlayerHandCount(idx);
            const devCount = (p.devCards?.length || 0) + (p.newDevCards?.length || 0);
            const longestRoadLen = roomData.board ? calculatePlayerLongestRoad(idx, roomData.board.vertices, roomData.board.edges) : 0;
            const hasLR = roomData.longestRoadOwner === idx;
            const hasLA = roomData.largestArmyOwner === idx;
            const canInspectDev = !isNormalMode && myPlayer?.role === 'fortuneteller' && !isMe && p.role !== 'purist';

            return (
              <div
                key={p.uid}
                className={`rounded-xl px-2 py-1.5 border transition relative ${
                  isActive
                    ? 'bg-white text-stone-900 border-amber-400 ring-2 ring-amber-400 shadow'
                    : 'bg-blue-950/60 text-white border-blue-800/80'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0 border border-black/20"
                      style={{ backgroundColor: pColor.hex }}
                    />
                    <span className="text-xs sm:text-sm font-black truncate tracking-tight">
                      {p.name}
                    </span>
                  </div>
                  <span
                    className={`text-xs sm:text-sm font-black px-1.5 py-0.5 rounded shrink-0 ${
                      isActive ? 'bg-amber-500 text-white' : 'bg-blue-900 text-amber-300'
                    }`}
                  >
                    {isMe ? `${pScore.totalPrivateVP}VP` : `${pScore.publicVP}VP`}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[10px] mt-0.5 opacity-90">
                  <div className="flex items-center gap-1">
                    <span
                      className={!isMe && showHandCount ? 'font-black text-red-500' : ''}
                      title={
                        isMe
                          ? 'あなたの手札合計枚数'
                          : showHandCount
                          ? '⚔️ 騎士能力により相手の手札枚数を把握中'
                          : '他プレイヤーの手札枚数は非公開です'
                      }
                    >
                      🃏{showHandCount ? resCount : '？'}
                    </span>
                    <button
                      disabled={!canInspectDev}
                      onClick={() => canInspectDev && setInspectDevPlayerIdx(idx)}
                      className={`inline-flex items-center gap-0.5 ${
                        canInspectDev ? 'underline text-purple-600 font-black cursor-pointer' : ''
                      }`}
                    >
                      📜{devCount}
                      {canInspectDev && <Eye className="w-2.5 h-2.5" />}
                    </button>
                    <span>⚔️{p.knightsPlayed || 0}</span>
                    <span
                      className={hasLR ? 'font-black text-amber-500' : ''}
                      title={`現在の最長連続道路: ${longestRoadLen}本${hasLR ? '（街道王 +2VP獲得中）' : ''}`}
                    >
                      🛣️{longestRoadLen}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5">
                    {hasLR && <span title="最長交易路 (+2VP)">🛣️</span>}
                    {hasLA && <span title="最大騎士力 (+2VP)">👑</span>}
                  </div>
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
        {/* Turn Status & Timer Bar (Dedicated Top Strip above the Board) */}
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

        {/* Interactive SVG Catan Island (Positioned cleanly below status & timer strip) */}
        <div className="flex-1 w-full min-h-0 flex items-center justify-center">
          <svg
            viewBox="-280 -248 560 496"
            preserveAspectRatio="xMidYMid meet"
            className="w-[95%] h-[96%] max-w-[580px] max-h-[500px] touch-manipulation"
          >
            <defs>
              <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="2" stdDeviation="2" floodOpacity="0.35" />
              </filter>
            </defs>

            <circle cx="0" cy="0" r="205" fill="#1976D2" opacity="0.45" />

            {roomData.board.ports.map((port) => {
              const pLabel = port.type === '3:1' ? '3:1' : `2:1 ${RESOURCE_LABELS[port.type]?.icon}`;
              return (
                <g
                  key={port.id}
                  onClick={() => setSelectedPort(port)}
                  className="cursor-pointer"
                >
                  <line x1={port.x} y1={port.y} x2={port.vx1} y2={port.vy1} stroke="#FDFBF7" strokeWidth="2.5" strokeDasharray="3,3" />
                  <line x1={port.x} y1={port.y} x2={port.vx2} y2={port.vy2} stroke="#FDFBF7" strokeWidth="2.5" strokeDasharray="3,3" />
                  <rect
                    x={port.x - 19}
                    y={port.y - 10}
                    width="38"
                    height="20"
                    rx="8"
                    fill="#FDFBF7"
                    stroke="#F9A825"
                    strokeWidth="2"
                  />
                  <text
                    x={port.x}
                    y={port.y + 3.5}
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="900"
                    fill="#3E2723"
                  >
                    {pLabel}
                  </text>
                </g>
              );
            })}

            {roomData.board.hexes.map((hex) => {
              const terrain = TERRAINS[hex.terrain];
              const isRobberHere = roomData.board.robberHexId === hex.id;
              const isRobberSelectable = isMyTurn && roomData.phase === 'robber_move' && !isRobberHere;
              const isRobberPreview = isRobberSelectable && previewTarget?.type === 'robber_move' && previewTarget.id === hex.id;
              const numInfo = hex.number ? NUMBER_STARS[hex.number] : null;

              return (
                <g
                  key={hex.id}
                  onClick={() => handleHexClick(hex)}
                  className={isRobberSelectable ? 'cursor-pointer' : ''}
                >
                  <polygon
                    points={renderHexPolygon(hex.cx, hex.cy, 53)}
                    fill={terrain.color}
                    stroke={isRobberPreview ? '#00E676' : isRobberSelectable ? '#FFEB3B' : '#FDFBF7'}
                    strokeWidth={isRobberPreview ? '5' : isRobberSelectable ? '3.5' : '2.5'}
                  />
                  <text
                    x={hex.cx}
                    y={hex.cy - 22}
                    textAnchor="middle"
                    fontSize="16"
                  >
                    {terrain.icon}
                  </text>

                  {hex.number && (
                    <g filter="url(#shadow)">
                      <circle
                        cx={hex.cx}
                        cy={hex.cy + 6}
                        r="17"
                        fill="#FDFBF7"
                        stroke={numInfo?.hot ? '#D32F2F' : '#8D6E63'}
                        strokeWidth="1.5"
                      />
                      <text
                        x={hex.cx}
                        y={hex.cy + 9}
                        textAnchor="middle"
                        fontSize="13"
                        fontWeight="900"
                        fill={numInfo?.hot ? '#D32F2F' : '#212121'}
                      >
                        {hex.number}
                      </text>
                      <text
                        x={hex.cx}
                        y={hex.cy + 18}
                        textAnchor="middle"
                        fontSize="5.5"
                        fontWeight="900"
                        fill={numInfo?.hot ? '#D32F2F' : '#5D4037'}
                      >
                        {numInfo?.stars}
                      </text>
                    </g>
                  )}

                  {isRobberHere && (
                    <g filter="url(#shadow)">
                      <circle cx={hex.cx + 20} cy={hex.cy + 8} r="13" fill="#212121" stroke="#FFEB3B" strokeWidth="2" />
                      <text x={hex.cx + 20} y={hex.cy + 13} textAnchor="middle" fontSize="14">
                        🦹
                      </text>
                    </g>
                  )}

                  {isRobberPreview && (
                    <g filter="url(#shadow)" opacity="0.92">
                      <circle cx={hex.cx + 20} cy={hex.cy + 8} r="14" fill="#065F46" stroke="#00E676" strokeWidth="2.5" strokeDasharray="3,2" />
                      <text x={hex.cx + 20} y={hex.cy + 13} textAnchor="middle" fontSize="14">
                        🦹
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {roomData.board.edges.map((edge) => {
              const v1Obj = roomData.board.vertices.find((v) => v.id === edge.v1);
              const v2Obj = roomData.board.vertices.find((v) => v.id === edge.v2);
              const x1 = v1Obj ? v1Obj.x : edge.x1;
              const y1 = v1Obj ? v1Obj.y : edge.y1;
              const x2 = v2Obj ? v2Obj.x : edge.x2;
              const y2 = v2Obj ? v2Obj.y : edge.y2;

              const isOwned = typeof edge.owner === 'number';
              const isValid =
                isMyTurn &&
                ((roomData.phase === 'setup_road' && canBuildRoadAt(edge, myPlayerIdx, roomData.lastSetupVertexId)) ||
                  (roomData.phase === 'free_roads' && canBuildRoadAt(edge, myPlayerIdx, null)) ||
                  (roomData.phase === 'main' && buildMode === 'road' && canBuildRoadAt(edge, myPlayerIdx, null)));
              const isPreview = previewTarget?.id === edge.id;

              if (!isOwned && !isValid) return null;

              const ownerColorHex = isOwned
                ? PLAYER_COLORS[roomData.players[edge.owner]?.colorIdx ?? edge.owner]?.hex || '#FFFFFF'
                : '#FFFFFF';

              return (
                <g
                  key={edge.id}
                  onClick={() => handleEdgeClick(edge)}
                  className={isValid ? 'cursor-pointer' : ''}
                >
                  {isValid && (
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={isPreview ? '#00E676' : '#FFEB3B'}
                      strokeWidth={isPreview ? '11' : '9'}
                      strokeLinecap="round"
                      opacity={isPreview ? '0.95' : '0.65'}
                    />
                  )}
                  {isOwned && (
                    <g>
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="#111827"
                        strokeWidth="10.5"
                        strokeLinecap="round"
                      />
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="#FFFFFF"
                        strokeWidth="7.8"
                        strokeLinecap="round"
                      />
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={ownerColorHex}
                        strokeWidth="5.2"
                        strokeLinecap="round"
                      />
                    </g>
                  )}
                  {isValid && (
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke="transparent"
                      strokeWidth="18"
                      strokeLinecap="round"
                    />
                  )}
                </g>
              );
            })}

            {roomData.board.vertices.map((v) => {
              const isOwned = typeof v.owner === 'number';
              const isValidSetup = isMyTurn && roomData.phase === 'setup_settlement' && canBuildSettlementAt(v, myPlayerIdx, true);
              const isValidSettle = isMyTurn && roomData.phase === 'main' && buildMode === 'settlement' && canBuildSettlementAt(v, myPlayerIdx, false);
              const isValidCity = isMyTurn && roomData.phase === 'main' && buildMode === 'city' && canBuildCityAt(v, myPlayerIdx);
              const isValid = isValidSetup || isValidSettle || isValidCity;
              const isPreview = previewTarget?.id === v.id;

              if (!isOwned && !isValid) return null;

              return (
                <g
                  key={v.id}
                  onClick={() => handleVertexClick(v)}
                  className={isValid ? 'cursor-pointer' : ''}
                >
                  {isValid && (
                    <circle
                      cx={v.x}
                      cy={v.y}
                      r={isPreview ? '14' : '11'}
                      fill={isPreview ? '#00E676' : '#FFEB3B'}
                      stroke="#212121"
                      strokeWidth="2"
                      opacity="0.9"
                    />
                  )}

                  {isOwned && v.building === 'settlement' && (
                    <g filter="url(#shadow)">
                      <polygon
                        points={`${v.x},${v.y - 12} ${v.x + 11},${v.y - 3} ${v.x + 9},${v.y + 10} ${v.x - 9},${v.y + 10} ${v.x - 11},${v.y - 3}`}
                        fill="#111827"
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <polygon
                        points={`${v.x},${v.y - 9.5} ${v.x + 8.5},${v.y - 2} ${v.x + 6.5},${v.y + 7.5} ${v.x - 6.5},${v.y + 7.5} ${v.x - 8.5},${v.y - 2}`}
                        fill={PLAYER_COLORS[roomData.players[v.owner]?.colorIdx ?? v.owner].hex}
                      />
                    </g>
                  )}

                  {isOwned && v.building === 'city' && (
                    <g filter="url(#shadow)">
                      <rect
                        x={v.x - 13}
                        y={v.y - 12}
                        width="26"
                        height="24"
                        rx="6"
                        fill="#111827"
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <rect
                        x={v.x - 10.5}
                        y={v.y - 9.5}
                        width="21"
                        height="19"
                        rx="4"
                        fill={PLAYER_COLORS[roomData.players[v.owner]?.colorIdx ?? v.owner].hex}
                        stroke="#FDE047"
                        strokeWidth="1.5"
                      />
                      <text x={v.x} y={v.y + 4.5} textAnchor="middle" fontSize="11.5" fill="#FFF" fontWeight="900">
                        🏰
                      </text>
                    </g>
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
      {/* Bottom 1/4: Hand Resources & Action Dock   */}
      {/* ========================================== */}
      <footer className="shrink-0 w-full bg-[#FDFBF7] border-t-4 border-[#F9A825] px-2.5 sm:px-3 py-2 shadow-2xl z-20">
        {myPlayer && (
          <div className="w-full max-w-2xl mx-auto">
            {/* Remaining Building Stock Indicator Bar */}
            <div className="flex items-center justify-between text-[11px] font-black text-stone-700 bg-amber-50/90 border border-amber-200 rounded-xl px-3 py-1 mb-1.5">
              <div className="flex items-center gap-3">
                <span>🏠 開拓地 残り <strong className="text-amber-800 text-xs">{remainingSettlements}</strong>個</span>
                <span>🏰 都市 残り <strong className="text-amber-800 text-xs">{remainingCities}</strong>個</span>
              </div>
              <span className="text-[10px] font-bold text-stone-500">
                上限：開拓地{MAX_SETTLEMENTS_PER_PLAYER}／都市{MAX_CITIES_PER_PLAYER}
              </span>
            </div>

            {/* 5 Resource Cards Row */}
            <div className="grid grid-cols-5 gap-1.5 mb-2">
              {RESOURCES.map((r) => {
                const info = RESOURCE_LABELS[r];
                const count = myPlayer.resources?.[r] || 0;
                return (
                  <div
                    key={r}
                    className={`rounded-xl py-1.5 px-1 border-2 ${info.bg} ${info.border} ${info.text} flex flex-col items-center justify-center shadow-sm`}
                  >
                    <span className="text-sm sm:text-base leading-none">{info.icon}</span>
                    <span className="text-[10px] font-bold opacity-90 mt-0.5">{info.name}</span>
                    <span className="text-sm sm:text-base font-black leading-tight">{count}</span>
                  </div>
                );
              })}
            </div>

            {/* 5 Core Bottom Action Buttons (Dev Cards separated from Dice / End Turn) */}
            <div className="grid grid-cols-5 gap-1.5">
              {!isNormalMode ? (
                <button
                  onClick={() => setShowRoleModal(true)}
                  className="py-2.5 px-1 rounded-2xl bg-purple-700 hover:bg-purple-800 text-white font-black text-[11px] sm:text-xs shadow active:scale-95 transition flex flex-col items-center justify-center gap-0.5"
                >
                  <span className="text-base leading-none">{myRoleObj?.icon || '🎭'}</span>
                  <span>自分の役職</span>
                </button>
              ) : (
                <button
                  onClick={() => setShowScoreModal(true)}
                  className="py-2.5 px-1 rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-black text-[11px] sm:text-xs shadow active:scale-95 transition flex flex-col items-center justify-center gap-0.5"
                >
                  <span className="text-base leading-none">🏆</span>
                  <span>スコア詳細</span>
                </button>
              )}

              <button
                disabled={!isMyTurn || roomData.phase !== 'main'}
                onClick={() => {
                  setTradeTab('bank');
                  setBankGive('wood');
                  setBankGet('brick');
                  resetPlayerTradeSelection();
                  const firstOther = roomData.players.findIndex((_, i) => i !== myPlayerIdx);
                  setTargetPlayerIdx(firstOther >= 0 ? firstOther : null);
                  setShowTradeModal(true);
                }}
                className="py-2.5 px-1 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-[11px] sm:text-xs shadow active:scale-95 transition flex flex-col items-center justify-center gap-0.5 disabled:opacity-40"
              >
                <span className="text-base leading-none">🤝</span>
                <span>交易</span>
              </button>

              <button
                disabled={!isMyTurn || roomData.phase !== 'main'}
                onClick={() => setShowBuildMenu(true)}
                className={`py-2.5 px-1 rounded-2xl font-black text-[11px] sm:text-xs shadow active:scale-95 transition flex flex-col items-center justify-center gap-0.5 disabled:opacity-40 ${
                  buildMode
                    ? 'bg-emerald-600 text-white ring-2 ring-emerald-300'
                    : 'bg-amber-600 hover:bg-amber-700 text-white'
                }`}
              >
                <Hammer className="w-4 h-4" />
                <span>{buildMode ? '建設選択中' : '建設・開発'}</span>
              </button>

              <button
                onClick={() => {
                  setDevActionType(null);
                  setShowDevModal(true);
                }}
                className="py-2.5 px-1 rounded-2xl bg-indigo-700 hover:bg-indigo-800 text-white font-black text-[11px] sm:text-xs shadow active:scale-95 transition flex flex-col items-center justify-center gap-0.5 relative"
              >
                <span className="text-base leading-none">📜</span>
                <span>開発札({(myPlayer.devCards?.length || 0) + (myPlayer.newDevCards?.length || 0)})</span>
              </button>

              {isMyTurn && roomData.phase === 'roll' ? (
                <div className="flex gap-1">
                  <button
                    onClick={() => handleRollDice(myPlayerIdx, null)}
                    className="flex-1 py-2 px-1 rounded-2xl bg-gradient-to-r from-red-500 to-orange-500 text-white font-black text-[11px] sm:text-xs shadow-lg animate-pulse active:scale-95 transition flex flex-col items-center justify-center"
                  >
                    <Dices className="w-5 h-5" />
                    <span>振る！</span>
                  </button>
                  {!isNormalMode && myPlayer.role === 'alchemist' && (myPlayer.alchemistUsesLeft || 0) > 0 && (
                    <button
                      onClick={() => setShowAlchemistModal(true)}
                      className="px-1.5 rounded-2xl bg-indigo-600 text-white font-black text-[10px] shadow flex flex-col items-center justify-center"
                      title="錬金術師：好きな出目を宣言"
                    >
                      <span>🏛️</span>
                      <span>残{myPlayer.alchemistUsesLeft}</span>
                    </button>
                  )}
                </div>
              ) : (
                <button
                  disabled={!isMyTurn || roomData.phase !== 'main'}
                  onClick={() => handleEndTurn(false, false)}
                  className="py-2.5 px-1 rounded-2xl bg-stone-800 hover:bg-stone-900 text-white font-black text-[11px] sm:text-xs shadow active:scale-95 transition flex flex-col items-center justify-center gap-0.5 disabled:opacity-40"
                >
                  <span className="text-base leading-none">⏭️</span>
                  <span>ターン終了</span>
                </button>
              )}
            </div>
          </div>
        )}
      </footer>

      {/* ========================================== */}
      {/* Modals & Drawers                           */}
      {/* ========================================== */}

      {/* Development Deck Composition Breakdown Modal (Remaining Counts Hidden) */}
      {showDeckBreakdownModal && (
        <div className="fixed inset-0 bg-black/65 z-50 flex items-center justify-center p-4" onClick={() => setShowDeckBreakdownModal(false)}>
          <div className="bg-[#FDFBF7] rounded-3xl max-w-md w-full p-5 border-4 border-amber-500 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center border-b border-stone-200 pb-3 mb-3">
              <div>
                <h3 className="font-black text-lg text-stone-800 flex items-center gap-2">
                  <span>📜 開発カード山札の構成内訳</span>
                </h3>
                <p className="text-[11px] font-bold text-stone-500 mt-0.5">
                  全25枚の内訳一覧（※現在の残り枚数や残りの偏りは非公開です）
                </p>
              </div>
              <button onClick={() => setShowDeckBreakdownModal(false)} className="p-1.5 rounded-full bg-stone-200 text-stone-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 mb-4">
              {Object.values(DEV_CARDS).map((card) => {
                const ratio = Math.round((card.totalCount / 25) * 100);
                return (
                  <div
                    key={card.id}
                    className="p-3 rounded-2xl bg-white border border-stone-200 shadow-sm flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="text-2xl shrink-0">{card.icon}</span>
                      <div className="min-w-0">
                        <div className="font-black text-sm text-stone-800">{card.name}</div>
                        <p className="text-[11px] text-stone-600 leading-snug mt-0.5">{card.desc}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="inline-block px-2.5 py-1 rounded-xl bg-amber-100 text-amber-900 font-black text-sm border border-amber-300">
                        {card.totalCount}枚
                      </span>
                      <div className="text-[10px] font-bold text-stone-400 mt-0.5">({ratio}%)</div>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              onClick={() => setShowDeckBreakdownModal(false)}
              className="w-full py-3 rounded-2xl bg-stone-800 hover:bg-stone-900 text-white font-black text-sm shadow"
            >
              閉じる
            </button>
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
            <p className="text-xs text-stone-600 mb-4">
              1つ目の開拓地配置ボーナスとして、銀行から好きな資源を1枚獲得できます。
            </p>
            <div className="grid grid-cols-5 gap-1.5 mb-4">
              {RESOURCES.map((r) => (
                <button
                  key={r}
                  disabled={bankSupply[r] <= 0}
                  onClick={() => setPuristFirstPickRes(r)}
                  className={`py-2.5 rounded-xl border-2 font-black text-xs flex flex-col items-center ${
                    puristFirstPickRes === r
                      ? 'border-emerald-600 bg-emerald-100 text-emerald-900'
                      : 'border-stone-200 bg-white text-stone-700'
                  } disabled:opacity-40`}
                >
                  <span className="text-lg">{RESOURCE_LABELS[r].icon}</span>
                  <span>{RESOURCE_LABELS[r].name}</span>
                </button>
              ))}
            </div>
            <button
              onClick={() => executePuristFirstResource(puristFirstPickRes, myPlayerIdx)}
              className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm shadow-lg"
            >
              {RESOURCE_LABELS[puristFirstPickRes].name} を1枚受け取る
            </button>
          </div>
        </div>
      )}

      {/* Fortune Teller VP Card 2-Resource Exchange Modal */}
      {isMyTurn && roomData.phase === 'ft_vp_reward' && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#FDFBF7] rounded-3xl max-w-sm w-full p-5 border-4 border-purple-500 shadow-2xl">
            <h3 className="font-black text-lg text-purple-900 flex items-center gap-2 mb-1">
              🔮 占い師：勝利点カードの資源変換（2枚）
            </h3>
            <p className="text-xs text-stone-600 mb-3">
              勝利点カードを引きました！勝利点にならない代わりに、銀行から好きな資源を<strong>2枚</strong>獲得できます（同じ資源2枚も選択可能）。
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
              {RESOURCE_LABELS[ftVpPickSelection[0]].name} と {RESOURCE_LABELS[ftVpPickSelection[1]].name} を獲得する！
            </button>
          </div>
        </div>
      )}

      {/* Alchemist Number Override Modal */}
      {showAlchemistModal && isMyTurn && roomData.phase === 'roll' && !isNormalMode && (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
          <div className="bg-[#FDFBF7] rounded-3xl max-w-sm w-full p-5 border-4 border-indigo-500 shadow-2xl">
            <div className="flex justify-between items-center mb-2">
              <h3 className="font-black text-lg text-indigo-900">🏛️ 錬金術師の錬成</h3>
              <button onClick={() => setShowAlchemistModal(false)} className="p-1 rounded-full bg-stone-200">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-stone-600 mb-3">
              残り使用回数：<strong>{myPlayer.alchemistUsesLeft}回</strong>（7以外の好きな出目を1つ確定で出せます）
            </p>
            <div className="grid grid-cols-5 gap-2">
              {[2, 3, 4, 5, 6, 8, 9, 10, 11, 12].map((num) => (
                <button
                  key={num}
                  onClick={() => handleRollDice(myPlayerIdx, num)}
                  className={`py-3 rounded-xl font-black text-base border-2 transition ${
                    num === 6 || num === 8
                      ? 'bg-red-50 border-red-400 text-red-700 hover:bg-red-100'
                      : 'bg-white border-stone-300 text-stone-800 hover:bg-indigo-50'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Secret Role Modal */}
      {showRoleModal && myRoleObj && !isNormalMode && (
        <div className="fixed inset-0 bg-black/65 z-50 flex items-center justify-center p-4" onClick={() => setShowRoleModal(false)}>
          <div className="bg-[#FDFBF7] rounded-3xl max-w-sm w-full p-6 border-4 border-purple-500 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-3">
              <div className="flex items-center gap-2.5">
                <span className="text-4xl">{myRoleObj.icon}</span>
                <div>
                  <span className="text-[10px] font-black text-purple-600 uppercase">あなたの秘密役職（他者非公開）</span>
                  <h3 className="text-xl font-black text-stone-900">{myRoleObj.name}</h3>
                </div>
              </div>
              <button onClick={() => setShowRoleModal(false)} className="p-1 rounded-full bg-stone-200 text-stone-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950">
                <div className="font-black text-emerald-800 mb-1">＋ 固有メリット</div>
                <p className="leading-relaxed">{myRoleObj.merit}</p>
              </div>
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-950">
                <div className="font-black text-rose-800 mb-1">ー 固有デメリット</div>
                <p className="leading-relaxed">{myRoleObj.demerit}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Build & Development Card Purchase Modal */}
      {showBuildMenu && (
        <div className="fixed inset-0 bg-black/65 z-50 flex items-center justify-center p-4" onClick={() => setShowBuildMenu(false)}>
          <div className="bg-[#FDFBF7] rounded-3xl max-w-md w-full p-5 border-4 border-amber-500 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-black text-lg text-stone-800">🔨 建設・開発カード購入</h3>
              <button onClick={() => setShowBuildMenu(false)} className="p-1 rounded-full bg-stone-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              <button
                disabled={!canAffordRoad}
                onClick={() => {
                  setBuildMode('road');
                  setPreviewTarget(null);
                  setShowBuildMenu(false);
                }}
                className="w-full p-3.5 rounded-2xl bg-white border-2 border-stone-200 hover:border-amber-500 flex items-center justify-between disabled:opacity-40"
              >
                <div className="text-left">
                  <div className="font-black text-sm text-stone-800">🛣️ 街道を建設する</div>
                  <div className="text-xs text-stone-500">必要資源：🌲木材×1 ・ 🧱レンガ×1</div>
                </div>
                <span className="px-3 py-1 rounded-xl bg-amber-100 text-amber-800 font-black text-xs">選択</span>
              </button>

              <button
                disabled={!canAffordSettlement}
                onClick={() => {
                  setBuildMode('settlement');
                  setPreviewTarget(null);
                  setShowBuildMenu(false);
                }}
                className="w-full p-3.5 rounded-2xl bg-white border-2 border-stone-200 hover:border-amber-500 flex items-center justify-between disabled:opacity-40"
              >
                <div className="text-left">
                  <div className="font-black text-sm text-stone-800">
                    🏠 開拓地を建設する (+1VP)
                    <span className="ml-2 text-[11px] font-bold text-amber-700">残り {remainingSettlements}個</span>
                  </div>
                  <div className="text-xs text-stone-500">必要資源：🌲木×1 ・ 🧱レンガ×1 ・ 🐑羊×1 ・ 🌾麦×1</div>
                </div>
                <span className="px-3 py-1 rounded-xl bg-amber-100 text-amber-800 font-black text-xs">
                  {remainingSettlements > 0 ? '選択' : '上限達成'}
                </span>
              </button>

              <button
                disabled={!canAffordCity}
                onClick={() => {
                  setBuildMode('city');
                  setPreviewTarget(null);
                  setShowBuildMenu(false);
                }}
                className="w-full p-3.5 rounded-2xl bg-white border-2 border-stone-200 hover:border-amber-500 flex items-center justify-between disabled:opacity-40"
              >
                <div className="text-left">
                  <div className="font-black text-sm text-stone-800">
                    🏰 都市にアップグレード (+2VP)
                    <span className="ml-2 text-[11px] font-bold text-amber-700">残り {remainingCities}個</span>
                  </div>
                  <div className="text-xs text-stone-500">
                    必要資源：🌾小麦×2 ・ ⛰️鉱石×{myOreCost}
                    {!isNormalMode && myPlayer?.role === 'saboteur' && <span className="text-rose-600 font-bold">（破壊工作員コスト）</span>}
                  </div>
                </div>
                <span className="px-3 py-1 rounded-xl bg-amber-100 text-amber-800 font-black text-xs">
                  {remainingCities > 0 ? '選択' : '上限達成'}
                </span>
              </button>

              <button
                disabled={!canAffordDev}
                onClick={() => {
                  handleBuyDevCard(myPlayerIdx);
                  setShowBuildMenu(false);
                }}
                className="w-full p-3.5 rounded-2xl bg-indigo-50 border-2 border-indigo-200 hover:border-indigo-500 flex items-center justify-between disabled:opacity-40"
              >
                <div className="text-left">
                  <div className="font-black text-sm text-indigo-950">📜 開発カードを引く</div>
                  <div className="text-xs text-indigo-700">必要資源：🐑羊毛×1 ・ 🌾小麦×1 ・ ⛰️鉱石×1</div>
                </div>
                <span className="px-3 py-1 rounded-xl bg-indigo-600 text-white font-black text-xs">購入</span>
              </button>

              <button
                onClick={() => {
                  setShowBuildMenu(false);
                  setShowDevModal(true);
                }}
                className="w-full p-3 rounded-2xl bg-stone-800 text-white font-black text-xs text-center"
              >
                📜 手持ちの開発カードを見る・使う ({(myPlayer?.devCards?.length || 0) + (myPlayer?.newDevCards?.length || 0)}枚)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hand Development Cards Modal */}
      {showDevModal && myPlayer && (
        <div className="fixed inset-0 bg-black/65 z-50 flex items-center justify-center p-4" onClick={() => setShowDevModal(false)}>
          <div className="bg-[#FDFBF7] rounded-3xl max-w-md w-full p-5 border-4 border-stone-700 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-black text-lg text-stone-800">📜 所持している開発カード</h3>
              <button onClick={() => setShowDevModal(false)} className="p-1 rounded-full bg-stone-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            {devActionType === 'year_of_plenty' ? (
              <div className="space-y-3">
                <p className="text-xs font-bold text-stone-700">銀行から獲得する資源を2枚選んでください：</p>
                {[0, 1].map((slot) => (
                  <div key={slot} className="grid grid-cols-5 gap-1">
                    {RESOURCES.map((r) => (
                      <button
                        key={r}
                        onClick={() => {
                          const next = [...yopSelection];
                          next[slot] = r;
                          setYopSelection(next);
                        }}
                        className={`py-2 rounded-xl text-xs font-bold border-2 ${
                          yopSelection[slot] === r ? 'border-amber-500 bg-amber-100' : 'border-stone-200 bg-white'
                        }`}
                      >
                        {RESOURCE_LABELS[r].icon}
                        <div className="text-[10px]">{RESOURCE_LABELS[r].name}</div>
                      </button>
                    ))}
                  </div>
                ))}
                <button
                  onClick={() => handlePlayDevCard('year_of_plenty', myPlayerIdx, yopSelection)}
                  className="w-full py-3 rounded-xl bg-emerald-600 text-white font-black text-sm"
                >
                  この2枚を獲得する
                </button>
              </div>
            ) : devActionType === 'monopoly' ? (
              <div className="space-y-3">
                <p className="text-xs font-bold text-stone-700">他プレイヤー全員から独占する資源を1つ選んでください：</p>
                <div className="grid grid-cols-5 gap-1">
                  {RESOURCES.map((r) => (
                    <button
                      key={r}
                      onClick={() => setMonoSelection(r)}
                      className={`py-2 rounded-xl text-xs font-bold border-2 ${
                        monoSelection === r ? 'border-amber-500 bg-amber-100' : 'border-stone-200 bg-white'
                      }`}
                    >
                      {RESOURCE_LABELS[r].icon}
                      <div className="text-[10px]">{RESOURCE_LABELS[r].name}</div>
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => handlePlayDevCard('monopoly', myPlayerIdx, monoSelection)}
                  className="w-full py-3 rounded-xl bg-amber-600 text-white font-black text-sm"
                >
                  「{RESOURCE_LABELS[monoSelection].name}」を独占する！
                </button>
              </div>
            ) : (
              <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                {(myPlayer.devCards || []).length === 0 && (myPlayer.newDevCards || []).length === 0 && (
                  <p className="text-center text-xs text-stone-500 py-6">開発カードを所持していません。</p>
                )}

                {(myPlayer.devCards || []).map((c, idx) => {
                  const info = DEV_CARDS[c];
                  const canPlay =
                    isMyTurn &&
                    !roomData.playedDevThisTurn &&
                    c !== 'vp' &&
                    (roomData.phase === 'main' || (roomData.phase === 'roll' && c === 'knight'));
                  return (
                    <div key={`old_${idx}`} className="p-3 rounded-2xl bg-white border border-stone-200 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-black text-sm text-stone-800">
                          {info.icon} {info.name}
                          {c === 'vp' && !isNormalMode && myPlayer.role === 'fortuneteller' && (
                            <span className="ml-1.5 text-[10px] text-rose-600">(占い師デメリット: 0VP)</span>
                          )}
                          {c === 'knight' && isMyTurn && roomData.phase === 'roll' && !roomData.playedDevThisTurn && (
                            <span className="ml-1.5 text-[10px] text-emerald-700 font-bold">(ダイス前使用OK)</span>
                          )}
                        </div>
                        <div className="text-[11px] text-stone-500">{info.desc}</div>
                      </div>
                      {c !== 'vp' && (
                        <button
                          disabled={!canPlay}
                          onClick={() => {
                            if (c === 'year_of_plenty') setDevActionType('year_of_plenty');
                            else if (c === 'monopoly') setDevActionType('monopoly');
                            else handlePlayDevCard(c, myPlayerIdx);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-black text-xs shrink-0 disabled:opacity-40"
                        >
                          使用
                        </button>
                      )}
                    </div>
                  );
                })}

                {(myPlayer.newDevCards || []).map((c, idx) => {
                  const info = DEV_CARDS[c];
                  return (
                    <div key={`new_${idx}`} className="p-3 rounded-2xl bg-stone-100 border border-stone-200 flex items-center justify-between opacity-75">
                      <div>
                        <div className="font-black text-sm text-stone-700">{info.icon} {info.name}</div>
                        <div className="text-[10px] text-amber-700 font-bold">※このターンに引いたため次のターンから使用可能</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Fortune Teller Inspection Modal */}
      {inspectDevPlayerIdx !== null && !isNormalMode && myPlayer?.role === 'fortuneteller' && (
        <div className="fixed inset-0 bg-black/65 z-50 flex items-center justify-center p-4" onClick={() => setInspectDevPlayerIdx(null)}>
          <div className="bg-[#FDFBF7] rounded-3xl max-w-sm w-full p-5 border-4 border-purple-500 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-black text-base text-purple-900">
                🔮 占い師透視：{roomData.players[inspectDevPlayerIdx]?.name} の開発カード
              </h3>
              <button onClick={() => setInspectDevPlayerIdx(null)} className="p-1 rounded-full bg-stone-200">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              {[
                ...(roomData.players[inspectDevPlayerIdx]?.devCards || []),
                ...(roomData.players[inspectDevPlayerIdx]?.newDevCards || []),
              ].map((c, i) => (
                <div key={i} className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 text-xs font-black text-purple-950">
                  {DEV_CARDS[c]?.icon} {DEV_CARDS[c]?.name}
                </div>
              ))}
              {[
                ...(roomData.players[inspectDevPlayerIdx]?.devCards || []),
                ...(roomData.players[inspectDevPlayerIdx]?.newDevCards || []),
              ].length === 0 && (
                <p className="text-xs text-stone-500 text-center py-4">開発カードを所持していません。</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Trade Modal (Bank/Port & Player Negotiation) */}
      {showTradeModal && myPlayer && (
        <div
          className="fixed inset-0 bg-black/65 z-50 flex items-center justify-center p-4"
          onClick={() => {
            setBankGive('wood');
            setBankGet('brick');
            resetPlayerTradeSelection();
            setShowTradeModal(false);
          }}
        >
          <div className="bg-[#FDFBF7] rounded-3xl max-w-md w-full p-5 border-4 border-blue-500 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-3">
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setTradeTab('bank');
                    setBankGive('wood');
                    setBankGet('brick');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black ${
                    tradeTab === 'bank' ? 'bg-blue-600 text-white' : 'bg-stone-200 text-stone-700'
                  }`}
                >
                  🏦 銀行・港貿易
                </button>
                <button
                  onClick={() => {
                    setTradeTab('player');
                    resetPlayerTradeSelection();
                    const firstOther = roomData.players.findIndex((_, i) => i !== myPlayerIdx);
                    setTargetPlayerIdx(firstOther >= 0 ? firstOther : null);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black ${
                    tradeTab === 'player' ? 'bg-blue-600 text-white' : 'bg-stone-200 text-stone-700'
                  }`}
                >
                  🤝 プレイヤー間交渉
                </button>
              </div>
              <button
                onClick={() => {
                  setBankGive('wood');
                  setBankGet('brick');
                  resetPlayerTradeSelection();
                  setShowTradeModal(false);
                }}
                className="p-1 rounded-full bg-stone-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {tradeTab === 'bank' ? (
              <div className="space-y-3">
                <div>
                  <span className="text-xs font-extrabold text-stone-600 block mb-1">差し出す資源（あなたの現在の交換レート）</span>
                  <div className="grid grid-cols-5 gap-1">
                    {RESOURCES.map((r) => {
                      const rate = myRates[r];
                      const canUse = (myPlayer.resources[r] || 0) >= rate;
                      return (
                        <button
                          key={r}
                          disabled={!canUse}
                          onClick={() => setBankGive(r)}
                          className={`py-2 rounded-xl border-2 text-center disabled:opacity-40 ${
                            bankGive === r ? 'border-blue-600 bg-blue-50' : 'border-stone-200 bg-white'
                          }`}
                        >
                          <div className="text-base">{RESOURCE_LABELS[r].icon}</div>
                          <div className="text-[10px] font-black">{rate}:1</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="text-xs font-extrabold text-stone-600 block mb-1">獲得する資源（1枚）</span>
                  <div className="grid grid-cols-5 gap-1">
                    {RESOURCES.map((r) => (
                      <button
                        key={r}
                        disabled={r === bankGive || bankSupply[r] <= 0}
                        onClick={() => setBankGet(r)}
                        className={`py-2 rounded-xl border-2 text-center disabled:opacity-40 ${
                          bankGet === r ? 'border-emerald-600 bg-emerald-50' : 'border-stone-200 bg-white'
                        }`}
                      >
                        <div className="text-base">{RESOURCE_LABELS[r].icon}</div>
                        <div className="text-[10px] font-black">{RESOURCE_LABELS[r].name}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  disabled={(myPlayer.resources[bankGive] || 0) < myRates[bankGive] || bankGive === bankGet}
                  onClick={() => handleBankTrade(bankGive, bankGet, myPlayerIdx)}
                  className="w-full py-3 rounded-2xl bg-blue-600 text-white font-black text-sm shadow disabled:opacity-40"
                >
                  {RESOURCE_LABELS[bankGive].name}×{myRates[bankGive]} を {RESOURCE_LABELS[bankGet].name}×1 と交換
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <span className="text-xs font-extrabold text-stone-600 block mb-1">交渉相手を選択</span>
                  <div className={`grid ${roomData.players.length === 3 ? 'grid-cols-2' : 'grid-cols-3'} gap-1.5`}>
                    {roomData.players.map((p, idx) => {
                      if (idx === myPlayerIdx) return null;
                      return (
                        <button
                          key={p.uid}
                          onClick={() => {
                            setTargetPlayerIdx(idx);
                            resetPlayerTradeSelection();
                          }}
                          className={`py-2 px-2 rounded-xl border-2 text-xs font-black truncate ${
                            targetPlayerIdx === idx ? 'border-blue-600 bg-blue-50 text-blue-900' : 'border-stone-200 bg-white'
                          }`}
                        >
                          {p.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-2.5 rounded-2xl bg-rose-50/70 border border-rose-200">
                    <div className="font-black text-rose-900 mb-1.5">あなたが出すカード</div>
                    {RESOURCES.map((r) => (
                      <div key={r} className="flex items-center justify-between py-0.5">
                        <span>{RESOURCE_LABELS[r].icon} {RESOURCE_LABELS[r].name}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => setOfferGive({ ...offerGive, [r]: Math.max(0, offerGive[r] - 1) })}
                            className="w-5 h-5 rounded bg-white border font-black"
                          >-</button>
                          <span className="font-black w-3 text-center">{offerGive[r]}</span>
                          <button
                            onClick={() => setOfferGive({ ...offerGive, [r]: Math.min(myPlayer.resources[r] || 0, offerGive[r] + 1) })}
                            className="w-5 h-5 rounded bg-white border font-black"
                          >+</button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="p-2.5 rounded-2xl bg-emerald-50/70 border border-emerald-200">
                    <div className="font-black text-emerald-900 mb-1.5">あなたが欲しいカード</div>
                    {RESOURCES.map((r) => (
                      <div key={r} className="flex items-center justify-between py-0.5">
                        <span>{RESOURCE_LABELS[r].icon} {RESOURCE_LABELS[r].name}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => setOfferWant({ ...offerWant, [r]: Math.max(0, offerWant[r] - 1) })}
                            className="w-5 h-5 rounded bg-white border font-black"
                          >-</button>
                          <span className="font-black w-3 text-center">{offerWant[r]}</span>
                          <button
                            onClick={() => setOfferWant({ ...offerWant, [r]: Math.min(5, offerWant[r] + 1) })}
                            className="w-5 h-5 rounded bg-white border font-black"
                          >+</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  disabled={targetPlayerIdx === null}
                  onClick={handleSendPlayerTrade}
                  className="w-full py-3 rounded-2xl bg-emerald-600 text-white font-black text-sm shadow disabled:opacity-40"
                >
                  この条件でトレードを提案する
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Incoming Trade Offer Modal */}
      {roomData.pendingTrade && roomData.pendingTrade.toIdx === myPlayerIdx && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#FDFBF7] rounded-3xl max-w-sm w-full p-5 border-4 border-emerald-500 shadow-2xl">
            <h3 className="font-black text-lg text-stone-800 mb-1">
              🤝 {roomData.players[roomData.pendingTrade.fromIdx]?.name} からのトレード提案
            </h3>
            <div className="grid grid-cols-2 gap-2 my-3 text-xs">
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                <div className="font-black text-emerald-800 mb-1">もらえる資源</div>
                {RESOURCES.filter((r) => roomData.pendingTrade.give[r] > 0).map((r) => (
                  <div key={r} className="font-bold">{RESOURCE_LABELS[r].icon} {RESOURCE_LABELS[r].name} × {roomData.pendingTrade.give[r]}</div>
                ))}
              </div>
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200">
                <div className="font-black text-rose-800 mb-1">渡す資源</div>
                {RESOURCES.filter((r) => roomData.pendingTrade.want[r] > 0).map((r) => (
                  <div key={r} className="font-bold">{RESOURCE_LABELS[r].icon} {RESOURCE_LABELS[r].name} × {roomData.pendingTrade.want[r]}</div>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => handleRespondTrade(false)} className="py-2.5 rounded-xl bg-stone-300 text-stone-800 font-black text-xs">
                断る
              </button>
              <button onClick={() => handleRespondTrade(true)} className="py-2.5 rounded-xl bg-emerald-600 text-white font-black text-xs shadow">
                承諾する！
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Discard Modal on 7 */}
      {myPendingDiscard && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#FDFBF7] rounded-3xl max-w-sm w-full p-5 border-4 border-red-500 shadow-2xl">
            <h3 className="font-black text-lg text-red-700 mb-1">
              💥 手札を {myPendingDiscard.count}枚 破棄してください
            </h3>
            <p className="text-xs text-stone-600 mb-3">
              {roomData.lastDiceRoll?.rollerName ? `🎲 ${roomData.lastDiceRoll.rollerName} が「7」を出しました！` : ''}
              {myPendingDiscard.reason === 'alchemist'
                ? '錬金術師の代償：7が出たため必ず1枚捨てます。'
                : 'バースト発生！捨てる資材を自分で選んで銀行へ戻してください。'}
            </p>
            <div className="space-y-2 mb-4">
              {RESOURCES.map((r) => (
                <div key={r} className="flex items-center justify-between bg-white px-3 py-2 rounded-xl border">
                  <span className="text-xs font-black">
                    {RESOURCE_LABELS[r].icon} {RESOURCE_LABELS[r].name}（所持: {myPlayer.resources[r] || 0}）
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setDiscardSelection({ ...discardSelection, [r]: Math.max(0, discardSelection[r] - 1) })}
                      className="w-7 h-7 rounded-lg bg-stone-200 font-black"
                    >-</button>
                    <span className="font-black text-sm w-4 text-center">{discardSelection[r]}</span>
                    <button
                      onClick={() =>
                        setDiscardSelection({
                          ...discardSelection,
                          [r]: Math.min(myPlayer.resources[r] || 0, discardSelection[r] + 1),
                        })
                      }
                      className="w-7 h-7 rounded-lg bg-stone-200 font-black"
                    >+</button>
                  </div>
                </div>
              ))}
            </div>
            <button
              disabled={RESOURCES.reduce((a, r) => a + discardSelection[r], 0) !== myPendingDiscard.count}
              onClick={handleConfirmDiscard}
              className="w-full py-3 rounded-2xl bg-red-600 text-white font-black text-sm disabled:opacity-40"
            >
              選択した {RESOURCES.reduce((a, r) => a + discardSelection[r], 0)} / {myPendingDiscard.count} 枚を破棄する
            </button>
          </div>
        </div>
      )}

      {/* Robber Steal Target Selection Modal */}
      {isMyTurn && roomData.phase === 'robber_steal' && (
        <div className="fixed inset-0 bg-black/75 z-50 flex items-center justify-center p-4">
          <div className="bg-[#FDFBF7] rounded-3xl max-w-sm w-full p-5 border-4 border-amber-500 shadow-2xl">
            <h3 className="font-black text-lg text-stone-800 mb-2">🦹 資源を奪う相手を選択</h3>
            <div className="space-y-2">
              {(roomData.stealCandidates || []).map((vIdx) => {
                const target = roomData.players[vIdx];
                const tResCount = RESOURCES.reduce((acc, r) => acc + (target.resources?.[r] || 0), 0);
                const canSeeCount = canSeePlayerHandCount(vIdx);
                return (
                  <button
                    key={vIdx}
                    onClick={() => handleSelectStealVictim(vIdx)}
                    className="w-full p-3 rounded-2xl bg-white border-2 border-stone-200 hover:border-amber-500 flex items-center justify-between font-black text-sm"
                  >
                    <span>{target.name}</span>
                    <span className={`text-xs ${canSeeCount ? 'text-red-600 font-black' : 'text-stone-500'}`}>
                      手札 🃏{canSeeCount ? `${tResCount}枚` : '？'}
                    </span>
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

      {/* Score Breakdown Modal */}
      {showScoreModal && (
        <div className="fixed inset-0 bg-black/65 z-50 flex items-center justify-center p-4" onClick={() => setShowScoreModal(false)}>
          <div className="bg-[#FDFBF7] rounded-3xl max-w-md w-full p-5 border-4 border-amber-500 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-black text-lg text-stone-800">🏆 勝利ポイント内訳（10VPで勝利）</h3>
              <button onClick={() => setShowScoreModal(false)} className="p-1 rounded-full bg-stone-200">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              {roomData.players.map((p, idx) => {
                const s = scores[idx] || {};
                const isMe = idx === myPlayerIdx;
                return (
                  <div key={p.uid} className="p-3 rounded-2xl bg-white border border-stone-200">
                    <div className="flex justify-between font-black text-sm mb-1">
                      <span style={{ color: PLAYER_COLORS[idx].hex }}>{p.name}</span>
                      <span>
                        {isMe ? `合計 ${s.totalPrivateVP} VP（公開: ${s.publicVP}VP）` : `公開 ${s.publicVP} VP`}
                      </span>
                    </div>
                    <div className="text-stone-600 flex flex-wrap gap-2">
                      <span>🏠開拓地:{s.settlements}</span>
                      <span>🏰都市:{s.cities * 2}</span>
                      {s.lrBonus > 0 && <span className="text-amber-700 font-bold">🛣️街道王:+2</span>}
                      {s.laBonus > 0 && <span className="text-amber-700 font-bold">⚔️騎士王:+2</span>}
                      {isMe && s.validVpCards > 0 && <span className="text-purple-700 font-bold">🏛️勝利点札:+{s.validVpCards}（非公開）</span>}
                      {isMe && s.rolePenalty < 0 && <span className="text-rose-600 font-bold">⚠️役職ペナルティ:{s.rolePenalty}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Action Log Drawer */}
      {showLogDrawer && (
        <div className="fixed inset-0 bg-black/60 z-50 flex justify-end" onClick={() => setShowLogDrawer(false)}>
          <div className="bg-[#FDFBF7] w-full max-w-sm h-full p-5 flex flex-col shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center border-b pb-3 mb-3">
              <h3 className="font-black text-base text-stone-800">📜 ゲーム進行ログ</h3>
              <button onClick={() => setShowLogDrawer(false)} className="p-1 rounded-full bg-stone-200">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 text-xs">
              {[...roomData.logs].reverse().map((entry, idx) => (
                <div key={idx} className="p-2.5 rounded-xl bg-white border border-stone-200 text-stone-700 leading-relaxed">
                  {entry}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Port Tooltip Modal */}
      {selectedPort && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setSelectedPort(null)}>
          <div className="bg-[#FDFBF7] rounded-2xl max-w-xs w-full p-4 border-2 border-amber-500 shadow-xl text-center" onClick={(e) => e.stopPropagation()}>
            <div className="text-2xl mb-1">⛵</div>
            <div className="font-black text-sm text-stone-800">
              {selectedPort.type === '3:1' ? '3:1 一般港' : `2:1 ${RESOURCE_LABELS[selectedPort.type]?.name}専門港`}
            </div>
            <p className="text-xs text-stone-600 mt-1">
              この港に面する頂点に開拓地・都市を建てると、銀行貿易の交換レートが有利になります。
            </p>
          </div>
        </div>
      )}

      {/* Post-Game Result Screen with Secret Roles & Dice Frequency Analytics */}
      {roomData.status === 'finished' && roomData.winnerIdx !== null && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#FDFBF7] rounded-3xl max-w-xl w-full p-6 border-4 border-amber-400 shadow-2xl my-auto">
            <div className="text-center mb-4">
              <div className="text-5xl mb-1">🏆</div>
              <h2 className="text-2xl font-black text-stone-900">
                {roomData.players[roomData.winnerIdx]?.name} の勝利！
              </h2>
              <p className="text-xs font-bold text-amber-700 mt-1">
                {isNormalMode ? '🏝️ 通常カタンモード決着' : '🎭 全プレイヤーの秘密役職とプレイデータ公開！'}
              </p>
            </div>

            <div className="space-y-2 text-xs mb-5">
              {roomData.players
                .map((p, idx) => ({ p, idx, scoreObj: scores[idx] || {} }))
                .sort((a, b) => (b.scoreObj.totalPrivateVP || 0) - (a.scoreObj.totalPrivateVP || 0))
                .map(({ p, idx, scoreObj }, rank) => {
                  const rInfo = ROLES[p.role];
                  const isWinner = idx === roomData.winnerIdx;
                  return (
                    <div
                      key={p.uid}
                      className={`p-3 rounded-2xl border-2 ${
                        isWinner
                          ? 'bg-amber-50 border-amber-400 shadow'
                          : 'bg-white border-stone-200'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-stone-500">#{rank + 1}</span>
                          <span className="w-3 h-3 rounded-full" style={{ backgroundColor: PLAYER_COLORS[idx].hex }} />
                          <span className="font-black text-sm text-stone-900">{p.name}</span>
                          {!isNormalMode && rInfo && (
                            <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-900 font-black text-[11px]">
                              {rInfo.icon} {rInfo.name}
                            </span>
                          )}
                        </div>
                        <span className="font-black text-base text-amber-700">
                          {scoreObj.totalPrivateVP} VP
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2 text-[11px] text-stone-600 pl-5">
                        <span>🏠開拓地:{scoreObj.settlements}</span>
                        <span>🏰都市:{scoreObj.cities}</span>
                        <span>⚔️騎士使用:{p.knightsPlayed || 0}</span>
                        {scoreObj.lrBonus > 0 && <span className="text-amber-700 font-bold">🛣️街道王(+2)</span>}
                        {scoreObj.laBonus > 0 && <span className="text-amber-700 font-bold">👑騎士王(+2)</span>}
                        {scoreObj.rawVpCards > 0 && (
                          <span className="text-purple-700 font-bold">
                            🏛️勝利点札:{scoreObj.rawVpCards}枚({scoreObj.validVpCards}VP)
                          </span>
                        )}
                        {scoreObj.rolePenalty < 0 && (
                          <span className="text-rose-600 font-bold">⚠️ペナルティ:{scoreObj.rolePenalty}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Dice Roll Frequency Chart */}
            <div className="p-4 rounded-2xl bg-white border-2 border-stone-200 mb-5">
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-black text-xs text-stone-800 flex items-center gap-1.5">
                  <BarChart3 className="w-4 h-4 text-blue-600" />
                  この試合のサイコロ出目統計（2〜12の出現回数）
                </h4>
                <span className="text-[11px] font-bold text-stone-500">
                  総ロール数: {Object.values(roomData.diceStats || {}).reduce((a, b) => a + b, 0)}回
                </span>
              </div>

              {(() => {
                const stats = roomData.diceStats || createEmptyDiceStats();
                const maxVal = Math.max(1, ...ALL_DICE_NUMBERS.map((n) => stats[n] || 0));
                return (
                  <div className="grid grid-cols-11 gap-1 items-end h-28 pt-4 px-1 bg-stone-50 rounded-xl border border-stone-100">
                    {ALL_DICE_NUMBERS.map((num) => {
                      const count = stats[num] || 0;
                      const heightPct = Math.round((count / maxVal) * 100);
                      const isHot = num === 6 || num === 8;
                      const isSeven = num === 7;
                      return (
                        <div key={num} className="flex flex-col items-center h-full justify-end">
                          <span className="text-[10px] font-black text-stone-700 mb-0.5">{count}</span>
                          <div
                            className={`w-full rounded-t-md transition-all ${
                              isSeven
                                ? 'bg-stone-800'
                                : isHot
                                ? 'bg-red-500'
                                : 'bg-blue-500'
                            }`}
                            style={{ height: `${Math.max(4, heightPct * 0.72)}%` }}
                          />
                          <span
                            className={`text-[10px] font-black mt-1 ${
                              isSeven ? 'text-stone-900' : isHot ? 'text-red-600' : 'text-stone-600'
                            }`}
                          >
                            {num}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200 text-[11px] text-indigo-900 mb-4 flex items-center gap-2">
              <Brain className="w-4 h-4 text-indigo-600 shrink-0" />
              <span>
                <strong>定石学習AIアップデート：</strong>現在の学習レベルは <strong>Lv.{cpuBrain.gamesLearned + 1}</strong> です（{cpuBrain.recentStrategyNote}）
              </span>
            </div>

            <button
              onClick={() => {
                setRoomId(null);
                setRoomData(null);
              }}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-black text-sm shadow-lg"
            >
              ロビーに戻る
            </button>
          </div>
        </div>
      )}

      {showRulesHelp && <RulesHelpModal onClose={() => setShowRulesHelp(false)} />}
    </div>
  );
}

// ==========================================
// Shared Rules & All 6 Roles Modal
// ==========================================
function RulesHelpModal({ onClose }) {
  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-[#FDFBF7] rounded-3xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 border-4 border-amber-500 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center border-b pb-3 mb-4">
          <h3 className="font-black text-lg text-stone-900">📖 ゲームモード＆全6役職ルール一覧（正式版 v1.0）</h3>
          <button onClick={onClose} className="p-1.5 rounded-full bg-stone-200 text-stone-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-xs text-stone-700">
          <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200">
            <div className="font-black text-blue-900 mb-1">🎮 選べる2つのゲームモード（3〜4人対応）</div>
            <ul className="list-disc pl-4 space-y-1">
              <li><strong>🎭 裏カタンモード</strong>：全6役職から毎試合ランダムに3〜4つ（参加人数分）が選ばれ、各自に1つずつ秘密裏に配布されます。</li>
              <li><strong>🏝️ 通常カタンモード</strong>：特殊役職なしの王道カタン（10勝利点先取）で対戦できます。</li>
            </ul>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200">
            <div className="font-black text-amber-900 mb-1">🏆 勝利条件と基本ルール</div>
            <ul className="list-disc pl-4 space-y-1">
              <li>自分のターン中に <strong>合計10勝利ポイント</strong> に到達したプレイヤーが即座に勝利します。</li>
              <li>「7」が出ると手札が <strong>8枚以上</strong> のプレイヤーは半分（切り捨て）破棄します（破壊工作員のみ9枚以上）。</li>
              <li>最長交易路（連続5本以上）と最大騎士力（騎士3枚以上）はそれぞれ <strong>+2VP</strong> です。</li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <div className="font-black text-stone-900 text-sm">🎭 登場する全6役職の能力（裏カタンモード）</div>
            {Object.values(ROLES).map((r) => (
              <div key={r.id} className="p-3 rounded-2xl bg-white border border-stone-200 shadow-sm">
                <div className="font-black text-sm text-stone-900 mb-1">
                  {r.icon} {r.name}
                </div>
                <p className="text-emerald-800 mb-1">
                  <strong>＋ メリット：</strong>{r.merit}
                </p>
                <p className="text-rose-800">
                  <strong>ー デメリット：</strong>{r.demerit}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}