# Server extraction

Status: **done**. The server lives in the Mimir-server repository, with its Docker files, backup and
documentation.

- Shared contract: `@mimir/protocol`, kept by Mimir-server and copied verbatim into this repository.
  Nothing is published. A change is made there first, then copied.
- `packages/sync-client` is the device side. Its tests run against a verbatim copy of the server merge
  rules (`test/server`), which must be refreshed when the server rules change.
- The server image does not build the web app. It serves a build mounted into it
  (see `playwright.server.config.ts`).
- Features are detected through `ServerInfo.capabilities`; older servers with one shared folder still
  work.
