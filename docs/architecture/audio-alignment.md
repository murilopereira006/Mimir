# Audio and text alignment

Status: **contract only** (`AlignmentLevel`, `Alignment`).

Levels: WORD, SENTENCE, PARAGRAPH, CHAPTER, NONE. Use word timestamps when valid for the text, else
sentences; with none, a forced aligner may supply them later. An estimate is never presented as a
measurement. Spoken text may differ from written text (abbreviations, numbers, dates, footnotes, other
languages, omissions, human narration): each segment keeps the offsets of the original text, so marks
and positions do not move.

Goals for playback: start at a selection, highlight what is spoken, resume, survive the locked screen,
switch between reading and listening.
