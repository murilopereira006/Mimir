# Several servers (app)

Status: **implemented**; validated in a browser against a stand-in API and against Mimir-server with
one server at a time. Two real servers at once on a phone is **not yet validated**.

- Any number of server accounts. Each has its own secure-storage slot (Android Keystore) and its own
  API client; a token is never sent to another origin, and redirects are refused.
- **One** of them, chosen explicitly, keeps notes and progress. The others only share books. Signing
  in to a server never moves notes to it unless the user ticks that box.
- A book file is uploaded to the notes server only if the user imported it or it came from that server.
  A book that came from another server is never passed on.
- Removing a server deletes its session, not books, progress or notes.
- Plain HTTP is accepted only at a private IP address, after a warning ([ADR 0008](../decisions/0008-lan-http.md)).
- The browser app has one server, the one that serves it: its session is an HttpOnly cookie.

The server roles in the product are separate: personal sync (implemented), content source
(implemented), narration provider and commercial service (planned).

Pending: download preferences (nothing downloads by itself today), and uploading books to a library
from the app.
