// Fetches the pinned foliate-js commit (MIT). It has no official npm release.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const commit = '78914aef4466eb960965702401634c2cb348e9b1';
const dir = new URL('./vendor/foliate-js', import.meta.url).pathname;
const git = (...args) => execFileSync('git', args, { stdio: 'inherit' });
if (!existsSync(dir)) {
  git('init', '-q', dir);
  git('-C', dir, 'fetch', '-q', '--depth', '1', 'https://github.com/johnfactotum/foliate-js', commit);
  git('-C', dir, 'checkout', '-q', 'FETCH_HEAD');
}
