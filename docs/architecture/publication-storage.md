# Publication storage

**Implemented**: `PublicationStorage` (`@mimir/core`), with private files of ordinary EPUBs as its only
implementation (`apps/web/src/platform/publications.ts`). Identity, storage, authorization and reading
engine are separate, so a protected publication would be a new storage and resource provider, not a new
reader.

**Planned, only with a concrete need**: `PublicationResourceProvider` (resources without an unprotected
EPUB on disk), `PublicationAccessProvider`, `LicenseProvider`, `ProtectedPublicationProvider`.

Personal files stay ordinary files and need no account, network or remote authorization.
