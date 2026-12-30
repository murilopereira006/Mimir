// Creates the Android project (not versioned), applies the native files and copies the web build.
// Idempotent: run it again after `npm run build`.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const cap = (...args) => execFileSync('npx', ['cap', ...args], { stdio: 'inherit' });
if (!existsSync('android')) cap('add', 'android');

const java = 'android/app/src/main/java/dev/mimir/app';
mkdirSync(java, { recursive: true });
cpSync('native', java, { recursive: true });
// Launcher icon and splash screen from the approved design.
cpSync('res', 'android/app/src/main/res', { recursive: true });

const edit = (path, marker, change) => {
  const text = readFileSync(path, 'utf8');
  if (!text.includes(marker)) writeFileSync(path, change(text));
};
// AGP 9.4 defaults to Build Tools 36; pin 37 so no second copy has to be installed.
edit(
  'android/build.gradle',
  'buildToolsVersion',
  (t) => `${t}
subprojects {
    plugins.withId('com.android.application') { android.buildToolsVersion = '37.0.0' }
    plugins.withId('com.android.library') { android.buildToolsVersion = '37.0.0' }
}
`,
);
edit('android/app/build.gradle', 'sqlite-bundled', (t) =>
  t.replace(/dependencies \{/, "dependencies {\n    implementation 'androidx.sqlite:sqlite-bundled:2.7.1'"),
);
const manifest = 'android/app/src/main/AndroidManifest.xml';
// No copy of the reading data to the cloud (SECURITY 3).
edit(manifest, 'android:allowBackup="false"', (t) =>
  t.replace('android:allowBackup="true"', 'android:allowBackup="false"'),
);
// The app talks to the user's own server. Older checkouts had removed the permission.
const before = readFileSync(manifest, 'utf8');
writeFileSync(manifest, before.replace(' tools:node="remove"', ''));
// Android 17 blocks the local network without it; it is only asked for a server on that network.
edit(manifest, 'ACCESS_LOCAL_NETWORK', (t) =>
  t.replace(
    '</manifest>',
    '    <uses-permission android:name="android.permission.ACCESS_LOCAL_NETWORK" />\n</manifest>',
  ),
);
edit(manifest, 'networkSecurityConfig', (t) =>
  t.replace('<application', '<application\n        android:networkSecurityConfig="@xml/network_security_config"'),
);
cap('sync', 'android');
