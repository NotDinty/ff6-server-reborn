const { sendJson } = require('../utils/common');

function createV4MiscHandler() {
  function handleEventsRefresh(req, res) {
    return sendJson(res, {
      ts: Math.floor(Date.now() / 1000),
      result: {
        check: 'events_ok',
        events: new Array(0)
      }
    });
  }

  function handleObjectivesFetch(req, res) {
    return sendJson(res, {
      ts: Math.floor(Date.now() / 1000),
      result: {
        objectives: {}
      }
    });
  }

  function handleLeaderboards(req, res) {
    return sendJson(res, {
      ts: Math.floor(Date.now() / 1000),
      result: {
        entries: new Array(1).fill({
          uid: '98782409604557215',
          name: 'NotDinty',
          score: 13254,
          rank: 1
        }),
        rank: 1,
        total: 1
      }
    });
  }

  function handleStoreOfferUrl(req, res) {
    return sendJson(res, {
      ts: Math.floor(Date.now() / 1000),
      result: {
        url: ''
      }
    });
  }

  function handleRaceWarsTimeout(req, res) {
    return sendJson(res, {
      ts: Math.floor(Date.now() / 1000),
      result: {
        success: true
      }
    });
  }

  return {
    handleEventsRefresh,
    handleObjectivesFetch,
    handleLeaderboards,
    handleStoreOfferUrl,
    handleRaceWarsTimeout
  };
}

module.exports = createV4MiscHandler;
