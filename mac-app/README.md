# CAS OS for Mac

CAS OS in its own window, with USB sending to a TI-Nspire built in (Safari can't do USB; this app can).

## Get it
1. On GitHub open **Actions → Build Mac app → Run workflow** (or push a tag like `mac-v1.0.0` to also publish a Release).
2. When it finishes, download **CAS-OS-mac** from the run (a `.dmg` and a `.zip`).
3. Open the `.dmg`, drag **CAS OS** to Applications.

## First launch (the app isn't signed with an Apple developer account)
macOS will say it can't verify the app. Either right-click the app → **Open** → **Open**, or run once in Terminal:

    xattr -cr "/Applications/CAS OS.app"

## Use USB
Plug the calculator in (on its home screen), click **⇄ Calculator → Connect calculator**. No browser prompt: the app picks the TI calculator itself.

## Build it yourself
    npm ci            # in the repo root
    cd mac-app && npm install && npm start

Licence: GPL-3.0-or-later (bundled `vendor/nspirelink`).
