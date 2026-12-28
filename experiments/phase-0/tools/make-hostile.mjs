// Writes hostile.epub for the device run of test 6. Usage: node tools/make-hostile.mjs
import { writeFileSync } from 'node:fs';
import { hostileEpub } from '../reader/test/hostile.mjs';

writeFileSync('hostile.epub', hostileEpub('http://127.0.0.1:9999'));
