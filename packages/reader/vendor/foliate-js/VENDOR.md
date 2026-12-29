# foliate-js (vendored)

Source: https://github.com/johnfactotum/foliate-js, commit `78914aef4466eb960965702401634c2cb348e9b1`, MIT (see `LICENSE`).

Only the files needed to open and display EPUB are copied, unmodified, except for the formats Mimir
does not support: `pdf.js`, `mobi.js`, `fb2.js`, `comic-book.js`, `tts.js` and `vendor/fflate.js`
are replaced by stubs that throw. `view.js` imports them lazily.

Update only when the anchor and security tests pass with the new commit (READER_SPECIFICATION 1).
