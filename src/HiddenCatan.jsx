import React, { useState, useEffect, useMemo, useRef } from 'react';
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, setDoc, getDoc, onSnapshot, updateDoc } from 'firebase/firestore';
import {
  Dices, Eye, Hammer, Trophy, AlertCircle,
  HelpCircle, Copy, Check, Bot, Play, X, ScrollText,
  Settings, Info, Hourglass, Clock, Volume2, VolumeX,
  BarChart3, Brain, ArrowRightLeft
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
// Game Constants & Secret Roles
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
    merit: '他プレイヤーが所持する開発カードの種類をすべて透視できる（※一般カタン主義者は除く）。さらに「勝利点」開発カードを引いた際、勝利点にならない代わりに即座に銀行から好きな資源を1枚獲得する。',
    demerit: '自分が持つ「勝利点」開発カードは勝利ポイントにカウントされない。',
  },
  knight: {
    id: 'knight',
    name: '騎士',
    icon: '⚔️',
    merit: '騎士カード使用時に2d6を振り、8以上が出ると相手から資源を2枚奪える（※対象が一般カタン主義者の場合は1枚）。',
    demerit: '自分以外が「騎士王」になると所持ポイントが -1点 される（※一般カタン主義者が騎士王の場合は無効）。',
  },
  architect: {
    id: 'architect',
    name: '建築家',
    icon: '📐',
    merit: '通常建設で道を3本つくるごとに、追加で1本の道を無料で建設できる。',
    demerit: '自分以外が「街道王」になると所持ポイントが -1点 される（※一般カタン主義者が街道王の場合は無効）。',
  },
  purist: {
    id: 'purist',
    name: '一般カタン主義者',
    icon: '⚖️',
    merit: '他プレイヤーの役職能力（メリット・デメリット両方）の影響を一切受けない。初期配置の1つ目の開拓地からは好きな資源を1枚獲得し、2つ目は通常通り最大3枚獲得する。',
    demerit: '特殊な追加アクション能力はない（純粋なカタンの力で戦う）。',
  },
  saboteur: {
    id: 'saboteur',
    name: '破壊工作員',
    icon: '💣',
    merit: '自分が盗賊を置いている土地の数字が出た時、本来の持ち主の産出を止めつつ代わりに自分がその資源を1枚横取りできる（※一般カタン主義者は不可）。さらに7が出た際のバースト判定が「9枚以上（手札8枚までセーフ）」に緩和される。',
    demerit: '自分の開拓地を都市にアップグレードするコストが「小麦2・鉱石4」になる（鉱石が1個多く必要）。',
  },
  alchemist: {
    id: 'alchemist',
    name: '錬金術師',
    icon: '🏛️',
    merit: 'ゲーム中2回まで、自分のターン開始時にサイコロを振る代わりに「7以外の好きな出目」を1つ宣言して出すことができる。',
    demerit: '「7」が出たとき（誰が出した場合でも）、手札枚数に関わらず必ず手札から1枚を銀行に捨てなければならない（※一般カタン主義者が7を出した時は免除）。',
  },
};

const ALL_ROLE_KEYS = Object.keys(ROLES);

const DEV_CARDS = {
  knight: { id: 'knight', name: '騎士', icon: '⚔️', desc: '盗賊を移動し、隣接プレイヤーから資源を1枚奪う。' },
  vp: { id: 'vp', name: '勝利点', icon: '🏛️', desc: '勝利ポイント +1点（公開不要・勝利時に自動計算）。' },
  road_building: { id: 'road_building', name: '街道建設', icon: '🛣️', desc: '無料で道を2本まで建設できる。' },
  year_of_plenty: { id: 'year_of_plenty', name: '収穫', icon: '🌾', desc: '銀行から好きな資源を2枚獲得する。' },
  monopoly: { id: 'monopoly', name: '独占', icon: '💰', desc: '資源を1種類指定し、他プレイヤー全員からその資源をすべて奪う。' },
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
  const roundKey = (x, y) => `${Math.round(x * 10) / 10}_${Math.round(y * 10) / 10}`;

  hexes.forEach((hex) => {
    const corners = [];
    for (let i = 0; i < 6; i++) {
      const angleDeg = 60 * i - 30;
      const angleRad = (Math.PI / 180) * angleDeg;
      const vx = hex.cx + HEX_SIZE * Math.cos(angleRad);
      const vy = hex.cy + HEX_SIZE * Math.sin(angleRad);
      const key = roundKey(vx, vy);
      if (!vertexMap.has(key)) {
        vertexMap.set(key, {
          id: `v_${vertexMap.size}`,
          key,
          x: vx,
          y: vy,
          hexIds: [],
          adjVertexIds: [],
          edgeIds: [],
          owner: null,
          building: null,
          port: null,
        });
      }
      const vObj = vertexMap.get(key);
      if (!vObj.hexIds.includes(hex.id)) vObj.hexIds.push(hex.id);
      corners.push(vObj);
    }

    for (let i = 0; i < 6; i++) {
      const v1 = corners[i];
      const v2 = corners[(i + 1) % 6];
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
// Main Application Component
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
  const [ftVpPickRes, setFtVpPickRes] = useState('ore');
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

  // Play turn notification chime when it becomes my turn
  useEffect(() => {
    if (isMyTurn && !prevIsMyTurnRef.current) {
      playSoundEffect('turn', isMuted);
    }
    prevIsMyTurnRef.current = isMyTurn;
  }, [isMyTurn, isMuted]);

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
      purist_first_res: '一般カタン主義者の初回資源ボーナスを選択中…',
      setup_road: '初期街道の拡張ルートを計算中…',
      roll: 'サイコロを振る準備中…',
      discard: 'バースト手札の破棄枚数を計算中…',
      robber_move: '盗賊の移動先（トップ目妨害期待値）を計算中…',
      robber_steal: '資源を奪う相手を選択中…',
      knight_roll: '騎士固有能力の判定ダイスを振っています…',
      free_roads: 'ボーナス街道の最適ルートを計算中…',
      ft_vp_reward: '占い師の勝利点カード変換資源を選択中…',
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
    let diversityBonus = 0;
    if (existingVertices.length >= 1) {
      if (uniqueResCount >= 5) diversityBonus = 9.5;
      else if (uniqueResCount === 4) diversityBonus = 7.5;
      else diversityBonus = -12.0;
    } else {
      diversityBonus = uniqueResCount * 2.2;
    }

    let portBonus = 0;
    if (vertex.port) {
      if (vertex.port === '3:1') {
        portBonus = cpuBrain.portWeight + 0.8;
      } else {
        portBonus = resYield[vertex.port] >= 4 ? cpuBrain.portWeight + 1.8 : 2.4;
      }
    }

    return numberScore + sameNumberComboBonus + synergyBonus + diversityBonus + portBonus;
  };

  const evaluateFirstSettlementWithLookahead = (candidateV1, allValidVertices, board, botRole, setupStep) => {
    const baseScore1 = evaluateVertexScore(candidateV1, board, botRole, []);

    const remainingAfterV1 = allValidVertices.filter(
      (v) => v.id !== candidateV1.id && !candidateV1.adjVertexIds.includes(v.id)
    );
    if (remainingAfterV1.length === 0) return baseScore1;

    const opponentPicksBeforeSecond = Math.max(0, (3 - setupStep) * 2);
    const rankedForOpponents = [...remainingAfterV1].sort(
      (a, b) => evaluateVertexScore(b, board, 'purist', []) - evaluateVertexScore(a, board, 'purist', [])
    );

    const simulatedTakenIds = new Set();
    let picksSimulated = 0;
    for (const v of rankedForOpponents) {
      if (picksSimulated >= opponentPicksBeforeSecond) break;
      const blockedBySimulated =
        simulatedTakenIds.has(v.id) || v.adjVertexIds.some((adjId) => simulatedTakenIds.has(adjId));
      if (!blockedBySimulated) {
        simulatedTakenIds.add(v.id);
        picksSimulated++;
      }
    }

    const realisticSecondSpots = remainingAfterV1.filter(
      (v) => !simulatedTakenIds.has(v.id) && !v.adjVertexIds.some((adjId) => simulatedTakenIds.has(adjId))
    );

    const candidatePool2 = realisticSecondSpots.length > 0 ? realisticSecondSpots : remainingAfterV1;
    let bestCombinedSecondScore = -Infinity;
    for (const v2 of candidatePool2.slice(0, 12)) {
      const pairScore = evaluateVertexScore(v2, board, botRole, [candidateV1]);
      if (pairScore > bestCombinedSecondScore) {
        bestCombinedSecondScore = pairScore;
      }
    }

    return baseScore1 * 0.45 + bestCombinedSecondScore * 0.55;
  };

  const evaluateRoadEdgeScore = (edge, pIdx, board, botRole, players = []) => {
    const v1 = board.vertices.find((v) => v.id === edge.v1);
    const v2 = board.vertices.find((v) => v.id === edge.v2);
    const myExisting = board.vertices.filter((v) => v.owner === pIdx);
    const baseVertexVal = Math.max(
      evaluateVertexScore(v1, board, botRole, myExisting),
      evaluateVertexScore(v2, board, botRole, myExisting)
    );

    const wbPowers = players.length > 0 ? getPlayersWoodBrickPower(board, players) : [];
    const myWbPower = wbPowers[pIdx] || 0;
    const maxOppWbPower = wbPowers.length > 0 ? Math.max(...wbPowers.filter((_, i) => i !== pIdx)) : 0;
    const iDominateWoodBrick = myWbPower > maxOppWbPower && myWbPower >= 5;

    let strategicRoadBonus = 0;
    [v1, v2].forEach((endV) => {
      if (!endV || endV.owner !== null) return;

      const tooClose = endV.adjVertexIds.some(
        (adjId) => board.vertices.find((av) => av.id === adjId)?.owner !== null
      );

      if (!tooClose) {
        strategicRoadBonus += myExisting.length < 4 ? 6.5 : 3.5;
        if (endV.port) {
          strategicRoadBonus += 4.5;
        }
      }

      const opponentContestsSpot =
        endV.edgeIds.some((eId) => {
          if (eId === edge.id) return false;
          const adjE = board.edges.find((ae) => ae.id === eId);
          return adjE && adjE.owner !== null && adjE.owner !== pIdx;
        }) ||
        endV.adjVertexIds.some((adjId) => {
          const adjV = board.vertices.find((av) => av.id === adjId);
          return adjV && adjV.edgeIds.some((aeId) => {
            const ae = board.edges.find((x) => x.id === aeId);
            return ae && ae.owner !== null && ae.owner !== pIdx;
          });
        });

      if (opponentContestsSpot) {
        if (iDominateWoodBrick) {
          strategicRoadBonus += 4.5;
        } else {
          strategicRoadBonus -= 14.0;
        }
      }
    });

    return baseVertexVal + strategicRoadBonus;
  };

  const evaluateRobberHexScore = (hex, pIdx, board, players) => {
    if (hex.id === board.robberHexId) return -9999;
    const starVal = hex.number ? NUMBER_STARS[hex.number]?.count || 0 : 0;
    let score = starVal * 2.2;
    let hitsSelf = false;
    let hasVictim = false;

    const threatScores = players.map((pl, idx) => {
      let vp = 0;
      board.vertices.forEach((v) => {
        if (v.owner === idx) vp += v.building === 'city' ? 2 : 1;
      });
      if (roomData?.longestRoadOwner === idx) vp += 2;
      if (roomData?.largestArmyOwner === idx) vp += 2;
      return vp;
    });
    const maxOpponentThreat = Math.max(...threatScores.filter((_, idx) => idx !== pIdx));

    board.vertices.forEach((v) => {
      if (v.owner === null || !v.hexIds.includes(hex.id)) return;
      if (v.owner === pIdx) {
        hitsSelf = true;
      } else {
        const opp = players[v.owner];
        const oppCards = Object.values(opp.resources || {}).reduce((a, b) => a + b, 0);
        const oppThreat = threatScores[v.owner];
        const isLeader = oppThreat === maxOpponentThreat && oppThreat >= 4;
        const mult = v.building === 'city' ? 2.3 : 1.0;

        score += starVal * 3.3 * mult + (isLeader ? 11 : oppThreat * 1.25);
        if (oppCards > 0) {
          hasVictim = true;
          score += 6 + Math.min(oppCards, 7) + (isLeader ? 5.5 : 0);
        }
      }
    });

    if (hitsSelf) score -= 70;
    if (!hasVictim && hex.terrain !== 'desert') score -= 5;
    return score;
  };

  const executeBotStep = async () => {
    if (!roomData || roomData.status !== 'playing') return;
    const pIdx = roomData.currentTurn;
    const bot = roomData.players[pIdx];
    if (!bot?.isBot) return;
    const { phase, board } = roomData;

    if (phase === 'setup_settlement') {
      const validVertices = board.vertices.filter((v) => {
        if (v.owner !== null) return false;
        return !v.adjVertexIds.some((adjId) => board.vertices.find((av) => av.id === adjId)?.owner !== null);
      });
      if (validVertices.length > 0) {
        const myExisting = board.vertices.filter((v) => v.owner === pIdx);
        if (myExisting.length === 0) {
          validVertices.sort(
            (a, b) =>
              evaluateFirstSettlementWithLookahead(b, validVertices, board, bot.role, roomData.setupStep || 0) -
              evaluateFirstSettlementWithLookahead(a, validVertices, board, bot.role, roomData.setupStep || 0)
          );
        } else {
          validVertices.sort(
            (a, b) => evaluateVertexScore(b, board, bot.role, myExisting) - evaluateVertexScore(a, board, bot.role, myExisting)
          );
        }
        await handleVertexClick(validVertices[0].id, true);
      }
      return;
    }

    if (phase === 'purist_first_res') {
      await handleConfirmPuristFirstRes('wheat', true);
      return;
    }

    if (phase === 'ft_vp_reward') {
      const minRes = [...RESOURCES].sort((a, b) => (bot.resources[a] || 0) - (bot.resources[b] || 0))[0];
      await handleConfirmFtVpReward(minRes, true);
      return;
    }

    if (phase === 'setup_road') {
      const lastV = board.vertices.find((v) => v.id === roomData.setupLastVertexId);
      const validEdges = board.edges.filter((e) => lastV?.edgeIds.includes(e.id) && e.owner === null);
      if (validEdges.length > 0) {
        validEdges.sort(
          (a, b) =>
            evaluateRoadEdgeScore(b, pIdx, board, bot.role, roomData.players) -
            evaluateRoadEdgeScore(a, pIdx, board, bot.role, roomData.players)
        );
        await handleEdgeClick(validEdges[0].id, true);
      }
      return;
    }

    if (phase === 'roll') {
      if (!isNormalMode && bot.role === 'alchemist' && (bot.alchemistUsesLeft || 0) > 0 && (scores[pIdx]?.totalPrivateVP || 0) >= 6) {
        const bestNum = [6, 8, 5, 9].find((num) =>
          board.hexes.some((h) => h.number === num && h.id !== board.robberHexId && board.vertices.some((v) => v.owner === pIdx && v.hexIds.includes(h.id)))
        );
        if (bestNum) {
          await handleRollDice(true, bestNum);
          return;
        }
      }

      if (!roomData.playedDevThisTurn && bot.devCards?.includes('knight') && board.robberHexId !== null) {
        const robberHex = board.hexes.find((h) => h.id === board.robberHexId);
        const blockingMe = robberHex && board.vertices.some((v) => v.owner === pIdx && v.hexIds.includes(robberHex.id));
        if (blockingMe || (!isNormalMode && (bot.role === 'knight' || bot.role === 'saboteur'))) {
          await handlePlayDevCardBot(pIdx, 'knight');
          return;
        }
      }
      await handleRollDice(true);
      return;
    }

    if (phase === 'discard') {
      await handleBotDiscards();
      return;
    }

    if (phase === 'robber_move') {
      const candidateHexes = [...board.hexes].filter((h) => h.id !== board.robberHexId);
      candidateHexes.sort(
        (a, b) => evaluateRobberHexScore(b, pIdx, board, roomData.players) - evaluateRobberHexScore(a, pIdx, board, roomData.players)
      );
      if (candidateHexes.length > 0) {
        await handleHexClick(candidateHexes[0].id, true);
      }
      return;
    }

    if (phase === 'robber_steal') {
      const candidates = [...(roomData.stealCandidates || [])];
      if (candidates.length > 0) {
        candidates.sort((a, b) => {
          const vpA = scores[a]?.publicVP || 0;
          const vpB = scores[b]?.publicVP || 0;
          if (vpB !== vpA) return vpB - vpA;
          const cardsA = Object.values(roomData.players[a].resources).reduce((x, y) => x + y, 0);
          const cardsB = Object.values(roomData.players[b].resources).reduce((x, y) => x + y, 0);
          return cardsB - cardsA;
        });
        await handleStealFromPlayer(candidates[0], true);
      }
      return;
    }

    if (phase === 'knight_roll') {
      await handleRollKnightAbilityDice(true);
      return;
    }

    if (phase === 'free_roads') {
      const validEdges = board.edges.filter((e) => canBuildRoadAt(pIdx, e, board));
      if (validEdges.length > 0) {
        validEdges.sort(
          (a, b) =>
            evaluateRoadEdgeScore(b, pIdx, board, bot.role, roomData.players) -
            evaluateRoadEdgeScore(a, pIdx, board, bot.role, roomData.players)
        );
        await handleEdgeClick(validEdges[0].id, true);
      } else {
        const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
        await updateDoc(roomRef, { phase: 'main', freeRoadsRemaining: 0 });
      }
      return;
    }

    if (phase === 'main') {
      const res = { ...bot.resources };
      const { settlements: mySettlementsCount, cities: myCitiesCount } = getPlayerBuildingCounts(pIdx, board);
      const myCurrentVP = scores[pIdx]?.totalPrivateVP || 0;
      const inEndgamePush = myCurrentVP >= 6;
      const cityOreCost = !isNormalMode && bot.role === 'saboteur' ? 4 : 3;

      const wbPowers = getPlayersWoodBrickPower(board, roomData.players);
      const myWb = wbPowers[pIdx] || 0;
      const maxOppWb = Math.max(...wbPowers.filter((_, i) => i !== pIdx));

      const oppMaxKnights = Math.max(
        ...roomData.players.map((pl, idx) => (idx === pIdx ? 0 : pl.playedKnights || 0))
      );
      const oppMaxRoad = Math.max(
        ...roomData.players.map((pl, idx) => (idx === pIdx ? 0 : pl.longestRoad || 0))
      );

      const armyTitleLockedByOpp = oppMaxKnights >= 4 && bot.playedKnights <= 1;
      const roadTitleLockedByOpp = oppMaxRoad >= 7 && (bot.longestRoad || 0) <= 4;

      const preferNoTitleBuilderPath =
        (armyTitleLockedByOpp && roadTitleLockedByOpp) ||
        (myCitiesCount >= 3 && roomData.largestArmyOwner !== pIdx && roomData.longestRoadOwner !== pIdx);

      const preferRoadPath =
        !preferNoTitleBuilderPath &&
        ((!isNormalMode && bot.role === 'architect') ||
          (myWb > maxOppWb && myWb >= 6 && roomData.largestArmyOwner !== pIdx && bot.playedKnights < 2));
      const preferArmyPath = !preferNoTitleBuilderPath && !preferRoadPath;

      const closeToLargestArmy = bot.playedKnights >= 2 && roomData.largestArmyOwner !== pIdx;
      const closeToLongestRoad = (bot.longestRoad || 0) >= 4 && roomData.longestRoadOwner !== pIdx;

      if (!roomData.playedDevThisTurn && bot.devCards && bot.devCards.length > 0) {
        if (
          bot.devCards.includes('knight') &&
          (preferArmyPath || (!isNormalMode && (bot.role === 'knight' || bot.role === 'saboteur')) || closeToLargestArmy || inEndgamePush)
        ) {
          await handlePlayDevCardBot(pIdx, 'knight');
          return;
        }
        if (bot.devCards.includes('road_building')) {
          const validRoadEdges = board.edges.filter((e) => canBuildRoadAt(pIdx, e, board));
          if (validRoadEdges.length >= 2 && (preferRoadPath || preferNoTitleBuilderPath || closeToLongestRoad || inEndgamePush)) {
            await handlePlayDevCardBot(pIdx, 'road_building');
            return;
          }
        }
        if (bot.devCards.includes('year_of_plenty')) {
          const needed = RESOURCES.filter((r) => res[r] === 0);
          const pair = needed.length >= 2 ? [needed[0], needed[1]] : ['wheat', 'ore'];
          await handlePlayYopBot(pIdx, pair);
          return;
        }
        if (bot.devCards.includes('monopoly')) {
          let bestRes = 'ore';
          let maxOppTotal = 0;
          RESOURCES.forEach((r) => {
            const oppSum = roomData.players.reduce((acc, pl, idx) => (idx === pIdx ? acc : acc + (pl.resources[r] || 0)), 0);
            if (oppSum > maxOppTotal) {
              maxOppTotal = oppSum;
              bestRes = r;
            }
          });
          if (maxOppTotal >= 2) {
            await handlePlayMonopolyBot(pIdx, bestRes);
            return;
          }
        }
      }

      const validSettle = board.vertices.filter((v) => canBuildSettlementAt(pIdx, v, board));
      if (
        mySettlementsCount < MAX_SETTLEMENTS_PER_PLAYER &&
        res.wood >= 1 &&
        res.brick >= 1 &&
        res.sheep >= 1 &&
        res.wheat >= 1 &&
        validSettle.length > 0 &&
        (mySettlementsCount + myCitiesCount < 4 || preferRoadPath || preferNoTitleBuilderPath || myCitiesCount >= 3)
      ) {
        const myExisting = board.vertices.filter((v) => v.owner === pIdx);
        validSettle.sort(
          (a, b) => evaluateVertexScore(b, board, bot.role, myExisting) - evaluateVertexScore(a, board, bot.role, myExisting)
        );
        await executeBuildSettlement(pIdx, validSettle[0].id);
        return;
      }

      if (myCitiesCount < MAX_CITIES_PER_PLAYER && res.wheat >= 2 && res.ore >= cityOreCost) {
        const ownSettlements = board.vertices.filter((v) => v.owner === pIdx && v.building === 'settlement');
        if (ownSettlements.length > 0) {
          ownSettlements.sort((a, b) => evaluateVertexScore(b, board, bot.role) - evaluateVertexScore(a, board, bot.role));
          await executeBuildCity(pIdx, ownSettlements[0].id);
          return;
        }
      }

      if (
        mySettlementsCount < MAX_SETTLEMENTS_PER_PLAYER &&
        res.wood >= 1 &&
        res.brick >= 1 &&
        res.sheep >= 1 &&
        res.wheat >= 1 &&
        validSettle.length > 0
      ) {
        const myExisting = board.vertices.filter((v) => v.owner === pIdx);
        validSettle.sort(
          (a, b) => evaluateVertexScore(b, board, bot.role, myExisting) - evaluateVertexScore(a, board, bot.role, myExisting)
        );
        await executeBuildSettlement(pIdx, validSettle[0].id);
        return;
      }

      const isEarlyGame = mySettlementsCount + myCitiesCount <= 3 && myCurrentVP < 6;
      if (!isEarlyGame && res.sheep >= 1 && res.wheat >= 1 && res.ore >= 1 && (roomData.devDeck?.length || 0) > 0) {
        const shouldBuyDev =
          preferArmyPath ||
          (preferNoTitleBuilderPath && myCitiesCount >= 3) ||
          (!isNormalMode && (bot.role === 'knight' || bot.role === 'fortuneteller' || bot.role === 'purist')) ||
          inEndgamePush ||
          closeToLargestArmy ||
          res.sheep + res.wheat + res.ore >= 4;
        if (shouldBuyDev) {
          await handleBuyDevCardBot(pIdx);
          return;
        }
      }

      if (res.wood >= 1 && res.brick >= 1) {
        const validRoads = board.edges.filter((e) => canBuildRoadAt(pIdx, e, board));
        if (validRoads.length > 0) {
          validRoads.sort(
            (a, b) =>
              evaluateRoadEdgeScore(b, pIdx, board, bot.role, roomData.players) -
              evaluateRoadEdgeScore(a, pIdx, board, bot.role, roomData.players)
          );
          const bestRoadScore = evaluateRoadEdgeScore(validRoads[0], pIdx, board, bot.role, roomData.players);
          const needsRoadForSettle = validSettle.length === 0 && mySettlementsCount + myCitiesCount < 6;
          const architectBonusReady = !isNormalMode && bot.role === 'architect' && ((bot.normalRoadsBuilt || 0) + 1) % 3 === 0;
          const protectOrTakeLongestRoad =
            preferRoadPath &&
            (closeToLongestRoad || roomData.longestRoadOwner === pIdx || (bot.longestRoad || 0) >= 4);

          if (
            bestRoadScore > 0 &&
            (needsRoadForSettle || architectBonusReady || protectOrTakeLongestRoad || res.wood + res.brick >= 4)
          ) {
            await executeBuildRoad(pIdx, validRoads[0].id);
            return;
          }
        }
      }

      const rates = getPlayerTradeRates(pIdx, board);
      const totalHandCount = Object.values(res).reduce((a, b) => a + b, 0);
      const burstThreshold = !isNormalMode && bot.role === 'saboteur' ? 9 : 8;
      const burstRisk = totalHandCount >= burstThreshold;

      const myProducedRes = new Set();
      board.vertices.forEach((v) => {
        if (v.owner === pIdx) {
          v.hexIds.forEach((hId) => {
            const hex = board.hexes.find((h) => h.id === hId);
            const rType = hex ? TERRAINS[hex.terrain]?.res : null;
            if (rType) myProducedRes.add(rType);
          });
        }
      });

      const excessRes = RESOURCES.find(
        (r) => res[r] >= rates[r] && (burstRisk || res[r] >= rates[r] + 1 || rates[r] <= 3)
      );
      if (excessRes) {
        let neededRes = null;
        if (myCitiesCount < MAX_CITIES_PER_PLAYER && res.ore >= cityOreCost - 1 && res.wheat >= 2 && res.ore < cityOreCost) {
          neededRes = 'ore';
        } else if (myCitiesCount < MAX_CITIES_PER_PLAYER && res.ore >= cityOreCost && res.wheat === 1) {
          neededRes = 'wheat';
        } else if (mySettlementsCount < MAX_SETTLEMENTS_PER_PLAYER && validSettle.length > 0 && res.wood >= 1 && res.brick >= 1 && res.sheep >= 1 && res.wheat === 0) {
          neededRes = 'wheat';
        } else if (mySettlementsCount < MAX_SETTLEMENTS_PER_PLAYER && validSettle.length > 0 && res.wood >= 1 && res.brick >= 1 && res.wheat >= 1 && res.sheep === 0) {
          neededRes = 'sheep';
        } else if (preferArmyPath && res.sheep >= 1 && res.wheat >= 1 && res.ore === 0) {
          neededRes = 'ore';
        } else if (preferArmyPath && res.ore >= 1 && res.wheat >= 1 && res.sheep === 0) {
          neededRes = 'sheep';
        } else {
          const nonProducedMissing = RESOURCES.filter((r) => r !== excessRes && !myProducedRes.has(r) && res[r] === 0);
          if (nonProducedMissing.length > 0) {
            neededRes = nonProducedMissing[0];
          } else if (burstRisk) {
            neededRes = RESOURCES.filter((r) => r !== excessRes).sort((a, b) => res[a] - res[b])[0];
          }
        }

        if (neededRes && neededRes !== excessRes) {
          await executeBankTradeBot(pIdx, excessRes, neededRes, rates[excessRes]);
          return;
        }
      }

      await handleEndTurn(true, false);
    }
  };

  const handleTurnTimeout = async () => {
    const currentRoom = latestRoomDataRef.current;
    if (!currentRoom || currentRoom.status !== 'playing') return;
    const pIdx = currentRoom.currentTurn;
    const { phase, board } = currentRoom;
    const limit = currentRoom.turnTimeLimit || 60;
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);

    if (phase === 'setup_settlement') {
      const validVertices = board.vertices.filter((v) => {
        if (v.owner !== null) return false;
        return !v.adjVertexIds.some((adjId) => board.vertices.find((av) => av.id === adjId)?.owner !== null);
      });
      if (validVertices.length > 0) {
        const pick = validVertices[Math.floor(Math.random() * validVertices.length)];
        await handleVertexClick(pick.id, true);
      }
    } else if (phase === 'purist_first_res') {
      await handleConfirmPuristFirstRes('wheat', true);
    } else if (phase === 'ft_vp_reward') {
      await handleConfirmFtVpReward('ore', true);
    } else if (phase === 'setup_road') {
      const lastV = board.vertices.find((v) => v.id === currentRoom.setupLastVertexId);
      const validEdges = board.edges.filter((e) => lastV?.edgeIds.includes(e.id) && e.owner === null);
      if (validEdges.length > 0) {
        const pick = validEdges[Math.floor(Math.random() * validEdges.length)];
        await handleEdgeClick(pick.id, true);
      }
    } else if (phase === 'roll') {
      await handleRollDice(true);
    } else if (phase === 'discard') {
      const updatedPlayers = [...currentRoom.players];
      (currentRoom.pendingDiscards || []).forEach((idx) => {
        const p = updatedPlayers[idx];
        const total = Object.values(p.resources).reduce((a, b) => a + b, 0);
        const toDrop = Math.floor(total / 2);
        const nextRes = { ...p.resources };
        for (let i = 0; i < toDrop; i++) {
          const avail = RESOURCES.filter((r) => nextRes[r] > 0);
          if (avail.length > 0) nextRes[avail[0]]--;
        }
        updatedPlayers[idx] = { ...p, resources: nextRes };
      });
      await updateDoc(roomRef, {
        players: updatedPlayers,
        pendingDiscards: [],
        phase: 'robber_move',
        turnDeadline: Date.now() + limit * 1000,
        logs: [...currentRoom.logs, `⏰ 時間切れのため、バースト破棄が自動処理されました。`],
      });
    } else if (phase === 'robber_move') {
      const candidateHexes = board.hexes.filter((h) => h.id !== board.robberHexId);
      if (candidateHexes.length > 0) {
        const pick = candidateHexes[Math.floor(Math.random() * candidateHexes.length)];
        await handleHexClick(pick.id, true);
      }
    } else if (phase === 'robber_steal') {
      const candidates = currentRoom.stealCandidates || [];
      if (candidates.length > 0) {
        await handleStealFromPlayer(candidates[0], true);
      }
    } else if (phase === 'knight_roll') {
      await handleRollKnightAbilityDice(true);
    } else if (phase === 'free_roads') {
      await updateDoc(roomRef, {
        phase: 'main',
        freeRoadsRemaining: 0,
        turnDeadline: Date.now() + limit * 1000,
        logs: [...currentRoom.logs, `⏰ 時間切れのため、無料街道の配置を終了しました。`],
      });
    } else if (phase === 'main') {
      setBuildMode(null);
      setPreviewTarget(null);
      setShowBuildMenu(false);
      setShowTradeModal(false);
      await handleEndTurn(true, true);
    }
  };

  useEffect(() => {
    latestHandleTurnTimeoutRef.current = handleTurnTimeout;
  });

  // Bot Helper Actions for Dev Cards & Bank Trade
  const handleBuyDevCardBot = async (pIdx) => {
    const bot = roomData.players[pIdx];
    if (!roomData.devDeck || roomData.devDeck.length === 0) return;
    const nextDeck = [...roomData.devDeck];
    const drawnCard = nextDeck.pop();

    const updatedPlayers = roomData.players.map((p, idx) => {
      if (idx !== pIdx) return p;
      const nextDevCards = drawnCard === 'vp' ? [...p.devCards, drawnCard] : p.devCards;
      const nextNewDevCards = drawnCard === 'vp' ? p.newDevCards : [...(p.newDevCards || []), drawnCard];
      return {
        ...p,
        resources: { ...p.resources, sheep: p.resources.sheep - 1, wheat: p.resources.wheat - 1, ore: p.resources.ore - 1 },
        devCards: nextDevCards,
        newDevCards: nextNewDevCards,
      };
    });

    const isFtVpBonus = !isNormalMode && drawnCard === 'vp' && bot.role === 'fortuneteller';
    const { updatedPlayers: checkedPlayers, newLrOwner, newLaOwner, winnerIdx } = updateTitlesAndCheckWin(
      updatedPlayers,
      roomData.board,
      roomData.longestRoadOwner,
      roomData.largestArmyOwner
    );

    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    await updateDoc(roomRef, {
      devDeck: nextDeck,
      players: checkedPlayers,
      longestRoadOwner: newLrOwner,
      largestArmyOwner: newLaOwner,
      phase: isFtVpBonus && winnerIdx === null ? 'ft_vp_reward' : 'main',
      status: winnerIdx !== null ? 'finished' : 'playing',
      winnerIdx,
      logs: [
        ...roomData.logs,
        `📜 ${bot.name} が開発カードを1枚購入しました。`,
        ...(winnerIdx !== null ? [`🏆 ${checkedPlayers[winnerIdx].name} が10勝利点に到達し勝利しました！`] : []),
      ],
    });
  };

  const handlePlayDevCardBot = async (pIdx, cardType) => {
    const bot = roomData.players[pIdx];
    const cardIdx = bot.devCards.indexOf(cardType);
    if (cardIdx < 0) return;
    const nextDev = [...bot.devCards];
    nextDev.splice(cardIdx, 1);
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);

    if (cardType === 'knight') {
      const updatedPlayers = roomData.players.map((p, idx) =>
        idx === pIdx ? { ...p, devCards: nextDev, playedKnights: p.playedKnights + 1 } : p
      );
      const { updatedPlayers: checkedPlayers, newLrOwner, newLaOwner, winnerIdx } = updateTitlesAndCheckWin(
        updatedPlayers,
        roomData.board,
        roomData.longestRoadOwner,
        roomData.largestArmyOwner
      );
      await updateDoc(roomRef, {
        players: checkedPlayers,
        longestRoadOwner: newLrOwner,
        largestArmyOwner: newLaOwner,
        playedDevThisTurn: true,
        robberFromKnight: true,
        phase: winnerIdx !== null ? 'main' : 'robber_move',
        status: winnerIdx !== null ? 'finished' : 'playing',
        winnerIdx,
        logs: [
          ...roomData.logs,
          `⚔️ ${bot.name} が開発カード【騎士】を使用しました！`,
          ...(winnerIdx !== null ? [`🏆 ${checkedPlayers[winnerIdx].name} が10勝利点に到達し勝利しました！`] : []),
        ],
      });
    } else if (cardType === 'road_building') {
      const updatedPlayers = roomData.players.map((p, idx) =>
        idx === pIdx ? { ...p, devCards: nextDev } : p
      );
      await updateDoc(roomRef, {
        players: updatedPlayers,
        playedDevThisTurn: true,
        phase: 'free_roads',
        freeRoadsRemaining: 2,
        freeRoadSource: 'dev',
        logs: [...roomData.logs, `🛣️ ${bot.name} が開発カード【街道建設】を使用しました！`],
      });
    }
  };

  const handlePlayYopBot = async (pIdx, chosenPair) => {
    const bot = roomData.players[pIdx];
    const cardIdx = bot.devCards.indexOf('year_of_plenty');
    if (cardIdx < 0) return;
    const nextDev = [...bot.devCards];
    nextDev.splice(cardIdx, 1);
    const updatedPlayers = roomData.players.map((p, idx) => {
      if (idx !== pIdx) return p;
      const nextRes = { ...p.resources };
      nextRes[chosenPair[0]] += 1;
      nextRes[chosenPair[1]] += 1;
      return { ...p, devCards: nextDev, resources: nextRes };
    });
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    await updateDoc(roomRef, {
      players: updatedPlayers,
      playedDevThisTurn: true,
      logs: [
        ...roomData.logs,
        `🌾 ${bot.name} が【収穫】を使用し、${RESOURCE_LABELS[chosenPair[0]].name} と ${RESOURCE_LABELS[chosenPair[1]].name} を獲得しました！`,
      ],
    });
  };

  const handlePlayMonopolyBot = async (pIdx, targetRes) => {
    const bot = roomData.players[pIdx];
    const cardIdx = bot.devCards.indexOf('monopoly');
    if (cardIdx < 0) return;
    const nextDev = [...bot.devCards];
    nextDev.splice(cardIdx, 1);
    let totalStolen = 0;
    const updatedPlayers = roomData.players.map((p, idx) => {
      if (idx === pIdx) return p;
      const cnt = p.resources[targetRes] || 0;
      totalStolen += cnt;
      return { ...p, resources: { ...p.resources, [targetRes]: 0 } };
    });
    updatedPlayers[pIdx] = {
      ...updatedPlayers[pIdx],
      devCards: nextDev,
      resources: { ...updatedPlayers[pIdx].resources, [targetRes]: updatedPlayers[pIdx].resources[targetRes] + totalStolen },
    };
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    await updateDoc(roomRef, {
      players: updatedPlayers,
      playedDevThisTurn: true,
      logs: [...roomData.logs, `💰 ${bot.name} が【独占】を宣言！全員から ${RESOURCE_LABELS[targetRes].name} を合計 ${totalStolen} 枚奪いました！`],
    });
  };

  const executeBankTradeBot = async (pIdx, giveRes, getRes, cost) => {
    const bot = roomData.players[pIdx];
    const updatedPlayers = roomData.players.map((p, idx) => {
      if (idx !== pIdx) return p;
      return {
        ...p,
        resources: { ...p.resources, [giveRes]: p.resources[giveRes] - cost, [getRes]: p.resources[getRes] + 1 },
      };
    });
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    await updateDoc(roomRef, {
      players: updatedPlayers,
      logs: [...roomData.logs, `🚢 ${bot.name} が港/銀行貿易で ${RESOURCE_LABELS[giveRes].name}x${cost} を ${RESOURCE_LABELS[getRes].name}x1 と交換しました。`],
    });
  };

  // ==========================================
  // Lobby Actions (Create / Join / Start / Draft)
  // ==========================================
  const handleCreateRoom = async () => {
    if (!user) return;
    const name = playerName.trim() || 'プレイヤー1';
    const newCode = Math.random().toString(36).substring(2, 7).toUpperCase();
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', newCode);

    const initialRoom = {
      roomId: newCode,
      hostUid: user.uid,
      status: 'lobby',
      gameMode: 'hidden',
      roleMode: 'random',
      players: [
        {
          uid: user.uid,
          name,
          isBot: false,
          colorIdx: 0,
        },
      ],
      turnTimeLimit: 60,
      logs: ['ルームが作成されました。4人揃うまで待機中...'],
      createdAt: Date.now(),
    };

    try {
      await setDoc(roomRef, initialRoom);
      setRoomId(newCode);
      setErrorMsg('');
    } catch (e) {
      console.error(e);
      setErrorMsg('ルーム作成に失敗しました。Firestoreがテストモードで作成されているか確認してください。');
    }
  };

  const handleJoinRoom = async () => {
    if (!user) return;
    const code = roomCodeInput.trim().toUpperCase();
    if (!code) {
      setErrorMsg('ルームID（合言葉）を入力してください。');
      return;
    }
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', code);
    try {
      const snap = await getDoc(roomRef);
      if (!snap.exists()) {
        setErrorMsg('指定された合言葉のルームが存在しません。');
        return;
      }
      const data = snap.data();
      const existingIdx = data.players.findIndex((p) => p.uid === user.uid);
      if (existingIdx >= 0) {
        setRoomId(code);
        setErrorMsg('');
        return;
      }
      if (data.status !== 'lobby' || data.players.length >= 4) {
        setErrorMsg('このルームはすでに満員か、ゲーム進行中です。');
        return;
      }
      const name = playerName.trim() || `プレイヤー${data.players.length + 1}`;
      const updatedPlayers = [
        ...data.players,
        {
          uid: user.uid,
          name,
          isBot: false,
          colorIdx: data.players.length,
        },
      ];
      await updateDoc(roomRef, {
        players: updatedPlayers,
        logs: [...data.logs, `${name} が参加しました！`],
      });
      setRoomId(code);
      setErrorMsg('');
    } catch (e) {
      console.error(e);
      setErrorMsg('ルーム参加に失敗しました。');
    }
  };

  const handleAddBot = async () => {
    if (!roomData || roomData.players.length >= 4) return;
    const botNum = roomData.players.length + 1;
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    const updatedPlayers = [
      ...roomData.players,
      {
        uid: `bot_${Date.now()}_${botNum}`,
        name: `CPU-${botNum}`,
        isBot: true,
        colorIdx: roomData.players.length,
      },
    ];
    await updateDoc(roomRef, {
      players: updatedPlayers,
      logs: [...roomData.logs, `CPU-${botNum} を追加しました。`],
    });
  };

  const handleUpdateGameMode = async (gMode) => {
    if (!roomData || roomData.hostUid !== user?.uid) return;
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    await updateDoc(roomRef, { gameMode: gMode });
  };

  const handleUpdateRoleMode = async (mode) => {
    if (!roomData || roomData.hostUid !== user?.uid) return;
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    await updateDoc(roomRef, { roleMode: mode });
  };

  const handleStartGame = async () => {
    if (!roomData || roomData.players.length !== 4) return;
    const finalTimeLimit = Math.max(10, Math.min(600, Number(roomData.turnTimeLimit || turnTimeLimitInput || 60)));
    const gMode = roomData.gameMode || 'hidden';
    const rMode = roomData.roleMode || 'random';
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);

    const seatedPlayers = [...roomData.players].sort(() => Math.random() - 0.5);

    if (gMode === 'normal') {
      const initializedPlayers = seatedPlayers.map((p, idx) => ({
        ...p,
        colorIdx: idx,
        role: null,
        resources: { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 },
        devCards: [],
        newDevCards: [],
        playedKnights: 0,
        normalRoadsBuilt: 0,
        longestRoad: 0,
        alchemistUsesLeft: 0,
      }));
      const board = generateBoard();
      const deck = createInitialDeck();

      await updateDoc(roomRef, {
        status: 'playing',
        phase: 'setup_settlement',
        setupStep: 0,
        setupLastVertexId: null,
        currentTurn: 0,
        turnTimeLimit: finalTimeLimit,
        turnDeadline: Date.now() + finalTimeLimit * 1000,
        dice: [1, 1],
        diceStats: createEmptyDiceStats(),
        totalRolls: 0,
        players: initializedPlayers,
        board,
        devDeck: deck,
        playedDevThisTurn: false,
        freeRoadsRemaining: 0,
        freeRoadSource: null,
        pendingDiscards: [],
        stealCandidates: [],
        tradeOffer: null,
        longestRoadOwner: null,
        largestArmyOwner: null,
        winnerIdx: null,
        logs: [
          `🏝️ 【通常カタンモード】でゲーム開始！（制限時間：${finalTimeLimit}秒）`,
          `【初期配置 1周目】${initializedPlayers[0].name} は最初の開拓地を配置してください。`,
        ],
      });
      return;
    }

    if (rMode === 'draft') {
      const draftPlayers = seatedPlayers.map((p, idx) => ({
        ...p,
        colorIdx: idx,
        role: null,
        draftPick: null,
        resources: { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 },
        devCards: [],
        newDevCards: [],
        playedKnights: 0,
        normalRoadsBuilt: 0,
        longestRoad: 0,
        alchemistUsesLeft: 2,
      }));

      await updateDoc(roomRef, {
        status: 'draft',
        turnTimeLimit: finalTimeLimit,
        draftRound: 1,
        draftAvailableRoles: [...ALL_ROLE_KEYS],
        draftConflictMsg: '',
        players: draftPlayers,
        logs: ['🎯 一斉ドラフト第1ラウンド開始！全6役職から希望の役職を一斉に選んでください（かぶったら残りで再選択）。'],
      });
      return;
    }

    const chosenRoles = [...ALL_ROLE_KEYS].sort(() => Math.random() - 0.5).slice(0, 4);
    const initializedPlayers = seatedPlayers.map((p, idx) => ({
      ...p,
      colorIdx: idx,
      role: chosenRoles[idx],
      resources: { wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 },
      devCards: [],
      newDevCards: [],
      playedKnights: 0,
      normalRoadsBuilt: 0,
      longestRoad: 0,
      alchemistUsesLeft: chosenRoles[idx] === 'alchemist' ? 2 : 0,
    }));

    const board = generateBoard();
    const deck = createInitialDeck();

    await updateDoc(roomRef, {
      status: 'playing',
      phase: 'setup_settlement',
      setupStep: 0,
      setupLastVertexId: null,
      currentTurn: 0,
      turnTimeLimit: finalTimeLimit,
      turnDeadline: Date.now() + finalTimeLimit * 1000,
      dice: [1, 1],
      diceStats: createEmptyDiceStats(),
      totalRolls: 0,
      players: initializedPlayers,
      board,
      devDeck: deck,
      playedDevThisTurn: false,
      freeRoadsRemaining: 0,
      freeRoadSource: null,
      pendingDiscards: [],
      stealCandidates: [],
      tradeOffer: null,
      longestRoadOwner: null,
      largestArmyOwner: null,
      winnerIdx: null,
      logs: [
        `🎲 【裏カタンモード】ランダム配布でゲーム開始！（制限時間：${finalTimeLimit}秒）全6役職から4つが選ばれ配布されました。`,
        `【初期配置 1周目】${initializedPlayers[0].name} は最初の開拓地を配置してください。`,
      ],
    });
    setShowRoleModal(true);
  };

  const submitDraftChoice = async (pIdx, chosenRoleKey) => {
    if (!roomData || roomData.status !== 'draft') return;
    const available = roomData.draftAvailableRoles || ALL_ROLE_KEYS;
    if (!available.includes(chosenRoleKey)) return;

    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    const updatedPlayers = roomData.players.map((p, idx) =>
      idx === pIdx ? { ...p, draftPick: chosenRoleKey } : p
    );

    const allSubmitted = updatedPlayers.every((p) => Boolean(p.draftPick));
    if (!allSubmitted) {
      await updateDoc(roomRef, {
        players: updatedPlayers,
      });
      return;
    }

    const pickCountMap = new Map();
    updatedPlayers.forEach((p) => {
      pickCountMap.set(p.draftPick, (pickCountMap.get(p.draftPick) || 0) + 1);
    });

    const confirmedPlayers = [];
    const collidedPlayers = [];
    const takenRolesThisRound = [];

    updatedPlayers.forEach((p, idx) => {
      const count = pickCountMap.get(p.draftPick) || 0;
      if (count === 1) {
        takenRolesThisRound.push(p.draftPick);
        confirmedPlayers.push({
          idx,
          role: p.draftPick,
        });
      } else {
        collidedPlayers.push({
          idx,
          name: p.name,
          roleName: ROLES[p.draftPick]?.name || p.draftPick,
        });
      }
    });

    if (collidedPlayers.length === 0) {
      const finalizedPlayers = updatedPlayers.map((p, idx) => {
        const assignedRole = idx === pIdx ? chosenRoleKey : p.draftPick;
        const finalRole = confirmedPlayers.find((c) => c.idx === idx)?.role || assignedRole;
        return {
          ...p,
          role: finalRole,
          draftPick: null,
          alchemistUsesLeft: finalRole === 'alchemist' ? 2 : 0,
        };
      });

      const board = generateBoard();
      const deck = createInitialDeck();
      const finalTimeLimit = roomData.turnTimeLimit || 60;

      await updateDoc(roomRef, {
        status: 'playing',
        phase: 'setup_settlement',
        setupStep: 0,
        setupLastVertexId: null,
        currentTurn: 0,
        turnDeadline: Date.now() + finalTimeLimit * 1000,
        dice: [1, 1],
        diceStats: createEmptyDiceStats(),
        totalRolls: 0,
        draftConflictMsg: '',
        players: finalizedPlayers,
        board,
        devDeck: deck,
        playedDevThisTurn: false,
        freeRoadsRemaining: 0,
        freeRoadSource: null,
        pendingDiscards: [],
        stealCandidates: [],
        tradeOffer: null,
        longestRoadOwner: null,
        largestArmyOwner: null,
        winnerIdx: null,
        logs: [
          ...roomData.logs,
          `🎯 第${roomData.draftRound || 1}ラウンドで全員の役職が重複なく決定し、ゲーム開始！（制限時間：${finalTimeLimit}秒）`,
          `【初期配置 1周目】${finalizedPlayers[0].name} は最初の開拓地を配置してください。`,
        ],
      });
      setShowRoleModal(true);
      return;
    }

    const nextAvailable = available.filter((rKey) => !takenRolesThisRound.includes(rKey));
    const nextRound = (roomData.draftRound || 1) + 1;

    const nextDraftPlayers = updatedPlayers.map((p, idx) => {
      const isConfirmed = confirmedPlayers.some((c) => c.idx === idx);
      if (isConfirmed) {
        return {
          ...p,
          role: p.draftPick,
          alchemistUsesLeft: p.draftPick === 'alchemist' ? 2 : 0,
        };
      }
      return {
        ...p,
        role: null,
        draftPick: null,
      };
    });

    const conflictNames = collidedPlayers.map((c) => `${c.name}（「${c.roleName}」が重複)`).join(' / ');
    const conflictSummary = `第${roomData.draftRound || 1}ラウンドで希望がかぶりました：${conflictNames}。残りの役職から再選択してください！`;

    await updateDoc(roomRef, {
      draftRound: nextRound,
      draftAvailableRoles: nextAvailable,
      draftConflictMsg: conflictSummary,
      players: nextDraftPlayers,
      logs: [
        ...roomData.logs,
        `⚡ ${conflictSummary}`,
      ],
    });
  };

  const handleUpdateTimeLimit = async (newSeconds) => {
    const clamped = Math.max(10, Math.min(600, Number(newSeconds) || 60));
    setTurnTimeLimitInput(clamped);
    if (!roomData || roomData.hostUid !== user?.uid) return;
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    await updateDoc(roomRef, { turnTimeLimit: clamped });
  };

  const handleRerollBoard = async () => {
    if (!roomData || roomData.phase !== 'setup_settlement' || roomData.setupStep !== 0) return;
    const newBoard = generateBoard();
    setPreviewTarget(null);
    setSelectedPort(null);
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    await updateDoc(roomRef, {
      board: newBoard,
      logs: [...roomData.logs, '🔄 初期配置前のため、島の資源と数字の配置をバランス再生成しました！'],
    });
  };

  // ==========================================
  // Board Validation & Building Limit Helpers
  // ==========================================
  function getPlayerBuildingCounts(pIdx, board) {
    let settlements = 0;
    let cities = 0;
    if (!board?.vertices) return { settlements, cities };
    board.vertices.forEach((v) => {
      if (v.owner === pIdx) {
        if (v.building === 'settlement') settlements++;
        if (v.building === 'city') cities++;
      }
    });
    return { settlements, cities };
  }

  function canBuildSettlementAt(pIdx, vertex, board) {
    if (vertex.owner !== null) return false;
    const { settlements } = getPlayerBuildingCounts(pIdx, board);
    if (settlements >= MAX_SETTLEMENTS_PER_PLAYER) return false;

    const hasAdjBuilding = vertex.adjVertexIds.some((adjId) => {
      const adjV = board.vertices.find((v) => v.id === adjId);
      return adjV && adjV.owner !== null;
    });
    if (hasAdjBuilding) return false;

    const hasOwnRoad = vertex.edgeIds.some((eId) => {
      const e = board.edges.find((edge) => edge.id === eId);
      return e && e.owner === pIdx;
    });
    return hasOwnRoad;
  }

  function canBuildCityAt(pIdx, vertex, board) {
    if (vertex.owner !== pIdx || vertex.building !== 'settlement') return false;
    const { cities } = getPlayerBuildingCounts(pIdx, board);
    return cities < MAX_CITIES_PER_PLAYER;
  }

  function canBuildRoadAt(pIdx, edge, board) {
    if (edge.owner !== null) return false;
    const v1 = board.vertices.find((v) => v.id === edge.v1);
    const v2 = board.vertices.find((v) => v.id === edge.v2);

    const connectsAt = (v) => {
      if (v.owner === pIdx) return true;
      if (v.owner !== null && v.owner !== pIdx) return false;
      return v.edgeIds.some((eId) => {
        if (eId === edge.id) return false;
        const adjE = board.edges.find((ae) => ae.id === eId);
        return adjE && adjE.owner === pIdx;
      });
    };

    return connectsAt(v1) || connectsAt(v2);
  }

  function getPlayerTradeRates(pIdx, board) {
    const rates = { wood: 4, brick: 4, sheep: 4, wheat: 4, ore: 4 };
    board.vertices.forEach((v) => {
      if (v.owner === pIdx && v.port) {
        if (v.port === '3:1') {
          RESOURCES.forEach((r) => {
            if (rates[r] > 3) rates[r] = 3;
          });
        } else {
          rates[v.port] = 2;
        }
      }
    });
    return rates;
  }

  // ==========================================
  // Core Game Actions
  // ==========================================
  const updateTitlesAndCheckWin = (players, board, currentLrOwner, currentLaOwner) => {
    let newLrOwner = currentLrOwner;
    let maxRoad = newLrOwner !== null ? calculatePlayerLongestRoad(newLrOwner, board.vertices, board.edges) : 4;
    if (newLrOwner !== null && maxRoad < 5) {
      newLrOwner = null;
      maxRoad = 4;
    }

    const updatedPlayers = players.map((p, idx) => {
      const lr = calculatePlayerLongestRoad(idx, board.vertices, board.edges);
      if (lr >= 5 && lr > maxRoad) {
        maxRoad = lr;
        newLrOwner = idx;
      }
      return { ...p, longestRoad: lr };
    });

    let newLaOwner = currentLaOwner;
    let maxKnights = newLaOwner !== null ? updatedPlayers[newLaOwner].playedKnights : 2;
    updatedPlayers.forEach((p, idx) => {
      if (p.playedKnights >= 3 && p.playedKnights > maxKnights) {
        maxKnights = p.playedKnights;
        newLaOwner = idx;
      }
    });

    const tempState = {
      players: updatedPlayers,
      board,
      longestRoadOwner: newLrOwner,
      largestArmyOwner: newLaOwner,
      gameMode: roomData?.gameMode || 'hidden',
    };
    const calculatedScores = calculatePlayerScores(tempState);
    const winnerIdx = calculatedScores.findIndex((s) => s.totalPrivateVP >= 10);

    return {
      updatedPlayers,
      newLrOwner,
      newLaOwner,
      winnerIdx: winnerIdx >= 0 ? winnerIdx : null,
    };
  };

  // Handle Vertex Click
  const handleVertexClick = async (vertexId, isBotAction = false) => {
    if (!roomData || (!isMyTurn && !isBotAction)) return;
    const pIdx = roomData.currentTurn;
    const player = roomData.players[pIdx];
    const { phase, board } = roomData;
    const vertex = board.vertices.find((v) => v.id === vertexId);
    if (!vertex) return;

    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);

    if (phase === 'setup_settlement') {
      if (vertex.owner !== null) return;
      const tooClose = vertex.adjVertexIds.some(
        (adjId) => board.vertices.find((v) => v.id === adjId)?.owner !== null
      );
      if (tooClose) return;

      const newVertices = board.vertices.map((v) =>
        v.id === vertexId ? { ...v, owner: pIdx, building: 'settlement' } : v
      );

      const isSecondSettlement = roomData.setupStep >= 4;

      if (!isSecondSettlement && !isNormalMode && player.role === 'purist') {
        await updateDoc(roomRef, {
          board: { ...board, vertices: newVertices },
          phase: 'purist_first_res',
          setupLastVertexId: vertexId,
          logs: [...roomData.logs, `${player.name} が1つ目の初期開拓地を配置しました。`],
        });
        return;
      }

      const newPlayers = roomData.players.map((p, idx) => {
        if (idx !== pIdx || !isSecondSettlement) return p;
        const nextRes = { ...p.resources };
        vertex.hexIds.forEach((hId) => {
          const hex = board.hexes.find((h) => h.id === hId);
          const terrainRes = TERRAINS[hex.terrain]?.res;
          if (terrainRes) nextRes[terrainRes] += 1;
        });
        return { ...p, resources: nextRes };
      });

      const logMsg = isSecondSettlement
        ? `${player.name} が2つ目の初期開拓地を配置し、隣接タイルの資源を獲得しました。`
        : `${player.name} が1つ目の初期開拓地を配置しました。`;

      await updateDoc(roomRef, {
        board: { ...board, vertices: newVertices },
        players: newPlayers,
        phase: 'setup_road',
        setupLastVertexId: vertexId,
        logs: [...roomData.logs, logMsg],
      });
      return;
    }

    if (phase === 'main' && !isBotAction) {
      if (buildMode === 'settlement') {
        if (!canBuildSettlementAt(pIdx, vertex, board)) return;
        await executeBuildSettlement(pIdx, vertexId);
        setBuildMode(null);
        setPreviewTarget(null);
      } else if (buildMode === 'city') {
        if (!canBuildCityAt(pIdx, vertex, board)) return;
        await executeBuildCity(pIdx, vertexId);
        setBuildMode(null);
        setPreviewTarget(null);
      }
    }
  };

  const handleConfirmPuristFirstRes = async (chosenRes, isBotAction = false) => {
    if (!roomData || (!isMyTurn && !isBotAction) || roomData.phase !== 'purist_first_res') return;
    const pIdx = roomData.currentTurn;
    const updatedPlayers = roomData.players.map((p, idx) =>
      idx === pIdx ? { ...p, resources: { ...p.resources, [chosenRes]: (p.resources[chosenRes] || 0) + 1 } } : p
    );
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    await updateDoc(roomRef, {
      players: updatedPlayers,
      phase: 'setup_road',
      logs: [...roomData.logs, `${roomData.players[pIdx].name} が初回ボーナス資源を1枚獲得しました。`],
    });
  };

  const handleConfirmFtVpReward = async (chosenRes, isBotAction = false) => {
    if (!roomData || (!isMyTurn && !isBotAction) || roomData.phase !== 'ft_vp_reward') return;
    const pIdx = roomData.currentTurn;
    const updatedPlayers = roomData.players.map((p, idx) =>
      idx === pIdx ? { ...p, resources: { ...p.resources, [chosenRes]: (p.resources[chosenRes] || 0) + 1 } } : p
    );
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    await updateDoc(roomRef, {
      players: updatedPlayers,
      phase: 'main',
      logs: [...roomData.logs, `🔮 ${roomData.players[pIdx].name} が勝利点カード変換で ${RESOURCE_LABELS[chosenRes].name} を1枚獲得しました！`],
    });
  };

  const executeBuildSettlement = async (pIdx, vertexId) => {
    const player = roomData.players[pIdx];
    const { board } = roomData;
    const { settlements } = getPlayerBuildingCounts(pIdx, board);
    if (settlements >= MAX_SETTLEMENTS_PER_PLAYER) return;
    const res = player.resources;
    if (res.wood < 1 || res.brick < 1 || res.sheep < 1 || res.wheat < 1) return;

    const newVertices = board.vertices.map((v) =>
      v.id === vertexId ? { ...v, owner: pIdx, building: 'settlement' } : v
    );
    const newPlayers = roomData.players.map((p, idx) =>
      idx === pIdx
        ? {
            ...p,
            resources: {
              ...p.resources,
              wood: p.resources.wood - 1,
              brick: p.resources.brick - 1,
              sheep: p.resources.sheep - 1,
              wheat: p.resources.wheat - 1,
            },
          }
        : p
    );

    const newBoard = { ...board, vertices: newVertices };
    const { updatedPlayers, newLrOwner, newLaOwner, winnerIdx } = updateTitlesAndCheckWin(
      newPlayers,
      newBoard,
      roomData.longestRoadOwner,
      roomData.largestArmyOwner
    );

    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    await updateDoc(roomRef, {
      board: newBoard,
      players: updatedPlayers,
      longestRoadOwner: newLrOwner,
      largestArmyOwner: newLaOwner,
      status: winnerIdx !== null ? 'finished' : 'playing',
      winnerIdx,
      logs: [
        ...roomData.logs,
        `${player.name} が開拓地を建設しました！`,
        ...(winnerIdx !== null ? [`🏆 ${updatedPlayers[winnerIdx].name} が10勝利点に到達し勝利しました！`] : []),
      ],
    });
  };

  const executeBuildCity = async (pIdx, vertexId) => {
    const player = roomData.players[pIdx];
    const { board } = roomData;
    const { cities } = getPlayerBuildingCounts(pIdx, board);
    if (cities >= MAX_CITIES_PER_PLAYER) return;
    const res = player.resources;
    const oreCost = !isNormalMode && player.role === 'saboteur' ? 4 : 3;
    if (res.wheat < 2 || res.ore < oreCost) return;

    const newVertices = board.vertices.map((v) =>
      v.id === vertexId ? { ...v, building: 'city' } : v
    );
    const newPlayers = roomData.players.map((p, idx) =>
      idx === pIdx
        ? {
            ...p,
            resources: {
              ...p.resources,
              wheat: p.resources.wheat - 2,
              ore: p.resources.ore - oreCost,
            },
          }
        : p
    );

    const newBoard = { ...board, vertices: newVertices };
    const { updatedPlayers, newLrOwner, newLaOwner, winnerIdx } = updateTitlesAndCheckWin(
      newPlayers,
      newBoard,
      roomData.longestRoadOwner,
      roomData.largestArmyOwner
    );

    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    await updateDoc(roomRef, {
      board: newBoard,
      players: updatedPlayers,
      longestRoadOwner: newLrOwner,
      largestArmyOwner: newLaOwner,
      status: winnerIdx !== null ? 'finished' : 'playing',
      winnerIdx,
      logs: [
        ...roomData.logs,
        `${player.name} が開拓地を都市にアップグレードしました！`,
        ...(winnerIdx !== null ? [`🏆 ${updatedPlayers[winnerIdx].name} が10勝利点に到達し勝利しました！`] : []),
      ],
    });
  };

  // Handle Edge Click
  const handleEdgeClick = async (edgeId, isBotAction = false) => {
    if (!roomData || (!isMyTurn && !isBotAction)) return;
    const pIdx = roomData.currentTurn;
    const player = roomData.players[pIdx];
    const { phase, board } = roomData;
    const edge = board.edges.find((e) => e.id === edgeId);
    if (!edge || edge.owner !== null) return;

    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);

    if (phase === 'setup_road') {
      const lastV = board.vertices.find((v) => v.id === roomData.setupLastVertexId);
      if (!lastV || !lastV.edgeIds.includes(edgeId)) return;

      const newEdges = board.edges.map((e) => (e.id === edgeId ? { ...e, owner: pIdx } : e));
      const nextStep = roomData.setupStep + 1;
      const snakeOrder = [0, 1, 2, 3, 3, 2, 1, 0];
      const limit = roomData.turnTimeLimit || 60;

      if (nextStep < 8) {
        const nextPlayerIdx = snakeOrder[nextStep];
        await updateDoc(roomRef, {
          board: { ...board, edges: newEdges },
          setupStep: nextStep,
          currentTurn: nextPlayerIdx,
          phase: 'setup_settlement',
          turnDeadline: Date.now() + limit * 1000,
          logs: [
            ...roomData.logs,
            `${player.name} が初期街道を配置しました。次は ${roomData.players[nextPlayerIdx].name} の番です。`,
          ],
        });
      } else {
        const newBoard = { ...board, edges: newEdges };
        const { updatedPlayers } = updateTitlesAndCheckWin(roomData.players, newBoard, null, null);
        await updateDoc(roomRef, {
          board: newBoard,
          players: updatedPlayers,
          currentTurn: 0,
          phase: 'roll',
          turnDeadline: Date.now() + limit * 1000,
          logs: [
            ...roomData.logs,
            `${player.name} が初期街道を配置し、初期配置が完了しました！`,
            `【第1ターン】${updatedPlayers[0].name} はサイコロを振ってください。`,
          ],
        });
      }
      return;
    }

    if (phase === 'free_roads') {
      if (!canBuildRoadAt(pIdx, edge, board)) return;
      const newEdges = board.edges.map((e) => (e.id === edgeId ? { ...e, owner: pIdx } : e));
      const newBoard = { ...board, edges: newEdges };
      const rem = roomData.freeRoadsRemaining - 1;

      const { updatedPlayers, newLrOwner, newLaOwner, winnerIdx } = updateTitlesAndCheckWin(
        roomData.players,
        newBoard,
        roomData.longestRoadOwner,
        roomData.largestArmyOwner
      );

      await updateDoc(roomRef, {
        board: newBoard,
        players: updatedPlayers,
        longestRoadOwner: newLrOwner,
        largestArmyOwner: newLaOwner,
        freeRoadsRemaining: rem,
        phase: rem > 0 ? 'free_roads' : 'main',
        status: winnerIdx !== null ? 'finished' : 'playing',
        winnerIdx,
        logs: [
          ...roomData.logs,
          `${player.name} がボーナス街道を建設しました！${rem > 0 ? `（残り${rem}本）` : ''}`,
          ...(winnerIdx !== null ? [`🏆 ${updatedPlayers[winnerIdx].name} が10勝利点に到達し勝利しました！`] : []),
        ],
      });
      return;
    }

    if (phase === 'main' && buildMode === 'road' && !isBotAction) {
      if (!canBuildRoadAt(pIdx, edge, board)) return;
      await executeBuildRoad(pIdx, edgeId);
      setBuildMode(null);
      setPreviewTarget(null);
    }
  };

  const executeBuildRoad = async (pIdx, edgeId) => {
    const player = roomData.players[pIdx];
    const { board } = roomData;
    if (player.resources.wood < 1 || player.resources.brick < 1) return;

    const newEdges = board.edges.map((e) => (e.id === edgeId ? { ...e, owner: pIdx } : e));
    const newNormalRoads = (player.normalRoadsBuilt || 0) + 1;
    const triggeredArchitectBonus = !isNormalMode && player.role === 'architect' && newNormalRoads % 3 === 0;

    const newPlayers = roomData.players.map((p, idx) =>
      idx === pIdx
        ? {
            ...p,
            normalRoadsBuilt: newNormalRoads,
            resources: {
              ...p.resources,
              wood: p.resources.wood - 1,
              brick: p.resources.brick - 1,
            },
          }
        : p
    );

    const newBoard = { ...board, edges: newEdges };
    const { updatedPlayers, newLrOwner, newLaOwner, winnerIdx } = updateTitlesAndCheckWin(
      newPlayers,
      newBoard,
      roomData.longestRoadOwner,
      roomData.largestArmyOwner
    );

    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    await updateDoc(roomRef, {
      board: newBoard,
      players: updatedPlayers,
      longestRoadOwner: newLrOwner,
      largestArmyOwner: newLaOwner,
      phase: triggeredArchitectBonus ? 'free_roads' : 'main',
      freeRoadsRemaining: triggeredArchitectBonus ? 1 : 0,
      freeRoadSource: triggeredArchitectBonus ? 'architect' : null,
      status: winnerIdx !== null ? 'finished' : 'playing',
      winnerIdx,
      logs: [
        ...roomData.logs,
        `${player.name} が道を建設しました。`,
        ...(triggeredArchitectBonus
          ? [`✨ 【役職能力発動！】${player.name} は3本目の道を建設したため、追加で1本無料で道を建設できます！`]
          : []),
        ...(winnerIdx !== null ? [`🏆 ${updatedPlayers[winnerIdx].name} が10勝利点に到達し勝利しました！`] : []),
      ],
    });
  };

  // Dice Roll
  const handleRollDice = async (isBotAction = false, alchemistForcedSum = null) => {
    if (!roomData || (!isMyTurn && !isBotAction) || roomData.phase !== 'roll') return;
    const pIdx = roomData.currentTurn;
    const player = roomData.players[pIdx];

    let d1 = Math.floor(Math.random() * 6) + 1;
    let d2 = Math.floor(Math.random() * 6) + 1;
    let sum = d1 + d2;
    let usedAlchemist = false;

    if (
      !isNormalMode &&
      alchemistForcedSum !== null &&
      player.role === 'alchemist' &&
      (player.alchemistUsesLeft || 0) > 0 &&
      alchemistForcedSum !== 7
    ) {
      sum = alchemistForcedSum;
      d1 = Math.min(6, Math.max(1, Math.floor(sum / 2)));
      d2 = sum - d1;
      usedAlchemist = true;
    }

    const nextDiceStats = { ...(roomData.diceStats || createEmptyDiceStats()) };
    nextDiceStats[sum] = (nextDiceStats[sum] || 0) + 1;
    const nextTotalRolls = (roomData.totalRolls || 0) + 1;

    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);

    if (sum === 7) {
      let updatedPlayers = [...roomData.players];
      const remainingHumanDiscards = [];
      const eventLogs = [];

      updatedPlayers.forEach((p, idx) => {
        const totalCards = Object.values(p.resources).reduce((a, b) => a + b, 0);
        const burstLimit = !isNormalMode && p.role === 'saboteur' ? 8 : 7;
        const isBurst = totalCards > burstLimit;
        const isAlchemistPenalty = !isNormalMode && p.role === 'alchemist' && player.role !== 'purist' && totalCards > 0;

        if (isBurst) {
          const toDrop = Math.floor(totalCards / 2);
          if (p.isBot) {
            const nextRes = { ...p.resources };
            let dropped = 0;
            while (dropped < toDrop) {
              const avail = RESOURCES.filter((r) => nextRes[r] > 0);
              const pick = avail[Math.floor(Math.random() * avail.length)];
              nextRes[pick]--;
              dropped++;
            }
            updatedPlayers[idx] = { ...p, resources: nextRes };
            eventLogs.push(`💥 ${p.name} はバーストにより資源を${toDrop}枚捨てました。`);
          } else {
            remainingHumanDiscards.push(idx);
          }
        } else if (isAlchemistPenalty) {
          const avail = RESOURCES.filter((r) => p.resources[r] > 0).sort((a, b) => p.resources[a] - p.resources[b]);
          if (avail.length > 0) {
            const dropR = avail[0];
            updatedPlayers[idx] = {
              ...p,
              resources: { ...p.resources, [dropR]: p.resources[dropR] - 1 },
            };
            eventLogs.push(`⚠️ ${p.name}（錬金術師）は7が出たため手札から${RESOURCE_LABELS[dropR].name}を1枚破棄しました。`);
          }
        }
      });

      await updateDoc(roomRef, {
        dice: [d1, d2],
        diceStats: nextDiceStats,
        totalRolls: nextTotalRolls,
        lastDiceRoll: {
          id: `${Date.now()}_${Math.random()}`,
          rollerName: player.name,
          d1,
          d2,
          sum,
          summary: '💥 盗賊襲来！（7）',
        },
        players: updatedPlayers,
        pendingDiscards: remainingHumanDiscards,
        phase: remainingHumanDiscards.length > 0 ? 'discard' : 'robber_move',
        logs: [
          ...roomData.logs,
          `🎲 ${player.name} が【7】を出しました！盗賊が襲来します！`,
          ...eventLogs,
          remainingHumanDiscards.length > 0
            ? `バーストしたプレイヤーは半分（切り捨て）を捨ててください。`
            : `${player.name} は盗賊を移動させるタイルを選択してください。`,
        ],
      });
    } else {
      const gains = roomData.players.map(() => ({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 }));
      let anyGain = false;
      const sabotageLogs = [];

      roomData.board.hexes.forEach((hex) => {
        if (hex.number !== sum) return;
        const resType = TERRAINS[hex.terrain]?.res;
        if (!resType) return;

        if (hex.id === roomData.board.robberHexId) {
          const robberOwnerIdx = roomData.board.robberPlacedByIdx;
          if (
            !isNormalMode &&
            robberOwnerIdx !== null &&
            robberOwnerIdx !== undefined &&
            roomData.players[robberOwnerIdx]?.role === 'saboteur'
          ) {
            const victimsOnHex = roomData.board.vertices.filter((v) => v.owner !== null && v.hexIds.includes(hex.id));
            const hasVulnerableVictim = victimsOnHex.some(
              (v) => v.owner !== robberOwnerIdx && roomData.players[v.owner]?.role !== 'purist'
            );
            if (hasVulnerableVictim) {
              gains[robberOwnerIdx][resType] += 1;
              anyGain = true;
              sabotageLogs.push(
                `💣 破壊工作員の妨害発動！盗賊マス（${sum}）の産出を阻止し、${roomData.players[robberOwnerIdx].name} が ${RESOURCE_LABELS[resType].name}x1 を横取りしました！`
              );
            }
          }
          return;
        }

        roomData.board.vertices.forEach((v) => {
          if (v.owner !== null && v.hexIds.includes(hex.id)) {
            const amount = v.building === 'city' ? 2 : 1;
            gains[v.owner][resType] += amount;
            anyGain = true;
          }
        });
      });

      const updatedPlayers = roomData.players.map((p, idx) => {
        const nextRes = { ...p.resources };
        RESOURCES.forEach((r) => {
          nextRes[r] += gains[idx][r];
        });
        return {
          ...p,
          resources: nextRes,
          alchemistUsesLeft:
            idx === pIdx && usedAlchemist ? Math.max(0, (p.alchemistUsesLeft || 0) - 1) : p.alchemistUsesLeft,
        };
      });

      const gainSummary = updatedPlayers
        .map((p, idx) => {
          const parts = RESOURCES.filter((r) => gains[idx][r] > 0).map(
            (r) => `${RESOURCE_LABELS[r].name}x${gains[idx][r]}`
          );
          return parts.length > 0 ? `${p.name}(${parts.join(',')})` : null;
        })
        .filter(Boolean)
        .join(' / ');

      await updateDoc(roomRef, {
        dice: [d1, d2],
        diceStats: nextDiceStats,
        totalRolls: nextTotalRolls,
        lastDiceRoll: {
          id: `${Date.now()}_${Math.random()}`,
          rollerName: player.name,
          d1,
          d2,
          sum,
          summary: anyGain ? gainSummary : '資源産出なし',
        },
        players: updatedPlayers,
        phase: 'main',
        logs: [
          ...roomData.logs,
          usedAlchemist
            ? `🏛️ 【錬金術師発動！】${player.name} は出目【${sum}】を錬成しました！${anyGain ? `獲得: ${gainSummary}` : ''}`
            : `🎲 ${player.name} が【${sum}】を出しました！${anyGain ? `獲得: ${gainSummary}` : '資源の産出はありませんでした。'}`,
          ...sabotageLogs,
        ],
      });
    }
  };

  // Handle Discard Submission
  const handleConfirmDiscard = async () => {
    if (!roomData || myPlayerIdx < 0) return;
    const totalHand = Object.values(myPlayer.resources).reduce((a, b) => a + b, 0);
    const reqDrop = Math.floor(totalHand / 2);
    const selectedTotal = Object.values(discardSelection).reduce((a, b) => a + b, 0);
    if (selectedTotal !== reqDrop) return;

    const updatedPlayers = roomData.players.map((p, idx) => {
      if (idx !== myPlayerIdx) return p;
      const nextRes = { ...p.resources };
      RESOURCES.forEach((r) => {
        nextRes[r] -= discardSelection[r];
      });
      return { ...p, resources: nextRes };
    });

    const nextPending = roomData.pendingDiscards.filter((idx) => idx !== myPlayerIdx);
    const activePlayer = roomData.players[roomData.currentTurn];
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);

    await updateDoc(roomRef, {
      players: updatedPlayers,
      pendingDiscards: nextPending,
      phase: nextPending.length > 0 ? 'discard' : 'robber_move',
      logs: [
        ...roomData.logs,
        `💥 ${myPlayer.name} がバーストにより資源を${reqDrop}枚捨てました。`,
        ...(nextPending.length === 0 ? [`${activePlayer.name} は盗賊を移動させるタイルを選択してください。`] : []),
      ],
    });
    setDiscardSelection({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
  };

  const handleBotDiscards = async () => {
    const updatedPlayers = [...roomData.players];
    const nextPending = [];
    roomData.pendingDiscards.forEach((idx) => {
      const p = updatedPlayers[idx];
      if (p.isBot) {
        const total = Object.values(p.resources).reduce((a, b) => a + b, 0);
        const toDrop = Math.floor(total / 2);
        const nextRes = { ...p.resources };
        for (let i = 0; i < toDrop; i++) {
          const avail = RESOURCES.filter((r) => nextRes[r] > 0);
          nextRes[avail[0]]--;
        }
        updatedPlayers[idx] = { ...p, resources: nextRes };
      } else {
        nextPending.push(idx);
      }
    });
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    await updateDoc(roomRef, {
      players: updatedPlayers,
      pendingDiscards: nextPending,
      phase: nextPending.length > 0 ? 'discard' : 'robber_move',
    });
  };

  // Move Robber (Hex Click)
  const handleHexClick = async (hexId, isBotAction = false) => {
    if (!roomData || (!isMyTurn && !isBotAction) || roomData.phase !== 'robber_move') return;
    if (hexId === roomData.board.robberHexId) return;

    const pIdx = roomData.currentTurn;
    const player = roomData.players[pIdx];
    const { board } = roomData;

    const candidates = new Set();
    board.vertices.forEach((v) => {
      if (v.owner !== null && v.owner !== pIdx && v.hexIds.includes(hexId)) {
        const oppCards = Object.values(roomData.players[v.owner].resources).reduce((a, b) => a + b, 0);
        if (oppCards > 0) candidates.add(v.owner);
      }
    });

    const candidateArr = Array.from(candidates);
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    const updatedBoard = { ...board, robberHexId: hexId, robberPlacedByIdx: pIdx };

    if (candidateArr.length === 0) {
      await updateDoc(roomRef, {
        board: updatedBoard,
        phase: 'main',
        robberFromKnight: false,
        logs: [...roomData.logs, `🥷 ${player.name} が盗賊を移動させました（奪える相手はいませんでした）。`],
      });
    } else if (candidateArr.length === 1) {
      if (!isNormalMode && roomData.robberFromKnight && player.role === 'knight') {
        await updateDoc(roomRef, {
          board: updatedBoard,
          knightRollTargetIdx: candidateArr[0],
          knightRollResult: null,
          phase: 'knight_roll',
          logs: [...roomData.logs, `🥷 ${player.name} が盗賊を移動！⚔️ 騎士能力判定ダイスを振ってください（8以上で2枚奪取）！`],
        });
      } else {
        await executeSteal(updatedBoard, candidateArr[0]);
      }
    } else {
      await updateDoc(roomRef, {
        board: updatedBoard,
        stealCandidates: candidateArr,
        phase: 'robber_steal',
        logs: [...roomData.logs, `🥷 ${player.name} が盗賊を移動させました。資源を奪う相手を選択してください。`],
      });
    }
  };

  const handleStealFromPlayer = async (targetIdx, isBotAction = false) => {
    if (!roomData || (!isMyTurn && !isBotAction) || roomData.phase !== 'robber_steal') return;
    const pIdx = roomData.currentTurn;
    const thief = roomData.players[pIdx];
    if (!isNormalMode && roomData.robberFromKnight && thief.role === 'knight') {
      const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
      await updateDoc(roomRef, {
        knightRollTargetIdx: targetIdx,
        knightRollResult: null,
        phase: 'knight_roll',
        logs: [...roomData.logs, `⚔️ ${thief.name} は ${roomData.players[targetIdx].name} を標的に選択！騎士能力ダイスを振ってください！`],
      });
      return;
    }
    await executeSteal(roomData.board, targetIdx);
  };

  const handleRollKnightAbilityDice = async (isBotAction = false) => {
    if (!roomData || (!isMyTurn && !isBotAction) || roomData.phase !== 'knight_roll') return;
    const kd1 = Math.floor(Math.random() * 6) + 1;
    const kd2 = Math.floor(Math.random() * 6) + 1;
    const kSum = kd1 + kd2;
    await executeSteal(roomData.board, roomData.knightRollTargetIdx, [kd1, kd2, kSum]);
  };

  const executeSteal = async (updatedBoard, targetIdx, preRolledKnight = null) => {
    const pIdx = roomData.currentTurn;
    const thief = roomData.players[pIdx];
    const victim = roomData.players[targetIdx];

    let stealCount = 1;
    let knightRollLog = '';
    if (!isNormalMode && roomData.robberFromKnight && thief.role === 'knight') {
      const kd1 = preRolledKnight ? preRolledKnight[0] : Math.floor(Math.random() * 6) + 1;
      const kd2 = preRolledKnight ? preRolledKnight[1] : Math.floor(Math.random() * 6) + 1;
      const kSum = preRolledKnight ? preRolledKnight[2] : kd1 + kd2;
      if (kSum >= 8) {
        if (victim.role === 'purist') {
          stealCount = 1;
          knightRollLog = `（騎士能力ダイス: ${kd1}+${kd2}=${kSum}！しかし相手は影響を受けないため1枚奪取）`;
        } else {
          stealCount = 2;
          knightRollLog = `（⚔️ 騎士能力発動！ダイス判定: ${kd1}+${kd2}=${kSum} → 2枚奪取に成功！）`;
        }
      } else {
        knightRollLog = `（騎士能力ダイス: ${kd1}+${kd2}=${kSum} → 8未満のため通常通り1枚奪取）`;
      }
    }

    const victimRes = { ...victim.resources };
    const thiefRes = { ...thief.resources };
    let actualStolen = 0;

    for (let i = 0; i < stealCount; i++) {
      const pool = [];
      RESOURCES.forEach((r) => {
        for (let c = 0; c < victimRes[r]; c++) pool.push(r);
      });
      if (pool.length === 0) break;
      const stolenRes = pool[Math.floor(Math.random() * pool.length)];
      victimRes[stolenRes] -= 1;
      thiefRes[stolenRes] += 1;
      actualStolen++;
    }

    const updatedPlayers = roomData.players.map((p, idx) => {
      if (idx === pIdx) return { ...p, resources: thiefRes };
      if (idx === targetIdx) return { ...p, resources: victimRes };
      return p;
    });

    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    await updateDoc(roomRef, {
      board: updatedBoard,
      players: updatedPlayers,
      stealCandidates: [],
      knightRollTargetIdx: null,
      robberFromKnight: false,
      phase: 'main',
      logs: [
        ...roomData.logs,
        `🥷 ${thief.name} が ${victim.name} から資源を${actualStolen}枚奪いました！${knightRollLog}`,
      ],
    });
  };

  // Buy Development Card
  const handleBuyDevCard = async () => {
    if (!isMyTurn || roomData.phase !== 'main') return;
    if (myPlayer.resources.sheep < 1 || myPlayer.resources.wheat < 1 || myPlayer.resources.ore < 1) return;
    if (!roomData.devDeck || roomData.devDeck.length === 0) return;

    const nextDeck = [...roomData.devDeck];
    const drawnCard = nextDeck.pop();

    const updatedPlayers = roomData.players.map((p, idx) => {
      if (idx !== myPlayerIdx) return p;
      const nextDevCards = drawnCard === 'vp' ? [...p.devCards, drawnCard] : p.devCards;
      const nextNewDevCards = drawnCard === 'vp' ? p.newDevCards : [...(p.newDevCards || []), drawnCard];
      return {
        ...p,
        resources: {
          ...p.resources,
          sheep: p.resources.sheep - 1,
          wheat: p.resources.wheat - 1,
          ore: p.resources.ore - 1,
        },
        devCards: nextDevCards,
        newDevCards: nextNewDevCards,
      };
    });

    const isFtVpBonus = !isNormalMode && drawnCard === 'vp' && myPlayer.role === 'fortuneteller';
    const { updatedPlayers: checkedPlayers, newLrOwner, newLaOwner, winnerIdx } = updateTitlesAndCheckWin(
      updatedPlayers,
      roomData.board,
      roomData.longestRoadOwner,
      roomData.largestArmyOwner
    );

    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    await updateDoc(roomRef, {
      devDeck: nextDeck,
      players: checkedPlayers,
      longestRoadOwner: newLrOwner,
      largestArmyOwner: newLaOwner,
      phase: isFtVpBonus && winnerIdx === null ? 'ft_vp_reward' : 'main',
      status: winnerIdx !== null ? 'finished' : 'playing',
      winnerIdx,
      logs: [
        ...roomData.logs,
        `📜 ${myPlayer.name} が開発カードを1枚購入しました。`,
        ...(winnerIdx !== null ? [`🏆 ${checkedPlayers[winnerIdx].name} が10勝利点に到達し勝利しました！`] : []),
      ],
    });
  };

  // Play Development Card
  const handlePlayDevCard = async (cardType) => {
    if (!isMyTurn || roomData.playedDevThisTurn) return;
    if (roomData.phase !== 'main' && roomData.phase !== 'roll') return;
    if (!myPlayer.devCards.includes(cardType) || cardType === 'vp') return;

    if (cardType === 'year_of_plenty' || cardType === 'monopoly') {
      setDevActionType(cardType);
      setShowDevModal(false);
      return;
    }

    const cardIdx = myPlayer.devCards.indexOf(cardType);
    const nextDev = [...myPlayer.devCards];
    nextDev.splice(cardIdx, 1);

    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);

    if (cardType === 'knight') {
      const updatedPlayers = roomData.players.map((p, idx) =>
        idx === myPlayerIdx ? { ...p, devCards: nextDev, playedKnights: p.playedKnights + 1 } : p
      );
      const { updatedPlayers: checkedPlayers, newLrOwner, newLaOwner, winnerIdx } = updateTitlesAndCheckWin(
        updatedPlayers,
        roomData.board,
        roomData.longestRoadOwner,
        roomData.largestArmyOwner
      );

      await updateDoc(roomRef, {
        players: checkedPlayers,
        longestRoadOwner: newLrOwner,
        largestArmyOwner: newLaOwner,
        playedDevThisTurn: true,
        robberFromKnight: true,
        phase: winnerIdx !== null ? 'main' : 'robber_move',
        status: winnerIdx !== null ? 'finished' : 'playing',
        winnerIdx,
        logs: [
          ...roomData.logs,
          `⚔️ ${myPlayer.name} が開発カード【騎士】を使用しました！盗賊を移動させてください。`,
          ...(winnerIdx !== null ? [`🏆 ${checkedPlayers[winnerIdx].name} が10勝利点に到達し勝利しました！`] : []),
        ],
      });
      setShowDevModal(false);
    } else if (cardType === 'road_building') {
      const updatedPlayers = roomData.players.map((p, idx) =>
        idx === myPlayerIdx ? { ...p, devCards: nextDev } : p
      );
      await updateDoc(roomRef, {
        players: updatedPlayers,
        playedDevThisTurn: true,
        phase: 'free_roads',
        freeRoadsRemaining: 2,
        freeRoadSource: 'dev',
        logs: [...roomData.logs, `🛣️ ${myPlayer.name} が開発カード【街道建設】を使用しました！無料で道を2本建設できます。`],
      });
      setShowDevModal(false);
    }
  };

  const handleConfirmYearOfPlenty = async () => {
    const cardIdx = myPlayer.devCards.indexOf('year_of_plenty');
    if (cardIdx < 0) return;
    const nextDev = [...myPlayer.devCards];
    nextDev.splice(cardIdx, 1);

    const updatedPlayers = roomData.players.map((p, idx) => {
      if (idx !== myPlayerIdx) return p;
      const nextRes = { ...p.resources };
      nextRes[yopSelection[0]] += 1;
      nextRes[yopSelection[1]] += 1;
      return { ...p, devCards: nextDev, resources: nextRes };
    });

    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    await updateDoc(roomRef, {
      players: updatedPlayers,
      playedDevThisTurn: true,
      logs: [
        ...roomData.logs,
        `🌾 ${myPlayer.name} が【収穫】を使用し、${RESOURCE_LABELS[yopSelection[0]].name} と ${RESOURCE_LABELS[yopSelection[1]].name} を獲得しました！`,
      ],
    });
    setDevActionType(null);
  };

  const handleConfirmMonopoly = async () => {
    const cardIdx = myPlayer.devCards.indexOf('monopoly');
    if (cardIdx < 0) return;
    const nextDev = [...myPlayer.devCards];
    nextDev.splice(cardIdx, 1);

    let totalStolen = 0;
    const updatedPlayers = roomData.players.map((p, idx) => {
      if (idx === myPlayerIdx) return p;
      const count = p.resources[monoSelection] || 0;
      totalStolen += count;
      return { ...p, resources: { ...p.resources, [monoSelection]: 0 } };
    });

    updatedPlayers[myPlayerIdx] = {
      ...updatedPlayers[myPlayerIdx],
      devCards: nextDev,
      resources: {
        ...updatedPlayers[myPlayerIdx].resources,
        [monoSelection]: updatedPlayers[myPlayerIdx].resources[monoSelection] + totalStolen,
      },
    };

    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    await updateDoc(roomRef, {
      players: updatedPlayers,
      playedDevThisTurn: true,
      logs: [
        ...roomData.logs,
        `💰 ${myPlayer.name} が【独占】を宣言！全員から ${RESOURCE_LABELS[monoSelection].name} を合計 ${totalStolen} 枚奪いました！`,
      ],
    });
    setDevActionType(null);
  };

  // Bank / Port Trade
  const handleBankTrade = async () => {
    if (!isMyTurn || roomData.phase !== 'main' || bankGive === bankGet) return;
    const rates = getPlayerTradeRates(myPlayerIdx, roomData.board);
    const cost = rates[bankGive];
    if (myPlayer.resources[bankGive] < cost) return;

    const updatedPlayers = roomData.players.map((p, idx) => {
      if (idx !== myPlayerIdx) return p;
      return {
        ...p,
        resources: {
          ...p.resources,
          [bankGive]: p.resources[bankGive] - cost,
          [bankGet]: p.resources[bankGet] + 1,
        },
      };
    });

    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    await updateDoc(roomRef, {
      players: updatedPlayers,
      logs: [
        ...roomData.logs,
        `🚢 ${myPlayer.name} が港/銀行貿易で ${RESOURCE_LABELS[bankGive].name}x${cost} を ${RESOURCE_LABELS[bankGet].name}x1 と交換しました。`,
      ],
    });
    setShowTradeModal(false);
  };

  // Player-to-Player Trade Offer
  const handleSendPlayerTrade = async () => {
    if (!isMyTurn || roomData.phase !== 'main' || targetPlayerIdx === null) return;
    const giveTotal = Object.values(offerGive).reduce((a, b) => a + b, 0);
    const wantTotal = Object.values(offerWant).reduce((a, b) => a + b, 0);
    if (giveTotal === 0 || wantTotal === 0) return;

    for (const r of RESOURCES) {
      if (myPlayer.resources[r] < offerGive[r]) return;
    }

    const targetPlayer = roomData.players[targetPlayerIdx];
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
    const giveSummary = RESOURCES.filter((r) => offerGive[r] > 0)
      .map((r) => `${RESOURCE_LABELS[r].icon}${RESOURCE_LABELS[r].name}×${offerGive[r]}`)
      .join('・');
    const wantSummary = RESOURCES.filter((r) => offerWant[r] > 0)
      .map((r) => `${RESOURCE_LABELS[r].icon}${RESOURCE_LABELS[r].name}×${offerWant[r]}`)
      .join('・');

    if (targetPlayer.isBot) {
      const proposeLog = `💬 ${myPlayer.name} が ${targetPlayer.name} にトレードを申し込みました（提示: ${giveSummary} ⇄ 希望: ${wantSummary}）。`;
      const canBotPay = RESOURCES.every((r) => targetPlayer.resources[r] >= offerWant[r]);
      if (!canBotPay) {
        await updateDoc(roomRef, {
          logs: [...roomData.logs, proposeLog, `↩️ ${targetPlayer.name} の返事：トレードを断りました。`],
        });
        setErrorMsg(`${targetPlayer.name} はトレードを断りました。`);
        return;
      }

      const proposerVisibleVP = scores[myPlayerIdx]?.publicVP || 0;

      const botProducedRes = new Set();
      roomData.board.vertices.forEach((v) => {
        if (v.owner === targetPlayerIdx) {
          v.hexIds.forEach((hId) => {
            const hex = roomData.board.hexes.find((h) => h.id === hId);
            const rType = hex ? TERRAINS[hex.terrain]?.res : null;
            if (rType) botProducedRes.add(rType);
          });
        }
      });

      const getsNonProducedRes = RESOURCES.some((r) => offerGive[r] > 0 && !botProducedRes.has(r));

      const afterRes = { ...targetPlayer.resources };
      RESOURCES.forEach((r) => {
        afterRes[r] = afterRes[r] - offerWant[r] + offerGive[r];
      });
      const botCityOre = !isNormalMode && targetPlayer.role === 'saboteur' ? 4 : 3;
      const enablesNextTurnAction =
        (afterRes.wheat >= 2 && afterRes.ore >= botCityOre) ||
        (afterRes.wood >= 1 && afterRes.brick >= 1 && afterRes.sheep >= 1 && afterRes.wheat >= 1) ||
        (afterRes.sheep >= 1 && afterRes.wheat >= 1 && afterRes.ore >= 1);

      const leaderIdx = roomData.players.findIndex((_, idx) => idx !== targetPlayerIdx && (scores[idx]?.publicVP || 0) >= 8);
      const leaderHoldsTitle =
        leaderIdx >= 0 &&
        (roomData.longestRoadOwner === leaderIdx || roomData.largestArmyOwner === leaderIdx);
      const helpsStopLeader =
        leaderHoldsTitle &&
        myPlayerIdx !== leaderIdx &&
        (enablesNextTurnAction || giveTotal >= 1);

      if (helpsStopLeader && giveTotal + 1 >= wantTotal) {
        // Accept even a slightly unfavorable trade to keep the game alive against a leader about to win!
      } else {
        if (proposerVisibleVP >= 7 || (!getsNonProducedRes && !enablesNextTurnAction) || (giveTotal < wantTotal && !enablesNextTurnAction)) {
          await updateDoc(roomRef, {
            logs: [...roomData.logs, proposeLog, `↩️ ${targetPlayer.name} の返事：トレードを断りました。`],
          });
          setErrorMsg(`${targetPlayer.name} はトレードを断りました。`);
          return;
        }
      }

      const updatedPlayers = roomData.players.map((p, idx) => {
        if (idx === myPlayerIdx) {
          const nextRes = { ...p.resources };
          RESOURCES.forEach((r) => {
            nextRes[r] = nextRes[r] - offerGive[r] + offerWant[r];
          });
          return { ...p, resources: nextRes };
        }
        if (idx === targetPlayerIdx) {
          const nextRes = { ...p.resources };
          RESOURCES.forEach((r) => {
            nextRes[r] = nextRes[r] - offerWant[r] + offerGive[r];
          });
          return { ...p, resources: nextRes };
        }
        return p;
      });
      await updateDoc(roomRef, {
        players: updatedPlayers,
        logs: [
          ...roomData.logs,
          proposeLog,
          `↩️ ${targetPlayer.name} の返事：「承諾します！」（${giveSummary} ⇄ ${wantSummary} のトレード成立）`,
        ],
      });
      setShowTradeModal(false);
      return;
    }

    await updateDoc(roomRef, {
      tradeOffer: {
        fromIdx: myPlayerIdx,
        toIdx: targetPlayerIdx,
        give: offerGive,
        want: offerWant,
      },
      logs: [
        ...roomData.logs,
        `💬 ${myPlayer.name} が ${targetPlayer.name} にトレードを申し込みました（提示: ${giveSummary} ⇄ 希望: ${wantSummary}）。返答待ち…`,
      ],
    });
    setShowTradeModal(false);
  };

  const handleRespondTrade = async (accept) => {
    if (!roomData?.tradeOffer || roomData.tradeOffer.toIdx !== myPlayerIdx) return;
    const { fromIdx, toIdx, give, want } = roomData.tradeOffer;
    const sender = roomData.players[fromIdx];
    const receiver = roomData.players[toIdx];
    const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);

    if (!accept) {
      await updateDoc(roomRef, {
        tradeOffer: null,
        logs: [...roomData.logs, `↩️ ${receiver.name} の返事：「断ります。」（トレード不成立）`],
      });
      return;
    }

    const senderOk = RESOURCES.every((r) => sender.resources[r] >= give[r]);
    const receiverOk = RESOURCES.every((r) => receiver.resources[r] >= want[r]);
    if (!senderOk || !receiverOk) {
      await updateDoc(roomRef, {
        tradeOffer: null,
        logs: [...roomData.logs, `↩️ ${receiver.name} の返事：「承諾しようとしましたが、資源不足のため不成立となりました。」`],
      });
      return;
    }

    const updatedPlayers = roomData.players.map((p, idx) => {
      if (idx === fromIdx) {
        const nextRes = { ...p.resources };
        RESOURCES.forEach((r) => (nextRes[r] = nextRes[r] - give[r] + want[r]));
        return { ...p, resources: nextRes };
      }
      if (idx === toIdx) {
        const nextRes = { ...p.resources };
        RESOURCES.forEach((r) => (nextRes[r] = nextRes[r] - want[r] + give[r]));
        return { ...p, resources: nextRes };
      }
      return p;
    });

    const giveSummary = RESOURCES.filter((r) => give[r] > 0)
      .map((r) => `${RESOURCE_LABELS[r].icon}${RESOURCE_LABELS[r].name}×${give[r]}`)
      .join('・');
    const wantSummary = RESOURCES.filter((r) => want[r] > 0)
      .map((r) => `${RESOURCE_LABELS[r].icon}${RESOURCE_LABELS[r].name}×${want[r]}`)
      .join('・');

    await updateDoc(roomRef, {
      players: updatedPlayers,
      tradeOffer: null,
      logs: [
        ...roomData.logs,
        `↩️ ${receiver.name} の返事：「承諾します！」（${giveSummary} ⇄ ${wantSummary} のトレード成立）`,
      ],
    });
  };

  // End Turn
  const handleEndTurn = async (isBotAction = false, isTimeout = false) => {
    const currentRoom = latestRoomDataRef.current || roomData;
    if (!currentRoom || !roomId) return;
    if (currentRoom.status !== 'playing' || currentRoom.phase !== 'main') return;

    const currentTurnIdx = currentRoom.currentTurn;
    const isCurrentlyMyTurn = user && currentRoom.players?.[currentTurnIdx]?.uid === user.uid;
    if (!isCurrentlyMyTurn && !isBotAction && !isTimeout) return;

    try {
      const roomRef = doc(db, 'artifacts', appId, 'public', 'data', 'catan_rooms', roomId);
      const freshSnap = await getDoc(roomRef);
      if (!freshSnap.exists()) return;
      const freshData = freshSnap.data();

      if (freshData.status !== 'playing' || freshData.phase !== 'main') return;
      const pIdx = freshData.currentTurn;
      const nextTurn = (pIdx + 1) % 4;
      const limit = freshData.turnTimeLimit || 60;

      const updatedPlayers = freshData.players.map((p, idx) => {
        if (idx !== pIdx) return p;
        return {
          ...p,
          devCards: [...(p.devCards || []), ...(p.newDevCards || [])],
          newDevCards: [],
        };
      });

      await updateDoc(roomRef, {
        players: updatedPlayers,
        currentTurn: nextTurn,
        phase: 'roll',
        turnDeadline: Date.now() + limit * 1000,
        playedDevThisTurn: false,
        tradeOffer: null,
        logs: [
          ...(freshData.logs || []),
          ...(isTimeout ? [`⏰ ${updatedPlayers[pIdx].name} の制限時間（${limit}秒）が終了しました！`] : []),
          `➡️ ${updatedPlayers[nextTurn].name} のターンです。サイコロを振ってください。`,
        ],
      });
      setBuildMode(null);
      setPreviewTarget(null);
      setShowBuildMenu(false);
    } catch (err) {
      console.error('End turn error:', err);
      setErrorMsg('ターン終了の通信に失敗しました。もう一度押してください。');
    }
  };

  // ==========================================
  // Render: Lobby / Title Screen
  // ==========================================
  if (!roomId || !roomData) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#1565C0] via-[#1976D2] to-[#0D47A1] text-white flex flex-col items-center justify-center p-4 font-sans">
        <div className="max-w-lg w-full bg-[#0d3b66]/90 backdrop-blur-md border-2 border-[#64b5f6]/50 rounded-3xl p-6 sm:p-8 shadow-2xl">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#2196f3]/30 border-2 border-[#90caf9] text-3xl mb-3 shadow-lg">
              🏝️
            </div>
            <h1 className="text-3xl font-black tracking-tight text-white drop-shadow">
              裏カタン <span className="text-base font-bold text-[#90caf9] block sm:inline">〜正体隠匿の開拓者たち〜</span>
            </h1>
            <p className="text-sm text-blue-100/80 mt-2">
              Discord通話向け・4人オンライン対戦ボードゲーム。<br />
              全6種の秘密役職モード＆通常カタンモード対応！
            </p>
          </div>

          <div className="mb-4 p-3 rounded-2xl bg-[#082542]/90 border border-sky-400/40 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Brain className="w-5 h-5 text-sky-300 shrink-0" />
              <div className="min-w-0">
                <div className="font-black text-sky-300">
                  定石＆対戦学習CPU：Lv.{cpuBrain.gamesLearned + 1}（学習試合数: {cpuBrain.gamesLearned}戦）
                </div>
                <div className="text-[11px] text-blue-200/80 truncate">{cpuBrain.recentStrategyNote}</div>
              </div>
            </div>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 rounded-xl bg-red-950/90 border border-red-400 text-red-100 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#90caf9] mb-1">
                あなたのプレイヤー名
              </label>
              <input
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="例：たろう"
                maxLength={12}
                className="w-full px-4 py-3 rounded-xl bg-[#082542] border border-[#42a5f5]/50 text-white placeholder-blue-300/40 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="pt-2">
              <button
                onClick={handleCreateRoom}
                className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-stone-950 font-black text-base shadow-lg transition transform active:scale-98 flex items-center justify-center gap-2"
              >
                <Play className="w-5 h-5" />
                新しいルームを作成（ホスト）
              </button>
            </div>

            <div className="relative flex py-2 items-center">
              <div className="flex-grow border-t border-blue-400/30"></div>
              <span className="flex-shrink mx-3 text-xs text-blue-200/70">または合言葉で参加</span>
              <div className="flex-grow border-t border-blue-400/30"></div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={roomCodeInput}
                onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                placeholder="合言葉 (例: A7B9X)"
                maxLength={8}
                className="flex-1 px-4 py-3 rounded-xl bg-[#082542] border border-[#42a5f5]/50 text-white uppercase tracking-widest font-mono focus:outline-none focus:border-amber-400"
              />
              <button
                onClick={handleJoinRoom}
                className="px-6 py-3 rounded-xl bg-[#1e88e5] hover:bg-[#2196f3] text-white font-bold border border-[#90caf9]/50 shadow transition"
              >
                参加する
              </button>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-blue-400/20">
            <button
              onClick={() => setShowRulesHelp(!showRulesHelp)}
              className="text-xs text-amber-300 hover:underline flex items-center gap-1 mx-auto font-bold"
            >
              <HelpCircle className="w-4 h-4" />
              登場する全6つの秘密役職ルールを確認する
            </button>

            {showRulesHelp && (
              <div className="mt-3 space-y-2 text-xs bg-[#082542]/95 p-3 rounded-xl border border-blue-400/30 max-h-64 overflow-y-auto">
                {Object.values(ROLES).map((r) => (
                  <div key={r.id} className="p-2.5 rounded-lg bg-[#0d3b66]">
                    <div className="font-bold text-amber-300 text-sm">
                      {r.icon} {r.name}
                    </div>
                    <div className="text-emerald-300 mt-1">＋ {r.merit}</div>
                    <div className="text-rose-300 mt-0.5">ー {r.demerit}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==========================================
  // Render: Waiting Room (Lobby)
  // ==========================================
  if (roomData.status === 'lobby') {
    const isHost = roomData.hostUid === user?.uid;
    const currentGMode = roomData.gameMode || 'hidden';

    return (
      <div className="min-h-screen bg-gradient-to-b from-[#1565C0] via-[#1976D2] to-[#0D47A1] text-white flex flex-col items-center justify-center p-4">
        <div className="max-w-lg w-full bg-[#0d3b66]/90 backdrop-blur-md border-2 border-[#64b5f6]/50 rounded-3xl p-6 shadow-2xl">
          <div className="flex items-center justify-between border-b border-blue-400/30 pb-4 mb-4">
            <div>
              <span className="text-xs text-blue-200 block">Discordで友達に共有する合言葉</span>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-3xl font-mono font-black tracking-widest text-amber-300">
                  {roomData.roomId}
                </span>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(roomData.roomId);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="p-2 rounded-lg bg-[#1565c0] hover:bg-[#1e88e5] text-blue-100 border border-blue-400/40"
                  title="合言葉をコピー"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs text-blue-200 block">参加人数</span>
              <span className="text-2xl font-black text-white">{roomData.players.length} / 4</span>
            </div>
          </div>

          <div className="space-y-2 mb-4">
            {roomData.players.map((p) => {
              const c = PLAYER_COLORS[p.colorIdx];
              return (
                <div
                  key={p.uid}
                  className="flex items-center justify-between p-3 rounded-xl bg-[#082542] border border-blue-400/30"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-4 h-4 rounded-full border border-white/60" style={{ backgroundColor: c.hex }} />
                    <span className="font-bold text-white">{p.name}</span>
                    {p.isBot && (
                      <span className="text-[10px] px-2 py-0.5 rounded bg-sky-900 text-sky-200 font-bold">
                        定石CPU Lv.{cpuBrain.gamesLearned + 1}
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-blue-200">{c.name}担当</span>
                </div>
              );
            })}
            {Array.from({ length: 4 - roomData.players.length }).map((_, i) => (
              <div
                key={`empty_${i}`}
                className="p-3 rounded-xl border border-dashed border-blue-400/30 text-blue-300/50 text-sm text-center"
              >
                プレイヤー待機中...
              </div>
            ))}
          </div>

          <div className="mb-4 p-4 rounded-2xl bg-[#082542]/95 border-2 border-emerald-400/50 shadow-lg">
            <div className="text-sm font-black text-emerald-300 mb-2">
              🎮 ゲームルール選択
            </div>
            {isHost ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleUpdateGameMode('hidden')}
                  className={`p-2.5 rounded-xl border-2 text-left transition ${
                    currentGMode === 'hidden'
                      ? 'bg-emerald-600/85 border-white text-white shadow'
                      : 'bg-[#0d3b66] border-blue-400/30 text-blue-200'
                  }`}
                >
                  <div className="font-black text-xs sm:text-sm">🎭 裏カタンモード</div>
                  <div className="text-[10px] opacity-90 mt-0.5">全6種の秘密役職あり（心理戦）</div>
                </button>
                <button
                  onClick={() => handleUpdateGameMode('normal')}
                  className={`p-2.5 rounded-xl border-2 text-left transition ${
                    currentGMode === 'normal'
                      ? 'bg-emerald-600/85 border-white text-white shadow'
                      : 'bg-[#0d3b66] border-blue-400/30 text-blue-200'
                  }`}
                >
                  <div className="font-black text-xs sm:text-sm">🏝️ 通常カタンモード</div>
                  <div className="text-[10px] opacity-90 mt-0.5">役職なし・王道10点先取ルール</div>
                </button>
              </div>
            ) : (
              <div className="text-xs text-emerald-200">
                現在のルール：<strong>{currentGMode === 'normal' ? '🏝️ 通常カタンモード（役職なし）' : '🎭 裏カタンモード（秘密役職あり）'}</strong>
              </div>
            )}
          </div>

          {currentGMode === 'hidden' && (
            <div className="mb-4 p-4 rounded-2xl bg-[#082542]/95 border-2 border-purple-400/50 shadow-lg">
              <div className="text-sm font-black text-purple-300 mb-2 flex items-center gap-1.5">
                <span>🎭 役職の配布方式（全6役職）</span>
              </div>
              {isHost ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleUpdateRoleMode('random')}
                    className={`p-2.5 rounded-xl border-2 text-left transition ${
                      (roomData.roleMode || 'random') === 'random'
                        ? 'bg-purple-600/80 border-white text-white shadow'
                        : 'bg-[#0d3b66] border-blue-400/30 text-blue-200'
                    }`}
                  >
                    <div className="font-black text-xs sm:text-sm">🎲 ランダム配布</div>
                    <div className="text-[10px] opacity-85 mt-0.5">全6種から4役職を自動抽選</div>
                  </button>
                  <button
                    onClick={() => handleUpdateRoleMode('draft')}
                    className={`p-2.5 rounded-xl border-2 text-left transition ${
                      roomData.roleMode === 'draft'
                        ? 'bg-purple-600/80 border-white text-white shadow'
                        : 'bg-[#0d3b66] border-blue-400/30 text-blue-200'
                    }`}
                  >
                    <div className="font-black text-xs sm:text-sm">🎯 ドラフト選択</div>
                    <div className="text-[10px] opacity-85 mt-0.5">一斉選択・重複時は残りで再選択</div>
                  </button>
                </div>
              ) : (
                <div className="text-xs text-purple-200">
                  現在の設定：<strong>{roomData.roleMode === 'draft' ? '🎯 ドラフト選択' : '🎲 ランダム配布'}</strong>
                </div>
              )}
            </div>
          )}

          <div className="mb-5 p-4 rounded-2xl bg-[#082542]/95 border-2 border-amber-400/50 shadow-lg">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm sm:text-base font-black text-amber-300 flex items-center gap-2">
                <Clock className="w-5 h-5" />
                1ターンの制限時間
              </span>
              <span className="text-lg sm:text-xl font-black text-amber-300 bg-blue-950 px-3.5 py-1 rounded-xl border-2 border-amber-400/60 shadow">
                {roomData.turnTimeLimit || 60} 秒
                {((roomData.turnTimeLimit || 60) % 60 === 0) && `（${(roomData.turnTimeLimit || 60) / 60}分）`}
              </span>
            </div>

            {isHost ? (
              <div className="space-y-3 mt-2">
                <div className="grid grid-cols-5 gap-2">
                  {[
                    { label: '30秒', sec: 30 },
                    { label: '1分', sec: 60 },
                    { label: '90秒', sec: 90 },
                    { label: '2分', sec: 120 },
                    { label: '3分', sec: 180 },
                  ].map((preset) => {
                    const active = (roomData.turnTimeLimit || 60) === preset.sec;
                    return (
                      <button
                        key={preset.sec}
                        onClick={() => handleUpdateTimeLimit(preset.sec)}
                        className={`py-2 rounded-xl text-xs sm:text-sm font-black border-2 transition ${
                          active
                            ? 'bg-amber-400 text-stone-950 border-white shadow-md scale-[1.03]'
                            : 'bg-[#0d3b66] hover:bg-[#1565c0] text-blue-100 border-blue-400/30'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2 text-xs sm:text-sm">
                  <span className="text-blue-200 font-bold shrink-0">任意指定（10〜600秒）：</span>
                  <input
                    type="number"
                    min={10}
                    max={600}
                    step={5}
                    value={roomData.turnTimeLimit || 60}
                    onChange={(e) => handleUpdateTimeLimit(e.target.value)}
                    className="w-28 px-3 py-1.5 rounded-xl bg-[#0d3b66] border-2 border-blue-400/50 text-white font-mono font-black text-base text-center focus:outline-none focus:border-amber-400"
                  />
                  <span className="text-blue-200 font-bold">秒</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-blue-200/85">
                ※ゲーム開始前にホストが制限時間を変更できます（初期設定：1分）。
              </p>
            )}
          </div>

          {isHost ? (
            <div className="space-y-3">
              {roomData.players.length < 4 && (
                <button
                  onClick={handleAddBot}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#1565c0] hover:bg-[#1e88e5] text-blue-100 font-semibold text-sm border border-blue-400/40 flex items-center justify-center gap-2"
                >
                  <Bot className="w-4 h-4" />
                  学習型CPUを追加する（残り{4 - roomData.players.length}枠）
                </button>
              )}
              <button
                onClick={handleStartGame}
                disabled={roomData.players.length !== 4}
                className={`w-full py-3.5 px-4 rounded-xl font-black text-base flex items-center justify-center gap-2 transition ${
                  roomData.players.length === 4
                    ? 'bg-gradient-to-r from-emerald-400 to-teal-500 hover:from-emerald-300 hover:to-teal-400 text-stone-950 shadow-lg cursor-pointer'
                    : 'bg-blue-950/60 text-blue-300/40 cursor-not-allowed'
                }`}
              >
                <Play className="w-5 h-5" />
                {roomData.players.length === 4
                  ? currentGMode === 'normal'
                    ? '通常カタンモードで開始！'
                    : roomData.roleMode === 'draft'
                    ? '役職ドラフトを開始する！'
                    : '役職をランダム配布して開始！'
                  : `あと ${4 - roomData.players.length} 人揃うと開始できます`}
              </button>
            </div>
          ) : (
            <div className="text-center p-4 rounded-xl bg-[#082542]/70 text-blue-100 text-sm">
              ホストがゲームを開始するのを待っています...
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==========================================
  // Render: Secret Role Draft Screen
  // ==========================================
  if (roomData.status === 'draft' && myPlayer) {
    const availableRoles = roomData.draftAvailableRoles || ALL_ROLE_KEYS;
    const isAlreadyConfirmed = Boolean(myPlayer.role);
    const hasSubmittedThisRound = Boolean(myPlayer.draftPick);
    const submittedCount = roomData.players.filter((p) => Boolean(p.draftPick) || Boolean(p.role)).length;
    const currentRound = roomData.draftRound || 1;

    return (
      <div className="min-h-screen bg-gradient-to-b from-[#1565C0] via-[#1976D2] to-[#0D47A1] text-white flex flex-col items-center justify-center p-4">
        <div className="max-w-3xl w-full bg-[#082542]/95 border-2 border-amber-400 rounded-3xl p-5 sm:p-6 shadow-2xl">
          <div className="text-center mb-4">
            <span className="px-3 py-1 rounded-full bg-purple-600 text-xs font-black">
              🎯 一斉ドラフト 第{currentRound}ラウンド
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-amber-300 mt-2">
              {isAlreadyConfirmed
                ? `あなたの役職「${ROLES[myPlayer.role]?.name}」は確定済みです！`
                : '残りの役職から希望の1つを一斉に選んでください'}
            </h2>
            <p className="text-xs text-blue-200 mt-1">
              他のプレイヤーとかぶらなかった人は確定し、かぶった人同士で残りの役職から再選択します（選択済：{submittedCount} / 4人）
            </p>
          </div>

          {roomData.draftConflictMsg && (
            <div className="mb-4 p-3 rounded-2xl bg-amber-950/90 border-2 border-amber-400 text-amber-200 text-xs sm:text-sm font-bold text-center">
              ⚡ {roomData.draftConflictMsg}
            </div>
          )}

          {isAlreadyConfirmed ? (
            <div className="p-5 rounded-2xl bg-emerald-950/70 border-2 border-emerald-400 text-center space-y-2">
              <div className="text-4xl">{ROLES[myPlayer.role]?.icon}</div>
              <div className="text-xl font-black text-emerald-300">
                役職確定：{ROLES[myPlayer.role]?.name}
              </div>
              <p className="text-xs text-emerald-100 max-w-md mx-auto">
                {ROLES[myPlayer.role]?.merit}
              </p>
              <p className="text-xs text-amber-200 pt-2">
                他のプレイヤーのドラフト決定を待っています…
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[62vh] overflow-y-auto pr-1">
              {availableRoles.map((rKey) => {
                const r = ROLES[rKey];
                if (!r) return null;
                const isPicked = myPlayer.draftPick === rKey;
                return (
                  <div
                    key={rKey}
                    className={`p-3.5 rounded-2xl border-2 flex flex-col justify-between transition ${
                      isPicked
                        ? 'bg-amber-950/80 border-amber-400 ring-2 ring-amber-300'
                        : 'bg-[#0d3b66] border-blue-400/40'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="text-2xl">{r.icon}</span>
                        <span className="text-base font-black text-white">{r.name}</span>
                      </div>
                      <div className="p-2 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-[11px] text-emerald-200 mb-1.5 leading-snug">
                        <strong>＋：</strong>{r.merit}
                      </div>
                      <div className="p-2 rounded-xl bg-rose-950/70 border border-rose-500/40 text-[11px] text-rose-200 leading-snug">
                        <strong>ー：</strong>{r.demerit}
                      </div>
                    </div>
                    <button
                      onClick={() => submitDraftChoice(myPlayerIdx, rKey)}
                      disabled={hasSubmittedThisRound}
                      className={`mt-3 w-full py-2.5 rounded-xl font-black text-xs transition ${
                        isPicked
                          ? 'bg-emerald-500 text-stone-950'
                          : hasSubmittedThisRound
                          ? 'bg-stone-700 text-stone-400 cursor-not-allowed'
                          : 'bg-amber-400 hover:bg-amber-300 text-stone-950 shadow-lg'
                      }`}
                    >
                      {isPicked ? '✅ 選択送信済み（待機中）' : hasSubmittedThisRound ? '提出済み' : `「${r.name}」を希望する`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ==========================================
  // Render: Active Game & Post-Game Analytics Result Screen
  // ==========================================
  const myRoleObj = !isNormalMode && myPlayer?.role ? ROLES[myPlayer.role] : null;
  const myScoreObj = myPlayerIdx >= 0 ? scores[myPlayerIdx] : null;
  const myBuildingCounts = myPlayerIdx >= 0 ? getPlayerBuildingCounts(myPlayerIdx, roomData.board) : { settlements: 0, cities: 0 };
  const canAffordOrStockSettlement =
    Boolean(myPlayer) &&
    myBuildingCounts.settlements < MAX_SETTLEMENTS_PER_PLAYER &&
    myPlayer.resources.wood >= 1 &&
    myPlayer.resources.brick >= 1 &&
    myPlayer.resources.sheep >= 1 &&
    myPlayer.resources.wheat >= 1;
  const canAffordOrStockCity =
    Boolean(myPlayer) &&
    myBuildingCounts.cities < MAX_CITIES_PER_PLAYER &&
    myPlayer.resources.wheat >= 2 &&
    myPlayer.resources.ore >= (!isNormalMode && myPlayer?.role === 'saboteur' ? 4 : 3);
  const activePlayer = roomData.players[roomData.currentTurn];
  const tradeRates = myPlayerIdx >= 0 ? getPlayerTradeRates(myPlayerIdx, roomData.board) : {};
  const myCityOreCost = !isNormalMode && myPlayer?.role === 'saboteur' ? 4 : 3;

  const getHexPoints = (cx, cy, size = 54) => {
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const rad = (Math.PI / 180) * (60 * i - 30);
      pts.push(`${cx + size * Math.cos(rad)},${cy + size * Math.sin(rad)}`);
    }
    return pts.join(' ');
  };

  return (
    <div className="h-[100dvh] w-full bg-gradient-to-b from-[#1565C0] via-[#1976D2] to-[#1E88E5] text-white flex flex-col justify-between overflow-hidden font-sans select-none relative">
      {/* 1. TOP HUD BAR */}
      <header className="w-full max-w-5xl mx-auto px-2 sm:px-4 pt-2 pb-1 flex items-center justify-between gap-2 z-20 shrink-0">
        <div className="flex items-center gap-1.5">
          {!isNormalMode && (
            <>
              <button
                onClick={() => setShowRulesHelp(true)}
                className="w-9 h-9 rounded-full bg-[#0d47a1]/80 hover:bg-[#0d47a1] border border-white/30 flex items-center justify-center shadow text-white transition"
                title="全6役職ルール一覧"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                onClick={() => setShowRoleModal(true)}
                className="w-9 h-9 rounded-full bg-[#0d47a1]/80 hover:bg-[#0d47a1] border border-white/30 flex items-center justify-center shadow text-white transition"
                title="自分の秘密役職を確認"
              >
                <Info className="w-4 h-4" />
              </button>
            </>
          )}
          <button
            onClick={() => setIsMuted(!isMuted)}
            className="w-9 h-9 rounded-full bg-[#0d47a1]/80 hover:bg-[#0d47a1] border border-white/30 flex items-center justify-center shadow text-white transition"
            title={isMuted ? '効果音をオンにする' : '効果音をミュートにする'}
          >
            {isMuted ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Volume2 className="w-4 h-4 text-emerald-300" />}
          </button>
        </div>

        {/* Bank Resource & Dev Card Counters */}
        <div className="flex items-center gap-1.5 bg-[#0d47a1]/80 backdrop-blur-sm px-3 py-1.5 rounded-2xl border border-white/30 shadow-md">
          <span className="text-sm mr-0.5 hidden sm:inline opacity-90">🏛️</span>
          {RESOURCES.map((r) => {
            const info = RESOURCE_LABELS[r];
            return (
              <div
                key={r}
                className={`relative w-8 h-10 sm:w-10 sm:h-11 rounded-lg ${info.bg} border border-white/70 flex flex-col items-center justify-between p-0.5 shadow-sm`}
                title={`銀行残り${info.name}: ${bankSupply[r]}枚`}
              >
                <span className="bg-white text-stone-950 text-xs sm:text-sm font-black px-1.5 rounded leading-tight shadow-xs">
                  {bankSupply[r]}
                </span>
                <span className="text-sm sm:text-base leading-none">{info.icon}</span>
              </div>
            );
          })}
          <div
            className="relative w-8 h-10 sm:w-10 sm:h-11 rounded-lg bg-purple-600 border border-white/70 flex flex-col items-center justify-between p-0.5 shadow-sm"
            title={`開発カード山札残り: ${roomData.devDeck?.length ?? 0}枚`}
          >
            <span className="bg-white text-stone-950 text-xs sm:text-sm font-black px-1.5 rounded leading-tight shadow-xs">
              {roomData.devDeck?.length ?? 0}
            </span>
            <span className="text-sm sm:text-base leading-none">📜</span>
          </div>
        </div>

        {/* Turn Timer, Dice Display & Mode/Role Quick Badge */}
        <div className="flex items-center gap-2">
          {activePlayer?.isBot ? (
            <div
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border-2 bg-[#0d47a1]/95 border-sky-300/60 text-sky-200 font-black text-xs sm:text-base shadow-lg"
              title="CPUは時間制限なしで即座に行動します"
            >
              <Bot className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <span>CPU行動中</span>
            </div>
          ) : (
            <div
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-2xl border-2 font-mono font-black text-base sm:text-xl shadow-lg transition ${
                timeLeftSec <= 10
                  ? 'bg-rose-600 border-white text-white animate-pulse scale-105'
                  : timeLeftSec <= 20
                  ? 'bg-amber-400 border-white text-stone-950'
                  : 'bg-[#082542]/95 border-amber-300/80 text-amber-300'
              }`}
              title="現在のターンの残り制限時間"
            >
              <Clock className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <span className="tracking-wider">
                {Math.floor(timeLeftSec / 60)}:{String(timeLeftSec % 60).padStart(2, '0')}
              </span>
            </div>
          )}

          <div className="hidden sm:flex items-center gap-1 bg-[#0d47a1]/85 px-2.5 py-1.5 rounded-xl border border-white/30 shadow">
            <span className="w-6 h-6 rounded bg-white text-stone-900 font-black flex items-center justify-center text-xs shadow-inner">
              {roomData.dice[0]}
            </span>
            <span className="w-6 h-6 rounded bg-white text-stone-900 font-black flex items-center justify-center text-xs shadow-inner">
              {roomData.dice[1]}
            </span>
          </div>

          {isNormalMode ? (
            <span className="px-2.5 py-2 rounded-xl bg-emerald-500/90 text-stone-950 font-black text-xs shadow">
              🏝️ 通常戦
            </span>
          ) : (
            myRoleObj && (
              <button
                onClick={() => setShowRoleModal(true)}
                className="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-black text-xs sm:text-sm shadow flex items-center gap-1 transition"
              >
                <span>{myRoleObj.icon}</span>
                <span className="hidden sm:inline">{myRoleObj.name}</span>
              </button>
            )
          )}
        </div>
      </header>

      {/* 2. 4 PLAYER COMPACT SUMMARY BAR */}
      <div className="w-full max-w-4xl mx-auto px-2 sm:px-4 z-20 shrink-0">
        <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
          {roomData.players.map((p, idx) => {
            const pColor = PLAYER_COLORS[p.colorIdx];
            const sc = scores[idx];
            const resCount = Object.values(p.resources).reduce((a, b) => a + b, 0);
            const totalDevCount = (p.devCards?.length || 0) + (p.newDevCards?.length || 0);
            const isTurn = roomData.currentTurn === idx;
            const isMe = idx === myPlayerIdx;

            const allOpponentsDev = [...(p.devCards || []), ...(p.newDevCards || [])];
            const isFortuneTeller = !isNormalMode && myPlayer?.role === 'fortuneteller' && !isMe;

            return (
              <div
                key={p.uid}
                onClick={() => {
                  if (isMe) {
                    setShowScoreModal(true);
                  } else if (isFortuneTeller && totalDevCount > 0) {
                    setInspectDevPlayerIdx(inspectDevPlayerIdx === idx ? null : idx);
                  }
                }}
                className={`rounded-xl overflow-hidden bg-[#0d3b66]/90 backdrop-blur-sm border-2 transition shadow-md ${
                  isTurn
                    ? 'border-amber-300 ring-2 ring-amber-300/60 scale-[1.02]'
                    : 'border-white/25 opacity-95'
                } ${isMe || (isFortuneTeller && totalDevCount > 0) ? 'cursor-pointer hover:brightness-110' : ''}`}
              >
                <div className={`${pColor.headerBg} px-2.5 py-1.5 flex items-center justify-between gap-1 text-white`}>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-black/40 text-xs sm:text-sm font-black flex items-center justify-center shrink-0"
                      title={isMe ? 'タップして勝利点の内訳を確認' : '公開勝利点（秘密の勝利点カードは非表示）'}
                    >
                      {isMe ? `${sc?.totalPrivateVP ?? 0}` : `${sc?.publicVP ?? 0}`}
                    </span>
                    <span className="font-black text-xs sm:text-base tracking-tight truncate drop-shadow-xs">
                      {p.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    {roomData.longestRoadOwner === idx && (
                      <span title="街道王 (+2点)" className="text-xs bg-black/30 px-1 rounded">🛣️</span>
                    )}
                    {roomData.largestArmyOwner === idx && (
                      <span title="騎士王 (+2点)" className="text-xs bg-black/30 px-1 rounded">⚔️</span>
                    )}
                  </div>
                </div>

                <div className="px-1.5 py-1 flex items-center justify-around text-[10px] sm:text-xs bg-[#082542]/80">
                  <div className="flex items-center gap-1" title={isMe ? 'あなたの資源カード枚数' : '他プレイヤーの手札枚数は非公開です'}>
                    <span className="px-1.5 py-0.2 rounded bg-sky-500/30 border border-sky-300/40 font-black text-white">
                      {isMe ? `🃏${resCount}` : '🃏？'}
                    </span>
                  </div>
                  <div
                    className={`flex items-center gap-1 px-1 py-0.2 rounded border font-black ${
                      isFortuneTeller && totalDevCount > 0
                        ? 'bg-purple-600/80 border-purple-300 text-white animate-pulse'
                        : 'bg-purple-500/20 border-purple-300/30 text-purple-100'
                    }`}
                    title={isFortuneTeller ? 'タップして開発カードを透視' : '開発カード枚数'}
                  >
                    <span>📜{totalDevCount}</span>
                    {isFortuneTeller && totalDevCount > 0 && <Eye className="w-3 h-3 text-amber-300" />}
                  </div>
                  <div className="flex items-center gap-1.5 text-blue-200 font-bold" title="使用騎士数 / 最長交易路">
                    <span>⚔️{p.playedKnights}</span>
                    <span>🛣️{p.longestRoad}</span>
                  </div>
                </div>

                {isTurn && (
                  <div
                    className={`text-[11px] sm:text-xs font-black text-center py-1 truncate px-1.5 flex items-center justify-center gap-1.5 ${
                      !p.isBot && timeLeftSec <= 10 ? 'bg-rose-600 text-white' : 'bg-[#1e88e5] text-white'
                    }`}
                  >
                    <span>
                      {roomData.phase === 'setup_settlement' && '初期：開拓地'}
                      {roomData.phase === 'purist_first_res' && '初回資源選択'}
                      {roomData.phase === 'setup_road' && '初期：街道'}
                      {roomData.phase === 'roll' && 'サイコロ待ち'}
                      {roomData.phase === 'discard' && 'バースト処理'}
                      {roomData.phase === 'robber_move' && '盗賊移動'}
                      {roomData.phase === 'robber_steal' && '資源奪取'}
                      {roomData.phase === 'knight_roll' && '⚔️騎士ダイス'}
                      {roomData.phase === 'free_roads' && `無料道(残${roomData.freeRoadsRemaining})`}
                      {roomData.phase === 'ft_vp_reward' && '🔮資源変換'}
                      {roomData.phase === 'main' && '行動中'}
                    </span>
                    {!p.isBot && (
                      <span className="font-mono text-xs sm:text-sm bg-black/45 px-1.5 py-0.2 rounded-md text-amber-300 border border-amber-300/40">
                        {timeLeftSec}s
                      </span>
                    )}
                  </div>
                )}

                {isFortuneTeller && totalDevCount > 0 && (
                  <div className="bg-purple-950/95 px-1.5 py-0.5 text-[9px] text-purple-200 border-t border-purple-400/40 truncate text-center">
                    {p.role === 'purist'
                      ? '🔮 透視無効（不明）'
                      : `🔮 ${allOpponentsDev.map((c) => DEV_CARDS[c]?.name).join(', ')}`}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. CENTER HEXAGONAL ISLAND BOARD */}
      <main className="flex-1 w-full flex items-center justify-center relative overflow-hidden px-1 py-0.5 min-h-0">
        {!activePlayer?.isBot && timeLeftSec > 0 && timeLeftSec <= 10 && (
          <div
            className={`pointer-events-none absolute top-3 z-40 px-5 py-2 rounded-2xl border-2 border-white shadow-2xl flex items-center gap-2.5 transition-transform ${
              timeLeftSec <= 3
                ? 'bg-rose-600/95 text-white scale-110 animate-bounce'
                : 'bg-amber-500/95 text-stone-950 animate-pulse'
            }`}
          >
            <Clock className="w-5 h-5 shrink-0" />
            <span className="font-black text-sm sm:text-base">
              {isMyTurn ? 'あなたの残り時間' : `${activePlayer?.name} の残り時間`}
            </span>
            <span className="font-mono font-black text-2xl sm:text-3xl leading-none px-1.5">
              {timeLeftSec}
            </span>
            <span className="font-black text-xs sm:text-sm">秒！</span>
          </div>
        )}

        {activePlayer?.isBot && !diceToast && (
          <div className="absolute top-3 z-30 bg-[#082542]/95 backdrop-blur-md border-2 border-sky-400 rounded-2xl px-4 py-2 text-white shadow-2xl flex items-center gap-3 max-w-md mx-4">
            <div className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-sky-500/25 border border-sky-300/50 shrink-0">
              <Bot className="w-5 h-5 text-sky-300 animate-pulse" />
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-black text-xs sm:text-sm text-sky-300 truncate">
                  {activePlayer.name} が思考中
                </span>
                <span className="text-[11px] font-mono bg-sky-950 px-1.5 py-0.5 rounded text-sky-200 shrink-0">
                  {botElapsedSec}秒経過
                </span>
              </div>
              <div className="text-[11px] text-blue-100 truncate mt-0.5">
                {botStatusText || '最適手を計算しています…'}
              </div>
            </div>
            {roomData.hostUid === user?.uid && botElapsedSec >= 3 && (
              <button
                onClick={() => handleTurnTimeout()}
                className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-[11px] shrink-0 shadow"
              >
                ⚡ 強制進行
              </button>
            )}
          </div>
        )}

        {diceToast && (
          <div className="absolute top-3 z-30 bg-[#082542]/95 border-2 border-amber-300 rounded-2xl px-5 py-2.5 text-white shadow-2xl flex items-center gap-3 animate-bounce max-w-md mx-4">
            <div className="flex items-center gap-1 shrink-0">
              <span className="w-7 h-7 rounded-lg bg-white text-stone-950 font-black flex items-center justify-center text-sm shadow">
                {diceToast.d1}
              </span>
              <span className="text-amber-300 font-black">+</span>
              <span className="w-7 h-7 rounded-lg bg-white text-stone-950 font-black flex items-center justify-center text-sm shadow">
                {diceToast.d2}
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span className="text-xs text-blue-200 font-bold truncate">{diceToast.rollerName} の出目：</span>
                <span className={`text-2xl font-black leading-none ${diceToast.sum === 7 ? 'text-rose-400' : 'text-amber-300'}`}>
                  {diceToast.sum}
                </span>
              </div>
              <div className="text-[11px] text-emerald-200 font-bold truncate mt-0.5">
                {diceToast.summary}
              </div>
            </div>
          </div>
        )}

        {/* Purist First Settlement 1-Resource Picker Modal */}
        {isMyTurn && roomData.phase === 'purist_first_res' && (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
            <div className="max-w-sm w-full bg-stone-900 text-stone-100 border-2 border-teal-400 rounded-2xl p-5 shadow-2xl text-center">
              <div className="text-3xl mb-1">⚖️</div>
              <h3 className="text-lg font-black text-teal-300">一般カタン主義者：初回資源ボーナス</h3>
              <p className="text-xs text-stone-300 mt-1 mb-4">
                1つ目の開拓地ボーナスとして、好きな資源を1枚選んで獲得できます！
              </p>
              <div className="grid grid-cols-5 gap-1.5 mb-4">
                {RESOURCES.map((r) => (
                  <button
                    key={r}
                    onClick={() => setPuristFirstPickRes(r)}
                    className={`p-2 rounded-xl border-2 text-center ${
                      puristFirstPickRes === r ? 'bg-teal-500/30 border-teal-300' : 'bg-stone-800 border-stone-700'
                    }`}
                  >
                    <div className="text-xl">{RESOURCE_LABELS[r].icon}</div>
                    <div className="text-[10px] font-bold mt-0.5">{RESOURCE_LABELS[r].name}</div>
                  </button>
                ))}
              </div>
              <button
                onClick={() => handleConfirmPuristFirstRes(puristFirstPickRes, false)}
                className="w-full py-3 rounded-xl bg-teal-400 hover:bg-teal-300 text-stone-950 font-black text-sm"
              >
                {RESOURCE_LABELS[puristFirstPickRes].name} を獲得して街道配置へ
              </button>
            </div>
          </div>
        )}

        {/* Fortune Teller VP Card -> 1 Resource Conversion Modal */}
        {isMyTurn && roomData.phase === 'ft_vp_reward' && (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
            <div className="max-w-sm w-full bg-stone-900 text-stone-100 border-2 border-purple-400 rounded-2xl p-5 shadow-2xl text-center">
              <div className="text-3xl mb-1">🔮🏛️</div>
              <h3 className="text-lg font-black text-purple-300">占い師能力：勝利点カードを資源変換！</h3>
              <p className="text-xs text-stone-300 mt-1 mb-4">
                「勝利点」開発カードを引きました！勝利点にならない代わりに、銀行から好きな資源を1枚獲得します。
              </p>
              <div className="grid grid-cols-5 gap-1.5 mb-4">
                {RESOURCES.map((r) => (
                  <button
                    key={r}
                    onClick={() => setFtVpPickRes(r)}
                    className={`p-2 rounded-xl border-2 text-center ${
                      ftVpPickRes === r ? 'bg-purple-500/30 border-purple-300' : 'bg-stone-800 border-stone-700'
                    }`}
                  >
                    <div className="text-xl">{RESOURCE_LABELS[r].icon}</div>
                    <div className="text-[10px] font-bold mt-0.5">{RESOURCE_LABELS[r].name}</div>
                  </button>
                ))}
              </div>
              <button
                onClick={() => handleConfirmFtVpReward(ftVpPickRes, false)}
                className="w-full py-3 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-black text-sm"
              >
                {RESOURCE_LABELS[ftVpPickRes].name} を1枚獲得する
              </button>
            </div>
          </div>
        )}

        {/* Alchemist Number Declaration Modal */}
        {showAlchemistModal && isMyTurn && roomData.phase === 'roll' && myPlayer?.role === 'alchemist' && (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
            <div className="max-w-sm w-full bg-stone-900 text-stone-100 border-2 border-indigo-400 rounded-2xl p-5 shadow-2xl text-center">
              <div className="text-3xl mb-1">🏛️✨</div>
              <h3 className="text-lg font-black text-indigo-300">錬金術師：出目の錬成（残り{myPlayer.alchemistUsesLeft}回）</h3>
              <p className="text-xs text-stone-300 mt-1 mb-4">
                サイコロを振る代わりに、7以外の好きな合計出目を1つ宣言して出せます！
              </p>
              <div className="grid grid-cols-5 gap-2 mb-4">
                {[2, 3, 4, 5, 6, 8, 9, 10, 11, 12].map((num) => (
                  <button
                    key={num}
                    onClick={async () => {
                      setShowAlchemistModal(false);
                      await handleRollDice(false, num);
                    }}
                    className={`py-2.5 rounded-xl font-black text-base border-2 transition ${
                      num === 6 || num === 8
                        ? 'bg-rose-950/80 border-rose-400 text-rose-200 hover:bg-rose-800'
                        : 'bg-stone-800 border-indigo-400/50 text-white hover:bg-indigo-700'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setShowAlchemistModal(false)}
                className="w-full py-2 rounded-xl bg-stone-700 hover:bg-stone-600 text-xs font-bold"
              >
                キャンセル
              </button>
            </div>
          </div>
        )}

        {/* Knight Ability Manual Dice Roll Modal */}
        {isMyTurn && roomData.phase === 'knight_roll' && (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
            <div className="max-w-sm w-full bg-stone-900 text-stone-100 border-2 border-rose-500 rounded-2xl p-6 shadow-2xl text-center">
              <div className="text-4xl mb-2">⚔️🎲</div>
              <h3 className="text-lg font-black text-rose-400">騎士固有能力：2枚奪取判定！</h3>
              <p className="text-xs text-stone-300 mt-2 leading-relaxed">
                対象：<strong className="text-amber-300">{roomData.players[roomData.knightRollTargetIdx]?.name}</strong><br />
                サイコロ2個の合計が <strong className="text-amber-300 text-sm">8以上</strong> なら資源を2枚奪えます！
              </p>
              <button
                onClick={() => handleRollKnightAbilityDice(false)}
                className="mt-5 w-full py-3.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-400 hover:to-amber-400 text-stone-950 font-black text-base shadow-lg flex items-center justify-center gap-2 transition active:scale-95"
              >
                <Dices className="w-5 h-5" />
                判定ダイスを振る！
              </button>
            </div>
          </div>
        )}

        {/* Robber Steal Target Picker Overlay */}
        {isMyTurn && roomData.phase === 'robber_steal' && (
          <div className="absolute top-3 z-30 bg-[#082542]/95 border-2 border-amber-400 rounded-2xl p-4 text-white shadow-2xl max-w-sm w-full mx-4">
            <div className="font-black text-amber-300 text-sm mb-2">
              🥷 資源を奪う相手を選択してください：
            </div>
            <div className="flex flex-wrap gap-2">
              {roomData.stealCandidates.map((candIdx) => {
                const cand = roomData.players[candIdx];
                return (
                  <button
                    key={candIdx}
                    onClick={() => handleStealFromPlayer(candIdx)}
                    className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 font-bold text-xs flex items-center gap-2 shadow"
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-white"
                      style={{ backgroundColor: PLAYER_COLORS[cand.colorIdx].hex }}
                    />
                    {cand.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Tap Placement Confirmation Popover */}
        {previewTarget && (
          <div className="absolute bottom-4 z-30 bg-white text-stone-900 border-2 border-[#1976D2] rounded-2xl px-4 py-2.5 shadow-2xl flex items-center gap-3 animate-bounce">
            <div className="w-10 h-10 rounded-xl bg-sky-100 border border-sky-300 flex items-center justify-center text-2xl">
              {previewTarget.labelIcon}
            </div>
            <div>
              <div className="text-xs font-black text-stone-800">{previewTarget.label}</div>
              <div className="text-[10px] text-stone-500">ここに建設してよろしいですか？</div>
            </div>
            <div className="flex items-center gap-1.5 ml-2">
              <button
                onClick={() => setPreviewTarget(null)}
                className="px-2.5 py-1.5 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-700 font-bold text-xs"
              >
                取消
              </button>
              <button
                onClick={async () => {
                  const target = previewTarget;
                  setPreviewTarget(null);
                  if (target.type === 'vertex') {
                    await handleVertexClick(target.id, false);
                  } else if (target.type === 'edge') {
                    await handleEdgeClick(target.id, false);
                  } else if (target.type === 'hex') {
                    await handleHexClick(target.id, false);
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow"
              >
                確定
              </button>
            </div>
          </div>
        )}

        {isMyTurn && roomData.phase === 'robber_move' && !previewTarget && (
          <div className="absolute top-3 z-30 bg-rose-950/95 border-2 border-amber-400 rounded-2xl px-4 py-2.5 text-white shadow-2xl flex items-center gap-2.5 max-w-md mx-4">
            <span className="text-2xl">🥷</span>
            <div>
              <div className="text-xs font-black text-amber-300">
                盗賊の移動先を選択してください
              </div>
              <div className="text-[11px] text-rose-100">
                黄色く縁取られた土地タイルをタップして配置先を確認します
              </div>
            </div>
          </div>
        )}

        {roomData.phase === 'setup_settlement' && roomData.setupStep === 0 && !previewTarget && (
          <div className="absolute top-3 right-3 z-30">
            <button
              onClick={handleRerollBoard}
              className="px-3.5 py-2 rounded-xl bg-[#082542]/90 hover:bg-[#0d3b66] text-amber-300 border-2 border-amber-400/80 font-black text-xs sm:text-sm shadow-xl flex items-center gap-1.5 transition active:scale-95"
              title="最初の開拓地を置く前なら何度でも島の配置を作り直せます"
            >
              <span>🔄 盤面シャッフル</span>
            </button>
          </div>
        )}

        {selectedPort && (
          <div className="absolute top-3 z-30 bg-[#082542]/95 backdrop-blur-md border-2 border-amber-300 rounded-2xl px-4 py-3 text-white shadow-2xl max-w-sm w-full mx-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-white text-stone-900 border-2 border-amber-400 flex flex-col items-center justify-center shrink-0 shadow">
                <span className="text-xl leading-none">
                  {selectedPort.type === '3:1' ? '❓' : RESOURCE_LABELS[selectedPort.type].icon}
                </span>
                <span className="text-[11px] font-black text-stone-800 mt-0.5">
                  {selectedPort.type === '3:1' ? '3:1' : '2:1'}
                </span>
              </div>
              <div>
                <div className="font-black text-sm text-amber-300">
                  {selectedPort.type === '3:1'
                    ? '⛵ 一般港（3:1 貿易）'
                    : `⛵ ${RESOURCE_LABELS[selectedPort.type].name}専門港（2:1 貿易）`}
                </div>
                <div className="text-xs text-blue-100 mt-0.5 leading-snug">
                  {selectedPort.type === '3:1'
                    ? '同じ種類の資源をどれでも 3枚 出すと、好きな資源 1枚 と交換できます。'
                    : `${RESOURCE_LABELS[selectedPort.type].name}を 2枚 出すと、好きな資源 1枚 と交換できます。`}
                </div>
                <div className="mt-1">
                  {selectedPort.isOwnedByMe ? (
                    <span className="inline-block px-2 py-0.5 rounded bg-emerald-500/30 border border-emerald-400 text-emerald-200 text-[11px] font-bold">
                      ✅ あなたは現在この港を利用できます
                    </span>
                  ) : (
                    <span className="inline-block px-2 py-0.5 rounded bg-white/10 text-blue-200 text-[11px]">
                      桟橋がつながる頂点に開拓地を建てると利用可能
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button
              onClick={() => setSelectedPort(null)}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* SVG Catan Island */}
        <svg
          viewBox="-285 -275 570 550"
          className="w-full h-full max-w-[98vw] max-h-full sm:max-w-[720px] drop-shadow-[0_12px_24px_rgba(0,0,0,0.35)]"
        >
          <polygon points={getHexPoints(0, 0, 246)} fill="#64b5f6" opacity="0.45" />
          <polygon points={getHexPoints(0, 0, 232)} fill="#fff3e0" stroke="#ffe0b2" strokeWidth="4" />

          {roomData.board.ports.map((port) => {
            const isPortSelected = selectedPort?.id === port.id;
            const isOwnedByMe = roomData.board.vertices.some(
              (v) =>
                v.owner === myPlayerIdx &&
                ((Math.abs(v.x - port.vx1) < 1 && Math.abs(v.y - port.vy1) < 1) ||
                  (Math.abs(v.x - port.vx2) < 1 && Math.abs(v.y - port.vy2) < 1))
            );
            return (
              <g
                key={port.id}
                onClick={() => setSelectedPort({ ...port, isOwnedByMe })}
                className="cursor-pointer hover:opacity-90"
              >
                <line x1={port.vx1} y1={port.vy1} x2={port.x} y2={port.y} stroke="#8d6e63" strokeWidth="4" />
                <line x1={port.vx2} y1={port.vy2} x2={port.x} y2={port.y} stroke="#8d6e63" strokeWidth="4" />
                <g transform={`translate(${port.x - 17}, ${port.y - 18})`}>
                  <rect
                    x="0"
                    y="0"
                    width="34"
                    height="36"
                    rx="6"
                    fill={port.type === '3:1' ? '#1565c0' : '#ffffff'}
                    stroke={isPortSelected ? '#ffeb3b' : '#5d4037'}
                    strokeWidth={isPortSelected ? '3.5' : '2'}
                  />
                  <text
                    x="17"
                    y="15"
                    textAnchor="middle"
                    fontSize="13"
                    fontWeight="bold"
                    fill={port.type === '3:1' ? '#ffffff' : '#1b1b1b'}
                  >
                    {port.type === '3:1' ? '❓' : RESOURCE_LABELS[port.type].icon}
                  </text>
                  <rect x="2" y="19" width="30" height="14" rx="3" fill="#fff8e1" />
                  <text
                    x="17"
                    y="29.5"
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="900"
                    fill="#3e2723"
                  >
                    {port.type === '3:1' ? '3:1' : '2:1'}
                  </text>
                </g>
              </g>
            );
          })}

          {roomData.board.hexes.map((hex) => {
            const tInfo = TERRAINS[hex.terrain];
            const isRobber = roomData.board.robberHexId === hex.id;
            const canMoveRobberHere = isMyTurn && roomData.phase === 'robber_move' && !isRobber;
            const starInfo = hex.number ? NUMBER_STARS[hex.number] : null;
            const isSelectedRobberTarget = previewTarget?.type === 'hex' && previewTarget.id === hex.id;

            const adjOpponents = Array.from(
              new Set(
                roomData.board.vertices
                  .filter((v) => v.owner !== null && v.owner !== myPlayerIdx && v.hexIds.includes(hex.id))
                  .map((v) => roomData.players[v.owner]?.name)
              )
            );

            return (
              <g
                key={hex.id}
                onClick={() => {
                  if (!canMoveRobberHere) return;
                  const targetLabel =
                    adjOpponents.length > 0
                      ? `${tInfo.name}(${hex.number || '-'}) に盗賊を置く（対象: ${adjOpponents.join(', ')}）`
                      : `${tInfo.name}(${hex.number || '-'}) に盗賊を置く（隣接相手なし）`;
                  setPreviewTarget({
                    type: 'hex',
                    id: hex.id,
                    x: hex.cx,
                    y: hex.cy,
                    label: targetLabel,
                    labelIcon: '🥷',
                  });
                }}
                className={canMoveRobberHere ? 'cursor-pointer hover:opacity-90' : ''}
              >
                <polygon
                  points={getHexPoints(hex.cx, hex.cy, 54)}
                  fill={tInfo.color}
                  stroke={isSelectedRobberTarget ? '#ff5252' : canMoveRobberHere ? '#ffeb3b' : '#fff8e1'}
                  strokeWidth={isSelectedRobberTarget ? '5.5' : canMoveRobberHere ? '4.5' : '2.5'}
                />

                <text x={hex.cx} y={hex.cy - 16} textAnchor="middle" fontSize="19">
                  {tInfo.icon}
                </text>

                {hex.number && starInfo && (
                  <g>
                    <circle
                      cx={hex.cx}
                      cy={hex.cy + 12}
                      r="17.5"
                      fill="#fffdf7"
                      stroke="#8d6e63"
                      strokeWidth="1.5"
                    />
                    <text
                      x={hex.cx}
                      y={hex.cy + 12}
                      textAnchor="middle"
                      fontSize="14.5"
                      fontWeight="900"
                      fill={starInfo.hot ? '#d32f2f' : '#212121'}
                    >
                      {hex.number}
                    </text>
                    <text
                      x={hex.cx}
                      y={hex.cy + 23.5}
                      textAnchor="middle"
                      fontSize={starInfo.count === 5 ? '7.2' : '8'}
                      fontWeight="900"
                      letterSpacing="-0.5"
                      fill={starInfo.hot ? '#d32f2f' : '#f57c00'}
                    >
                      {starInfo.stars}
                    </text>
                  </g>
                )}

                {isRobber && (
                  <g>
                    <circle cx={hex.cx + 19} cy={hex.cy - 8} r="13" fill="#212121" stroke="#ffeb3b" strokeWidth="2" />
                    <text x={hex.cx + 19} y={hex.cy - 3} textAnchor="middle" fontSize="14">
                      🥷
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {roomData.board.edges.map((edge) => {
            const isOwned = edge.owner !== null;
            const isValidSetupRoad =
              isMyTurn &&
              roomData.phase === 'setup_road' &&
              !isOwned &&
              roomData.board.vertices.find((v) => v.id === roomData.setupLastVertexId)?.edgeIds.includes(edge.id);

            const isValidBuildRoad =
              isMyTurn &&
              !isOwned &&
              ((roomData.phase === 'main' && buildMode === 'road') || roomData.phase === 'free_roads') &&
              canBuildRoadAt(myPlayerIdx, edge, roomData.board);

            const clickable = isValidSetupRoad || isValidBuildRoad;
            const isSelectedPreview = previewTarget?.type === 'edge' && previewTarget.id === edge.id;
            const myColorHex = myPlayer ? PLAYER_COLORS[myPlayer.colorIdx].hex : '#ffeb3b';
            const mx = (edge.x1 + edge.x2) / 2;
            const my = (edge.y1 + edge.y2) / 2;

            return (
              <g
                key={edge.id}
                onClick={() => {
                  if (!clickable) return;
                  setPreviewTarget({
                    type: 'edge',
                    id: edge.id,
                    x: mx,
                    y: my,
                    label: '街道を建設',
                    labelIcon: '🛣️',
                  });
                }}
                className={clickable ? 'cursor-pointer' : ''}
              >
                {clickable && !isSelectedPreview && (
                  <>
                    <line
                      x1={edge.x1}
                      y1={edge.y1}
                      x2={edge.x2}
                      y2={edge.y2}
                      stroke="#ffeb3b"
                      strokeWidth="12"
                      strokeLinecap="round"
                      opacity="0.7"
                    />
                    <circle cx={mx} cy={my} r="7" fill="#fff9c4" stroke="#f57f17" strokeWidth="1.5" />
                  </>
                )}
                {isSelectedPreview && (
                  <>
                    <line
                      x1={edge.x1}
                      y1={edge.y1}
                      x2={edge.x2}
                      y2={edge.y2}
                      stroke="#000000"
                      strokeWidth="15"
                      strokeLinecap="round"
                    />
                    <line
                      x1={edge.x1}
                      y1={edge.y1}
                      x2={edge.x2}
                      y2={edge.y2}
                      stroke={myColorHex}
                      strokeWidth="8"
                      strokeLinecap="round"
                    />
                    <circle cx={mx} cy={my} r="8" fill="#000000" stroke="#ffffff" strokeWidth="2" />
                  </>
                )}
                {isOwned && (
                  <>
                    <line
                      x1={edge.x1}
                      y1={edge.y1}
                      x2={edge.x2}
                      y2={edge.y2}
                      stroke="#1b1b1b"
                      strokeWidth="9.5"
                      strokeLinecap="round"
                    />
                    <line
                      x1={edge.x1}
                      y1={edge.y1}
                      x2={edge.x2}
                      y2={edge.y2}
                      stroke={PLAYER_COLORS[roomData.players[edge.owner].colorIdx].hex}
                      strokeWidth="6.5"
                      strokeLinecap="round"
                    />
                  </>
                )}
              </g>
            );
          })}

          {roomData.board.vertices.map((v) => {
            const isOwned = v.owner !== null;
            let clickable = false;
            let actionLabel = '';
            let actionIcon = '🏠';
            let previewBuildingType = 'settlement';

            if (isMyTurn) {
              if (roomData.phase === 'setup_settlement' && !isOwned) {
                const tooClose = v.adjVertexIds.some(
                  (adjId) => roomData.board.vertices.find((av) => av.id === adjId)?.owner !== null
                );
                clickable = !tooClose;
                actionLabel = '初期開拓地を配置';
                actionIcon = '🏠';
                previewBuildingType = 'settlement';
              } else if (roomData.phase === 'main' && buildMode === 'settlement') {
                clickable = canBuildSettlementAt(myPlayerIdx, v, roomData.board);
                actionLabel = '開拓地を建設';
                actionIcon = '🏠';
                previewBuildingType = 'settlement';
              } else if (roomData.phase === 'main' && buildMode === 'city') {
                clickable = canBuildCityAt(myPlayerIdx, v, roomData.board);
                actionLabel = '都市にアップグレード';
                actionIcon = '🏰';
                previewBuildingType = 'city';
              }
            }

            const isSelectedPreview = previewTarget?.type === 'vertex' && previewTarget.id === v.id;
            const myColorHex = myPlayer ? PLAYER_COLORS[myPlayer.colorIdx].hex : '#ffeb3b';
            const fillHex = isOwned ? PLAYER_COLORS[roomData.players[v.owner].colorIdx].hex : '#ffeb3b';

            return (
              <g
                key={v.id}
                onClick={() => {
                  if (!clickable) return;
                  setPreviewTarget({
                    type: 'vertex',
                    id: v.id,
                    x: v.x,
                    y: v.y,
                    label: actionLabel,
                    labelIcon: actionIcon,
                  });
                }}
                className={clickable ? 'cursor-pointer' : ''}
              >
                {clickable && !isSelectedPreview && (
                  <circle
                    cx={v.x}
                    cy={v.y}
                    r="11.5"
                    fill="#fff9c4"
                    fillOpacity="0.55"
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                )}
                {isSelectedPreview && (
                  <g>
                    <circle
                      cx={v.x}
                      cy={v.y}
                      r="17"
                      fill="#000000"
                      fillOpacity="0.88"
                      stroke="#ffffff"
                      strokeWidth="2.5"
                    />
                    {previewBuildingType === 'city' ? (
                      <rect
                        x={v.x - 10}
                        y={v.y - 10}
                        width="20"
                        height="20"
                        rx="3"
                        fill="#000000"
                        stroke={myColorHex}
                        strokeWidth="3"
                      />
                    ) : (
                      <polygon
                        points={`${v.x},${v.y - 11} ${v.x + 10},${v.y - 2} ${v.x + 8},${v.y + 9} ${v.x - 8},${v.y + 9} ${v.x - 10},${v.y - 2}`}
                        fill="#000000"
                        stroke={myColorHex}
                        strokeWidth="3"
                      />
                    )}
                  </g>
                )}
                {isOwned && !isSelectedPreview && v.building === 'settlement' && (
                  <polygon
                    points={`${v.x},${v.y - 10} ${v.x + 9},${v.y - 2} ${v.x + 7},${v.y + 8} ${v.x - 7},${v.y + 8} ${v.x - 9},${v.y - 2}`}
                    fill={fillHex}
                    stroke="#111827"
                    strokeWidth="2"
                  />
                )}
                {isOwned && v.building === 'city' && (
                  <rect
                    x={v.x - 10}
                    y={v.y - 10}
                    width="20"
                    height="20"
                    rx="3"
                    fill={fillHex}
                    stroke="#ffeb3b"
                    strokeWidth="2.5"
                  />
                )}
              </g>
            );
          })}
        </svg>
      </main>

      {/* 4. BOTTOM DOCK */}
      <footer className="w-full max-w-5xl mx-auto px-2 sm:px-4 pb-2.5 pt-1 flex items-end justify-between gap-2 z-20 shrink-0">
        <div className="flex flex-col gap-1.5 shrink-0">
          <button
            onClick={() => setShowScoreModal(true)}
            className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-amber-400 hover:bg-amber-300 text-stone-950 border-2 border-white shadow-lg flex flex-col items-center justify-center transition"
            title="自分の勝利ポイント内訳"
          >
            <span className="text-[9px] font-black leading-none">VP</span>
            <span className="text-sm font-black leading-tight">{myScoreObj?.totalPrivateVP ?? 0}</span>
          </button>
          <button
            onClick={() => setShowLogDrawer(!showLogDrawer)}
            className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/95 hover:bg-white text-[#1565C0] border-2 border-[#64b5f6] shadow-lg flex items-center justify-center transition"
            title="ゲームログ"
          >
            <ScrollText className="w-5 h-5" />
          </button>
          {!isNormalMode && (
            <button
              onClick={() => setShowRoleModal(true)}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/95 hover:bg-white text-purple-700 border-2 border-[#64b5f6] shadow-lg flex items-center justify-center text-lg transition"
              title="秘密役職の確認"
            >
              {myRoleObj?.icon || '🔮'}
            </button>
          )}
        </div>

        {myPlayer && (
          <div className="flex-1 flex flex-col items-center min-w-0">
            <div className="mb-1 flex items-center gap-2 bg-[#082542]/85 px-3 py-0.5 rounded-full border border-white/25 text-[11px] sm:text-xs font-black shadow">
              <span className="text-amber-200">
                🏠 開拓地 残り <strong className="text-white">{Math.max(0, MAX_SETTLEMENTS_PER_PLAYER - myBuildingCounts.settlements)}</strong>/{MAX_SETTLEMENTS_PER_PLAYER}
              </span>
              <span className="text-white/30">|</span>
              <span className="text-sky-200">
                🏰 都市 残り <strong className="text-white">{Math.max(0, MAX_CITIES_PER_PLAYER - myBuildingCounts.cities)}</strong>/{MAX_CITIES_PER_PLAYER}
              </span>
            </div>

            {buildMode && (
              <div className="mb-1.5 px-3 py-1 rounded-full bg-amber-400 text-stone-950 font-black text-xs shadow flex items-center gap-2">
                <span>盤面の光っている場所をタップして建設</span>
                <button
                  onClick={() => {
                    setBuildMode(null);
                    setPreviewTarget(null);
                  }}
                  className="underline text-red-800"
                >
                  キャンセル
                </button>
              </div>
            )}

            <div className="flex items-center justify-center gap-1.5 sm:gap-2 bg-[#082542]/80 backdrop-blur-md px-3 py-2 rounded-2xl border border-white/25 shadow-xl max-w-full overflow-x-auto">
              {RESOURCES.map((r) => {
                const info = RESOURCE_LABELS[r];
                const count = myPlayer.resources[r];
                return (
                  <div
                    key={r}
                    className={`relative w-12 h-16 sm:w-14 sm:h-18 rounded-xl ${info.bg} ${info.text} border-2 ${info.border} flex flex-col items-center justify-between p-1 shadow shrink-0 ${
                      count === 0 ? 'opacity-45' : ''
                    }`}
                  >
                    <span className="self-end bg-stone-950/90 text-white text-xs sm:text-sm font-black px-2 py-0.2 rounded-full leading-tight shadow">
                      {count}
                    </span>
                    <span className="text-lg sm:text-xl leading-none">{info.icon}</span>
                    <span className="text-[10px] sm:text-xs font-extrabold leading-none">{info.name}</span>
                  </div>
                );
              })}

              <button
                onClick={() => setShowDevModal(true)}
                className="relative w-12 h-16 sm:w-14 sm:h-18 rounded-xl bg-gradient-to-b from-purple-600 to-indigo-800 text-white border-2 border-purple-300 flex flex-col items-center justify-between p-1 shadow shrink-0 hover:brightness-110 transition"
                title="所持している開発カード"
              >
                <span className="self-end bg-amber-400 text-stone-950 text-xs sm:text-sm font-black px-2 py-0.2 rounded-full leading-tight shadow">
                  {(myPlayer.devCards?.length || 0) + (myPlayer.newDevCards?.length || 0)}
                </span>
                <span className="text-lg sm:text-xl leading-none">📜</span>
                <span className="text-[10px] sm:text-xs font-extrabold leading-none">開発</span>
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            onClick={() => {
              const firstOpp = roomData.players.findIndex((_, i) => i !== myPlayerIdx);
              setTradeTab('bank');
              setBankGive('wood');
              setBankGet('brick');
              setTargetPlayerIdx(firstOpp >= 0 ? firstOpp : null);
              setOfferGive({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
              setOfferWant({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
              setShowTradeModal(true);
            }}
            disabled={!isMyTurn || roomData.phase !== 'main'}
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-[#4fc3f7]/40 hover:bg-[#4fc3f7]/60 disabled:opacity-40 border-2 border-[#b3e5fc] backdrop-blur-sm shadow-lg flex flex-col items-center justify-center text-white transition active:scale-95"
            title="貿易・プレイヤー間交渉"
          >
            <ArrowRightLeft className="w-5 h-5 sm:w-6 sm:h-6" />
            <span className="text-[9px] sm:text-[10px] font-extrabold mt-0.5">交易</span>
          </button>

          <button
            onClick={() => setShowBuildMenu(!showBuildMenu)}
            disabled={!isMyTurn || roomData.phase !== 'main'}
            className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl border-2 backdrop-blur-sm shadow-lg flex flex-col items-center justify-center text-white transition active:scale-95 ${
              showBuildMenu || buildMode
                ? 'bg-amber-500 border-amber-200 text-stone-950'
                : 'bg-[#4fc3f7]/40 hover:bg-[#4fc3f7]/60 disabled:opacity-40 border-[#b3e5fc]'
            }`}
            title="建設・開発購入"
          >
            <Hammer className="w-5 h-5 sm:w-6 sm:h-6" />
            <span className="text-[9px] sm:text-[10px] font-extrabold mt-0.5">建設</span>
          </button>

          {isMyTurn && roomData.phase === 'roll' ? (
            <div className="flex items-center gap-1.5">
              {!isNormalMode && myPlayer?.role === 'alchemist' && (myPlayer.alchemistUsesLeft || 0) > 0 && (
                <button
                  onClick={() => setShowAlchemistModal(true)}
                  className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-gradient-to-b from-indigo-500 to-purple-700 hover:from-indigo-400 hover:to-purple-600 border-2 border-indigo-200 shadow-lg flex flex-col items-center justify-center text-white transition active:scale-95"
                  title={`錬金術師：出目を宣言（残り${myPlayer.alchemistUsesLeft}回）`}
                >
                  <span className="text-lg leading-none">🏛️</span>
                  <span className="text-[9px] font-black mt-0.5">錬成({myPlayer.alchemistUsesLeft})</span>
                </button>
              )}
              <button
                onClick={() => handleRollDice(false)}
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-gradient-to-b from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 border-2 border-white shadow-lg flex flex-col items-center justify-center text-stone-950 animate-pulse transition active:scale-95"
                title="サイコロを振る"
              >
                <Dices className="w-6 h-6" />
                <span className="text-[9px] sm:text-[10px] font-black mt-0.5">振る</span>
              </button>
            </div>
          ) : (
            <button
              onClick={() => handleEndTurn(false)}
              disabled={!isMyTurn || roomData.phase !== 'main'}
              className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl border-2 backdrop-blur-sm shadow-lg flex flex-col items-center justify-center transition active:scale-95 ${
                isMyTurn && roomData.phase === 'main'
                  ? 'bg-emerald-500/80 hover:bg-emerald-400 border-emerald-200 text-white'
                  : 'bg-[#4fc3f7]/30 opacity-40 border-[#b3e5fc] text-white'
              }`}
              title="ターン終了"
            >
              <Hourglass className="w-5 h-5 sm:w-6 sm:h-6" />
              <span className="text-[9px] sm:text-[10px] font-extrabold mt-0.5">終了</span>
            </button>
          )}
        </div>
      </footer>

      {/* FLOATING BUILD POPOVER */}
      {showBuildMenu && isMyTurn && roomData.phase === 'main' && (
        <div className="fixed bottom-20 left-3 right-3 sm:left-auto sm:right-4 z-40 bg-[#082542]/95 backdrop-blur-md border-2 border-[#64b5f6] rounded-2xl p-4 sm:p-5 shadow-2xl sm:w-96 text-white">
          <div className="flex items-center justify-between border-b border-blue-400/30 pb-2.5 mb-3">
            <span className="text-sm sm:text-base font-black text-amber-300">🔨 建設・開発カード購入</span>
            <button onClick={() => setShowBuildMenu(false)} className="p-1 text-blue-200 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="space-y-2.5 text-sm">
            <button
              onClick={() => {
                setBuildMode('road');
                setShowBuildMenu(false);
              }}
              disabled={myPlayer.resources.wood < 1 || myPlayer.resources.brick < 1}
              className="w-full p-3.5 rounded-xl bg-[#0d3b66] hover:bg-[#1565c0] disabled:opacity-40 flex items-center justify-between border border-blue-400/30 transition"
            >
              <div className="text-left">
                <div className="font-black text-base">🛣️ 街道</div>
                <div className="text-[11px] text-blue-200">開拓地を広げる・街道王を狙う</div>
              </div>
              <span className="text-xs sm:text-sm font-bold bg-black/30 px-2.5 py-1 rounded-lg">🌲1 🧱1</span>
            </button>

            <button
              onClick={() => {
                setBuildMode('settlement');
                setShowBuildMenu(false);
              }}
              disabled={!canAffordOrStockSettlement}
              className="w-full p-3.5 rounded-xl bg-[#0d3b66] hover:bg-[#1565c0] disabled:opacity-40 flex items-center justify-between border border-blue-400/30 transition"
            >
              <div className="text-left">
                <div className="font-black text-base">
                  🏠 開拓地（+1点・残{Math.max(0, MAX_SETTLEMENTS_PER_PLAYER - myBuildingCounts.settlements)}個）
                </div>
                <div className="text-[11px] text-blue-200">
                  {myBuildingCounts.settlements >= MAX_SETTLEMENTS_PER_PLAYER
                    ? '開拓地の上限（5個）に達しています'
                    : '新たな土地から資源を産出（最大5個まで）'}
                </div>
              </div>
              <span className="text-xs sm:text-sm font-bold bg-black/30 px-2.5 py-1 rounded-lg">🌲1 🧱1 🐑1 🌾1</span>
            </button>

            <button
              onClick={() => {
                setBuildMode('city');
                setShowBuildMenu(false);
              }}
              disabled={!canAffordOrStockCity}
              className="w-full p-3.5 rounded-xl bg-[#0d3b66] hover:bg-[#1565c0] disabled:opacity-40 flex items-center justify-between border border-blue-400/30 transition"
            >
              <div className="text-left">
                <div className="font-black text-base">
                  🏰 都市化（+2点・残{Math.max(0, MAX_CITIES_PER_PLAYER - myBuildingCounts.cities)}個）
                </div>
                <div className="text-[11px] text-blue-200">
                  {myBuildingCounts.cities >= MAX_CITIES_PER_PLAYER
                    ? '都市の上限（4個）に達しています'
                    : !isNormalMode && myPlayer.role === 'saboteur'
                    ? '※破壊工作員デメリット：鉱石4個必要（最大4個まで）'
                    : '開拓地を強化・資源産出が2倍（最大4個まで）'}
                </div>
              </div>
              <span className="text-xs sm:text-sm font-bold bg-black/30 px-2.5 py-1 rounded-lg">
                🌾2 ⛰️{myCityOreCost}
              </span>
            </button>

            <button
              onClick={() => {
                handleBuyDevCard();
                setShowBuildMenu(false);
              }}
              disabled={
                myPlayer.resources.sheep < 1 ||
                myPlayer.resources.wheat < 1 ||
                myPlayer.resources.ore < 1 ||
                roomData.devDeck.length === 0
              }
              className="w-full p-3.5 rounded-xl bg-purple-900/85 hover:bg-purple-800 disabled:opacity-40 flex items-center justify-between border border-purple-400/40 transition"
            >
              <div className="text-left">
                <div className="font-black text-base">📜 開発カード購入</div>
                <div className="text-[11px] text-purple-200">山札から1枚引く（残り{roomData.devDeck.length}枚）</div>
              </div>
              <span className="text-xs sm:text-sm font-bold bg-black/30 px-2.5 py-1 rounded-lg">🐑1 🌾1 ⛰️1</span>
            </button>
          </div>
        </div>
      )}

      {/* GAME LOG DRAWER */}
      {showLogDrawer && (
        <div className="fixed bottom-20 left-3 right-3 sm:right-auto z-40 bg-[#082542]/95 backdrop-blur-md border-2 border-[#64b5f6] rounded-2xl p-4 sm:p-5 shadow-2xl sm:w-[440px] max-h-[62vh] flex flex-col text-white">
          <div className="flex items-center justify-between border-b border-blue-400/30 pb-2.5 mb-3">
            <span className="text-sm sm:text-base font-black text-amber-300 flex items-center gap-1.5">
              <ScrollText className="w-4 h-4 sm:w-5 sm:h-5" /> ゲームログ
            </span>
            <button onClick={() => setShowLogDrawer(false)} className="p-1 text-blue-200 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="overflow-y-auto space-y-2 text-xs sm:text-sm flex-1 pr-1 leading-relaxed">
            {[...roomData.logs].reverse().map((entry, i) => (
              <div
                key={i}
                className={`p-2.5 rounded-xl ${
                  entry.includes('役職能力') || entry.includes('騎士能力') || entry.includes('錬金術師') || entry.includes('破壊工作員')
                    ? 'bg-amber-500/25 border border-amber-400/50 text-amber-200 font-bold'
                    : 'bg-[#0d3b66]/85 text-blue-100'
                }`}
              >
                {entry}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODALS */}
      {showScoreModal && myPlayer && myScoreObj && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-sm w-full bg-stone-900 text-stone-100 border-2 border-amber-400 rounded-2xl p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-700 pb-3 mb-3">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" />
                <h3 className="font-black text-base text-amber-300">あなたの勝利ポイント内訳</h3>
              </div>
              <button onClick={() => setShowScoreModal(false)} className="text-stone-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-stone-800">
                <span>🏠 開拓地（{myScoreObj.settlements}軒 × 1点）</span>
                <span className="font-black text-white">{myScoreObj.settlements * 1} 点</span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-stone-800">
                <span>🏰 都市（{myScoreObj.cities}軒 × 2点）</span>
                <span className="font-black text-white">{myScoreObj.cities * 2} 点</span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-stone-800">
                <span>🛣️ 街道王（最長交易路）</span>
                <span className={`font-black ${myScoreObj.lrBonus > 0 ? 'text-emerald-400' : 'text-stone-500'}`}>
                  {myScoreObj.lrBonus > 0 ? '+2 点' : '0 点'}
                </span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-stone-800">
                <span>⚔️ 騎士王（最大騎士力）</span>
                <span className={`font-black ${myScoreObj.laBonus > 0 ? 'text-emerald-400' : 'text-stone-500'}`}>
                  {myScoreObj.laBonus > 0 ? '+2 点' : '0 点'}
                </span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-stone-800">
                <div>
                  <span>🏛️ 勝利点カード（所持: {myScoreObj.rawVpCards}枚・他者非公開）</span>
                  {!isNormalMode && myPlayer.role === 'fortuneteller' && myScoreObj.rawVpCards > 0 && (
                    <span className="block text-[10px] text-rose-400 font-bold">
                      ※占い師のデメリットにより無効化中（代わりに資源獲得済み）
                    </span>
                  )}
                </div>
                <span className={`font-black ${myScoreObj.validVpCards > 0 ? 'text-purple-300' : 'text-stone-500'}`}>
                  +{myScoreObj.validVpCards} 点
                </span>
              </div>

              {myScoreObj.rolePenalty < 0 && (
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-rose-950/70 border border-rose-500/50 text-rose-300">
                  <span>
                    ⚠️ 役職ペナルティ（{myPlayer.role === 'knight' ? '他者が騎士王' : '他者が街道王'}）
                  </span>
                  <span className="font-black">{myScoreObj.rolePenalty} 点</span>
                </div>
              )}

              <div className="pt-2 mt-2 border-t border-stone-700 flex items-center justify-between px-2">
                <span className="font-bold text-stone-300">現在の合計勝利ポイント</span>
                <span className="text-2xl font-black text-amber-400">
                  {myScoreObj.totalPrivateVP} <span className="text-xs text-stone-400">/ 10 点</span>
                </span>
              </div>
            </div>

            <button
              onClick={() => setShowScoreModal(false)}
              className="mt-4 w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-sm"
            >
              閉じる
            </button>
          </div>
        </div>
      )}

      {showRoleModal && myRoleObj && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-stone-900 text-stone-100 border-2 border-amber-400 rounded-2xl p-6 shadow-2xl">
            <div className="text-center">
              <div className="text-5xl mb-2">{myRoleObj.icon}</div>
              <span className="text-xs font-bold uppercase tracking-widest text-amber-400">
                あなたの秘密役職（他プレイヤーには非公開）
              </span>
              <h2 className="text-2xl font-black text-white mt-1">{myRoleObj.name}</h2>
            </div>

            <div className="mt-4 space-y-3 text-sm">
              <div className="p-3 rounded-xl bg-emerald-950/70 border border-emerald-500/50">
                <div className="font-bold text-emerald-400 mb-1">✨ 固有メリット</div>
                <p className="text-stone-200 leading-relaxed">{myRoleObj.merit}</p>
              </div>
              <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-500/50">
                <div className="font-bold text-rose-400 mb-1">⚠️ 固有デメリット</div>
                <p className="text-stone-200 leading-relaxed">{myRoleObj.demerit}</p>
              </div>
            </div>

            <button
              onClick={() => setShowRoleModal(false)}
              className="mt-6 w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black"
            >
              確認してゲームに戻る
            </button>
          </div>
        </div>
      )}

      {showRulesHelp && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-lg w-full bg-stone-900 text-stone-100 border border-stone-600 rounded-2xl p-5 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-stone-700 pb-3 mb-3">
              <h3 className="font-black text-lg text-amber-400">全6役職ルール一覧（毎試合4つ選出）</h3>
              <button onClick={() => setShowRulesHelp(false)} className="p-1 text-stone-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              {Object.values(ROLES).map((r) => (
                <div key={r.id} className="p-3 rounded-xl bg-stone-800 border border-stone-700">
                  <div className="font-bold text-sm text-amber-300">
                    {r.icon} {r.name}
                  </div>
                  <div className="text-emerald-300 mt-1">＋ {r.merit}</div>
                  <div className="text-rose-300 mt-1">ー {r.demerit}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {roomData.phase === 'discard' && roomData.pendingDiscards?.includes(myPlayerIdx) && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-stone-900 text-stone-100 border-2 border-rose-500 rounded-2xl p-6 shadow-2xl">
            <h3 className="text-lg font-black text-rose-400">💥 盗賊襲来（バースト）</h3>
            <p className="text-xs text-stone-300 mt-1">
              バースト上限を超えているため、半分（切り捨て）の{' '}
              <strong className="text-amber-300">
                {Math.floor(Object.values(myPlayer.resources).reduce((a, b) => a + b, 0) / 2)} 枚
              </strong>{' '}
              を選んで捨ててください。
            </p>

            <div className="mt-4 space-y-2">
              {RESOURCES.map((r) => (
                <div key={r} className="flex items-center justify-between bg-stone-800 p-2 rounded-lg">
                  <span className="text-sm font-bold">
                    {RESOURCE_LABELS[r].icon} {RESOURCE_LABELS[r].name}（所持: {myPlayer.resources[r]}）
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setDiscardSelection((s) => ({ ...s, [r]: Math.max(0, s[r] - 1) }))}
                      className="w-7 h-7 rounded bg-stone-700 font-bold"
                    >
                      -
                    </button>
                    <span className="w-6 text-center font-black text-amber-400">{discardSelection[r]}</span>
                    <button
                      onClick={() =>
                        setDiscardSelection((s) => ({
                          ...s,
                          [r]: Math.min(myPlayer.resources[r], s[r] + 1),
                        }))
                      }
                      className="w-7 h-7 rounded bg-stone-700 font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={handleConfirmDiscard}
              disabled={
                Object.values(discardSelection).reduce((a, b) => a + b, 0) !==
                Math.floor(Object.values(myPlayer.resources).reduce((a, b) => a + b, 0) / 2)
              }
              className="mt-5 w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:bg-stone-700 disabled:text-stone-500 font-black text-white"
            >
              選択した資源を捨てる
            </button>
          </div>
        </div>
      )}

      {showTradeModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="max-w-xl w-full bg-stone-900 text-stone-100 border-2 border-sky-500 rounded-2xl p-5 sm:p-6 shadow-2xl my-auto">
            <div className="flex items-center justify-between border-b border-stone-700 pb-3.5 mb-4">
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setTradeTab('bank');
                    setBankGive('wood');
                    setBankGet('brick');
                  }}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition ${
                    tradeTab === 'bank' ? 'bg-sky-600 text-white shadow' : 'bg-stone-800 text-stone-400 hover:text-stone-200'
                  }`}
                >
                  🚢 銀行・港貿易
                </button>
                <button
                  onClick={() => {
                    setTradeTab('player');
                    const firstOpp = roomData.players.findIndex((_, i) => i !== myPlayerIdx);
                    setTargetPlayerIdx(firstOpp >= 0 ? firstOpp : null);
                    setOfferGive({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
                    setOfferWant({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
                  }}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-black transition ${
                    tradeTab === 'player' ? 'bg-sky-600 text-white shadow' : 'bg-stone-800 text-stone-400 hover:text-stone-200'
                  }`}
                >
                  🤝 プレイヤー間交渉
                </button>
              </div>
              <button
                onClick={() => {
                  setBankGive('wood');
                  setBankGet('brick');
                  setOfferGive({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
                  setOfferWant({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
                  setShowTradeModal(false);
                }}
                className="p-1.5 text-stone-400 hover:text-white"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {tradeTab === 'bank' ? (
              <div className="space-y-5 text-sm">
                <div>
                  <label className="text-xs sm:text-sm font-bold text-stone-300 block mb-2">差し出す資源（あなたの港レート適用）</label>
                  <div className="grid grid-cols-5 gap-2">
                    {RESOURCES.map((r) => (
                      <button
                        key={r}
                        onClick={() => setBankGive(r)}
                        className={`p-3 rounded-xl border-2 text-center transition ${
                          bankGive === r ? 'bg-amber-500/30 border-amber-400 scale-[1.03]' : 'bg-stone-800 border-stone-700 hover:border-stone-500'
                        }`}
                      >
                        <div className="text-2xl">{RESOURCE_LABELS[r].icon}</div>
                        <div className="text-xs font-black mt-1">{tradeRates[r]}:1</div>
                        <div className="text-[11px] text-stone-400">持:{myPlayer.resources[r]}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs sm:text-sm font-bold text-stone-300 block mb-2">獲得する資源（1枚）</label>
                  <div className="grid grid-cols-5 gap-2">
                    {RESOURCES.map((r) => (
                      <button
                        key={r}
                        onClick={() => setBankGet(r)}
                        className={`p-3 rounded-xl border-2 text-center transition ${
                          bankGet === r ? 'bg-emerald-500/30 border-emerald-400 scale-[1.03]' : 'bg-stone-800 border-stone-700 hover:border-stone-500'
                        }`}
                      >
                        <div className="text-2xl">{RESOURCE_LABELS[r].icon}</div>
                        <div className="text-xs font-bold mt-1">{RESOURCE_LABELS[r].name}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={handleBankTrade}
                  disabled={bankGive === bankGet || myPlayer.resources[bankGive] < tradeRates[bankGive]}
                  className="w-full py-3.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:bg-stone-700 disabled:text-stone-500 font-black text-base shadow-lg"
                >
                  {RESOURCE_LABELS[bankGive].name} {tradeRates[bankGive]}枚 → {RESOURCE_LABELS[bankGet].name} 1枚 と交換
                </button>
              </div>
            ) : (
              <div className="space-y-4 text-xs sm:text-sm">
                <div>
                  <label className="text-stone-300 font-bold block mb-2">交渉相手（Discordで合意した相手を選択）</label>
                  <div className="flex gap-2">
                    {roomData.players.map((p, idx) => {
                      if (idx === myPlayerIdx) return null;
                      return (
                        <button
                          key={p.uid}
                          onClick={() => {
                            setTargetPlayerIdx(idx);
                            setOfferGive({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
                            setOfferWant({ wood: 0, brick: 0, sheep: 0, wheat: 0, ore: 0 });
                          }}
                          className={`flex-1 py-2.5 px-3 rounded-xl border-2 font-black truncate transition ${
                            targetPlayerIdx === idx
                              ? 'bg-amber-500/30 border-amber-400 text-amber-200'
                              : 'bg-stone-800 border-stone-700 hover:border-stone-500'
                          }`}
                        >
                          {p.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="bg-stone-800 p-3.5 rounded-2xl border border-stone-700">
                    <div className="font-black text-rose-300 text-sm mb-2.5">📤 あなたが渡す資源</div>
                    <div className="space-y-2">
                      {RESOURCES.map((r) => (
                        <div key={r} className="flex items-center justify-between py-1">
                          <span className="font-bold">
                            {RESOURCE_LABELS[r].icon} {RESOURCE_LABELS[r].name}
                            <span className="text-stone-400 text-xs ml-1">({myPlayer.resources[r]})</span>
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => setOfferGive((o) => ({ ...o, [r]: Math.max(0, o[r] - 1) }))}
                              className="w-7 h-7 bg-stone-700 hover:bg-stone-600 rounded-lg font-black text-base"
                            >
                              -
                            </button>
                            <span className="w-5 text-center font-black text-base text-rose-300">{offerGive[r]}</span>
                            <button
                              onClick={() =>
                                setOfferGive((o) => ({ ...o, [r]: Math.min(myPlayer.resources[r], o[r] + 1) }))
                              }
                              className="w-7 h-7 bg-stone-700 hover:bg-stone-600 rounded-lg font-black text-base"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-stone-800 p-3.5 rounded-2xl border border-stone-700">
                    <div className="font-black text-emerald-300 text-sm mb-2.5">📥 相手からもらう資源</div>
                    <div className="space-y-2">
                      {RESOURCES.map((r) => (
                        <div key={r} className="flex items-center justify-between py-1">
                          <span className="font-bold">
                            {RESOURCE_LABELS[r].icon} {RESOURCE_LABELS[r].name}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => setOfferWant((o) => ({ ...o, [r]: Math.max(0, o[r] - 1) }))}
                              className="w-7 h-7 bg-stone-700 hover:bg-stone-600 rounded-lg font-black text-base"
                            >
                              -
                            </button>
                            <span className="w-5 text-center font-black text-base text-emerald-300">{offerWant[r]}</span>
                            <button
                              onClick={() => setOfferWant((o) => ({ ...o, [r]: o[r] + 1 }))}
                              className="w-7 h-7 bg-stone-700 hover:bg-stone-600 rounded-lg font-black text-base"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleSendPlayerTrade}
                  className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-black text-base shadow-lg"
                >
                  トレード提案を送る
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {roomData.tradeOffer && roomData.tradeOffer.toIdx === myPlayerIdx && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-stone-900 text-stone-100 border-2 border-emerald-400 rounded-2xl p-6 shadow-2xl">
            <h3 className="font-black text-lg text-emerald-400">
              🤝 {roomData.players[roomData.tradeOffer.fromIdx].name} からのトレード提案
            </h3>
            <div className="mt-4 space-y-3 text-sm bg-stone-800 p-4 rounded-xl border border-stone-700">
              <div>
                <span className="text-emerald-300 font-black block mb-1">📥 あなたがもらう資源：</span>
                <div className="font-bold text-base">
                  {RESOURCES.filter((r) => roomData.tradeOffer.give[r] > 0)
                    .map((r) => `${RESOURCE_LABELS[r].icon}${RESOURCE_LABELS[r].name}×${roomData.tradeOffer.give[r]}`)
                    .join(' / ')}
                </div>
              </div>
              <div className="border-t border-stone-700 pt-2.5">
                <span className="text-rose-300 font-black block mb-1">📤 あなたが渡す資源：</span>
                <div className="font-bold text-base">
                  {RESOURCES.filter((r) => roomData.tradeOffer.want[r] > 0)
                    .map((r) => `${RESOURCE_LABELS[r].icon}${RESOURCE_LABELS[r].name}×${roomData.tradeOffer.want[r]}`)
                    .join(' / ')}
                </div>
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                onClick={() => handleRespondTrade(false)}
                className="py-3 rounded-xl bg-stone-700 hover:bg-stone-600 font-bold text-base"
              >
                断る
              </button>
              <button
                onClick={() => handleRespondTrade(true)}
                className="py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-black text-base shadow-lg"
              >
                交換成立（OK）
              </button>
            </div>
          </div>
        </div>
      )}

      {showDevModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-stone-900 text-stone-100 border border-purple-500 rounded-2xl p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-700 pb-3 mb-3">
              <h3 className="font-black text-base text-purple-300">📜 所持している開発カード</h3>
              <button onClick={() => setShowDevModal(false)} className="text-stone-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {roomData.playedDevThisTurn && (
              <div className="mb-3 p-2 rounded bg-amber-950 border border-amber-500 text-xs text-amber-300">
                ※このターンはすでに開発カードを1枚使用しています。
              </div>
            )}

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {(myPlayer.devCards || []).map((c, idx) => {
                const info = DEV_CARDS[c];
                const canUse = c !== 'vp' && !roomData.playedDevThisTurn;
                return (
                  <div key={idx} className="p-3 rounded-xl bg-stone-800 border border-stone-700 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-sm text-amber-300">
                        {info.icon} {info.name}
                      </div>
                      <div className="text-xs text-stone-400 mt-0.5">{info.desc}</div>
                    </div>
                    {c !== 'vp' && (
                      <button
                        onClick={() => handlePlayDevCard(c)}
                        disabled={!canUse}
                        className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:bg-stone-700 disabled:text-stone-500 font-bold text-xs shrink-0"
                      >
                        使用する
                      </button>
                    )}
                  </div>
                );
              })}

              {(myPlayer.newDevCards || []).map((c, idx) => {
                const info = DEV_CARDS[c];
                return (
                  <div key={`new_${idx}`} className="p-3 rounded-xl bg-stone-800/50 border border-stone-700 opacity-60">
                    <div className="font-bold text-sm text-stone-300">
                      {info.icon} {info.name}（このターン購入・次ターン使用可）
                    </div>
                  </div>
                );
              })}

              {(myPlayer.devCards?.length || 0) === 0 && (myPlayer.newDevCards?.length || 0) === 0 && (
                <div className="text-center text-stone-500 py-6 text-sm">開発カードを所持していません。</div>
              )}
            </div>
          </div>
        </div>
      )}

      {devActionType && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="max-w-sm w-full bg-stone-900 text-stone-100 border-2 border-purple-400 rounded-2xl p-5 shadow-2xl">
            {devActionType === 'year_of_plenty' ? (
              <>
                <h3 className="font-black text-base text-purple-300 mb-2">🌾 収穫：好きな資源を2枚選択</h3>
                <div className="space-y-3 text-xs">
                  <div>
                    <span className="text-stone-400 block mb-1">1枚目：</span>
                    <div className="grid grid-cols-5 gap-1">
                      {RESOURCES.map((r) => (
                        <button
                          key={r}
                          onClick={() => setYopSelection([r, yopSelection[1]])}
                          className={`p-2 rounded border ${
                            yopSelection[0] === r ? 'bg-amber-500/30 border-amber-400' : 'bg-stone-800 border-stone-700'
                          }`}
                        >
                          {RESOURCE_LABELS[r].icon}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <span className="text-stone-400 block mb-1">2枚目：</span>
                    <div className="grid grid-cols-5 gap-1">
                      {RESOURCES.map((r) => (
                        <button
                          key={r}
                          onClick={() => setYopSelection([yopSelection[0], r])}
                          className={`p-2 rounded border ${
                            yopSelection[1] === r ? 'bg-amber-500/30 border-amber-400' : 'bg-stone-800 border-stone-700'
                          }`}
                        >
                          {RESOURCE_LABELS[r].icon}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={handleConfirmYearOfPlenty}
                    className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 font-black text-sm"
                  >
                    獲得する
                  </button>
                </div>
              </>
            ) : (
              <>
                <h3 className="font-black text-base text-purple-300 mb-2">💰 独占：奪う資源を1種類選択</h3>
                <div className="grid grid-cols-5 gap-1.5 mb-4">
                  {RESOURCES.map((r) => (
                    <button
                      key={r}
                      onClick={() => setMonoSelection(r)}
                      className={`p-2 rounded border text-center ${
                        monoSelection === r ? 'bg-amber-500/30 border-amber-400' : 'bg-stone-800 border-stone-700'
                      }`}
                    >
                      <div>{RESOURCE_LABELS[r].icon}</div>
                      <div className="text-[10px]">{RESOURCE_LABELS[r].name}</div>
                    </button>
                  ))}
                </div>
                <button
                  onClick={handleConfirmMonopoly}
                  className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 font-black text-sm"
                >
                  独占を宣言する
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* POST-GAME RESULT & ANALYTICS SCREEN */}
      {roomData.status === 'finished' && roomData.winnerIdx !== null && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="max-w-2xl w-full bg-stone-900 text-stone-100 border-2 border-amber-400 rounded-3xl p-5 sm:p-6 shadow-2xl my-auto">
            <div className="text-center mb-4">
              <Trophy className="w-12 h-12 text-amber-400 mx-auto mb-1" />
              <h2 className="text-2xl sm:text-3xl font-black text-amber-400">
                優勝：{roomData.players[roomData.winnerIdx].name}！
              </h2>
              <p className="text-xs text-stone-400 mt-1">
                {isNormalMode
                  ? '最終スコア・建設データ・出目統計レポート'
                  : '全員の秘密役職・最終スコア・出目統計レポート'}
              </p>
            </div>

            <div className="space-y-2 mb-5">
              {roomData.players
                .map((p, idx) => ({ p, idx, sc: scores[idx] }))
                .sort((a, b) => (b.sc?.totalPrivateVP || 0) - (a.sc?.totalPrivateVP || 0))
                .map(({ p, idx, sc }, rankIdx) => {
                  const rObj = !isNormalMode && p.role ? ROLES[p.role] : null;
                  const isWinner = idx === roomData.winnerIdx;
                  return (
                    <div
                      key={p.uid}
                      className={`p-3 rounded-xl border ${
                        isWinner ? 'bg-amber-950/65 border-amber-400' : 'bg-stone-800 border-stone-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-xs font-black px-2 py-0.5 rounded bg-black/40 text-amber-300">
                            {rankIdx + 1}位
                          </span>
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0"
                            style={{ backgroundColor: PLAYER_COLORS[p.colorIdx].hex }}
                          />
                          <span className="font-extrabold text-sm truncate">{p.name}</span>
                          {rObj && (
                            <span className="px-2 py-0.5 rounded bg-stone-950 border border-amber-500/40 text-xs text-amber-300 font-bold shrink-0">
                              {rObj.icon} {rObj.name}
                            </span>
                          )}
                        </div>
                        <span className="text-lg font-black text-white shrink-0">{sc?.totalPrivateVP} 点</span>
                      </div>
                      <div className="mt-1.5 text-[11px] text-stone-300 flex flex-wrap gap-x-3 gap-y-1">
                        <span>🏠開拓地: {sc?.settlements}軒</span>
                        <span>🏰都市: {sc?.cities}軒</span>
                        <span>🛣️最長道: {p.longestRoad}本{sc?.lrBonus > 0 ? ' (街道王+2)' : ''}</span>
                        <span>⚔️騎士: {p.playedKnights}回{sc?.laBonus > 0 ? ' (騎士王+2)' : ''}</span>
                        {sc?.rawVpCards > 0 && (
                          <span className="text-purple-300">
                            🏛️勝利点カード: {sc.rawVpCards}枚
                            {!isNormalMode && p.role === 'fortuneteller' && '（占い師効果で0点）'}
                          </span>
                        )}
                        {sc?.rolePenalty < 0 && <span className="text-rose-400">役職ペナルティ: {sc.rolePenalty}点</span>}
                      </div>
                    </div>
                  );
                })}
            </div>

            <div className="p-4 rounded-2xl bg-stone-950/90 border border-stone-700 mb-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-1.5 text-xs sm:text-sm font-black text-sky-300">
                  <BarChart3 className="w-4 h-4" />
                  <span>サイコロ出目統計（総ロール数：{roomData.totalRolls || 0}回）</span>
                </div>
                <span className="text-[10px] text-stone-400">※赤字＝6・8 / 紫＝7（盗賊）</span>
              </div>

              {(() => {
                const stats = roomData.diceStats || createEmptyDiceStats();
                const maxFreq = Math.max(1, ...ALL_DICE_NUMBERS.map((n) => stats[n] || 0));
                return (
                  <div className="grid grid-cols-11 gap-1 sm:gap-1.5 items-end h-28 pt-4">
                    {ALL_DICE_NUMBERS.map((num) => {
                      const cnt = stats[num] || 0;
                      const heightPct = Math.round((cnt / maxFreq) * 100);
                      const isHot = num === 6 || num === 8;
                      const isSeven = num === 7;
                      return (
                        <div key={num} className="flex flex-col items-center h-full justify-end">
                          <span className="text-[10px] font-black text-stone-200 mb-1">{cnt}</span>
                          <div className="w-full bg-stone-800 rounded-t-md h-16 flex items-end overflow-hidden">
                            <div
                              style={{ height: `${heightPct}%` }}
                              className={`w-full rounded-t-md transition-all ${
                                isSeven
                                  ? 'bg-purple-500'
                                  : isHot
                                  ? 'bg-rose-500'
                                  : 'bg-sky-400'
                              }`}
                            />
                          </div>
                          <span
                            className={`mt-1 text-[11px] font-black ${
                              isSeven ? 'text-purple-300' : isHot ? 'text-rose-400' : 'text-stone-300'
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

            <div className="p-3 rounded-xl bg-sky-950/60 border border-sky-500/40 text-xs text-sky-200 flex items-center gap-2 mb-4">
              <Brain className="w-5 h-5 text-sky-300 shrink-0" />
              <div>
                <strong className="text-sky-300">CPU戦術AI学習完了（現在 Lv.{cpuBrain.gamesLearned + 1}）：</strong>
                この試合の勝者の建設バランス・騎士/街道比率を記憶し、次回のCPU思考に反映しました！
              </div>
            </div>

            <button
              onClick={() => setRoomId(null)}
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-base shadow-lg"
            >
              ロビーへ戻る
            </button>
          </div>
        </div>
      )}
    </div>
  );
}