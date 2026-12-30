# Mimir

**Underline what matters. Flag what you want to revisit. Keep reading.**

Mimir is an offline-first EPUB reader in development for Android and the web. It brings two habits from paper books to the screen — pencil marks for passages worth remembering and sticky notes for things you want to do later.

> **Project status — foundations for libraries and several servers**
> You can import DRM-free EPUBs, read them offline, mark passages, add sticky notes, keep a notebook and export it, on the web (PWA) and on Android (debug build). The optional self-hosted server is in its own repository, Mimir-server: it keeps your devices in step and shares libraries by invitation. Narration is not built yet, and there is no release. See the [roadmap](docs/roadmap.md).

## From a passage to a conversation

Imagine reading a chapter about motivation. One sentence explains an idea clearly. Another gives you a question to ask a teacher.

| While reading                                       | When you come back                                                                                                                |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Select the first sentence and tap **Pencil**.       | Find the underline in your **Notebook**, with the original passage and any comment you added.                                     |
| Select the second sentence and tap **Sticky note**. | Find it in your **Review queue**. Add a person or project, jump back to the passage, and mark it resolved after the conversation. |

Both actions should take one tap after selection. You can add details later.

## Reading and listening

The first release targets DRM-free EPUBs. You’ll be able to download a book, read offline, and pick up on another device after syncing. Changing the font or rotating the screen should keep each annotation attached to the same passage.

A self-hosted narrator will generate audio chapter by chapter with Kokoro. The reader will highlight the sentence being spoken and let you start playback from a selected passage. Word-level highlighting depends on timing tests for each language.

## Your notes and your data

- **Local first.** Save annotations on the device before syncing. Preserve conflicting edits for review.
- **Portable.** Keep the original EPUB unchanged. Export notes as Markdown for Obsidian or use JSON for a structured backup.
- **Private by default.** Choose which books share progress with Edux. Publishing your comment and sharing the original excerpt are separate decisions. People, reminders, and pending tasks stay private.

## Technical direction

| Component    | Planned implementation                        |
| ------------ | --------------------------------------------- |
| Reader       | React, TypeScript, Vite, foliate-js           |
| Android      | Capacitor, native audio playback, SQLite      |
| Web          | SQLite WASM and browser storage               |
| Sync service | Bun, Elysia, PostgreSQL                       |
| Narration    | Python, Kokoro, chapter audio and timing maps |

## What we’re testing first

- Do annotations survive layout changes and a move to another device?
- Does playback stay in sync with the screen locked?
- Is Brazilian Portuguese narration comfortable over a full chapter?
- How closely do word timings match human-verified audio?
- Do confirmed edits survive an interrupted offline write?
- Can the reader keep EPUB content isolated from device capabilities?
- Can two devices reconnect without losing edits or duplicating notes?

## Running from source

Requires Node 24 and Google Chrome (for the browser tests).

```bash
npm ci
npm run dev        # web app at the address Vite prints
npm run build && npm run preview
npm run check      # lint, types and unit tests
npm run e2e        # acceptance tests in the browser
```

The Android build also needs JDK 21 and the Android SDK (`ANDROID_HOME`), with platform 37 and build tools 37:

```bash
npm run apk        # apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk
```

`apps/mobile/android` is generated and not committed. The Android app uses the network only to reach the server you connect it to: over HTTPS, or, after a warning, over plain HTTP to a private IP address of your own network.

| Path                   | Contents                                                        |
| ---------------------- | --------------------------------------------------------------- |
| `apps/web`             | React app and PWA                                               |
| `apps/mobile`          | Capacitor shell and the SQLite plugin                           |
| `packages/core`        | Text model, progress and reading rules, with no framework       |
| `packages/database`    | Schema, migrations and library queries                          |
| `packages/sync-client` | Device side of synchronization and the server API client        |
| `packages/protocol`    | Server contract, copied from Mimir-server                       |
| `packages/narration`   | Narration contracts, no implementation yet                      |
| `packages/reader`      | EPUB validation, sanitizing and the vendored foliate-js adapter |
| `packages/ui`          | Design tokens and base components                               |

## Contributing

During the prototype stage, useful feedback includes a reproducible reading or playback issue, the device and OS version, and the expected behavior. Use synthetic or public-domain examples. Keep private notes, credentials, and personal books out of public reports.

## License

Mimir’s original code is intended for distribution under the [MIT License](LICENSE). Third-party libraries, models, and voices retain their own licenses.
