import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import PressableScale from './ui/PressableScale';
import { fonts, radius, touch, type Palette } from '@/constants/app-theme';

export type ReserveItem = {
  id: string;
  caption: string;
  fullName: string;
  isPaid: boolean;
  isMe: boolean;
};

export default function CourtReserveList({
  c,
  reserve,
  mainCount,
  capacity,
  onShowFullList,
}: {
  c: Palette;
  reserve: ReserveItem[];
  mainCount: number;
  capacity: number;
  onShowFullList: () => void;
}) {
  return (
    <View style={styles.container}>
      {/* Nagłówek ze statystykami i przyciskiem pełnej listy */}
      <View style={styles.headerRow}>
        <Text style={[styles.headerText, { color: c.ink }]}>
          Skład {mainCount}/{capacity} · Rezerwa {reserve.length}
        </Text>
        <PressableScale
          style={styles.fullListButton}
          onPress={onShowFullList}
          accessibilityRole="button"
          accessibilityLabel="Pokaż pełną listę zawodników z płatnościami"
        >
          <Ionicons name="expand-outline" size={16} color={c.ink} />
          <Text style={[styles.buttonText, { color: c.ink }]}>Pełna lista</Text>
        </PressableScale>
      </View>

      {/* Brak rezerwowych */}
      {reserve.length === 0 ? (
        <Text style={[styles.emptyText, { color: c.ink3 }]}>Brak osób na rezerwie.</Text>
      ) : (
        <>
          {/* Nagłówek sekcji rezerwowych */}
          <Text style={[styles.sectionTitle, { color: c.ink2 }]}>Rezerwa</Text>
          
          {/* Lista rezerwowych */}
          <View style={styles.listContainer}>
            {reserve.map((item, i) => (
              <View
                key={item.id}
                style={styles.row}
                accessible
                accessibilityLabel={`Rezerwa ${i + 1}: ${item.fullName}${item.isMe ? ', Ty' : ''}, ${item.isPaid ? 'opłacone' : 'nieopłacone'}`}
              >
                {/* Numer pozycji */}
                <View style={[styles.indexBadge, { backgroundColor: c.reserveSolid }]}>
                  <Text style={[styles.indexText, { color: '#FFFFFF' }]}>R{i + 1}</Text>
                </View>
                
                {/* Nazwa zawodnika */}
                <Text
                  style={[styles.nameText, { color: item.isMe ? c.greenInk : c.ink }]}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {item.caption}
                </Text>
                
                {/* Oznaczenie "Ty" */}
                {item.isMe && (
                  <Text style={[styles.meText, { color: c.greenInk }]}>Ty</Text>
                )}
                
                {/* Ikona statusu płatności */}
                <Ionicons
                  name={item.isPaid ? 'checkmark-circle-outline' : 'close-circle-outline'}
                  size={18}
                  color={item.isPaid ? c.greenInk : c.redInk}
                />
              </View>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerText: {
    fontFamily: fonts.sansMedium,
    fontSize: 14,
  },
  fullListButton: {
    minHeight: touch.min,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  buttonText: {
    fontFamily: fonts.sansMedium,
    fontSize: 13,
  },
  emptyText: {
    fontFamily: fonts.sans,
    fontSize: 13,
    marginTop: 8,
  },
  sectionTitle: {
    fontFamily: fonts.sansBold,
    fontSize: 13,
    marginTop: 10,
    marginBottom: 4,
  },
  listContainer: {
    marginTop: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 40,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  indexBadge: {
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  indexText: {
    fontFamily: fonts.sansBold,
    fontSize: 11,
  },
  nameText: {
    flex: 1,
    fontFamily: fonts.sansMedium,
    fontSize: 14,
  },
  meText: {
    fontFamily: fonts.sansBold,
    fontSize: 12,
  },
});
