/**
 * Accounts are created by whoever runs the server; there is no open sign-up.
 *   bun src/cli.ts create-user <name>    (password on stdin; also resets it)
 *   bun src/cli.ts disable-user <name>
 */
import { createUser, disableUser } from './auth.ts';
import { pool } from './config.ts';
import { migrate } from './schema.ts';

const [command, username] = process.argv.slice(2);
const db = pool();
try {
  await migrate(db);
  if (command === 'create-user' && username) {
    process.stderr.write('Password: ');
    let password = '';
    for await (const line of console) {
      password = line;
      break;
    }
    await createUser(db, username, password);
    console.log(`User ${username} saved.`);
  } else if (command === 'disable-user' && username) {
    await disableUser(db, username);
    console.log(`User ${username} disabled.`);
  } else {
    console.error('Usage: cli.ts create-user <name> | disable-user <name>');
    process.exitCode = 1;
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await db.end();
}
