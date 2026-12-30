# Roadmap

Status words: implemented, validated, experimental, planned, needs commercial validation.

## P0: foundations (implemented; validated by automated tests, not yet on a phone)

Permanent identifiers, library permissions, invitations, several servers, server in its own repository,
offline first.

## P1: operation (planned)

| Task | Accepted when |
|---|---|
| Server in the homelab | Runs after a reboot; reachable only on the local network or VPN |
| Administration panel | Accounts and libraries managed without a terminal |
| Backup, restore, observability | A restore on a clean machine matches; a failed backup raises an alert |
| Real devices | P0 flows and the upgrade from the previous version pass on the phone over Wi-Fi, with two servers |

## P2: what sets Mimir apart (planned)

| Task | Accepted when |
|---|---|
| Spoken text normalization | Numbers, dates and abbreviations in Portuguese and English tested; offsets unchanged |
| Kokoro provider and queue | A chapter is generated, cancelled and resumed without redoing finished work |
| Player and alignment | The highlighted sentence follows the voice at 0.75x, 1x and 2x |
| Offline and background playback | One hour with the screen locked |
| Edux (optional) | Nothing is sent without configuration |

## P3: distribution (planned)

Public domain catalogue, download management, experimental protected storage. Accepted when a catalogue
book is read offline and the protection limits are documented.

## P4: commercial (needs commercial validation)

Started only after validation with publishers.
