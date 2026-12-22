# Hosting on a RackNerd VPS at ielts.sifatniloy.xyz

The setup this guide builds:

```
Browser ──HTTPS──> Caddy (ports 80/443, automatic certificate) ──> Next.js app on 127.0.0.1:3000 (pm2)
                                                                     └── data/ (your results, recordings, tests)
```

Sign-in is Google via Firebase. Only the emails in `ALLOWED_EMAILS` can get in; everyone else is stopped at the sign-in page,
and the API refuses requests without a valid session.

Time needed: about 45 minutes. Commands in **PowerShell** run on your PC; all other commands run on the VPS.

---

## 1. Set up Firebase sign-in (on your PC, about 10 minutes)

1. Open <https://console.firebase.google.com>, click **Create a project**, name it (for example `ielts-mock`).
   Google Analytics isn't needed, so you can turn it off.
2. In the left menu: **Build → Authentication → Get started**.
3. Open the **Sign-in method** tab, choose **Google**, switch it **on**, pick your support email, and click **Save**.
4. Open the **Settings** tab → **Authorized domains** → **Add domain** → `ielts.sifatniloy.xyz`.
   (`localhost` is already in the list, so local testing works too.)
5. Click the gear icon → **Project settings** → **General** → **Your apps** → the **Web** icon `</>`.
   Register an app (any nickname, no Firebase Hosting). It shows a `firebaseConfig` block.
6. Copy these four values into your local `.env`:

   ```env
   NEXT_PUBLIC_FIREBASE_API_KEY=...        # apiKey
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...    # authDomain, e.g. ielts-mock-1234.firebaseapp.com
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=...     # projectId
   NEXT_PUBLIC_FIREBASE_APP_ID=...         # appId
   ALLOWED_EMAILS=your.gmail@gmail.com
   AUTH_SECRET=
   ```

7. Make the `AUTH_SECRET` (PowerShell, in the project folder), then paste the output after `AUTH_SECRET=`:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```

8. **Test it locally first.** Restart `npm run dev` and open <http://localhost:3000>. You should land on the sign-in page.
   Sign in with your Google account and you're in. If you try another Google account, it should say it has no access.

> The Firebase web config is not secret: Google designs it to be visible in the browser. What protects the site is the
> allowlist and `AUTH_SECRET`, which never leave the server. Keep `.env` out of git (it already is).

## 2. Push the code to GitHub (PowerShell)

```powershell
cd D:\CODES\IELTS-MOCK
git add -A
git commit -m "Add Google sign-in, auto-stocked tests and VPS deployment files"
git push
```

`.env` and `data/` are git-ignored, so your keys and results are not uploaded. You'll copy them to the server separately.

## 3. Point the domain at the VPS

Get the VPS **IP address** and **root password** from your RackNerd welcome email (or the RackNerd control panel).

Wherever `sifatniloy.xyz`'s DNS is managed (your registrar, or Cloudflare), add a record:

| Type | Name    | Value            | TTL  |
|------|---------|------------------|------|
| A    | `ielts` | your VPS IPv4    | Auto |

If the DNS is on Cloudflare, set the record to **DNS only** (grey cloud) for now, so Caddy can get its certificate.

Check it from PowerShell. After a few minutes it should print your VPS IP:

```powershell
Resolve-DnsName ielts.sifatniloy.xyz
```

## 4. Prepare the server

In the RackNerd panel, make sure the OS is **Ubuntu 24.04** (or 22.04); reinstall it there if needed. Then connect:

```powershell
ssh root@YOUR_VPS_IP
```

Everything below runs on the VPS as `root` until step 5.

```bash
# Updates and basic tools
apt update && apt upgrade -y
apt install -y git curl ufw

# Firewall: allow SSH and web traffic only
ufw allow OpenSSH
ufw allow 80,443/tcp
ufw --force enable

# 2 GB swap. Building Next.js on a 1–2 GB VPS needs it.
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab

# Node.js 24 LTS and pm2
curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
apt install -y nodejs
npm install -g pm2
node -v    # should print v24.x

# Caddy web server (official repository)
apt install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
apt update && apt install -y caddy

# A normal user to run the app (safer than root)
adduser --disabled-password --gecos "" ielts
pm2 startup systemd -u ielts --hp /home/ielts     # starts the app again after a reboot
```

## 5. Download the app

Switch to the app user:

```bash
su - ielts
```

**If the GitHub repo is public:**

```bash
git clone https://github.com/SifatNiloy/Ielts-mock-platform.git app
```

**If it is private**, give the server a read-only deploy key:

```bash
ssh-keygen -t ed25519 -C ielts-vps -f ~/.ssh/id_ed25519 -N ""
cat ~/.ssh/id_ed25519.pub
```

Copy the line it prints. On GitHub, open the repo → **Settings → Deploy keys → Add deploy key**, paste it, leave
"Allow write access" **off**, and save. Then:

```bash
git clone git@github.com:SifatNiloy/Ielts-mock-platform.git app    # answer "yes" to the fingerprint question
```

Then type `exit` to go back to root.

## 6. Copy your `.env` and your existing progress (PowerShell)

Open a **new PowerShell window on your PC** (keep the SSH one open):

```powershell
cd D:\CODES\IELTS-MOCK
scp .env root@YOUR_VPS_IP:/home/ielts/app/.env

# Optional: bring your results, recordings and generated tests along
tar -czf data.tgz data
scp data.tgz root@YOUR_VPS_IP:/home/ielts/app/
Remove-Item data.tgz
```

Back in the SSH window (as root):

```bash
cd /home/ielts/app
[ -f data.tgz ] && tar -xzf data.tgz && rm data.tgz
chown -R ielts:ielts /home/ielts/app
chmod 600 .env
nano .env
```

In `nano`, check that the Firebase, `ALLOWED_EMAILS` and `AUTH_SECRET` lines are filled in. Delete the three `WHISPER_*` lines:
the VPS has no GPU, so Speaking uses Groq, with Gemini as backup. Save with `Ctrl+O`, `Enter`, then quit with `Ctrl+X`.

## 7. Build and start the app

```bash
su - ielts
cd ~/app
npm ci
npm run build          # 2–5 minutes on a small VPS
pm2 start ecosystem.config.cjs
pm2 save
curl -sI http://127.0.0.1:3000/login | head -1     # expect: HTTP/1.1 200 OK
exit
```

## 8. Turn on HTTPS (as root)

```bash
cp /home/ielts/app/deploy/Caddyfile /etc/caddy/Caddyfile
systemctl reload caddy
journalctl -u caddy -n 30 --no-pager    # look for "certificate obtained successfully"
```

Open **<https://ielts.sifatniloy.xyz>**. You should see the sign-in page with a padlock in the address bar.
Sign in, open **Speaking** and allow the microphone when the browser asks. It works on your phone too.

## 9. Daily backups (as the `ielts` user)

```bash
su - ielts
crontab -e      # pick nano if asked, then add this line at the bottom:
```

```
30 3 * * * bash /home/ielts/app/deploy/backup.sh
```

Every night at 03:30 this saves `data/` to `/home/ielts/backups/` and keeps 14 days. Now and then, download a copy to your PC
(PowerShell), so a VPS problem can't lose your history:

```powershell
scp root@YOUR_VPS_IP:/home/ielts/backups/ielts-data-2027-01-15.tar.gz D:\Backups\
```

---

## Updating later

Make and test changes on your PC, `git push`, then on the VPS:

```bash
su - ielts
cd ~/app && bash deploy/update.sh
```

If you change any `NEXT_PUBLIC_*` value in `.env`, run the update script too: those values are built into the page.

## Useful commands

| What | Command (as `ielts`) |
|---|---|
| Is it running? | `pm2 status` |
| Live logs | `pm2 logs ielts` |
| Restart | `pm2 restart ielts` |
| Caddy logs (as root) | `journalctl -u caddy -f` |
| Disk space | `df -h` and `du -sh ~/app/data` |

## If something goes wrong

| Symptom | Fix |
|---|---|
| Page says "Sign-in is not set up…" | A sign-in value is missing from `.env` (the message names it). Fill it in, then `bash deploy/update.sh`. |
| Google pop-up: "unauthorized domain" | Firebase → Authentication → Settings → Authorized domains → add `ielts.sifatniloy.xyz`. |
| "… does not have access to this site" | That email isn't in `ALLOWED_EMAILS`. Add it (comma-separated) and `pm2 restart ielts --update-env`. |
| `npm run build` stops with "Killed" | Not enough memory. Check the swap with `free -h` (step 4). |
| Browser can't reach the site / no padlock | DNS not pointing at the VPS yet (`Resolve-DnsName`), the Cloudflare cloud is orange, or ports 80/443 are closed (`ufw status`). Then `systemctl reload caddy`. |
| Microphone blocked | Only works over `https://`. Also check the browser's site settings for the microphone. |
| Speaking marking slow or failing | `pm2 logs ielts`. Look for `[stt]` lines. Check the Groq key and limits at console.groq.com. |
