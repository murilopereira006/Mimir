# Libraries and permissions (app side)

The server owns the rules and enforces every one of them: see `docs/api/contract.md` in Mimir-server,
whose `packages/protocol` is copied verbatim to `packages/protocol` here. The app only hides what a
role cannot do.

Implemented screens: libraries of a server, books of a library, members (change role, revoke), create,
list and revoke invitations, check, accept, decline or register with an invitation, leave a library.
Invitations grant technical access only; they give no right to distribute books.

Pending: creating or configuring libraries, adding books and editing metadata from the app.
