# Running the Mimir server

The server is optional: the apps read and annotate without it. It keeps devices in step, stores the
book files and offers the books of a shared folder. It is meant for a local network or a VPN.
**Do not expose it to the internet.**

## Start

From this folder:

```sh
mkdir -p secrets && chmod 700 secrets
openssl rand -hex 24 > secrets/db_password
chmod 644 secrets/db_password   # read inside the containers; the folder stays private
docker compose up -d --build --wait
```

With Docker installed as a snap, add the override to every command:

```sh
docker compose -f compose.yaml -f compose.snap-docker.yaml up -d --build --wait
```

Create an account (there is no self-signup). The password, 10 characters or more, is read from the
standard input; running it again for the same name resets it.

```sh
read -rs PASSWORD && printf '%s\n' "$PASSWORD" | docker compose exec -T api bun apps/server/src/cli.ts create-user ana
```

`disable-user` cuts an account's access without deleting anything.

## HTTPS

Browsers and the Android app require HTTPS for any address other than the device itself.

```sh
MIMIR_HOST=mimir.home.arpa docker compose --profile https up -d
```

Caddy issues the certificate from its own authority; install its root certificate on each device
(`docker compose cp caddy:/data/caddy/pki/authorities/local/root.crt .`). Android apps do not trust
certificates installed by the user, so the Mimir app needs a certificate from a public authority:
use a domain you own with the DNS challenge, which needs no open port. Set `TRUST_PROXY=1` when only
Caddy can reach the API port (the default binds it to `127.0.0.1`).

## Settings

| Variable                         | Default                  | Meaning                                                     |
| -------------------------------- | ------------------------ | ----------------------------------------------------------- |
| `MIMIR_BIND`, `MIMIR_PORT`       | `127.0.0.1`, `3000`      | where the API listens on the host                           |
| `MIMIR_LIBRARY`                  | a volume                 | host folder with the shared EPUBs, mounted read-only        |
| `MIMIR_BLOBS`                    | a volume                 | where uploaded book files are stored (writable by uid 1000) |
| `MIMIR_BACKUPS`                  | a volume                 | where backups go; point it at another disk                  |
| `MIMIR_HOST`, `MIMIR_HTTPS_PORT` | `mimir.localhost`, `443` | the HTTPS profile                                           |

## Backup and restore

The `backup` service writes a database dump when it starts and then daily (7 daily, 4 weekly,
6 monthly are kept) and copies new book files. `docker compose run --rm backup once` runs one now.

```sh
./restore.sh                              # the newest dump
./restore.sh daily/mimir-20261229T000000Z.dump
```

With the snap override, run it as
`COMPOSE_FILE=compose.yaml:compose.snap-docker.yaml ./restore.sh`. The database is replaced. Devices
notice the restore and send back what the backup did not have.

Copy the backups off the machine as well: a backup on the same disk does not survive the disk.

## Monitoring

- `GET /health/live` and `/health/ready` (database reachable); the containers have health checks.
- Metrics in Prometheus format on port 9100 inside the network, including
  `mimir_backup_age_seconds`. Alert above 26 hours.
- Logs go to the container output; no book text, comments or passwords are logged.
