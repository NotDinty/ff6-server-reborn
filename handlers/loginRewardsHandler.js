const crypto = require('crypto');
const { sendJson, parseBodyObject, parseRequestUrl } = require('../utils/common');

module.exports = function(deps) {
  const StateManager = deps.StateManager;

  const CHASE_CAR_NAME = 'dodge_charger_daytona_ff6';

  function build30DayBoard() {
    const row0 = {};
    const rewards30 = [
      { type: 'sc',  data: 'sc',          q: 2500 },  
      { type: 'hc',  data: 'hc',          q: 5 },     
      { type: 'inv', data: 'pu',          q: 1 },     
      { type: 'sc',  data: 'sc',          q: 5000 },  
      { type: 'gs',  data: 'gs_bronze',   q: 1 },     
      { type: 'inv', data: 'vu',          q: 1 },     
      { type: 'hc',  data: 'hc',          q: 10 },    
      { type: 'inv', data: 'ct',          q: 2 },     
      { type: 'inv', data: 'pu',          q: 1 },     
      { type: 'gs',  data: 'gs_silver',   q: 1 },     
      { type: 'sc',  data: 'sc',          q: 10000 }, 
      { type: 'hc',  data: 'hc',          q: 12 },    
      { type: 'inv', data: 'refill',      q: 1 },     
      { type: 'sc',  data: 'sc',          q: 12500 }, 
      { type: 'gs',  data: 'gs_silver',   q: 1 },     
      { type: 'inv', data: 'pu',          q: 2 },     
      { type: 'hc',  data: 'hc',          q: 15 },    
      { type: 'sc',  data: 'sc',          q: 15000 }, 
      { type: 'inv', data: 'vu',          q: 2 },     
      { type: 'gs',  data: 'gs_gold',     q: 1 },     
      { type: 'sc',  data: 'sc',          q: 20000 }, 
      { type: 'hc',  data: 'hc',          q: 20 },    
      { type: 'inv', data: 'ct',          q: 5 },     
      { type: 'sc',  data: 'sc',          q: 25000 }, 
      { type: 'gs',  data: 'gs_gold',     q: 1 },     
      { type: 'inv', data: 'refill',      q: 2 },     
      { type: 'hc',  data: 'hc',          q: 25 },    
      { type: 'sc',  data: 'sc',          q: 35000 }, 
      { type: 'gs',  data: 'gs_platinum', q: 1 },     
      { type: 'car', data: CHASE_CAR_NAME, q: 1 }     
    ];

    for (let i = 0; i < 30; i++) {
      row0[String(i)] = {
        type: 'Prize',
        data: '',
        prizes: new Array(1).fill(rewards30[i])
      };
    }

    return { '0': row0 };
  }

  const dailyBoardItems = build30DayBoard();

  function resolveNaid(req, body) {
    const parsedUrl = parseRequestUrl(req);
    const query = (parsedUrl && parsedUrl.query) || {};
    const data = parseBodyObject(body, parsedUrl);
    let naid = String(data.naid || query.naid || data.openudid || query.openudid || '');
    if (!naid) {
      const stoken = data.stoken || query.stoken || '';
      if (stoken) {
        const byToken = StateManager.findNaidByStoken(String(stoken));
        if (byToken) naid = String(byToken);
      }
    }
    return naid || 'guest';
  }

  function getTodayKey() {
    const d = new Date();
    return `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
  }

  function ensureLoginRewards(state) {
    if (!state.result) state.result = {};
    if (!state.result.loginRewards) {
      state.result.loginRewards = {
        dayCount: 0,
        lastDayKey: '',
        claimedCols: new Array(0),
        pendingCol: -1
      };
    }

    const lr = state.result.loginRewards;
    const today = getTodayKey();

    if (lr.lastDayKey !== today && lr.pendingCol === -1) {
      if (lr.dayCount >= 30) {
        lr.dayCount = 0;
        lr.claimedCols = new Array(0);
      }
      lr.pendingCol = lr.dayCount;
      lr.dayCount += 1;
      lr.lastDayKey = today;
    }

    return lr;
  }

  function buildStatusPayload(lr, isNewFlag) {
    const claimedList = lr.claimedCols.map((col) => ({ x: 0, y: col }));
    const newlyClaimedList = lr.pendingCol >= 0 ? new Array(1).fill({ x: 0, y: lr.pendingCol }) : new Array(0);
    if (lr.pendingCol >= 0 && !lr.claimedCols.includes(lr.pendingCol)) {
      claimedList.push({ x: 0, y: lr.pendingCol });
    }
    const isFinalClaimed = lr.claimedCols.includes(29) || lr.pendingCol === 29;
    const isFinalNew = lr.pendingCol === 29;

    return {
      login: { consecutive: lr.dayCount, nonconsecutive: lr.dayCount },
      old: { consecutive: Math.max(0, lr.dayCount - 1), nonconsecutive: Math.max(0, lr.dayCount - 1) },
      offset: { consecutive: 0, nonconsecutive: 0 },
      source: {
        rows: 1,
        columns: 30,
        items: dailyBoardItems
      },
      isnew: isNewFlag,
      chasenewlyclaimed: isFinalNew,
      chaseclaimed: isFinalClaimed,
      newlyclaimed: newlyClaimedList,
      claimed: claimedList,
      chase: new Array(1).fill({ type: 'car', data: CHASE_CAR_NAME, q: 1 })
    };
  }

  function grantCarToGarage(state, carName) {
    const uid = (state.result && state.result.profile && state.result.profile.uid) || '1001';
    if (!state.result.cars) state.result.cars = {};
    if (!state.result.cars[uid]) state.result.cars[uid] = {};

    const carId = crypto.randomBytes(12).toString('hex');
    state.result.cars[uid][carId] = {
      uid: uid,
      _id: carId,
      q: 10.11,
      r: {
        c: 5,
        n: carName,
        p: new Array(14).fill(-1),
        vu: new Array(11).fill(-1),
        eu: new Array(9).fill(-1),
        ut: new Array(9).fill(0),
        q: 10.11
      }
    };
  }

  function grantPrizeItem(state, item) {
    if (!item) return;
    if (!state.result.profile) state.result.profile = {};
    if (!state.result.inventory) state.result.inventory = {};

    const qty = parseInt(item.q || 0, 10) || 0;
    const t = String(item.type || '');
    const d = String(item.data || '');

    if (t === 'sc') {
      state.result.profile.coins = (parseInt(state.result.profile.coins || 0, 10) || 0) + qty;
    } else if (t === 'hc') {
      state.result.profile.gold = (parseInt(state.result.profile.gold || 0, 10) || 0) + qty;
    } else if (t === 'car') {
      grantCarToGarage(state, d || CHASE_CAR_NAME);
    } else if ((t === 'inv' || t === 'gs') && d) {
      state.result.inventory[d] = (parseInt(state.result.inventory[d] || 0, 10) || 0) + qty;
    } else if (t) {
      state.result.inventory[t] = (parseInt(state.result.inventory[t] || 0, 10) || 0) + qty;
    }
  }

  function getLoginPayload(naid) {
    const state = StateManager.loadSave(naid);
    const lr = ensureLoginRewards(state);
    const isFirstLoginToday = lr.pendingCol >= 0;
    const payload = buildStatusPayload(lr, isFirstLoginToday);

    if (isFirstLoginToday) {
      const col = lr.pendingCol;
      const tile = dailyBoardItems['0'][String(col)];
      if (tile && Array.isArray(tile.prizes)) {
        for (let i = 0; i < tile.prizes.length; i++) {
          grantPrizeItem(state, tile.prizes[i]);
        }
      }
      if (!lr.claimedCols.includes(col)) {
        lr.claimedCols.push(col);
      }
      lr.pendingCol = -1;
    }

    StateManager.writeSave(state, naid);
    return payload;
  }

  function handleFetch(req, res, body) {
    const naid = resolveNaid(req, body);
    const payload = getLoginPayload(naid);
    return sendJson(res, {
      ts: Math.floor(Date.now() / 1000),
      result: payload
    });
  }

  function handleClaim(req, res, body) {
    const naid = resolveNaid(req, body);
    const payload = getLoginPayload(naid);
    return sendJson(res, {
      ts: Math.floor(Date.now() / 1000),
      result: payload
    });
  }

  return {
    handleFetch,
    handleClaim,
    getLoginPayload
  };
};
