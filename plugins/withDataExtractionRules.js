// Config plugin: wyłącza kopię danych apki w chmurze ORAZ przenoszenie ich na nowy telefon.
//
// android:allowBackup="false" (app.json) od Androida 12 (targetSdk >= 31) wyłącza tylko kopię
// w chmurze i adb backup — migracja urządzenie→urządzenie (kreator "Kopiuj dane") dalej
// przenosi całe dane apki, jeśli nie ma android:dataExtractionRules. Tu wykluczamy wszystko
// w obu trybach (sesja w SecureStore, AsyncStorage, pliki).
// Uwaga: expo-secure-store ma w app.json configureAndroidBackup: false — jego własne reguły
// (tylko SecureStore) nadpisałyby te.

const { withAndroidManifest, withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const RULES_NAME = 'data_extraction_rules';
const DOMAINS = ['root', 'file', 'database', 'sharedpref', 'external'];
const excludes = DOMAINS.map((d) => `        <exclude domain="${d}" path="." />`).join('\n');

const RULES_XML = `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
    <cloud-backup>
${excludes}
    </cloud-backup>
    <device-transfer>
${excludes}
    </device-transfer>
</data-extraction-rules>
`;

function withDataExtractionRules(config) {
  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'xml');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, `${RULES_NAME}.xml`), RULES_XML);
      return cfg;
    },
  ]);

  config = withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    if (!app) throw new Error('withDataExtractionRules: brak <application> w AndroidManifest.xml');
    app.$['android:dataExtractionRules'] = `@xml/${RULES_NAME}`;
    return cfg;
  });

  return config;
}

module.exports = withDataExtractionRules;
