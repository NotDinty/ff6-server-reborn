# ff6-server

**Custom Private Server for Fast & Furious 6: The Game**

> Based on the original **ff6-server** project v0.1.3, extended with full support for **v4.1.2** and **v3.4.1**, live events, online matchmaking, Tej's Crates, and economy systems.

This server is built with Node.js 10+ in mind. Node.js versions 10 to 25 have been tested as working with no issues.<br>
I do not recommend exposing this server to the public web yet, as it is designed primarily for local/private play.

Data saving and loading is stored in `savedata/` (separated into `players/` and `guests/`).<br>
Please make regular backups of your `savedata/` folder.

## Key Additions & Features
- **Full v4.1.2 & v3.4.1 Support**: Automatic client version detection with isolated tuning, car rosters, and 30-day login rewards (`loginrewards`).
- **Live Events (1000-Hour Timer)**: Dynamic **Race Wars** and **Racing Trials** events starting with a 1000-hour countdown upon server boot, complete with persistent win streaks and milestone rewards.
- **Online Racing & AI Opponents**: Class- and target-time-matched opponents with randomized visual styling (paints and wheels).
- **Tej's Crates, Dealership & Economy**: Working Tej's Crates (`/gacha/refresh`, `/gacha/getTokens`), full 6-tier car dealership (including movie/prize cars), free VIP membership, and currency balance validation (`nsf` handling).
- **Account System**: Registration, login, and automatic guest-to-account save migration (`migrateSave`).

---

## Repository Structure
- `server.js`, `handlers/`, `utils/`, `jsonresponses/` — Core server implementation and game data.
- `client/v4.1.2/Assembly-CSharp.dll` — Pre-patched client assembly for **Android Retail Build 4.1.2** configured for local server connection.

---

## Client Setup (`Assembly-CSharp.dll`) & Changing the Server IP (`192.168.1.167`)

You will need to patch the game file you plan on using with your local IP (and replace the SSL certificate in the game asset files if using HTTPS on older builds).

### What Was Modified in `Assembly-CSharp.dll` (Android v4.1.2)
- **60 FPS Unlocked**: Removed the default 30 FPS framerate cap so the game runs smoothly at **60 FPS** on modern Android devices.
- **Custom Server Redirect**: Pointed all Sparx API and CDN endpoints to the local server address (`192.168.1.167`).

The included `client/v4.1.2/Assembly-CSharp.dll` is pre-patched with the local test IP **`192.168.1.167`**. To connect to your own server IP or domain:

1. **Find Your Server IP Address**:
   - Check the local IPv4 address of the device running the server (e.g., `192.168.x.x` via `ifconfig` / `ip a` in Termux or `ipconfig` on Windows).
2. **Edit `Assembly-CSharp.dll`**:
   - Open `client/v4.1.2/Assembly-CSharp.dll` in **dnSpy** (Windows) or an IL/hex editor.
   - Search for all occurrences of **`192.168.1.167`** (in the Sparx endpoint URLs such as `http://192.168.1.167` and `https://192.168.1.167`).
   - Replace **`192.168.1.167`** with your own IP address or domain and save the file *(note: if editing with a hex editor instead of dnSpy, ensure the replacement string is not longer than `192.168.1.167`)*.
3. **Install into the APK**:
   - Open your **v4.1.2** APK with **MT Manager** (Android) or an archive manager on PC.
   - Replace `assets/bin/Data/Managed/Assembly-CSharp.dll` inside the APK with your edited file.
   - Re-sign the APK (in MT Manager: **Function -> Sign**) and install it on your device.

---

### Optional Flags
* `--silent` — entirely silent startup
* `--debuglog` — enable HTTP request logging
* `--ssldebuglog` — enable SSL/TLS logging
* `--filedebuglog [FILE PATH HERE]` — write logs to a file

---

## Versions Tested

* **iOS Developer Build 0.1** – Great compatibility.
* **iOS Developer Build 0.2** – Great compatibility.
* **Android Retail Build 1.0.0** – Great compatibility.
* **Android Retail Build 1.0.4** – Great compatibility.
* **Android Retail Build 1.1.0** – Great compatibility.
* **Android Retail Build 2.0.0** – Great compatibility.
* **Android Retail Build 3.0.0** – Great compatibility.
* **Android Retail Build 3.4.1** – Great compatibility (with Race Wars, Racing Trials & Online).
* **Android Retail Build 3.4.2** – Great compatibility.
* **Android Retail Build 3.5.0** – Good compatibility.
* **Android Retail Build 3.5.2** – Good compatibility.
* **Android Retail Build 3.6.0** – Good compatibility.
* **Android Retail Build 4.0.3** – Good compatibility.
* **Android Retail Build 4.1.2** – Good compatibility (with patched `Assembly-CSharp.dll`).
* **Windows 8.1/WinRT Retail Build 4.1.2** – Experimental.

---

## Credits & Community
- **Original Project & Discord**: https://discord.gg/KMAq2mVaXp
