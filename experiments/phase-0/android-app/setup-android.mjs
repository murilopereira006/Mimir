// Creates the Android project (not versioned) and applies the prototype's native changes. Idempotent.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

if (!existsSync('android')) execFileSync('npx', ['cap', 'add', 'android'], { stdio: 'inherit' });

const java = 'android/app/src/main/java/dev/mimir/phase0';
mkdirSync(java, { recursive: true });
for (const file of ['MainActivity.java', 'SqlitePlugin.java']) copyFileSync(`native/${file}`, `${java}/${file}`);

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
edit(manifest, 'android:allowBackup="false"', (t) =>
  t.replace('android:allowBackup="true"', 'android:allowBackup="false"'),
);
// Test 6 only: the canary server on the computer is reached in clear text through `adb reverse`.
edit(manifest, 'usesCleartextTraffic', (t) =>
  t.replace('<application', '<application\n        android:usesCleartextTraffic="true"'),
);
for (const permission of ['FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_MEDIA_PLAYBACK', 'WAKE_LOCK']) {
  edit(manifest, `android.permission.${permission}"`, (t) =>
    t.replace('</manifest>', `    <uses-permission android:name="android.permission.${permission}" />\n</manifest>`),
  );
}
console.log('Android project ready. Open it with `npx cap open android`.');
