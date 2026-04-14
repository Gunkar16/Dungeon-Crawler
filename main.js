"use strict";

// ══════════════════════════════════════════
//  CONFIG
// ══════════════════════════════════════════
const MAX_HP    = 20;
const MAX_ROOMS = 20;
const HEART_TOTAL = 10; // hearts shown = MAX_HP / 2

const ENEMIES = [
  { name:"Troll", emoji:"🧌", dice:3,  weight:40,
    loot:[{type:"copper",p:67},{type:"iron",p:33}] },
  { name:"Golem",  emoji:"🗿", dice:5,  weight:30,
    loot:[{type:"iron",p:67},{type:"copper",p:33}] },
  { name:"Witch",  emoji:"🧙", dice:7,  weight:20,
    loot:[{type:"iron",p:20},{type:"gold",p:60},{type:"diamond",p:20}] },
  { name:"Naga",   emoji:"🐍", dice:10, weight:10,
    loot:[{type:"gold",p:40},{type:"diamond",p:60}] },
];

const FOODS = [
  { name:"Banana", emoji:"🍌", dice:3,  weight:40 },
  { name:"Salmon", emoji:"🐟", dice:5,  weight:30 },
  { name:"Steak",  emoji:"🥩", dice:7,  weight:20 },
  { name:"Pie",    emoji:"🥧", dice:10, weight:10 },
];

const MINERALS = [
  { name:"Copper",  type:"copper", emoji:'<svg viewBox="0 0 36 36" class="min-icon"><circle cx="18" cy="18" r="16" fill="#c47b2b" stroke="#7a3e0a" stroke-width="2"></circle><circle cx="18" cy="18" r="11" fill="#e09050"></circle><text x="18" y="23" text-anchor="middle" font-size="10" font-weight="bold" fill="#5c2800" font-family="serif">Cu</text></svg>',  pts:1, weight:40 },
  { name:"Iron",    type:"iron", emoji:'<svg viewBox="0 0 36 36" class="min-icon"><rect x="3" y="3" width="30" height="30" rx="5" fill="#5a7080" stroke="#2e4050" stroke-width="2"></rect><rect x="8" y="8" width="20" height="20" rx="3" fill="#7090a0"></rect><text x="18" y="23" text-anchor="middle" font-size="10" font-weight="bold" fill="#1a3040" font-family="serif">Fe</text></svg>',   pts:2, weight:30 },
  { name:"Gold",    type:"gold", emoji:'<svg viewBox="0 0 36 36" class="min-icon"><polygon points="18,2 34,13 34,23 18,34 2,23 2,13" fill="#e8b820" stroke="#a07800" stroke-width="2"></polygon><polygon points="18,8 29,16 29,22 18,30 7,22 7,16" fill="#ffd700"></polygon><text x="18" y="23" text-anchor="middle" font-size="10" font-weight="bold" fill="#6b4e00" font-family="serif">Au</text></svg>',    pts:3, weight:20 },
  { name:"Diamond", type:"diamond", emoji:'<svg viewBox="0 0 36 36" class="min-icon"><polygon points="18,2 33,13 27,34 9,34 3,13" fill="#90d8f0" stroke="#30a8d0" stroke-width="1.5"></polygon><polygon points="18,2 33,13 18,9 3,13" fill="#c8f0ff"></polygon><polygon points="18,9 33,13 27,34 18,34" fill="#60c0e0"></polygon><polygon points="18,9 3,13 9,34 18,34" fill="#a8e4f8"></polygon></svg>',pts:5, weight:10 },
];

const TRAPS = [
  { name:"Poison",         emoji:"☠",  weight:25 },
  { name:"Mimic",          emoji:"👜", weight:25 },
  { name:"Falling Rocks",  emoji:"🪨", weight:25 },
  { name:"Trading Health", emoji:"🔄", weight:25 },
];

const ROOM_TYPES = [
  { type:"enemy",   weight:30 },
  { type:"food",    weight:30 },
  { type:"mineral", weight:25 },
  { type:"trap",    weight:15 },
];

// ══════════════════════════════════════════
//  STATE
// ══════════════════════════════════════════
const state = {
  turn: 0,
  room: [0, 0],
  gameOver: false,
  waitingForTrade: false,
  pendingTradePlayer: -1,
  players: [
    { hp:MAX_HP, copper:0, iron:0, gold:0, diamond:0, poisonRounds:0 },
    { hp:MAX_HP, copper:0, iron:0, gold:0, diamond:0, poisonRounds:0 },
  ],
};

// ══════════════════════════════════════════
//  UTILS
// ══════════════════════════════════════════
const $ = id => document.getElementById(id);

function weightedPick(arr) {
  const total = arr.reduce((s,i) => s+i.weight, 0);
  let r = Math.random() * total;
  for (const item of arr) { r -= item.weight; if (r <= 0) return item; }
  return arr[arr.length-1];
}

function clamp(v,mn,mx) { return Math.max(mn, Math.min(mx, v)); }

function calcScore(p) {
  return p.copper + p.iron*2 + p.gold*3 + p.diamond*5;
}

function rollDice(sides) {
  return Math.floor(Math.random() * sides) + 1;
}

// ══════════════════════════════════════════
//  DICE ANIMATION
// ══════════════════════════════════════════
function animateDice(sides, result, caption) {
  return new Promise(resolve => {
    const stage = $("dice-stage");
    const box   = $("dice-box");
    const face  = $("dice-face");
    const label = $("dice-label");

    stage.style.display = "flex";
    label.textContent = caption;
    box.classList.remove("rolling");

    // Flash random values
    let flashes = 0;
    const maxFlashes = 14;
    const interval = setInterval(() => {
      face.textContent = Math.floor(Math.random() * sides) + 1;
      flashes++;
      if (flashes >= maxFlashes) {
        clearInterval(interval);
        face.textContent = result;
        box.classList.add("rolling");
        setTimeout(() => {
          box.classList.remove("rolling");
          resolve();
        }, 1200);
      }
    }, 60);
  });
}

function hideDice() {
  $("dice-stage").style.display = "none";
}

// ══════════════════════════════════════════
//  DOM UPDATES
// ══════════════════════════════════════════
function updateHearts(pIdx) {
  const p = state.players[pIdx];
  const el = $(`hp-hearts-p${pIdx+1}`);
  el.innerHTML = "";
  const heartsTotal = HEART_TOTAL;
  const heartsAlive = Math.round((p.hp / MAX_HP) * heartsTotal);
  for (let i = 0; i < heartsTotal; i++) {
    const h = document.createElement("span");
    h.className = "heart" + (i < heartsAlive ? "" : " empty");
    h.textContent = i < heartsAlive ? "❤" : "🖤";
    el.appendChild(h);
  }
  $(`hp-text-p${pIdx+1}`).textContent = `${p.hp} HP`;
  const pct = (p.hp / MAX_HP * 100).toFixed(0);
  $(`hp-fill-p${pIdx+1}`).style.width = pct + "%";
}

function updateMinerals(pIdx) {
  const p = state.players[pIdx];
  const n = pIdx + 1;
  ["copper","iron","gold","diamond"].forEach(t => {
    $(`p${n}-${t}`).textContent = p[t];
  });
  $(`p${n}-score`).textContent = calcScore(p);
}

function popMineral(pIdx, type) {
  // Highlight the chip that just gained a mineral
  const n = pIdx + 1;
  const chip = $(`p${n}-${type}`)?.closest('.mineral-chip');
  if (chip) {
    chip.classList.remove("popped");
    void chip.offsetWidth; // reflow
    chip.classList.add("popped");
    setTimeout(() => chip.classList.remove("popped"), 400);
  }
}

function updateStats() {
  [0,1].forEach(i => {
    const p = state.players[i];
    updateHearts(i);
    updateMinerals(i);
    $(`p${i+1}-rooms-label`).textContent = `${state.room[i]} / ${MAX_ROOMS} Rooms`;

    const statusEl = $(`status-p${i+1}`);
    statusEl.textContent = p.poisonRounds > 0
      ? `☠ Poisoned — ${p.poisonRounds} round${p.poisonRounds>1?"s":""} remaining`
      : "";
  });

  const cur = state.turn;
  $("orb-pid").textContent = `P${cur+1}`;
  $("turn-orb").style.boxShadow = cur === 0
    ? "0 0 24px rgba(96,144,232,0.6)"
    : "0 0 24px rgba(232,112,112,0.6)";
}

function setMessage(icon, text) {
  $("msg-icon").textContent = icon;
  $("msg-text").textContent = text;
}

function log(msg, cls="") {
  const logEl = $("event-log");
  const div = document.createElement("div");
  div.className = "log-entry " + cls;
  div.textContent = msg;
  logEl.prepend(div);
}

function addRoomTile(pIdx, roomNum, type, icon, typeLine, detailLine) {
  const track = $(`path-p${pIdx+1}`);
  // Remove "empty" placeholder
  const empty = track.querySelector(".path-empty");
  if (empty) empty.remove();

  const tile = document.createElement("div");
  tile.className = `room-tile ${type}`;
  tile.innerHTML = `
    <span class="tile-num">${roomNum}</span>
    <div class="tile-body">
      <span class="tile-type">${icon} ${typeLine}</span>
      ${detailLine ? `<span class="tile-detail">${detailLine}</span>` : ""}
    </div>`;
  track.prepend(tile);
}

function setBtnLabel(text) {
  $("btn-label").textContent = text;
}

// ══════════════════════════════════════════
//  ROOM HANDLERS (all async for dice)
// ══════════════════════════════════════════
async function handleEnemy(pIdx) {
  const enemy = weightedPick(ENEMIES);
  const dmg   = rollDice(enemy.dice);
  const p     = state.players[pIdx];
  const pName = `Player ${pIdx+1}`;
  const cls   = pIdx===0 ? "log-p1" : "log-p2";

  setMessage(enemy.emoji, `${pName} faces a ${enemy.name}! Rolling for damage…`);
  await animateDice(enemy.dice, dmg, `${enemy.name} attacks! (d${enemy.dice})`);

  p.hp = clamp(p.hp - dmg, 0, MAX_HP);

  // Loot roll
  let lootName = "";
  let lootType = "";
  const lr = Math.random() * 100;
  let cum = 0;
  for (const l of enemy.loot) {
    cum += l.p;
    if (lr <= cum) { lootType = l.type; break; }
  }
  if (lootType) {
    p[lootType]++;
    lootName = lootType.charAt(0).toUpperCase() + lootType.slice(1);
    popMineral(pIdx, lootType);
  }

  const roomNum = state.room[pIdx];
  addRoomTile(pIdx, roomNum, "enemy", enemy.emoji, enemy.name, `-${dmg} HP${lootName ? ` • +${lootName}` : ""}`);
  log(`${pName}: Fought ${enemy.name} — took ${dmg} dmg${lootName ? `, gained ${lootName}` : ""}.`, cls);
  setMessage(enemy.emoji, `${pName} survived the ${enemy.name}! Took ${dmg} damage${lootName ? ` and found ${lootName}!` : "."}`);
  return true;
}

async function handleFood(pIdx) {
  const food  = weightedPick(FOODS);
  const heal  = rollDice(food.dice);
  const p     = state.players[pIdx];
  const pName = `Player ${pIdx+1}`;

  setMessage(food.emoji, `${pName} found ${food.name}! Rolling for healing…`);
  await animateDice(food.dice, heal, `${food.name} heals! (d${food.dice})`);

  const before = p.hp;
  p.hp = clamp(p.hp + heal, 0, MAX_HP);
  const actual = p.hp - before;

  const roomNum = state.room[pIdx];
  addRoomTile(pIdx, roomNum, "food", food.emoji, food.name, `+${actual} HP`);
  log(`${pName}: Ate ${food.name} — healed ${actual} HP.`, "log-heal");
  setMessage(food.emoji, `${pName} ate ${food.name} and recovered ${actual} HP! (Rolled ${heal})`);
  return true;
}

function handleMineral(pIdx) {
  const min   = weightedPick(MINERALS);
  const p     = state.players[pIdx];
  const pName = `Player ${pIdx+1}`;
  const cls   = pIdx===0 ? "log-p1" : "log-p2";

  p[min.type]++;
  popMineral(pIdx, min.type);
  hideDice();

  const roomNum = state.room[pIdx];
  addRoomTile(pIdx, roomNum, "mineral", min.emoji, min.name,`+${min.pts} pts`);
  log(`${pName}: Mined ${min.name}! (+${min.pts} pts)`, cls);
  setMessage(min.emoji, `${pName} discovered ${min.name}! +${min.pts} points.`);
  return true;
}

async function handleTrap(pIdx) {
  const trap  = weightedPick(TRAPS);
  const p     = state.players[pIdx];
  const other = state.players[1-pIdx];
  const pName = `Player ${pIdx+1}`;
  const oName = `Player ${2-pIdx}`;
  const roomNum = state.room[pIdx];
  hideDice();

  if (trap.name === "Poison") {
    p.poisonRounds = 3;
    addRoomTile(pIdx, roomNum, "trap", "☠", "Poison Trap", "2 dmg/round × 3 rounds");
    log(`${pName}: Triggered Poison trap! 2 dmg for 3 rounds.`, "log-trap");
    setMessage("☠", `${pName} is POISONED! Takes 2 damage at the start of each turn for 3 rounds.`);

  } else if (trap.name === "Mimic") {
    const total = calcScore(p);
    const ratio = 0.25;
    redistributeByScore(p, 0.75);
    addRoomTile(pIdx, roomNum, "trap", "👜", "Mimic Trap", "-25% all minerals");
    log(`${pName}: Mimic! Lost 25% of minerals.`, "log-trap");
    setMessage("👜", `${pName} was deceived by a Mimic chest! Lost ~15% of all minerals.`);

  } else if (trap.name === "Falling Rocks") {
    p.hp = clamp(p.hp - 5, 0, MAX_HP);
    addRoomTile(pIdx, roomNum, "trap", "🪨", "Falling Rocks", "-5 HP instantly");
    log(`${pName}: Falling Rocks — lost 5 HP.`, "log-trap");
    setMessage("🪨", `${pName} was crushed by Falling Rocks! -5 HP.`);

  } else if (trap.name === "Trading Health") {
    addRoomTile(pIdx, roomNum, "trap", "🔄", "Trading Health", `${oName} must decide`);
    log(`${pName}: Trading Health trap! ${oName} must choose.`, "log-trap");
    setMessage("🔄", `Trading Health trap! ${oName} must decide.`);

    $("trade-prompt-text").textContent =
      `${oName}: ${pName} stepped on a Trading Health trap! Their HP: ${p.hp} — Your HP: ${other.hp}. Do you wish to swap?`;
    $("trade-prompt").classList.remove("hidden");
    $("btn-next").disabled = true;
    state.waitingForTrade = true;
    state.pendingTradePlayer = pIdx;
    return false; // pause turn
  }

  return true;
}

// ══════════════════════════════════════════
//  POISON TICK
// ══════════════════════════════════════════
function applyPoison(pIdx) {
  const p = state.players[pIdx];
  if (p.poisonRounds > 0) {
    p.hp = clamp(p.hp - 2, 0, MAX_HP);
    p.poisonRounds--;
    log(`Player ${pIdx+1}: Poison dealt 2 damage! (${p.poisonRounds} rounds left)`, "log-trap");
    if (p.poisonRounds === 0) log(`Player ${pIdx+1}: Poison has worn off.`, "log-heal");
  }
}

// ══════════════════════════════════════════
//  DEATH CHECK
// ══════════════════════════════════════════
function checkDeath(pIdx) {
  const p = state.players[pIdx];
  if (p.hp <= 0) {
    redistributeByScore(p, 0.5);
    p.hp = MAX_HP;
    p.poisonRounds = 0;
    log(`Player ${pIdx+1} perished! Lost 50% minerals. Respawned at full HP.`, "log-warn");
    setMessage("💀", `Player ${pIdx+1} has fallen! Lost half their minerals and respawned with full HP.`);
  }
}

// ══════════════════════════════════════════
//  GAME OVER
// ══════════════════════════════════════════
function showGameOver() {
  state.gameOver = true;
  const s1 = calcScore(state.players[0]);
  const s2 = calcScore(state.players[1]);

  $("final-score-p1").textContent = s1;
  $("final-score-p2").textContent = s2;

  let title, desc;
  if      (s1 > s2) { title = "⚔ Player 1 Victorious!"; desc = `Player 1 conquers the dungeon by ${s1-s2} points!`; }
  else if (s2 > s1) { title = "🛡 Player 2 Victorious!"; desc = `Player 2 conquers the dungeon by ${s2-s1} points!`; }
  else              { title = "⚖ A Perfect Tie!";         desc = `Both adventurers end with ${s1} points. The dungeon claims no winner.`; }

  $("winner-title").textContent = title;
  $("winner-desc").textContent  = desc;
  $("game-over").classList.remove("hidden");
}

// ══════════════════════════════════════════
//  TURN MANAGEMENT
// ══════════════════════════════════════════
function advanceTurn() {
  if (state.room[0] >= MAX_ROOMS && state.room[1] >= MAX_ROOMS) {
    showGameOver();
    return;
  }

  // Flip to other player if they still have rooms
  const next = 1 - state.turn;
  if (state.room[next] < MAX_ROOMS) {
    state.turn = next;
  }
  // else current player keeps going until both are done

  const cur = state.turn;
  setBtnLabel(`Enter Next Room — Player ${cur+1}`);
  if (state.room[cur] < MAX_ROOMS) {
    setMessage("📜", `Player ${cur+1}'s turn! Press the button to explore the next room.`);
  }
  updateStats();
}

// ══════════════════════════════════════════
//  MAIN ROOM ENTRY
// ══════════════════════════════════════════
async function onNextRoom() {
  if (state.gameOver || state.waitingForTrade) return;

  const pIdx = state.turn;
  $("btn-next").disabled = true;
  hideDice();

  // Poison at start of turn
  applyPoison(pIdx);

  // Increment room counter
  state.room[pIdx]++;
  const roomNum = state.room[pIdx];

  // Generate and handle room
  const roomType = weightedPick(ROOM_TYPES).type;
  let continueNormally = true;

  if      (roomType === "enemy")   continueNormally = await handleEnemy(pIdx);
  else if (roomType === "food")    continueNormally = await handleFood(pIdx);
  else if (roomType === "mineral") continueNormally = handleMineral(pIdx);
  else if (roomType === "trap")    continueNormally = await handleTrap(pIdx);

  checkDeath(pIdx);
  updateStats();

  if (!continueNormally) return; // waiting for trade — button stays disabled

  if (state.room[pIdx] >= MAX_ROOMS) {
    log(`Player ${pIdx+1} has completed all ${MAX_ROOMS} rooms!`, "log-warn");
  }

  if (state.room[0] >= MAX_ROOMS && state.room[1] >= MAX_ROOMS) {
    showGameOver();
    return;
  }

  advanceTurn();
  $("btn-next").disabled = false;
}

// ══════════════════════════════════════════
//  TRADE BUTTONS
// ══════════════════════════════════════════
$("btn-trade-yes").addEventListener("click", () => {
  const pIdx  = state.pendingTradePlayer;
  const oIdx  = 1 - pIdx;
  const p     = state.players[pIdx];
  const other = state.players[oIdx];

  const tmp = p.hp;
  p.hp = other.hp;
  other.hp = tmp;

  log(`Player ${oIdx+1} accepted the HP swap! P1: ${state.players[0].hp} HP | P2: ${state.players[1].hp} HP`, "log-warn");
  setMessage("⚖", `HP swapped! Player ${pIdx+1} now has ${p.hp} HP. Player ${oIdx+1} has ${other.hp} HP.`);
  resolveTradePrompt();
});

$("btn-trade-no").addEventListener("click", () => {
  log(`Player ${1-state.pendingTradePlayer+1} declined the HP swap.`, "log-trap");
  setMessage("🛡", `Player ${2-state.pendingTradePlayer} declined. No HP change.`);
  resolveTradePrompt();
});

function resolveTradePrompt() {
  $("trade-prompt").classList.add("hidden");
  state.waitingForTrade      = false;

  const pIdx = state.pendingTradePlayer;
  state.pendingTradePlayer = -1;

  checkDeath(pIdx);
  checkDeath(1-pIdx);
  updateStats();

  if (state.room[0] >= MAX_ROOMS && state.room[1] >= MAX_ROOMS) {
    showGameOver();
    return;
  }

  advanceTurn();
  $("btn-next").disabled = false;
}

// ══════════════════════════════════════════
//  INSTRUCTIONS MODAL
// ══════════════════════════════════════════
function openInstructions() {
  $("modal-bg").classList.remove("hidden");
}

function closeInstructions(e) {
  if (!e || e.target === $("modal-bg")) {
    $("modal-bg").classList.add("hidden");
  }
}

// ══════════════════════════════════════════
//  INIT
// ══════════════════════════════════════════
updateStats();
setBtnLabel("Enter Next Room — Player 1");


function redistributeByScore(p, ratio) {
  const totalScore = calcScore(p);
  const keptScore  = Math.floor(totalScore * ratio);
  
  // wipe all minerals
  p.copper = p.iron = p.gold = p.diamond = 0;
  
  // greedily refill from highest value down
  let remaining = keptScore;
  const order = [
    { type: 'diamond', pts: 5 },
    { type: 'gold',    pts: 3 },
    { type: 'iron',    pts: 2 },
    { type: 'copper',  pts: 1 },
  ];
  for (const m of order) {
    p[m.type] = Math.floor(remaining / m.pts);
    remaining -= p[m.type] * m.pts;
  }
}