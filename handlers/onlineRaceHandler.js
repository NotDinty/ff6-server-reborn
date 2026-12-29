const SERVER_BOOT_TS = Math.floor(Date.now() / 1000);
const EVENT_DURATION_1000H = 1000 * 3600;
const fs = require("fs");
function createOnlineRaceHandler(deps) {
  const StateManager = deps && deps.StateManager;
  const serverStartTs = Math.floor(Date.now() / 1000);
  const raceWarsDurationSec = 1000 * 3600;

  
  const streakMilestones = [
    { streak: 3,  items: [{ n: "sc", q: 5000, t: 0 }] },
    { streak: 6,  items: [{ n: "hc", q: 10, t: 1 }] },
    { streak: 9,  items: [{ n: "pu", q: 1, t: 2 }] },
    { streak: 12, items: [{ n: "ct", q: 3, t: 2 }] },
    { streak: 15, items: [{ n: "hc", q: 25, t: 1 }] },
    { streak: 18, items: [{ n: "ct", q: 5, t: 2 }] }
  ];

  
  const pointMilestones = [
    { point: 1000,  items: [{ n: "sc", q: 3000, t: 0 }] },
    { point: 2500,  items: [{ n: "hc", q: 5, t: 1 }] },
    { point: 5000,  items: [{ n: "vu", q: 1, t: 2 }] },
    { point: 10000, items: [{ n: "sc", q: 15000, t: 0 }] },
    { point: 20000, items: [{ n: "ct", q: 5, t: 2 }] },
    { point: 35000, items: [{ n: "ct", q: 10, t: 2 }] }
  ];

  const carsV3ByClass = {
    0: ['honda_civic_euro2012', 'ford_torino_1972gran'],
    1: ['ford_focus_st', 'acura_integra_typer', 'honda_prelude_types', 'dodge_challenger_70_pinkslip'],
    2: ['dodge_charger_70', 'ford_mustang_mach1', 'bmw_1m_coupe', 'bmw_z4_35is', 'bmw_z4_35is_pinkslip'],
    3: ['bmw_m3_gts', 'ford_mustang_boss', 'dodge_charger_srt8', 'honda_s2000_cr', 'honda_s2000_cr_pinkslip'],
    4: ['dodge_viper_srt', 'ford_gt_06', 'bmw_m5_f10', 'honda_nsx_r', 'honda_nsx_r_pinkslip'],
    5: ['dodge_challenger_srt8_2013_ff6', 'dodge_challenger_srt8', 'dodge_challenger_srt8_pinkslip']
  };

  const carsV4OnlyByClass = {
    0: ['ford_torino_1972gran_used', 'honda_civic_euro2012_used', 'dodge_dart_rt_2013_used', 'dodge_dart_rt_2013'],
    1: ['ford_focus_st_used', 'honda_prelude_types_used', 'acura_integra_typer_used'],
    2: ['ford_mustang_mach1_used', 'dodge_charger_70_used', 'bmw_1m_coupe_used', 'acura_rsx_types_2006_used', 'acura_rsx_types_2006'],
    3: ['bmw_m3_gts_used', 'dodge_charger_srt8_used', 'ford_mustang_boss_used', 'pontiac_firebird_1981', 'nissan_skyline_gtr_c10_1972'],
    4: ['ford_gt_06_used', 'dodge_viper_srt_used', 'bmw_m5_f10_used'],
    5: ['dodge_charger_daytona_ff6', 'ford_escort_rs2000_ff6', 'ford_mustang_mach1_69_ff6']
  };

  const classTimeBounds = {
    0: { minQ: 14.3, maxQ: 15.5 },
    1: { minQ: 13.3, maxQ: 14.4 },
    2: { minQ: 12.3, maxQ: 13.5 },
    3: { minQ: 11.3, maxQ: 12.4 },
    4: { minQ: 10.3, maxQ: 11.4 },
    5: { minQ: 9.1,  maxQ: 10.3 }
  };

  const iqProfiles = [
    { tag: 'Pro',    rwDiff: 1, dblNos: false, timeFactor: 0.55, prestige: 10, gripBoost: 2 },
    { tag: 'Master', rwDiff: 2, dblNos: false, timeFactor: 0.30, prestige: 15, gripBoost: 2 },
    { tag: 'Legend', rwDiff: 2, dblNos: true,  timeFactor: 0.10, prestige: 20, gripBoost: 2 }
  ];

  const botNames = [
    'Brian', 'Dom', 'Letty', 'Roman', 'Tej', 'Han', 'Gisele',
    'Mia', 'Hobbs', 'Shaw', 'Vince', 'Leon', 'Jesse', 'Suki',
    'DK', 'Neela', 'Twinkie', 'Sean', 'GTR_King', 'DriftBoss'
  ];

  function resolveNaid(parsedUrl, bodyObj) {
    if (!StateManager) return 'guest';
    const q = (parsedUrl && parsedUrl.query) || {};
    const b = bodyObj || {};
    if (b.naid) return String(b.naid);
    if (q.naid) return String(q.naid);
    let stoken = b.stoken || q.stoken || "";
    try { stoken = decodeURIComponent(String(stoken)); } catch (e) {}
    if (stoken) {
      const byToken = StateManager.findNaidByStoken(String(stoken));
      if (byToken) return String(byToken);
    }
    return 'guest';
  }

  function ensureRwProgress(state) {
    if (!state.result) state.result = {};
    if (!state.result.rwProgress) {
      state.result.rwProgress = {
        eventId: String(serverStartTs),
        score: 0,
        streak: 0,
        bestStreak: 0,
        claimedPoints: [],
        claimedStreaks: []
      };
    }
    return state.result.rwProgress;
  }

  function grantMilestoneItems(state, items) {
    if (!Array.isArray(items)) return;
    if (!state.result.profile) state.result.profile = {};
    if (!state.result.inventory) state.result.inventory = {};

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it) continue;
      const qty = parseInt(it.q || 0, 10) || 0;
      const name = String(it.n || '');
      if (name === 'sc') {
        state.result.profile.coins = (parseInt(state.result.profile.coins || 0, 10) || 0) + qty;
      } else if (name === 'hc') {
        state.result.profile.gold = (parseInt(state.result.profile.gold || 0, 10) || 0) + qty;
      } else if (name) {
        state.result.inventory[name] = (parseInt(state.result.inventory[name] || 0, 10) || 0) + qty;
      }
    }
  }

  function isClientV4(parsedUrl) {
    if (!StateManager || !parsedUrl || !parsedUrl.query || !parsedUrl.query.stoken) {
      return false;
    }
    try {
      const rawToken = decodeURIComponent(String(parsedUrl.query.stoken));
      const naid = StateManager.findNaidByStoken(rawToken);
      if (!naid) return false;
      const profile = StateManager.getProfile(String(naid));
      const ver = String((profile && profile.clientVersion) || "");
      return ver.startsWith("4.");
    } catch (e) {
      return false;
    }
  }

  function getCarPool(carClass, allowV4) {
    const cls = carsV3ByClass[carClass] ? carClass : 0;
    const base = carsV3ByClass[cls];
    if (!allowV4) return base;
    const extra = carsV4OnlyByClass[cls] || [];
    return base.concat(extra);
  }

  function calcUpgradesForTime(carClass, targetTime, iq) {
    const tier = classTimeBounds[carClass] || classTimeBounds[0];
    const span = Math.max(0.1, tier.maxQ - tier.minQ);
    const progress = Math.max(0, Math.min(1, (tier.maxQ - targetTime) / span));
    const baseLevel = Math.min(5, Math.max(1, Math.round(progress * 5)));

    const eu = new Array(9).fill(baseLevel);
    for (let i = 2; i <= 5; i++) {
      eu[i] = Math.min(5, baseLevel + iq.gripBoost);
    }
    return eu;
  }

  
  function generateRandomBotStyling(carName, allowV4) {
    const len = allowV4 ? 11 : 9;
    const vu = new Array(len).fill(-1);
    const clean = String(carName || "").toLowerCase();
    if (clean.includes("_ff6") || clean.includes("_ff4") || clean.includes("_furious") || clean.includes("_pinkslip") || clean.startsWith("prestige_")) {
      return vu;
    }
    const paintPool = [-1486115435,1506815054,-515524093,1348456573,-1337926381,441432793,206440621,953930015];
    const wheelPool = [-1422871984,1066391459,439980331];
    const tintPool = [-1422871984,-1111879891,-2145665519,-531989401,666484368,246006008,-184918331,1158370666,-174290406,-751701669];
    const caliperPool = [-113466843,1993508633,627823627,98348288,-1765444840,489017233];
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    if (paintPool.length > 0 && Math.random() < 0.85) vu[0] = pick(paintPool);
    if (wheelPool.length > 0 && Math.random() < 0.90) vu[1] = pick(wheelPool);
    if (tintPool.length > 0 && Math.random() < 0.65) vu[7] = pick(tintPool);
    if (caliperPool.length > 0 && Math.random() < 0.75) vu[8] = pick(caliperPool);
    return vu;
  }

  function buildBotData(carClass, exactTargetTime, allowV4, chosenIq) {
    const pool = getCarPool(carClass, allowV4);
    const carName = pool[Math.floor(Math.random() * pool.length)];
    const iq = chosenIq || iqProfiles[Math.floor(Math.random() * iqProfiles.length)];
    const baseName = botNames[Math.floor(Math.random() * botNames.length)];
    const botName = `${baseName} [${iq.tag}]`;
    const botUid = String(100000000 + Math.floor(Math.random() * 899999999));

    const targetTime = Number(exactTargetTime.toFixed(4));
    const euList = allowV4 ? calcUpgradesForTime(carClass, targetTime, iq) : [1, 1, 1, 1, 1, 1, 1, 0, 1];

    const pList = new Array(14).fill(0);
    pList[0] = iq.prestige;

    const car = {
      uid: botUid,
      _id: `bot_car_${carClass}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      q: targetTime,
      e: iq.rwDiff,
      r: {
        c: carClass,
        n: carName,
        p: pList,
        vu: generateRandomBotStyling(carName, allowV4),
        eu: euList,
        ut: new Array(9).fill(0),
        dc: 0, pc: null, tid: null, et: 0,
        q: targetTime
      }
    };

    const user = { uid: botUid, naid: botUid, name: botName };
    return { car, user, iq };
  }

  function handleFindCars(req, res, body, parsedUrl) {
    
    const q = (parsedUrl && parsedUrl.query) || {};
    const carClass = parseInt(q.class || '0', 10);
    const minTime = parseFloat(q.min || '14.0');
    const maxTime = parseFloat(q.max || '15.0');
    const count = Math.min(15, Math.max(1, parseInt(q.num || '5', 10) || 5));
    const allowV4 = isClientV4(parsedUrl);

    const cars = [];
    const users = [];

    for (let i = 0; i < count; i++) {
      const iq = iqProfiles[i % iqProfiles.length];
      const span = Math.max(0.001, maxTime - minTime);
      const exactTime = minTime + span * (0.1 + 0.8 * Math.random());
      const { car, user } = buildBotData(carClass, exactTime, allowV4, iq);
      cars.push(car);
      users.push(user);
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      result: {
        cars,
        users
      }
    }));
  }

  function handleRaceWarsOpponent(req, res, body, parsedUrl) {
    const naidRw = resolveNaid(parsedUrl, body);
    const profRw = StateManager && StateManager.getProfile ? StateManager.getProfile(naidRw) : null;
    const isOldRwClient = Boolean(profRw && String(profRw.clientVersion || "").startsWith("1."));
    const q = (parsedUrl && parsedUrl.query) || {};
    const carClass = parseInt(q.class || '0', 10);
    const tier = classTimeBounds[carClass] || classTimeBounds[0];
    const expertIq = { tag: 'Legend', rwDiff: 2, dblNos: true, timeFactor: 0.05, prestige: 20, gripBoost: 2 };
    const exactTime = Number((tier.minQ - 0.15).toFixed(4));
    const allowV4 = isClientV4(parsedUrl);

    const { car, user } = buildBotData(carClass, exactTime, allowV4, expertIq);
    car.e = 2;
    car.r.eu = new Array(9).fill(4);
    car.r.eu[2] = 5;
    car.r.eu[3] = 5;
    car.r.eu[4] = 5;
    car.r.eu[5] = 5;
    car.r.p[0] = 20;

    const raceTypeStr = Math.random() < 0.5 ? 'drag' : 'drift';

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      result: {
        opponents: new Array(1).fill({
          car,
          user,
          type: raceTypeStr,
          diff: 2,
          dblNos: true,
          targetScore: 15000 + carClass * 5000
        })
      }
    }));
  }

  function handleRaceWarsLatest(req, res) {
    const now = Math.floor(Date.now() / 1000);
    const rwObj = {
      id: String(SERVER_BOOT_TS),
      name: "Race Wars Solo Event",
      ended: false,
      starts: SERVER_BOOT_TS,
      ends: Math.max(SERVER_BOOT_TS, Math.floor(Date.now() / 1000)) + EVENT_DURATION_1000H,
      eliteCarMulti: 1.5,
      streak_milestones: streakMilestones,
      point_milestones: pointMilestones
    };
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ts: now, result: rwObj }));
  }

  function handleRaceWarsMyInfo(req, res, body, parsedUrl) {
    const now = Math.floor(Date.now() / 1000);
    const naid = resolveNaid(parsedUrl, null);
    const state = StateManager ? StateManager.loadSave(naid) : { result: {} };
const prog = ensureRwProgress(state);
const nextPm = pointMilestones.find((m) => m.point > prog.score) || pointMilestones[pointMilestones.length - 1];
const nextSm = streakMilestones.find((m) => m.streak > prog.streak) || streakMilestones[streakMilestones.length - 1];
res.writeHead(200, { 'Content-Type': 'application/json' });
res.end(JSON.stringify({
ts: now,
result: {
id: String(serverStartTs),
bestStreak: prog.bestStreak,
currentStreak: prog.streak,
score: prog.score,
rank: 1,
ended: false,
starts: SERVER_BOOT_TS,
ends: Math.max(SERVER_BOOT_TS, Math.floor(Date.now() / 1000)) + EVENT_DURATION_1000H,
nextpm: nextPm,
nextsm: nextSm
}
}));
}
function handleRaceWarsReport(req, res, body, parsedUrl) {
const now = Math.floor(Date.now() / 1000);
let parsed = {};
try {
parsed = JSON.parse(body || '{}');
} catch (e) {}
const naid = resolveNaid(parsedUrl, parsed);
const state = StateManager ? StateManager.loadSave(naid) : { result: {} };
const prog = ensureRwProgress(state);
const win = !!parsed.win;
let earnedPoints = 0;
if (win) {
prog.streak += 1;
if (prog.streak > prog.bestStreak) prog.bestStreak = prog.streak;
earnedPoints = 350 + prog.streak * 100;
prog.score += earnedPoints;

for (let i = 0; i < pointMilestones.length; i++) {
const pm = pointMilestones[i];
if (prog.score >= pm.point && !prog.claimedPoints.includes(pm.point)) {
prog.claimedPoints.push(pm.point);
grantMilestoneItems(state, pm.items);
}
}

for (let i = 0; i < streakMilestones.length; i++) {
const sm = streakMilestones[i];
if (prog.streak >= sm.streak && !prog.claimedStreaks.includes(sm.streak)) {
prog.claimedStreaks.push(sm.streak);
grantMilestoneItems(state, sm.items);
}
}
} else {
prog.streak = 0;
}
if (StateManager) {
StateManager.writeSave(state, naid);
}
const nextPm = pointMilestones.find((m) => m.point > prog.score) || pointMilestones[pointMilestones.length - 1];
const nextSm = streakMilestones.find((m) => m.streak > prog.streak) || streakMilestones[streakMilestones.length - 1];
res.writeHead(200, { 'Content-Type': 'application/json' });
res.end(JSON.stringify({
ts: now,
result: {
s: prog.score,
score: prog.score,
pointsEarned: earnedPoints,
streak: prog.streak,
bestStreak: prog.bestStreak,
r: 1,
rank: 1,
nextpm: nextPm,
nextsm: nextSm
}
}));
}
function handleTournamentsLatest(req, res) {
const now = Math.floor(Date.now() / 1000);
const payload = {
ts: now,
result: {
id: '133770',
name: 'Circuit, Drift & Speed',
message: 'Active: Lap Race, Drift Circuit & Speed Trap!',
starts: SERVER_BOOT_TS,
ends: Math.max(SERVER_BOOT_TS, Math.floor(Date.now() / 1000)) + EVENT_DURATION_1000H,
rank: 1,
ended: false,
score: 100,
isTestTrackEvent: true,
racemodes: [
'd_racewars_trial_2_2',
'd_racewars_drift',
'd_racewars_trial_2_1'
],
racetypes: [
'lap',
'drift_lap',
'speed_trap'
],
min: 1,
max: 10,
prizes: 5,
messages: 2,
restXp: {
current: 50,
enabled: true
}
}
};
res.writeHead(200, { 'Content-Type': 'application/json' });
res.end(JSON.stringify(payload));
}
return {
handleFindCars,
handleRaceWarsOpponent,
handleRaceWarsLatest,
handleRaceWarsMyInfo,
handleRaceWarsReport,
handleTournamentsLatest
};
}
module.exports = createOnlineRaceHandler;
