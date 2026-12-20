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
## Install: Proxmox VE (one-line LXC installer)

The easiest way to run Star Hunt on Proxmox. One command creates a small Debian 13 container (1 core, 512 MB RAM, 3 GB disk) with Star Hunt installed and running.

1. Open the **Shell** of your Proxmox host (select the node, then **Shell**).
2. Run:
   ```bash
   bash -c "$(curl -fsSL https://raw.githubusercontent.com/StormRoBoT/star-hunt/main/proxmox/ct/star-hunt.sh)"
   ```
3. Choose **Default settings** when asked (diagnostics can be answered **No**).
4. When it finishes, it prints the container's address. Open `http://<container-ip>:3000` and tap **Parent mode** to choose your PIN.

Tip: give the container a fixed address with a DHCP reservation in your router, so the bookmark on your phone or tablet keeps working.

### Update
Open the container's **Console** in Proxmox and run:
```bash
update
```
It checks for a new release, installs it and restarts the service. Your data is kept.

### Where things are
| What | Path inside the container |
|---|---|
| App | `/opt/star-hunt` |
| Database (stars, kids, rewards, PIN) | `/opt/star-hunt_data/stars.db` |
| Service | `systemctl status star-hunt` |

Back up your data with a normal Proxmox backup of the container, or copy `stars.db`.

### Forgot the parent PIN?
In the container console:
```bash
apt install -y sqlite3
systemctl stop star-hunt
sqlite3 /opt/star-hunt_data/stars.db "DELETE FROM settings WHERE key='pin'"
systemctl start star-hunt
```
Then open the page and set a new PIN.

> This installer is maintained in this repository. It follows the style of the community-scripts project but is not an official community-scripts script. Read the script before running anything as root on your host: [`proxmox/ct/star-hunt.sh`](proxmox/ct/star-hunt.sh).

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
