import { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { fonts, fontSize, type Palette } from '@/constants/app-theme';
import { pad2 } from '@/lib/matchTime';

const DAY_MS = 24 * 60 * 60 * 1000;

// Wyświetla odliczanie do czasu rozpoczęcia meczu.
export default function MatchCountdown({ c, target }: { c: Palette; target: Date }) {
  // Inicjalizuje stan aktualnego czasu przy montażu komponentu.
  const [now, setNow] = useState(() => Date.now());
  // Ponad dobę przed meczem odświeża na początku każdej minuty, w ostatniej dobie co sekundę.
  useEffect(() => {
    const left = target.getTime() - now;
    if (left <= 0 || Number.isNaN(left)) return;

    const delay = left > DAY_MS ? 60000 - (Date.now() % 60000) : 1000;
    const t = setTimeout(() => setNow(Date.now()), delay);
    return () => clearTimeout(t);
  }, [now, target]);

  // Oblicza całkowitą liczbę sekund do celu.
  const r = Math.max(0, Math.floor((target.getTime() - now) / 1000));
  if (Number.isNaN(r)) return null;
  // Przelicza sekundy na dni.
  const d = Math.floor(r / 86400);
  // Wyznacza pełne godziny z pozostałych sekund.
  const h = Math.floor(r / 3600) % 24;
  // Wyznacza pełne minuty z reszty sekund.
  const m = Math.floor(r / 60) % 60;
  const s = r % 60;
  // Buduje listę pól w zależności od wielkości czasu.
  const boxes =
    d > 0
      ? [
          { n: String(d), l: d === 1 ? 'dzień' : 'dni' },
          { n: pad2(h), l: 'godz.' },
          { n: pad2(m), l: 'min' },
        ]
      : [
          { n: pad2(h), l: 'godz.' },
          { n: pad2(m), l: 'min' },
          { n: pad2(s), l: 'sek.' },
        ];

  return (
    <View
      style={styles.row}
      accessibilityRole="timer"
      accessibilityLabel={`Do meczu pozostało ${d > 0 ? `${d} ${d === 1 ? 'dzień' : 'dni'} ` : ''}${h} godz. ${m} min`}
    >
      <Text style={[styles.label, { color: c.ink3 }]}>Do meczu</Text>
      <View style={styles.boxes}>
        {boxes.map((b) => (
          <View key={b.l} style={[styles.box, { backgroundColor: c.sunken, borderColor: c.line }]}>
            <Text style={[styles.num, { color: c.ink }]}>{b.n}</Text>
            <Text style={[styles.unit, { color: c.ink3 }]}>{b.l}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  label: { fontFamily: fonts.sans, fontSize: fontSize.caption, lineHeight: 17 },
  boxes: { flex: 1, flexDirection: 'row', gap: 6 },
  box: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 5,
    paddingHorizontal: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  num: { fontFamily: fonts.display, fontSize: 17, lineHeight: 20, fontVariant: ['tabular-nums'] },
  unit: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 14 },
});
