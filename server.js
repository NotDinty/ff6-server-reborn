// guess whos back, back again (it sure isn't the giant server.js)

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const WebSocket = require('ws');

const { safeJSONParse, sendJson, parseBodyObject, parseRequestUrl } = require('./utils/common');
const createLoginRewardsHandler = require('./handlers/loginRewardsHandler');

const createAuthHandler = require('./handlers/authHandler');
const createDataStoreHandler = require('./handlers/dataStoreHandler');
const createSaveHandler = require('./handlers/saveHandler');
const createWalletHandler = require('./handlers/walletHandler');
const createStoreHandler = require('./handlers/storeHandler');
const createInventoryHandler = require('./handlers/inventoryHandler');
const createGachaHandler = require('./handlers/gachaHandler');
const createGachaV6Handler = require('./handlers/gachaV6Handler');
const createOnlineRaceHandler = require('./handlers/onlineRaceHandler');
const createWebsocketHandler = require('./handlers/websocketHandler');
const createObjectivesHandler = require('./handlers/objectivesHandler');
const createV4MiscHandler = require('./handlers/v4MiscHandler');
const createPrizesHandler = require('./handlers/prizesHandler');

const defaultConsoleLoggingEnabled  = false;
const defaultSslDebugLoggingEnabled = false;
const defaultFileLoggingEnabled     = false;
const defaultSilentLoggingEnabled   = false;
const defaultLogFilePath            = 'server.log';
let consoleLoggingEnabled  = defaultConsoleLoggingEnabled;
let sslDebugLoggingEnabled = defaultSslDebugLoggingEnabled;
let fileLoggingEnabled     = defaultFileLoggingEnabled;
let silentLoggingEnabled   = defaultSilentLoggingEnabled;
let logFilePath = defaultLogFilePath;

const args = process.argv.slice(2);

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--debuglog') {
    consoleLoggingEnabled = true;
  }

  if (args[i] === '--ssldebuglog') {
    sslDebugLoggingEnabled = true;
  }

  if (args[i] === '--filedebuglog') {
    fileLoggingEnabled = true;

    if (args[i + 1] && args[i + 1].indexOf('--') !== 0) {
      logFilePath = args[i + 1];
      i++;
    }
  }

  if (args[i] === '--silent') {
    silentLoggingEnabled = true;
  }
}

function timestamp() {
  return new Date().toISOString();
}

function pretty(obj) {
  try {
    return JSON.stringify(obj, null, 2);
  } catch (e) {
    return String(obj);
  }
}

// you can set file name here if you want for the file log
const logStream = fileLoggingEnabled && !silentLoggingEnabled
  ? fs.createWriteStream(logFilePath, { flags: 'a' })
  : null;

function writeLog(level, msg, toStdErr = false) {
  if (silentLoggingEnabled) return;

  const line = `[${timestamp()}] [${level}] ${msg}\n`;

  if (consoleLoggingEnabled) {
    if (toStdErr) process.stderr.write(line);
    else          process.stdout.write(line);
  }

  if (fileLoggingEnabled && logStream) {
    logStream.write(line);
  }
}

function writeStartupLog(level, msg, toStdErr = false) {
  if (silentLoggingEnabled) return;

  const line = `[${timestamp()}] [${level}] ${msg}\n`;

  if (toStdErr) process.stderr.write(line);
  else          process.stdout.write(line);

  if (fileLoggingEnabled && logStream) {
    logStream.write(line);
  }
}

function logInfo(message) {
  writeLog('INFO', message, false);
}

function logError(message) {
  writeLog('ERROR', message, true);
}

function logStartupInfo(message) {
  writeStartupLog('INFO', message, false);
}

function logStartupError(message) {
  writeStartupLog('ERROR', message, true);
}

function logSslInfo(message) {
  if (sslDebugLoggingEnabled) logInfo(message);
}

function logSslError(message) {
  if (sslDebugLoggingEnabled) logError(message);
}

logStartupInfo('FF6 Custom Server v0.1.3');
logStartupInfo('NOTE: This server is very unfinished, development is still underway.');
logStartupInfo(`Console logging is ${consoleLoggingEnabled ? 'ENABLED' : 'DISABLED'}`);
logStartupInfo(`SSL logging is ${sslDebugLoggingEnabled ? 'ENABLED' : 'DISABLED'}`);
logStartupInfo(`File logging is ${fileLoggingEnabled    ? 'ENABLED' : 'DISABLED'}`);
logStartupInfo('Server is starting...');

// read the certificate and private key, need this for HTTPS ingame but you can also just use HTTP.
// if you do decide to use HTTPS you will need to replace the certificate in the client's assets.
const serverConfig = {
  key: fs.readFileSync('localhost.key'),
  cert: fs.readFileSync('localhost.crt'),

  // allow tls 1.0 to 1.2
  minVersion: 'TLSv1',
  maxVersion: 'TLSv1.2',

  ciphers: [
    // best suites for new clients that support them
    'ECDHE-RSA-AES128-GCM-SHA256',
    'ECDHE-RSA-AES256-GCM-SHA384',
    'ECDHE-RSA-AES128-SHA256',
    'ECDHE-RSA-AES256-SHA384',
    'ECDHE-RSA-CHACHA20-POLY1305',

    // for older clients
    'ECDHE-RSA-AES128-SHA',
    'ECDHE-RSA-AES256-SHA',

    // dhe if no ecdhe support on the client
    'DHE-RSA-AES128-SHA',
    'DHE-RSA-AES256-SHA',

    // last resort for really old clients
    'AES128-SHA',
    'AES256-SHA',

    // needed for TLS 1.0
    '@SECLEVEL=0'
  ].join(':'),

  honorCipherOrder: true
};

const SAVE_DIR = path.join(__dirname, 'savedata');
const RESPONSES_DIR = path.join(__dirname, 'jsonresponses');
const SAVE_FILE = 'save.json';
const PROFILE_FILE = 'profile.json';

try { if (!fs.existsSync(SAVE_DIR)) fs.mkdirSync(SAVE_DIR, { recursive: true }); } catch (e) {}
try { if (!fs.existsSync(RESPONSES_DIR)) fs.mkdirSync(RESPONSES_DIR, { recursive: true }); } catch (e) {}

const StateManager = createSaveHandler.createStateManager({
  SAVE_DIR,
  SAVE_FILE,
  PROFILE_FILE,
  logError
});

const handleAuth = createAuthHandler({ StateManager, SAVE_DIR });
const handleDataStore = createDataStoreHandler({ StateManager });
const handleConnection = createWebsocketHandler({ logInfo, logError, StateManager });
const handleCarsSave = createSaveHandler({ StateManager, broadcast: (msg) => handleConnection.broadcast(msg) });
const walletHandlers = createWalletHandler({ StateManager });
const handleStoreVerifyPayout = createStoreHandler({ StateManager, RESPONSES_DIR });
const handleInventory = createInventoryHandler({ StateManager });
const gachaV6 = createGachaV6Handler({ StateManager });
const objectives = createObjectivesHandler({ StateManager });
const onlineRaceHandlers = createOnlineRaceHandler({ StateManager });
const prizesHandler = createPrizesHandler({ StateManager });
const v4Misc = createV4MiscHandler();

const handleGacha = createGachaHandler({
  StateManager,
  RESPONSES_DIR,
  handleCarsSave,
  getWsServers: () => ({ wss: wssServer, ws: wsServer }),
  logInfo,
  logError
});

// new fancy logging stuff, looks prettier
function logRequest(req, body) {
  if (req.url === '/bugs') return;

  const isHttps = !!req.socket.encrypted;
  const tlsProtocol = isHttps && req.socket.getProtocol ? req.socket.getProtocol() : null;
  const tlsCipher = isHttps && req.socket.getCipher ? req.socket.getCipher() : null;

  const lines = [
    isHttps ? '─── HTTPS Request ───' : '─── HTTP Request ───',
    `Method : ${req.method}`,
    `URL    : ${req.url}`,
    ...(isHttps ? [
      `TLS    : ${tlsProtocol || '<unknown>'}`,
      `Cipher : ${tlsCipher && tlsCipher.name ? tlsCipher.name : '<unknown>'}`
    ] : []),
    `Headers: ${pretty(req.headers)}`,
    `Body   : ${body || '<empty>'}`,
    '────────────────────'
  ].join('\n');

  logInfo(lines);
}

function handleJsonResponse(filePath, res) {
  try {
    const data = fs.readFileSync(filePath, 'utf8');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(data);
  } catch (err) {
    logError(`Error reading ${filePath}: ${err.message}`);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: err.message }));
  }
}

function logBugsRequest(body) {
  let parsed;
  try {
    parsed = JSON.parse(body);
  } catch (err) {
    logError(`Error parsing /bugs payload: ${err.message}`);
    return;
  }

  const entry = {
    timestamp: new Date().toISOString(),
    body: parsed
  };

  fs.readFile('bugs.json', 'utf8', (err, data) => {
    let logs = [];

    if (!err && data && String(data).trim().length) {
      try {
        const existing = JSON.parse(data);
        if (Array.isArray(existing)) logs = existing;
      } catch (e) {
        logs = [];
      }
    }

    logs.push(entry);

    fs.writeFile('bugs.json', JSON.stringify(logs, null, 2), (err2) => {
      if (err2) {
        logError(`Failed to write bugs.json: ${err2.message}`);
      } else {
        logInfo('/bugs payload appended to bugs.json');
      }
    });
  });
}

function handleBugs(req, res, body) {
  logBugsRequest(body);
  res.writeHead(200, { 'Content-Type': 'application/json' });
  return res.end(JSON.stringify({ ts: Math.floor(Date.now() / 1000) }));
}

// routes
const routes = [
  { path: '/loginrewards/fetch', handler: (req, res, body) => loginRewards.handleFetch(req, res, body) },
  { path: '/loginrewards/claim', handler: (req, res, body) => loginRewards.handleClaim(req, res, body) },
  
  { path: '/currency/energyToken', handler: (req, res, body, parsedUrl, pathname) => walletHandlers.handleCurrency(req, res, body, pathname) },
  { path: '/racewars/report', handler: (req, res, body, parsedUrl) => onlineRaceHandlers.handleRaceWarsReport(req, res, body, parsedUrl) },  
  { path: '/racewars/getOpponent',      handler: (req, res, body, parsedUrl) => onlineRaceHandlers.handleRaceWarsOpponent(req, res, body, parsedUrl) },
  { path: '/racewars/opponent',         handler: (req, res, body, parsedUrl) => onlineRaceHandlers.handleRaceWarsOpponent(req, res, body, parsedUrl) },
  { path: '/racewars/timeout',          handler: (req, res) => v4Misc.handleRaceWarsTimeout(req, res) },
  { path: '/inventory/purchase',        handler: (req, res, body) => handleInventory(req, res, body, '/inventory/purchase') },
  { path: '/gacha/refresh',             handler: (req, res) => gachaV6.handleRefresh(req, res) },
  { path: '/gacha/getTokens', handler: (req, res, body, parsedUrl, pathname) => { const q = (parsedUrl && parsedUrl.query) || {}; if (String(q.api || "") === "3") return handleGacha(req, res, body, parsedUrl, pathname); return gachaV6.handleGetTokens(req, res, body); } },
  { path: '/gacha/pick', handler: (req, res, body, parsedUrl, pathname) => { const q = (parsedUrl && parsedUrl.query) || {}; if (String(q.api || "") === "3" || String(body || "").indexOf("\"api\":3") !== -1) return handleGacha(req, res, body, parsedUrl, pathname); return gachaV6.handlePick(req, res, body); } },
  { path: '/objectives/fetch',          handler: (req, res, body) => objectives.handleFetch(req, res, body) },
   { path: '/objectives/report',         handler: (req, res, body) => objectives.handleReport(req, res, body) },
  { path: '/events/refresh',            handler: (req, res) => v4Misc.handleEventsRefresh(req, res) },
  { path: '/leaderboards/',             handler: (req, res) => v4Misc.handleLeaderboards(req, res) },
  { path: '/store/offerurl',            handler: (req, res) => v4Misc.handleStoreOfferUrl(req, res) },
  { path: '/objectives/reset',          handler: (req, res, body) => objectives.handleReset(req, res, body) },
  { path: '/inventory/add',             handler: (req, res, body, parsedUrl, pathname) => handleInventory(req, res, body, pathname) },
  { path: '/inventory/use',             handler: (req, res, body, parsedUrl, pathname) => handleInventory(req, res, body, pathname) },
  { path: '/inventory',                 handler: (req, res, body, parsedUrl, pathname) => handleInventory(req, res, body, pathname) },
  { path: '/motd/status',               handler: (req, res) => handleJsonResponse('jsonresponses/motdstatus.json', res) },
  { path: '/carinfo/getCarTokenCosts',  handler: (req, res, body, parsedUrl, pathname) => handleGacha.handleCarTokenCosts(req, res, body, parsedUrl, pathname) },
  { path: '/carinfo/check',             handler: (req, res) => handleJsonResponse('jsonresponses/carinfocheck.json', res) },
  { path: '/carinfo',                   handler: (req, res) => handleJsonResponse('jsonresponses/carinfo.json', res) },
  { path: '/cars/save',                 handler: (req, res, body) => handleCarsSave(req, res, body) },
  { path: '/cars/find',                 handler: (req, res, body, parsedUrl) => onlineRaceHandlers.handleFindCars(req, res, body, parsedUrl) },

  { path: '/cars/buyCarWithCurrency',   handler: (req, res, body, parsedUrl, pathname) => handleCarsSave.handleBuyCarWithCurrency(req, res, body, parsedUrl, pathname) },
  { path: '/cars/buyCarWithTokens',    handler: (req, res, body, parsedUrl, pathname) => handleGacha(req, res, body, parsedUrl, pathname) },
  { path: '/cars',                      handler: (req, res, body, parsedUrl) => handleCarsSave.handleCarsList(req, res, body, parsedUrl) },
  { path: '/carupgrades/partUpgrade',   handler: (req, res, body, parsedUrl, pathname) => handleCarsSave.handleCarUpgrades(req, res, body, parsedUrl, pathname) },
  { path: '/carupgrades/prestigeCar',   handler: (req, res, body, parsedUrl, pathname) => handleCarsSave.handleCarUpgrades(req, res, body, parsedUrl, pathname) },
  { path: '/carupgrades/visualUpgrade', handler: (req, res, body, parsedUrl, pathname) => handleCarsSave.handleCarUpgrades(req, res, body, parsedUrl, pathname) },
  { path: '/content',                   handler: (req, res) => handleJsonResponse('jsonresponses/info.json', res) },
  { path: '/auth/init',                 handler: (req, res) => handleJsonResponse('jsonresponses/authinit.json', res) },
  { path: '/kabam/register',            handler: (req, res, body, parsedUrl) => handleAuth(req, res, body, parsedUrl) },
  { path: '/kabam/upgrade',             handler: (req, res, body, parsedUrl) => handleAuth(req, res, body, parsedUrl) },
  { path: '/kabam/guest',               handler: (req, res, body, parsedUrl) => handleAuth(req, res, body, parsedUrl) },
  { path: '/kabam/login',               handler: (req, res, body, parsedUrl) => handleAuth(req, res, body, parsedUrl) },
  { path: '/kabam/name',                handler: (req, res, body, parsedUrl) => handleAuth.handleKabamName(req, res, body, parsedUrl) },
  { path: '/tuning', handler: (req, res, body, parsedUrl) => {
      const q = (parsedUrl && parsedUrl.query) || {};
      const stoken = String(q.stoken || "");
      const naid = stoken ? StateManager.findNaidByStoken(stoken) : null;
      const pr = naid ? StateManager.getProfile(String(naid)) : null;
      const ver = String((pr && pr.clientVersion) || q.version || "");
      const isV4 = !ver || ver.startsWith("4.");
      if (isV4) return handleJsonResponse("jsonresponses/tuning.json", res);
      try {
        const obj = JSON.parse(fs.readFileSync("jsonresponses/tuning.json", "utf8"));
        const t = obj && obj.result && obj.result[0] && obj.result[0].tuning;
        if (t) {
          delete t.rwdriftdiff;
          delete t.difficultyharddrift;
          delete t.perfectlaunchboostduration;
          delete t.perfectlaunchboosttorque;
          delete t.perfectdriftboosttorque;
        }
        res.writeHead(200, { "Content-Type": "application/json" });
        return res.end(JSON.stringify(obj));
      } catch (e) {
        return handleJsonResponse("jsonresponses/tuning.json", res);
      }
    } },
  { path: '/wallet/debit',              handler: (req, res, body) => walletHandlers.handleWalletDebit(req, res, body) },
  { path: '/wallet/credit',             handler: (req, res, body) => walletHandlers.handleWalletCredit(req, res, body) },
  { path: '/wallet/balance',            handler: (req, res, body, parsedUrl, pathname) => walletHandlers.handleWalletBalance(req, res, body, pathname) },
  { path: '/wallet',                    handler: (req, res, body, parsedUrl, pathname) => walletHandlers.handleWalletBalance(req, res, body, pathname) },
  { path: '/currency/debit',            handler: (req, res, body, parsedUrl, pathname) => walletHandlers.handleCurrency(req, res, body, pathname) },
  { path: '/currency/credit',           handler: (req, res, body, parsedUrl, pathname) => walletHandlers.handleCurrency(req, res, body, pathname) },
  { path: '/gacha/getTokens',           handler: (req, res, body, parsedUrl, pathname) => handleGacha(req, res, body, parsedUrl, pathname) },
  { path: '/gacha/getSet',              handler: (req, res, body, parsedUrl, pathname) => handleGacha(req, res, body, parsedUrl, pathname) },
  { path: '/gacha/getRewardCars',       handler: (req, res, body, parsedUrl, pathname) => handleGacha(req, res, body, parsedUrl, pathname) },
  { path: '/gacha/getTables',           handler: (req, res, body, parsedUrl, pathname) => handleGacha(req, res, body, parsedUrl, pathname) },
  { path: '/gacha/getAttractImages',    handler: (req, res, body, parsedUrl, pathname) => handleGacha(req, res, body, parsedUrl, pathname) },
  { path: '/gacha/pick',                handler: (req, res, body, parsedUrl, pathname) => handleGacha(req, res, body, parsedUrl, pathname) },
  { path: '/gacha/buyCarWithTokens',    handler: (req, res, body, parsedUrl, pathname) => handleGacha(req, res, body, parsedUrl, pathname) },
  { path: '/util/ping',                 handler: (req, res, body, parsedUrl) => handleAuth.handlePing(req, res, body, parsedUrl) },
  { path: '/store/payouts', handler: (req, res, body, parsedUrl, pathname) => { const q = (parsedUrl && parsedUrl.query) || {}; if (q.version && !String(q.version).startsWith("4.") && fs.existsSync("./jsonresponses/store_payouts.json")) { res.writeHead(200, { "Content-Type": "application/json" }); return res.end(fs.readFileSync("./jsonresponses/store_payouts.json", "utf8")); } return handleStoreVerifyPayout.handleStorePayouts(req, res, body, parsedUrl, pathname); } },
  { path: '/store/verify-payout',       handler: (req, res, body, parsedUrl, pathname) => handleStoreVerifyPayout(req, res, body, parsedUrl, pathname) },
  { path: '/tournaments/latest', handler: (req, res, body, parsedUrl) => { const q = (parsedUrl && parsedUrl.query) || {}; const st = String(q.stoken || ""); const nid = st ? StateManager.findNaidByStoken(st) : null; const pr = nid ? StateManager.getProfile(String(nid)) : null; const ver = String((pr && pr.clientVersion) || q.version || ""); const isOld = ver && !ver.startsWith("4."); if (isOld) return handleJsonResponse("jsonresponses/tournamentslatest_old.json", res); return onlineRaceHandlers.handleTournamentsLatest(req, res); } },

  { path: '/racewars/latest',        handler: (req, res, body, parsedUrl) => onlineRaceHandlers.handleRaceWarsLatest(req, res, body, parsedUrl) },
  { path: '/racewars/myInfo',        handler: (req, res, body, parsedUrl) => onlineRaceHandlers.handleRaceWarsMyInfo(req, res, body, parsedUrl) },
  { path: '/prizes/refresh',   handler: (req, res, body) => prizesHandler.handleRefresh(req, res, body) },
  { path: '/prizes/claimall',  handler: (req, res, body) => prizesHandler.handleClaimAll(req, res, body) },
  { path: '/prizes/claim',     handler: (req, res, body) => prizesHandler.handleClaim(req, res, body) },
  { path: '/messenger/count',  handler: (req, res) => prizesHandler.handleMessengerCount(req, res) },
  { path: '/messenger/motd',   handler: (req, res) => prizesHandler.handleMessengerMotd(req, res) },

  { path: '/web/webViewTabs',           handler: (req, res) => handleJsonResponse('jsonresponses/webviewtabs.json', res) },
  { path: '/push/token',                handler: (req, res) => handleConnection.handlePushToken(req, res) }
];


// handle HTTP/HTTPS requests
function handleRequest(req, res) {
  let body = '';
  req.on('data', chunk => body += chunk.toString());
  req.on('end', () => {
    logRequest(req, body);

    const parsedUrl = parseRequestUrl(req);
    const pathname = parsedUrl && parsedUrl.pathname ? parsedUrl.pathname : req.url;

    // log POST requests to /bugs to a JSON file
    if (req.method === 'POST' && pathname === '/bugs') {
      return handleBugs(req, res, body);
    }

    // check if the request is for index page
    if (pathname === '/') {
      try {
        const html = fs.readFileSync('index.html', 'utf8');
        res.writeHead(200, { 'Content-Type': 'text/html' });
        return res.end(html);
      } catch (err) {
        logError(`Error reading index.html: ${err.message}`);
        res.writeHead(500);
        return res.end(`Error: ${err.message}`);
      }
    }

    if (pathname === '/guest' || pathname.indexOf('/guest/') === 0 || pathname === '/register' || pathname.indexOf('/register/') === 0) {
      return handleAuth(req, res, body, parsedUrl);
    }

    if (pathname.indexOf('/ds/') === 0) {
      if (req.method === 'POST' || req.method === 'GET') return handleDataStore(req, res, body, parsedUrl);
    }

    const route = routes.find(r => pathname.startsWith(r.path));
    if (route) {
      return route.handler(req, res, body, parsedUrl, pathname);
    }

    res.end(JSON.stringify({ ts: Math.floor(Date.now() / 1000) }));
  });
}

// create HTTPS server
const httpsServer = https.createServer(serverConfig, handleRequest);

let tlsConnectionId = 0;

function formatRemote(socket) {
  if (!socket) return '<unknown>';

  const s = socket._parent || socket.socket || socket;
  return `${s.remoteAddress || '<unknown-ip>'}:${s.remotePort || '<unknown-port>'}`;
}

function getSocketInfo(socket) {
  const s = socket || {};
  const parent = s._parent || s.socket || {};

  return {
    id: s._ff6TlsConnectionId || parent._ff6TlsConnectionId || '?',
    remote: s._ff6Remote || parent._ff6Remote || formatRemote(socket)
  };
}

function formatTlsDetails(socket) {
  if (!socket || !socket.encrypted) return '<no tls details>';

  let protocol = '<unknown>';
  let cipher = '<unknown>';

  try {
    protocol = socket.getProtocol ? socket.getProtocol() : '<unknown>';
  } catch (e) {}

  try {
    const c = socket.getCipher ? socket.getCipher() : null;
    cipher = c && c.name ? c.name : '<unknown>';
  } catch (e) {}

  return `${protocol} ${cipher}`;
}

httpsServer.on('connection', socket => {
  const id = ++tlsConnectionId;
  const remote = formatRemote(socket);

  socket._ff6TlsConnectionId = id;
  socket._ff6Remote = remote;

  logSslInfo(`HTTPS TCP Connection #${id} from ${remote}`);
});

httpsServer.on('tlsClientError', (err, socket) => {
  const info = getSocketInfo(socket);
  logSslError(`TLS Client Error #${info.id} from ${info.remote}: ${err.message}`);
});

httpsServer.on('clientError', (err, socket) => {
  if (err && err.code === 'ECONNRESET') return;

  const info = getSocketInfo(socket);
  logSslError(`HTTPS Client Error #${info.id} from ${info.remote}: ${err.message}`);
});

httpsServer.on('secureConnection', socket => {
  const info = getSocketInfo(socket);
  logSslInfo(`TLS Connection #${info.id} from ${info.remote}: ${formatTlsDetails(socket)}`);
});

httpsServer.listen(443, () => logStartupInfo('HTTPS listening on port 443'));

// create HTTP server
const httpServer = http.createServer(handleRequest);
httpServer.listen(80, () => logStartupInfo('HTTP listening on port 80'));

// create WebSocket servers
const wssServer = new WebSocket.Server({ noServer: true });
const wsServer  = new WebSocket.Server({ noServer: true });

// handle WebSocket connections, i need to look more into what websockets actually do later, but for now loopback works.
httpsServer.on('upgrade', (req, sock, head) => {
  const parsedUrl = parseRequestUrl(req);
  const pathname = parsedUrl && parsedUrl.pathname ? parsedUrl.pathname : req.url;
  if (pathname === '/push/token') {
    logInfo(`WSS Upgrade: ${req.method} ${req.url}`);
    wssServer.handleUpgrade(req, sock, head, ws => handleConnection(ws, true, req));
  } else {
    sock.destroy();
  }
});

httpServer.on('upgrade', (req, sock, head) => {
  const parsedUrl = parseRequestUrl(req);
  const pathname = parsedUrl && parsedUrl.pathname ? parsedUrl.pathname : req.url;
  if (pathname === '/push/token') {
    logInfo(`WS Upgrade: ${req.method} ${req.url}`);
    wsServer.handleUpgrade(req, sock, head, ws => handleConnection(ws, false, req));
  } else {
    sock.destroy();
  }
});

httpServer.keepAliveTimeout = 60000;
httpsServer.keepAliveTimeout = 60000;

if (httpServer.headersTimeout !== undefined) httpServer.headersTimeout = 65000;
if (httpsServer.headersTimeout !== undefined) httpsServer.headersTimeout = 65000;

logStartupInfo('Server is running...');

// clean up ur mess
process.on('exit', () => {
  if (logStream) logStream.end();
});
