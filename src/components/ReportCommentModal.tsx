// Okno zgłoszenia komentarza: wybór powodu i krótki opis.
import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Modal } from 'react-native';
import { tapHaptic } from '@/lib/haptics';
import { paletteFor, fonts, fontSize, radius, space, touch, shadow } from '@/constants/app-theme';
import { useAppTheme } from '@/hooks/use-theme';
import { REPORT_REASONS, type ReportReason } from '@/lib/report';

const NOTE_MAX_LENGTH = 300;

type Props = {
  visible: boolean;
  onCancel: () => void;
  onSubmit: (reason: ReportReason, note: string) => void;
};

// Renderuje modalne okno zgłoszenia z wyborem przyczyny i polem opisu.
export default function ReportCommentModal({ visible, onCancel, onSubmit }: Props) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');

  // Resetuje stany komponentu do wartości początkowych.
  const reset = () => {
    setReason(null);
    setNote('');
  };

  // Anuluje zgłoszenie i zamyka modal.
  const cancel = () => {
    reset();
    onCancel();
  };

  // Przekazuje dane do rodzica po weryfikacji wybranego powodu.
  const submit = () => {
    if (!reason) return;
    const text = note.trim();
    reset();
    onSubmit(reason, text);
  };

  const { isDark, c } = useAppTheme();
  const styles = getStyles(isDark);

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={cancel}>
      <View style={styles.overlay}>
        <View style={styles.box}>
          <Text style={styles.title} accessibilityRole="header">Zgłoś komentarz</Text>

          {/* Lista przycisków wyboru powodu zgłoszenia. */}
          <View style={styles.reasons}>
            {REPORT_REASONS.map((r) => (
              <TouchableOpacity
                key={r}
                onPress={() => { tapHaptic(); setReason(r); }}
                accessibilityRole="radio"
                accessibilityState={{ checked: r === reason }}
                activeOpacity={0.8}
                style={[styles.reason, r === reason && styles.reasonSelected]}
              >
                <Text style={[styles.reasonText, r === reason && styles.reasonTextSelected]}>
                  {r}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Pole tekstowe do wpisania dodatkowego opisu. */}
          <TextInput
            style={styles.note}
            placeholder="Napisz krótko, co jest nie tak."
            placeholderTextColor={c.ink3}
            value={note}
            onChangeText={setNote}
            maxLength={NOTE_MAX_LENGTH}
            multiline
            accessibilityLabel="Opis zgłoszenia"
          />

          {/* Kontener z przyciskami akcji. */}
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[styles.button, styles.cancelButton]}
              onPress={() => { tapHaptic(); cancel(); }}
              activeOpacity={0.8}
            >
              <Text style={styles.cancelButtonText}>Anuluj</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, styles.actionButton, !reason && styles.disabled]}
              disabled={!reason}
              accessibilityState={{ disabled: !reason }}
              onPress={() => { tapHaptic(); submit(); }}
              activeOpacity={0.8}
            >
              <Text style={styles.buttonText}>Wyślij zgłoszenie</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// Zwraca dynamiczny zestaw stylów zależny od motywu aplikacji.
const getStyles = (isDark: boolean) => {
  const c = paletteFor(isDark);
  return StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: c.veil,
      justifyContent: 'center',
      alignItems: 'center',
      padding: space.xl,
    },
    box: {
      width: '100%',
      maxWidth: 342,
      backgroundColor: c.card,
      borderRadius: radius.xl,
      padding: space.xl,
      alignItems: 'flex-start',
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: c.line,
      ...shadow(isDark).sheet,
    },
    title: {
      fontFamily: fonts.sansMedium,
      fontSize: fontSize.numberLg,
      lineHeight: 26,
      color: c.ink,
    },
    reasons: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: space.sm,
      marginTop: space.md,
    },
    reason: {
      minHeight: touch.min,
      paddingHorizontal: space.md + 2,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: c.lineStrong,
      justifyContent: 'center',
    },
    reasonSelected: {
      backgroundColor: c.accent,
      borderColor: c.accent,
    },
    reasonText: {
      fontFamily: fonts.sansMedium,
      fontSize: fontSize.body,
      color: c.ink,
    },
    reasonTextSelected: {
      color: c.onAccent,
    },
    note: {
      width: '100%',
      minHeight: 48,
      maxHeight: 120,
      marginTop: space.lg,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: c.field,
      backgroundColor: c.card2,
      color: c.ink,
      paddingHorizontal: 12,
      paddingVertical: 12,
      fontFamily: fonts.sans,
      fontSize: fontSize.bodyLg,
      textAlignVertical: 'top',
    },
    buttonContainer: {
      flexDirection: 'row',
      gap: 10,
      width: '100%',
      marginTop: space.xl - 2,
    },
    button: {
      minHeight: touch.min + 2,
      borderRadius: radius.pill,
      paddingHorizontal: space.lg,
      alignItems: 'center',
      justifyContent: 'center',
      flex: 1,
    },
    cancelButton: {
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.lineStrong,
    },
    cancelButtonText: {
      color: c.ink,
      fontFamily: fonts.sansMedium,
      fontSize: fontSize.button,
    },
    actionButton: {
      backgroundColor: c.accent,
    },
    buttonText: {
      color: c.onAccent,
      fontFamily: fonts.sansSemiBold,
      fontSize: fontSize.button,
    },
    disabled: {
      opacity: 0.4,
    },
  });
};
