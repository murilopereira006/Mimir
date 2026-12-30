# Reader engine

`ReaderEngine` (`packages/reader/src/engine.ts`) is **implemented** with foliate-js, whose types do not
leave the package. It opens and closes a publication, navigates, applies marks, reports the selection
and sets the appearance. Positions are offsets of the content map (`@mimir/core`), so annotations do
not depend on the renderer; the CFI is only a shortcut.

Planned, only when a second engine or narration needs it: declaring capabilities, and handing text to
narration subject to the publication's permissions. Candidates: Readium Kotlin and Swift. foliate-js is
not being replaced.
