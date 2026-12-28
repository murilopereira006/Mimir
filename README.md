# Mimir

**Underline what matters. Flag what you want to revisit. Keep reading.**

Mimir is an offline-first EPUB reader in development for Android and the web. It brings two habits from paper books to the screen — pencil marks for passages worth remembering and sticky notes for things you want to do later.

> **Project status — Phase 0 · Proof of concept**
> The features below describe the intended experience. There is no stable release or supported installation procedure yet.

## From a passage to a conversation

Imagine reading a chapter about motivation. One sentence explains an idea clearly. Another gives you a question to ask a teacher.

| While reading | When you come back |
| --- | --- |
| Select the first sentence and tap **Pencil**. | Find the underline in your **Notebook**, with the original passage and any comment you added. |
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

| Component | Planned implementation |
| --- | --- |
| Reader | React, TypeScript, Vite, foliate-js |
| Android | Capacitor, native audio playback, SQLite |
| Web | SQLite WASM and browser storage |
| Sync service | Bun, Elysia, PostgreSQL |
| Narration | Python, Kokoro, chapter audio and timing maps |

## What we’re testing first

- Do annotations survive layout changes and a move to another device?
- Does playback stay in sync with the screen locked?
- Is Brazilian Portuguese narration comfortable over a full chapter?
- How closely do word timings match human-verified audio?
- Do confirmed edits survive an interrupted offline write?
- Can the reader keep EPUB content isolated from device capabilities?
- Can two devices reconnect without losing edits or duplicating notes?

## Contributing

During the prototype stage, useful feedback includes a reproducible reading or playback issue, the device and OS version, and the expected behavior. Use synthetic or public-domain examples. Keep private notes, credentials, and personal books out of public reports.

## License

Mimir’s original code is intended for distribution under the [MIT License](LICENSE). Third-party libraries, models, and voices retain their own licenses.
