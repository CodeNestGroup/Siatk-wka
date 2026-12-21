// Eksportuje funkcję modyfikującą konfigurację Expo dla podpisu release.
const { withAppBuildGradle, withGradleProperties, withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

// Ścieżki do plików JSON z danymi logowania i samego keystore'a.
const KEYSTORE_JSON = path.join(__dirname, '..', 'credentials', 'release-keystore.json');
const KEYSTORE_FILE = path.join(__dirname, '..', 'credentials', 'release.keystore');

// Główna funkcja wtyczki Config Plugins odpowiedzialna za konfigurację podpisu.
function withReleaseSigning(config) {
  // Sprawdza istnienie wymaganych plików keystore przed kontynuowaniem procesu.
  if (!fs.existsSync(KEYSTORE_JSON) || !fs.existsSync(KEYSTORE_FILE)) {
    if (process.env.ALLOW_DEBUG_SIGNING === '1') {
      console.warn('UWAGA: Brak plików keystore (credentials/release.keystore lub credentials/release-keystore.json). Build release zostanie podpisany publicznym kluczem debug — nie wolno go publikować!');
      return config;
    }
    // Gromadzi listę brakujących plików w celu wyświetlenia szczegółowego komunikatu błędu.
    const missing = [];
    if (!fs.existsSync(KEYSTORE_JSON)) missing.push('credentials/release-keystore.json');
    if (!fs.existsSync(KEYSTORE_FILE)) missing.push('credentials/release.keystore');
    throw new Error(`Brak wymaganych plików keystore: ${missing.join(', ')}. Bez nich APK zostałby podpisany publicznym kluczem debug. Przywróć pliki z kopii do folderu credentials/. Jeśli chcesz świadomie zbudować bez klucza, ustaw ALLOW_DEBUG_SIGNING=1.`);
  }
  // Odczytuje dane logowania (hasła, aliasy) z pliku JSON credentials.
  const creds = JSON.parse(fs.readFileSync(KEYSTORE_JSON, 'utf8'));

  // Kopiuje plik keystore do projektu Android, aby był dostępny dla Gradle.
  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const dest = path.join(cfg.modRequest.platformProjectRoot, 'app', 'release.keystore');
      fs.copyFileSync(KEYSTORE_FILE, dest);
      return cfg;
    },
  ]);

  // Wpisuje hasła i alias do gradle.properties, usuwając stare wpisy.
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

  // Modyfikuje build.gradle, dodając sekcje podpisu release tylko raz.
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
