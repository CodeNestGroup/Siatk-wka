// Ekran „Licencje open source”: biblioteki i kroje pisma użyte w aplikacji z treścią licencji.
import { useMemo, useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import PressableScale from '@/components/ui/PressableScale';
import { useAppTheme } from '@/hooks/use-theme';
import { fonts, fontSize, radius, space, touch, type Palette } from '@/constants/app-theme';
import licenses from '@/constants/licenses.json';

type LicenseItem = { key: string; name: string; version?: string; license: string; copyright: string; text: string };

// Kroje pisma, potem biblioteki; tekst licencji wybrany raz, przy wczytaniu modułu (MIT i OFL są wspólne).
const ITEMS: LicenseItem[] = [
  ...licenses.fonts.map((f) => ({
    key: `font:${f.name}`,
    name: f.name,
    license: f.license,
    copyright: f.copyright,
    text: f.license === 'OFL-1.1' ? licenses.ofl : licenses.mit,
  })),
  ...licenses.packages.map((p) => ({
    key: p.name,
    name: p.name,
    version: p.version,
    license: p.license,
    copyright: p.copyright,
    text: p.text ?? licenses.mit,
  })),
];

// Wiersz biblioteki: nazwa, wersja i licencja; po dotknięciu pełna treść licencji.
function LicenseRow({
  item,
  open,
  onToggle,
  styles,
  c,
}: {
  item: LicenseItem;
  open: boolean;
  onToggle: (key: string) => void;
  styles: ReturnType<typeof getStyles>;
  c: Palette;
}) {
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => onToggle(item.key)}
        style={styles.rowHeader}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
      >
        <View style={styles.rowText}>
          <Text style={styles.name}>{item.name}</Text>
          <Text style={styles.meta}>{item.version ? `${item.version} · ${item.license}` : item.license}</Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={c.ink3} />
      </Pressable>
      {open && (
        <Text style={styles.licenseText} selectable>
          {item.copyright ? `${item.copyright}\n\n${item.text}` : item.text}
        </Text>
      )}
    </View>
  );
}

// Lista licencji z rozwijaną treścią (otwarta jedna naraz).
export default function LicensesScreen() {
  const router = useRouter();
  const { c } = useAppTheme();
  const styles = useMemo(() => getStyles(c), [c]);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const toggle = (key: string) => setOpenKey((prev) => (prev === key ? null : key));

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.topBar}>
        <PressableScale onPress={() => router.back()} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Wróć">
          <Ionicons name="chevron-back" size={22} color={c.ink} />
        </PressableScale>
        <Text style={styles.topBarTitle} numberOfLines={1} accessibilityRole="header">Licencje open source</Text>
      </View>
      <FlatList
        data={ITEMS}
        keyExtractor={(item) => item.key}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <Text style={styles.intro}>
            Aplikacja korzysta z bibliotek i krojów pisma open source. Dotknij nazwy, aby zobaczyć licencję.
          </Text>
        }
        renderItem={({ item }) => (
          <LicenseRow
            item={item}
            open={item.key === openKey}
            onToggle={toggle}
            styles={styles}
            c={c}
          />
        )}
      />
    </SafeAreaView>
  );
}

// Style ekranu licencji zależne od motywu.
const getStyles = (c: Palette) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: c.bg },
    topBar: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 56, paddingLeft: 6, paddingRight: space.screen, paddingVertical: 4 },
    backBtn: { width: touch.min, height: touch.min, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
    topBarTitle: { flex: 1, fontSize: 18, lineHeight: 23, fontFamily: fonts.sansMedium, color: c.ink },
    list: { paddingHorizontal: space.screen, paddingBottom: space.xl },
    intro: { fontSize: fontSize.body, lineHeight: 20, fontFamily: fonts.sans, color: c.ink2, marginBottom: space.md },
    row: { borderBottomWidth: 1, borderBottomColor: c.line },
    rowHeader: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingVertical: 10, gap: 12 },
    rowText: { flex: 1 },
    name: { fontSize: fontSize.button, fontFamily: fonts.sansMedium, color: c.ink },
    meta: { fontSize: fontSize.small, fontFamily: fonts.sans, color: c.ink3, marginTop: 2 },
    licenseText: { fontSize: fontSize.small, lineHeight: 18, fontFamily: fonts.sans, color: c.ink2, paddingBottom: space.md },
  });
