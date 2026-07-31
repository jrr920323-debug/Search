# OmniSearch on Android

This runs the real app **on your phone**. Nothing is hosted, nothing is
exposed to the internet, and no account is needed. Android can't run a
Node.js server on its own, so it runs inside Termux — a terminal app.

Setup is a one-time thing. After that, launching takes two taps.

---

## 1. Install Termux

Install it from **F-Droid**, not the Play Store:

https://f-droid.org/en/packages/com.termux/

The Play Store version is abandoned and will fail on the steps below. If you
already have that one, uninstall it first.

## 2. Give Termux access to your files

Open Termux and run:

```bash
termux-setup-storage
```

Tap **Allow** when Android asks. This is what lets Termux see your Downloads
folder.

## 3. Install the tools

```bash
pkg update -y && pkg install -y nodejs unzip
```

This downloads ~50 MB. Use Wi-Fi.

## 4. Unpack the app

Assuming you downloaded `omnisearch-android.zip` to your Downloads folder:

```bash
cd ~
unzip ~/storage/downloads/omnisearch-android.zip
cd omnisearch
```

## 5. Start it

```bash
bash start.sh
```

Leave Termux running, switch to your browser, and go to:

**http://localhost:3000**

To stop the server, return to Termux and press `Ctrl + C`.

---

## Launching it again later

```bash
cd ~/omnisearch && bash start.sh
```

Add it to your home screen with the **Termux:Widget** add-on if you want a
one-tap launcher.

---

## Notes

- **Your Brave API key is already in the `.env` file** in this folder. That
  makes it work immediately, but it also means you shouldn't hand this zip
  to anyone else — they'd be spending your API quota. Rotate the key at
  https://brave.com/search/api/ if it ever leaks.
- **The server only listens on your phone.** `localhost` is not reachable
  from other devices, so nothing here is published to the internet.
- **Battery:** Android may kill Termux in the background to save power. If
  the page stops loading, switch back to Termux and check it's still
  running. Disabling battery optimisation for Termux in Android settings
  prevents this.
- **DuckDuckGo may work better for you than it does for me.** It blocks
  datacenter IPs, which is where this was built and tested — so it failed
  there. From a phone on mobile data or home Wi-Fi it will likely work,
  which means an extra web engine for free.
- **Safe Mode is on by default** and turning it off requires an age
  confirmation. See the main README for what that does and doesn't cover.
