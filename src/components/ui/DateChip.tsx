// Komponent wyświetlający datę w formie chipa z dniem i miesiącem.
import { View, Text, StyleSheet } from 'react-native';
import { formatDateChip } from '@/lib/format';
import { fonts, fontSize, radius, type Palette } from '@/constants/app-theme';

// Typy propsów komponentu DateChip.
type Props = {
  date: string;
  width?: number;
  height?: number;
  dot?: boolean;
  c: Palette;
};

// Główny komponent wizualizujący datę meczu.
export default function DateChip({ date, width = 34, height, dot, c }: Props) {
  // Formatowanie pełnej daty na dzień i skrót miesiąca.
  const { day, monthAbbr } = formatDateChip(date);

  return (
    <View style={[styles.container, { width, height }]}>
      <Text style={[styles.dayText, { color: c.ink }]}>{day}</Text>
      <Text style={[styles.monthText, { color: c.ink3 }]}>{monthAbbr}</Text>
      {dot && <View style={[styles.dot, { borderColor: c.card, backgroundColor: c.accent }]} />}
    </View>
  );
}

// Definicja stylów dla elementów chipa daty.
const styles = StyleSheet.create({
  container: {
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    gap: 3,
    paddingTop: 1,
  },
  dayText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: fontSize.bodyLg - 1,
    lineHeight: 17,
    fontVariant: ['tabular-nums'],
  },
  monthText: {
    fontFamily: fonts.sansMedium,
    fontSize: fontSize.micro,
    letterSpacing: 0.44,
  },
  dot: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 10,
    height: 10,
    borderRadius: radius.pill,
    borderWidth: 2,
  },
});
