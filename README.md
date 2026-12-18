# ⭐ Star Hunt

A simple, self-hosted family reward board. Kids earn stars for good habits and chores, then spend them on rewards you choose. Runs on a Raspberry Pi, a Proxmox LXC, or any small Linux box. No accounts, no cloud, no tracking.

![Kids view](screenshots/kids-view.png)
![Parent mode](screenshots/parent-mode.png)
![Giving stars](screenshots/give-stars.png)

## Features
- One card per child with a live star count and progress toward the next reward
- Parent mode (PIN-protected): give or take stars with a reason, redeem rewards, manage children and rewards
- Updates appear instantly on every open phone, tablet or wall display
- Installable on a phone home screen; works on your home network
- Tiny footprint: Node.js + SQLite, about 100 MB RAM

## Install: native (Debian/Ubuntu, good for a Proxmox LXC)
```bash
git clone https://github.com/StormRoBoT/star-hunt.git
cd star-hunt
sudo ./install.sh
```
Open `http://<server-ip>:3000` and tap **Parent mode** to choose your PIN. Run `sudo ./install.sh` again to update; your data is kept in `/var/lib/star-hunt`.

## Install: Docker
```bash
git clone https://github.com/StormRoBoT/star-hunt.git
cd star-hunt
docker compose up -d --build
```
Data is stored in `./data/stars.db`. (In an LXC, enable **Nesting** and **keyctl** for Docker.)

## Configuration
| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `DB_PATH` | `./data/stars.db` | SQLite file location |
| `PARENT_PIN` | unset | Optional: pre-set the PIN on first start (4 to 8 digits) |

Change the PIN any time from the **Change PIN** button in Parent mode. Forgot it? Stop the app and run `sqlite3 stars.db "DELETE FROM settings WHERE key='pin'"`, then set a new one.

## Security notes
- Built for a trusted home network. The PIN is hashed and wrong guesses are rate-limited, but there is no HTTPS or per-user login.
- The first person to open a fresh install sets the PIN, so do that right after installing.
- For access from outside your home, use Tailscale or a Cloudflare Tunnel instead of opening the port to the internet.

## API
`GET /api/state` is public (read-only). Everything else requires the `x-pin` header.

## License
MIT. See [LICENSE](LICENSE).
