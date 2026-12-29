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
// Phase 1 has no server: the app must not be able to reach the network at all.
edit(manifest, 'tools:node="remove"', (t) =>
  t
    .replace('<manifest ', '<manifest xmlns:tools="http://schemas.android.com/tools" ')
    .replace(
      /<uses-permission android:name="android.permission.INTERNET"\s*\/>/,
      '<uses-permission android:name="android.permission.INTERNET" tools:node="remove" />',
    ),
);
cap('sync', 'android');
