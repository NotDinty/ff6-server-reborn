const SERVER_BOOT_TS = Math.floor(Date.now() / 1000);
const EVENT_DURATION_1000H = 1000 * 3600;
const { safeJSONParse, sendJson, parseBodyObject } = require('../utils/common');

module.exports = function(deps) {
  const StateManager = deps.StateManager;

  function resolveNaid(data, parsedUrl) {
    let naid = String(data.naid || data.openudid || data.player_id || data.device_id || data.udid || '');

    const pathname = String(parsedUrl && parsedUrl.pathname ? parsedUrl.pathname : '');
    if (!naid && pathname.indexOf('/ds/') === 0) {
      const seg = pathname.split('/')[2];
      if (seg) {
        const byUid = StateManager.findNaidByUid(String(seg));
        if (byUid) naid = String(byUid);
      }
    }

    if (!naid) {
      const stoken = data.stoken || data.session || data.token || data.st || data.s;
      if (stoken) {
        const byToken = StateManager.findNaidByStoken(String(stoken));
        if (byToken) naid = String(byToken);
      }
    }

    if (!naid && data.uid !== undefined && data.uid !== null) {
      const byUid = StateManager.findNaidByUid(String(data.uid));
      if (byUid) naid = String(byUid);
    }

    if (!naid) naid = 'guest';
    return naid;
  }

  function isClientV4(naid) {
    try {
      const pr = StateManager.getProfile(String(naid));
      const ver = String((pr && pr.clientVersion) || '');
      return !ver || ver.startsWith('4.');
    } catch (e) {
      return false;
    }
  }

  return function handleDataStore(req, res, body, parsedUrl) {
    const data = parseBodyObject(body, parsedUrl);
    const naid = resolveNaid(data, parsedUrl);
    const state = StateManager.loadSave(naid);
    const v4 = isClientV4(naid);

    if (req.method === 'POST') {
      const incoming = safeJSONParse(body, null);
      if (incoming && incoming.data && typeof incoming.data === 'object') {
        const prevCoins = state.result && state.result.profile ? state.result.profile.coins : undefined;
        const prevGold = state.result && state.result.profile ? state.result.profile.gold : undefined;
        const prevXp = state.result && state.result.profile ? state.result.profile.xp : undefined;
        const blockedRecently = Boolean(state._blockedPurchaseTs && (Math.floor(Date.now() / 1000) - state._blockedPurchaseTs) <= 15);
        const prevStats = Object.assign({}, (state.result && state.result.stats) || {});

        state.result = StateManager.merge(state.result, incoming.data);

        if (state.result && state.result.profile) {
          if (prevCoins !== undefined) state.result.profile.coins = prevCoins;
          if (prevGold !== undefined) state.result.profile.gold = prevGold;
          if (blockedRecently && prevXp !== undefined) state.result.profile.xp = prevXp;
        }
        if (state.result && state.result.stats && typeof state.result.stats === "object") {
          for (const k of ["WINS", "UNIQUE_WINS", "ONLINE_RACE_WINS", "GAMES_PLAYED"]) {
            const oldVal = parseInt(prevStats[k] || 0, 10) || 0;
            const newVal = parseInt(state.result.stats[k] || 0, 10) || 0;
            if (oldVal > newVal) state.result.stats[k] = oldVal;
          }
        }

        StateManager.writeSave(state, naid);
      }
      return sendJson(res, {
        ts: Math.floor(Date.now() / 1000),
        hash: 'secured',
        check: 'verified'
      });
    }

    if (req.method === 'GET' && v4) {
      const now = Math.floor(Date.now() / 1000);
      if (!state.result) state.result = {};
      state.result.tournaments = {
        id: '133770',
        name: 'Circuit, Drift & Speed',
        starts: SERVER_BOOT_TS,
        ends: Math.max(SERVER_BOOT_TS, Math.floor(Date.now() / 1000)) + EVENT_DURATION_1000H,
        ended: false,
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
        ]
      };
    }

    const out = {};
    const ks = Object.keys(state);
    for (let i = 0; i < ks.length; i++) out[ks[i]] = state[ks[i]];
    out.hash = 'secured';
    out.check = 'verified';
    return sendJson(res, out);
  };
};
