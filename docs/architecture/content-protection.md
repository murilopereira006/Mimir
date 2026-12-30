# Content protection (future proof of concept)

Status: **not implemented**, depends on commercial validation. No DRM, keys or own cryptography.

Domain to add when needed: source (`LOCAL_IMPORT`, `SELF_HOSTED`, `PUBLIC_CATALOG`, `PUBLISHER`,
`COMMERCIAL_PLATFORM`), protection (`NONE`, `WATERMARK`, `ENCRYPTED`, `READIUM_LCP`, `EXTERNAL`) and
permissions (read, offline, annotate, highlight, copy text, export, text to speech, audiobook
generation, external AI processing). Origin alone does not decide permissions. Personal books get no
artificial restriction.

A proof of concept must use established libraries and platform secure storage, and evaluate: protected
EPUB in private storage, per-device authorization, key storage, temporary licences, renewal, offline
expiry, revocation when online, temporary files, backup policy, foliate-js and native engines,
authorized narration, and low-end devices.

**Limits**: on a device the user controls, and with an open source client that can be changed, copying
cannot be prevented. Protection only deters casual opening by other apps.

Screens (planned): downloads, licence details, expiry warning, renewal, unavailable access, authorized
devices.
