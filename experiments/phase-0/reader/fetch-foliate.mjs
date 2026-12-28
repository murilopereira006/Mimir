// Fetches the pinned foliate-js commit (MIT). It has no official npm release.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const commit = '78914aef4466eb960965702401634c2cb348e9b1';
// fileURLToPath, not .pathname: the latter percent-encodes spaces and accents in the checkout path.
const dir = fileURLToPath(new URL('./vendor/foliate-js', import.meta.url));
const git = (...args) => execFileSync('git', args, { stdio: 'inherit' });
if (!existsSync(dir)) {
  git('init', '-q', dir);
  git('-C', dir, 'fetch', '-q', '--depth', '1', 'https://github.com/johnfactotum/foliate-js', commit);
  git('-C', dir, 'checkout', '-q', 'FETCH_HEAD');
}
