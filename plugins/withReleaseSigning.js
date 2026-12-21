// Config plugin (registrowany w app.json) dopinający realny keystore do buildu release na Androidzie.
//
// Domyślnie `expo prebuild` generuje builds release podpisane tym samym publicznie znanym
// kluczem "debug.keystore", którego hasło ("android") jest identyczne we wszystkich projektach
// Expo/React Native na świecie — ktokolwiek mógłby więc podpisać złośliwy plik APK tym samym
// kluczem i podszyć się pod "aktualizację" tej aplikacji. Ponieważ APK ma być dystrybuowany
// ręcznie przez GitHub Releases (bez weryfikacji przez Google Play), używamy tu prawdziwego,
// jednorazowo wygenerowanego keystore'a — patrz credentials/release.keystore.
//
// android/ jest w całości regenerowany przy każdym `expo prebuild --clean` (CNG), więc ten plugin
// musi za każdym razem: skopiować plik keystore do android/app/, wstrzyknąć hasła do
// android/gradle.properties i ustawić signingConfig buildu release w android/app/build.gradle.
//
// Gdy brakuje plików keystore, wtyczka przerywa prebuild błędem, a wyjątek robi tylko
// ALLOW_DEBUG_SIGNING=1 (z ostrzeżeniem).

const { withAppBuildGradle, withGradleProperties, withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const KEYSTORE_JSON = path.join(__dirname, '..', 'credentials', 'release-keystore.json');
const KEYSTORE_FILE = path.join(__dirname, '..', 'credentials', 'release.keystore');

function withReleaseSigning(config) {
  if (!fs.existsSync(KEYSTORE_JSON) || !fs.existsSync(KEYSTORE_FILE)) {
    if (process.env.ALLOW_DEBUG_SIGNING === '1') {
      console.warn('UWAGA: Brak plików keystore (credentials/release.keystore lub credentials/release-keystore.json). Build release zostanie podpisany publicznym kluczem debug — nie wolno go publikować!');
      return config;
    }
    const missing = [];
    if (!fs.existsSync(KEYSTORE_JSON)) missing.push('credentials/release-keystore.json');
    if (!fs.existsSync(KEYSTORE_FILE)) missing.push('credentials/release.keystore');
    throw new Error(`Brak wymaganych plików keystore: ${missing.join(', ')}. Bez nich APK zostałby podpisany publicznym kluczem debug. Przywróć pliki z kopii do folderu credentials/. Jeśli chcesz świadomie zbudować bez klucza, ustaw ALLOW_DEBUG_SIGNING=1.`);
  }
  const creds = JSON.parse(fs.readFileSync(KEYSTORE_JSON, 'utf8'));

  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const dest = path.join(cfg.modRequest.platformProjectRoot, 'app', 'release.keystore');
      fs.copyFileSync(KEYSTORE_FILE, dest);
      return cfg;
    },
  ]);

  config = withGradleProperties(config, (cfg) => {
    const props = cfg.modResults.filter(
      (p) => !(p.type === 'property' && String(p.key).startsWith('RELEASE_'))
    );
    props.push(
      { type: 'property', key: 'RELEASE_STORE_FILE', value: 'release.keystore' },
      { type: 'property', key: 'RELEASE_STORE_PASSWORD', value: creds.storePassword },
      { type: 'property', key: 'RELEASE_KEY_ALIAS', value: creds.keyAlias },
      { type: 'property', key: 'RELEASE_KEY_PASSWORD', value: creds.keyPassword }
    );
    cfg.modResults = props;
    return cfg;
  });

  // Zamiast podmieniać fragmenty szablonu build.gradle wyrażeniami regularnymi (po aktualizacji
  // Expo/RN szablon się zmienia i podmiana potrafiła po cichu nie zadziałać → release podpisany
  // kluczem debug), dopisujemy na KOŃCU pliku osobny blok android {}. Gradle stosuje go po bloku
  // z szablonu, więc nadpisuje signingConfig niezależnie od jego układu. Dodatkowo build przerywa
  // się błędem, jeśli release mimo to nie byłby podpisany kluczem release.
  config = withAppBuildGradle(config, (cfg) => {
    const MARKER = '// withReleaseSigning: podpis release';
    let contents = cfg.modResults.contents;
    if (!contents.includes(MARKER)) {
      contents += `
${MARKER}
android {
    signingConfigs {
        release {
            storeFile file(RELEASE_STORE_FILE)
            storePassword RELEASE_STORE_PASSWORD
            keyAlias RELEASE_KEY_ALIAS
            keyPassword RELEASE_KEY_PASSWORD
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release
        }
    }
}
afterEvaluate {
    def releaseSigning = android.buildTypes.release.signingConfig
    if (releaseSigning == null || releaseSigning.name != 'release') {
        throw new GradleException("Build release nie jest podpisany kluczem release (signingConfig: \${releaseSigning?.name}). Sprawdź plugins/withReleaseSigning.js.")
    }
}
`;
    }
    cfg.modResults.contents = contents;
    return cfg;
  });

  return config;
}

module.exports = withReleaseSigning;
