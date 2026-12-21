const { withAndroidManifest, withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

// Konfiguracja pluginu Expo do generowania reguł ekstrakcji danych dla Androida.
const RULES_NAME = 'data_extraction_rules';
const DOMAINS = ['root', 'file', 'database', 'sharedpref', 'external'];
// Tworzy plik XML z regułami w odpowiednim katalogu zasobów Androida.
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

// Główna funkcja pluginu modyfikująca konfigurację projektu Android.
function withDataExtractionRules(config) {
  config = withDangerousMod(config, [
    'android',
    // Zapisuje plik reguł w katalogu res/xml.
    async (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'xml');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, `${RULES_NAME}.xml`), RULES_XML);
      return cfg;
    },
  ]);

  // Modyfikuje manifest aplikacji, aby powiązać go z wygenerowanym plikiem reguł.
  config = withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    if (!app) throw new Error('withDataExtractionRules: brak <application> w AndroidManifest.xml');
    app.$['android:dataExtractionRules'] = `@xml/${RULES_NAME}`;
    return cfg;
  });

  return config;
}

module.exports = withDataExtractionRules;
