const { sendJson, parseBodyObject, parseRequestUrl } = require('../utils/common');

module.exports = function(deps) {
  const StateManager = deps.StateManager;

  function resolveNaid(req, body) {
    const parsedUrl = parseRequestUrl(req);
    const query = (parsedUrl && parsedUrl.query) || {};
    const data = parseBodyObject(body, parsedUrl);
    let naid = String(data.naid || query.naid || data.openudid || query.openudid || data.player_id || query.player_id || '');
    if (!naid) {
      const stoken = data.stoken || query.stoken || '';
      if (stoken) {
        const byToken = StateManager.findNaidByStoken(String(stoken));
        if (byToken) naid = String(byToken);
      }
    }
    return naid || 'guest';
  }

  
  function mapPrizeItemForVersion(item, isOld) {
    if (!isOld || !item || typeof item !== "object") return item;
    const t = String(item.type || "");
    if (t.startsWith("gs_")) {
      const color = t.slice(3);
      return Object.assign({}, item, { type: "gs", data: color });
    }
    if (t === "fuel_pve" || t === "fuel_pvp") {
      return Object.assign({}, item, { type: "jcan", data: "jcan" });
    }
    return item;
  }

  function isOldClient(naid) {
    if (!StateManager || typeof StateManager.getProfile !== "function") return false;
    const pr = StateManager.getProfile(String(naid));
    const ver = String((pr && pr.clientVersion) || "");
    return Boolean(ver && !ver.startsWith("4."));
  }

  function ensurePrizes(state) {
    if (!state.result) state.result = {};
    if (!Array.isArray(state.result.prizes)) {
      state.result.prizes = new Array(0);
    }
    return state.result.prizes;
  }

  function grantItem(state, item) {
    if (!item) return;
    if (!state.result.profile) state.result.profile = {};
    if (!state.result.inventory) state.result.inventory = {};

    const qty = parseInt(item.q || 0, 10) || 0;
    const rawType = String(item.type || '');
    const MAP_CLAIM_V3 = {
      fuel_pve: "jcan",
      fuel_pvp: "jcan"
    };
    const t = (state && state.result && state.result.profile && String(state.result.profile.clientVersion || "").startsWith("1.") && MAP_CLAIM_V3[rawType]) ? MAP_CLAIM_V3[rawType] : rawType;
    if (t === 'sc') {
      state.result.profile.coins = (parseInt(state.result.profile.coins || 0, 10) || 0) + qty;
    } else if (t === 'hc') {
      state.result.profile.gold = (parseInt(state.result.profile.gold || 0, 10) || 0) + qty;
    } else if (t) {
      state.result.inventory[t] = (parseInt(state.result.inventory[t] || 0, 10) || 0) + qty;
    }
  }

  function handleRefresh(req, res, body) {
    const naid = resolveNaid(req, body);
    const state = StateManager.loadSave(naid);
    const allPrizes = ensurePrizes(state);

    const oldVer = isOldClient(naid);
    const activePrizes = allPrizes
      .filter((p) => p && p.claimed === -1)
      .map((p) => {
        if (!oldVer) return p;
        const copy = Object.assign({}, p);
        if (Array.isArray(copy.items)) {
          copy.items = copy.items.map((it) => mapPrizeItemForVersion(it, true));
        }
        return copy;
      });
    const checkHash = 'prizes_clean_' + activePrizes.length;

    return sendJson(res, {
      ts: Math.floor(Date.now() / 1000),
      result: {
        check: checkHash,
        prizes: activePrizes
      }
    });
  }

  function handleClaim(req, res, body) {
    const parsedUrl = parseRequestUrl(req);
    const data = parseBodyObject(body, parsedUrl);
    const naid = resolveNaid(req, body);
    const state = StateManager.loadSave(naid);
    const allPrizes = ensurePrizes(state);
    const now = Math.floor(Date.now() / 1000);
    const targetId = String(data.id || '');

    const claimedList = [];
    for (let i = 0; i < allPrizes.length; i++) {
      const p = allPrizes[i];
      if (!p || p.claimed !== -1) continue;
      if (targetId && String(p._id) !== targetId) continue;

      p.claimed = now;
      if (Array.isArray(p.items)) {
        for (let j = 0; j < p.items.length; j++) {
          grantItem(state, p.items[j]);
        }
      }
      claimedList.push(p);
    }

    StateManager.writeSave(state, naid);

    return sendJson(res, {
      ts: now,
      result: {
        claimed: claimedList
      }
    });
  }

  function handleClaimAll(req, res, body) {
    const naid = resolveNaid(req, body);
    const state = StateManager.loadSave(naid);
    const allPrizes = ensurePrizes(state);
    const now = Math.floor(Date.now() / 1000);

    const claimedList = [];
    for (let i = 0; i < allPrizes.length; i++) {
      const p = allPrizes[i];
      if (!p || p.claimed !== -1) continue;

      p.claimed = now;
      if (Array.isArray(p.items)) {
        for (let j = 0; j < p.items.length; j++) {
          grantItem(state, p.items[j]);
        }
      }
      claimedList.push(p);
    }

    StateManager.writeSave(state, naid);

    return sendJson(res, {
      ts: now,
      result: {
        claimed: claimedList
      }
    });
  }

  function handleMessengerCount(req, res, body) {
    const naid = resolveNaid(req, body);
    const state = StateManager.loadSave(naid);
    const allPrizes = ensurePrizes(state);
    const activeCount = allPrizes.filter((p) => p && p.claimed === -1).length;

    return sendJson(res, {
      ts: Math.floor(Date.now() / 1000),
      result: activeCount
    });
  }

  function handleMessengerMotd(req, res) {
    return sendJson(res, {
      ts: Math.floor(Date.now() / 1000)
    });
  }

  return {
    handleRefresh,
    handleClaim,
    handleClaimAll,
    handleMessengerCount,
    handleMessengerMotd
  };
};
