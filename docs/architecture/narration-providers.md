# Narration providers

Status: **contracts only** (`packages/narration`). No provider, player or audio exists yet.

Three jobs stay apart: `SpeechSynthesisProvider` produces audio from text, `AudioSourceProvider` gets
audio that exists (generated, human narration, imported audiobook, EPUB Media Overlays), and
`AlignmentProvider` times text against audio. A recorded narration never goes through synthesis.
Capabilities are declared, never assumed.

Kokoro (on the user's own machine or server) comes first. External services are optional: before any
text leaves, the user authorizes it, sees which provider receives it, the estimated use and the spending
limit, and the publication must allow it. There is never an automatic fallback to one. No commercial key
is stored in the app or the repository.

**Cache identity** (planned): edition, content version, hash of the spoken text, provider, model and
version, voice, language, synthesis settings, normalizer version and authorization scope. Playback speed
is not part of it: changing speed never generates again. Protected audio is not reused across users.

**Cache management** (planned): by chapter or segment, on demand with look-ahead, cancel and resume,
space used and removal, offline playback.

**Screens** (planned): provider and voice with preview, language, playback speed, offline audio,
generation queue, external providers, estimate of use and consent.
