# Publication identity (app)

Status: **implemented and validated** unless marked otherwise.

| Concept | In the app | Identifier |
|---|---|---|
| Work | `works` | `workId`, permanent once created |
| Edition | `editions` | `editionId` |
| Asset | `book_files` (several per edition) | `assetId`, with `sha256` as `contentHash` |
| LibraryEntry | on the server | `entryId`, kept here as `file_origins.remote_id` |
| Source | `sources` (this device or a server account) | `sourceId` |
| LocalCopy | `local_copies` | `localCopyId` |

The identifiers of a work, edition and first asset are seeded from the hash of the first file, so two
devices that import the same file agree without talking. After that they are opaque: nothing derives
them again. A new version of the file is another asset of the same edition. Different files never merge
into one edition by themselves; this includes two editions of one work.

A file renamed or moved on a server keeps the same bytes, so the app recognizes it by `contentHash`
(the server also keeps its own identifiers). Annotations point to the edition and to text anchors, never
to a path, a server or a local copy.

```mermaid
erDiagram
  works ||--o{ editions : has
  editions ||--o{ book_files : "has versions"
  book_files ||--o{ file_origins : "available from (by hash)"
  sources ||--o{ file_origins : offers
  book_files ||--o| local_copies : "on this device (by hash)"
  editions ||--o{ annotations : "personal notes"
```

`sources`, `file_origins` and `local_copies` belong to the device and do not synchronize. A second
device therefore learns where to download a book only from the notes server or by adding it from a
library itself.
