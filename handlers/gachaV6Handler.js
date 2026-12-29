const crypto = require('crypto');
const { sendJson, parseBodyObject, parseRequestUrl } = require('../utils/common');

const GACHA_TABLES = [
  {
    name: 'box_0',
    displayname: 'PLATINUM',
    token: 'gs_platinum',
    image: 'ui_gacha/Gacha_Box_3',
    softCost: 1000,
    hardCost: 5,
    multiplier: 1,
    
    items: [
      { type: 'car', data: 'dodge_charger_daytona_ff6',      weight: 1,  count: 1, car: 'dodge_charger_daytona_ff6', carClass: 5 },
      { type: 'car', data: 'ford_escort_rs2000',             weight: 2,  count: 1, car: 'ford_escort_rs2000', carClass: 2 },
      { type: 'inv', data: 'ct',                             weight: 7,  count: 1 },
      { type: 'sc',  data: 'sc',                             weight: 45, count: 1500 },
      { type: 'inv', data: 'pu',                             weight: 23, count: 1 },
      { type: 'inv', data: 'vu',                             weight: 22, count: 1 }
    ]
  },
  {
    name: 'box_1',
    displayname: 'BRONZE',
    token: 'gs_bronze',
    image: 'ui_gacha/Gacha_Box_0',
    softCost: 3000,
    hardCost: 10,
    multiplier: 5,
    
    items: [
      { type: 'car', data: 'ford_escort_rs2000_ff6',         weight: 2,  count: 1, car: 'ford_escort_rs2000_ff6', carClass: 2 },
      { type: 'car', data: 'ford_mustang_mach1_69',          weight: 4,  count: 1, car: 'ford_mustang_mach1_69', carClass: 3 },
      { type: 'inv', data: 'ct',                             weight: 12, count: 2 },
      { type: 'sc',  data: 'sc',                             weight: 38, count: 4000 },
      { type: 'inv', data: 'pu',                             weight: 22, count: 1 },
      { type: 'inv', data: 'vu',                             weight: 22, count: 1 }
    ]
  },
  {
    name: 'box_2',
    displayname: 'SILVER',
    token: 'gs_silver',
    image: 'ui_gacha/Gacha_Box_1',
    softCost: 5000,
    hardCost: 20,
    multiplier: 10,
    
    items: [
      { type: 'car', data: 'ford_mustang_mach1_69_ff6',      weight: 5,  count: 1, car: 'ford_mustang_mach1_69_ff6', carClass: 3 },
      { type: 'car', data: 'dodge_charger_daytona',          weight: 5,  count: 1, car: 'dodge_charger_daytona', carClass: 4 },
      { type: 'car', data: 'ford_escort_rs2000',             weight: 5,  count: 1, car: 'ford_escort_rs2000', carClass: 2 },
      { type: 'inv', data: 'ct',                             weight: 25, count: 5 },
      { type: 'inv', data: 'pu',                             weight: 30, count: 2 },
      { type: 'inv', data: 'vu',                             weight: 30, count: 2 }
    ]
  },
  {
    name: 'box_3',
    displayname: 'GOLD',
    token: 'gs_gold',
    image: 'ui_gacha/Gacha_Box_2',
    softCost: 8000,
    hardCost: 30,
    multiplier: 20,
    
    items: [
      { type: 'car', data: 'dodge_charger_daytona_ff6',      weight: 5,  count: 1, car: 'dodge_charger_daytona_ff6', carClass: 5 },
      { type: 'car', data: 'dodge_challenger_srt8_2013_ff6', weight: 5,  count: 1, car: 'dodge_challenger_srt8_2013_ff6', carClass: 5 },
      { type: 'car', data: 'dodge_charger_daytona',          weight: 6,  count: 1, car: 'dodge_charger_daytona', carClass: 4 },
      { type: 'car', data: 'dodge_challenger_srt8',          weight: 6,  count: 1, car: 'dodge_challenger_srt8', carClass: 5 },
      { type: 'car', data: 'ford_mustang_mach1_69_ff6',      weight: 6,  count: 1, car: 'ford_mustang_mach1_69_ff6', carClass: 3 },
      { type: 'inv', data: 'ct',                             weight: 32, count: 10 },
      { type: 'inv', data: 'pu',                             weight: 20, count: 3 },
      { type: 'inv', data: 'vu',                             weight: 20, count: 3 }
    ]
  }
];

const CAR_DATA = {
  ford_escort_rs2000: { q: 12.93, c: 2 },
  ford_escort_rs2000_ff6: { q: 12.55, c: 2 },
  ford_mustang_mach1_69: { q: 11.87, c: 3 },
  ford_mustang_mach1_69_ff6: { q: 11.60, c: 3 },
  dodge_charger_daytona: { q: 11.18, c: 4 },
  dodge_charger_daytona_ff6: { q: 10.11, c: 5 },
  dodge_challenger_srt8: { q: 11.19, c: 5 },
  dodge_challenger_srt8_2013_ff6: { q: 10.07, c: 5 }
};

module.exports = function(deps) {
  const StateManager = deps.StateManager;

  function mapBox(t, isEvent) {
    const obj = {
      name: t.name,
      displayname: t.displayname,
      token: t.token,
      image: t.image,
      multiplier: t.multiplier,
      possiblePrizes: t.items.map((item) => ({
        type: item.type,
        data: item.data,
        q: item.count
      })),
      sc: { cost: t.softCost, xp: 10 * t.multiplier },
      hc: { cost: t.hardCost, xp: 10 * t.multiplier },
      tokenc: { cost: 1, xp: 10 * t.multiplier }
    };
    if (isEvent) {
      obj.banner = 'АКЦИЯ!';
      obj.end = Math.floor(Date.now() / 1000) + 86400 * 365;
    }
    return obj;
  }

  function buildGroups() {
    const baseBoxes = GACHA_TABLES.map((t) => mapBox(t, false));
    const eventBoxes = [GACHA_TABLES[2], GACHA_TABLES[3]].map((t) => mapBox(t, true));
    const groupNames = ['base', 'trials', 'racewars', 'tutorial', 'events'];

    return groupNames.map((gName) => ({
      group: gName,
      set: {
        name: gName,
        version: '6',
        boxes: (gName === 'events' || gName === 'trials' || gName === 'racewars') ? eventBoxes : baseBoxes,
        possiblePrizes: new Array(0)
      }
    }));
  }

  function resolveNaid(req, body) {
    const parsedUrl = parseRequestUrl(req);
    const query = (parsedUrl && parsedUrl.query) || {};
    const data = parseBodyObject(body, parsedUrl);
    const stoken = data.stoken || query.stoken || '';
    return (stoken && StateManager.findNaidByStoken(String(stoken))) || 'guest';
  }

  function weightedPick(items) {
    let total = 0;
    for (let i = 0; i < items.length; i++) total += items[i].weight;
    let rand = Math.random() * total;
    for (let i = 0; i < items.length; i++) {
      rand -= items[i].weight;
      if (rand <= 0) return items[i];
    }
    return items[items.length - 1];
  }

  function grantCarToGarage(state, carName, carClass) {
    const uid = (state.result && state.result.profile && state.result.profile.uid) || '1001';
    if (!state.result.cars) state.result.cars = {};
    if (!state.result.cars[uid]) state.result.cars[uid] = {};

    const carId = crypto.randomBytes(12).toString('hex');
    const info = CAR_DATA[carName] || { q: 12.0, c: carClass || 2 };

    state.result.cars[uid][carId] = {
      uid: uid,
      _id: carId,
      q: info.q,
      r: {
        c: carClass || info.c,
        n: carName,
        p: new Array(14).fill(-1),
        vu: new Array(11).fill(-1),
        eu: new Array(9).fill(-1),
        ut: new Array(9).fill(0),
        q: info.q
      }
    };
  }

  function handleRefresh(req, res) {
    return sendJson(res, {
      ts: Math.floor(Date.now() / 1000),
      result: {
        check: 'v6_tej_official_table_v1',
        groups: buildGroups()
      }
    });
  }

  function handleGetTokens(req, res, body) {
    const naid = resolveNaid(req, body);
    const state = StateManager.loadSave(naid);
    const inv = (state && state.result && state.result.inventory) || {};

    const tokenNames = ['gs_bronze', 'gs_silver', 'gs_gold', 'gs_platinum'];
    const tokens = tokenNames.map((t) => ({
      name: t,
      count: parseInt(inv[t] || 0, 10) || 0
    }));

    return sendJson(res, {
      ts: Math.floor(Date.now() / 1000),
      result: { tokens }
    });
  }

  function handlePick(req, res, body) {
    const parsedUrl = parseRequestUrl(req);
    const data = parseBodyObject(body, parsedUrl);
    const naid = resolveNaid(req, body);
    const state = StateManager.loadSave(naid);

    if (!state.result) state.result = {};
    if (!state.result.profile) state.result.profile = {};
    if (!state.result.inventory) state.result.inventory = {};

    const boxName = String(data.box || 'box_0');
    const payment = String(data.payment || 'sc');
    const table = GACHA_TABLES.find((t) => t.name === boxName) || GACHA_TABLES[0];

    if (payment === 'sc') {
      state.result.profile.coins = Math.max(0, (parseInt(state.result.profile.coins || 0, 10) || 0) - table.softCost);
    } else if (payment === 'hc') {
      state.result.profile.gold = Math.max(0, (parseInt(state.result.profile.gold || 0, 10) || 0) - table.hardCost);
    } else if (payment === 'token') {
      if ((state.result.inventory[table.token] || 0) > 0) {
        state.result.inventory[table.token] -= 1;
      }
    }

    const picked = weightedPick(table.items);

    if (picked.type === 'sc') {
      state.result.profile.coins = (parseInt(state.result.profile.coins || 0, 10) || 0) + picked.count;
    } else if (picked.type === 'inv') {
      state.result.inventory[picked.data] = (parseInt(state.result.inventory[picked.data] || 0, 10) || 0) + picked.count;
    } else if (picked.car) {
      grantCarToGarage(state, picked.car, picked.carClass);
    }

    StateManager.writeSave(state, naid);

    const rewardItem = {
      type: picked.type,
      data: picked.data,
      q: picked.count
    };

    return sendJson(res, {
      ts: Math.floor(Date.now() / 1000),
      result: {
        items: new Array(1).fill(rewardItem),
        xp: 10 * table.multiplier
      }
    });
  }

  return {
    handleRefresh,
    handleGetTokens,
    handlePick
  };
};
