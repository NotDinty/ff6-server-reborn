const { safeJSONParse, sendJson, parseBodyObject, parseRequestUrl } = require('../utils/common');

module.exports = function(deps) {
  const StateManager = deps.StateManager;

  function resolveNaid(req, body) {
    const parsedUrl = parseRequestUrl(req);
    const data = parseBodyObject(body, parsedUrl);
    let naid = String(data.naid || data.openudid || data.player_id || data.device_id || data.udid || '');
    if (!naid) {
      const stoken = data.stoken || data.session || data.token || data.st || data.s;
      if (stoken) {
        const byToken = StateManager.findNaidByStoken(String(stoken));
        if (byToken) naid = String(byToken);
      }
    }
    return naid || 'guest';
  }

  function createDefaultObjectives(now) {
    const nextReset = now + 86400;
    return {
      car: {
        _id: 'obj_car_' + now,
        category: 'car',
        type: 'pl',
        current: 0,
        target: 3,
        complete: 0,
        next: nextReset,
        rewarded: false,
        first: true,
        data: new Array(0),
        rewards: new Array(1).fill({
          type: 'sc',
          data: 'sc',
          q: 5000
        })
      },
      mid: {
        _id: 'obj_mid_' + now,
        category: 'mid',
        type: 'ps',
        current: 0,
        target: 8,
        complete: 0,
        next: nextReset,
        rewarded: false,
        first: true,
        data: new Array(0),
        rewards: new Array(1).fill({
          type: 'sc',
          data: 'sc',
          q: 10000
        })
      },
      long: {
        _id: 'obj_long_' + now,
        category: 'long',
        type: 'rw',
        current: 0,
        target: 3,
        complete: 0,
        next: nextReset,
        rewarded: false,
        first: true,
        data: new Array(0),
        rewards: new Array(1).fill({
          type: 'hc',
          data: 'hc',
          q: 10
        })
      }
    };
  }

  function ensureObjectives(state) {
    const now = Math.floor(Date.now() / 1000);
    if (!state.result) state.result = {};
    let objs = state.result.dailyObjectives;
    if (!objs || !objs.car || (objs.car.next && objs.car.next <= now)) {
      objs = createDefaultObjectives(now);
      state.result.dailyObjectives = objs;
    }
    return objs;
  }

  function handleFetch(req, res, body) {
    const naid = resolveNaid(req, body);
    const state = StateManager.loadSave(naid);
    const objs = ensureObjectives(state);
    StateManager.writeSave(state, naid);

    return sendJson(res, {
      ts: Math.floor(Date.now() / 1000),
      result: objs
    });
  }

  function handleReport(req, res, body) {
    const naid = resolveNaid(req, body);
    const state = StateManager.loadSave(naid);
    const objs = ensureObjectives(state);
    if (!state.result.profile) state.result.profile = {};

    const json = safeJSONParse(body, {});
    const updates = (json && json.updates && typeof json.updates === 'object') ? json.updates : {};
    const now = Math.floor(Date.now() / 1000);

    const cats = Object.keys(updates);
    for (let i = 0; i < cats.length; i++) {
      const cat = cats[i];
      const upd = updates[cat];
      const obj = objs[cat];
      if (!obj || !upd) continue;

      const inc = parseInt(upd.n || 0, 10) || 0;
      if (inc > 0 && obj.current < obj.target) {
        obj.current = Math.min(obj.target, obj.current + inc);
        obj.first = false;

        if (obj.current >= obj.target && !obj.rewarded) {
          obj.complete = now;
          obj.rewarded = true;
          const rew = obj.rewards && obj.rewards[0];
          if (rew) {
            if (rew.type === 'sc') {
              state.result.profile.coins = (parseInt(state.result.profile.coins || 0, 10) || 0) + (parseInt(rew.q || 0, 10) || 0);
            } else if (rew.type === 'hc') {
              state.result.profile.gold = (parseInt(state.result.profile.gold || 0, 10) || 0) + (parseInt(rew.q || 0, 10) || 0);
            }
          }
        }
      }
    }

    StateManager.writeSave(state, naid);
    return sendJson(res, {
      ts: now,
      result: objs
    });
  }

  function handleReset(req, res, body) {
    const naid = resolveNaid(req, body);
    const state = StateManager.loadSave(naid);
    const now = Math.floor(Date.now() / 1000);
    if (!state.result) state.result = {};
    state.result.dailyObjectives = createDefaultObjectives(now);
    StateManager.writeSave(state, naid);

    return sendJson(res, {
      ts: now,
      result: state.result.dailyObjectives
    });
  }

  return {
    handleFetch,
    handleReport,
    handleReset
  };
};
