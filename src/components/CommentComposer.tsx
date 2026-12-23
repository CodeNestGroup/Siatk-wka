// Pole pisania komentarza z przypomnieniem o bezpieczeństwie; tekst trzyma we własnym stanie.
import { useMemo, useState } from 'react';
import { View, Text, TextInput, StyleSheet, ActivityIndicator } from 'react-native';
import PressableScale from '@/components/ui/PressableScale';
import Ionicons from '@expo/vector-icons/Ionicons';
import { COMMENT_MAX_LENGTH } from '@/api/api';
import { radius, fontSize, fonts, type Palette } from '@/constants/app-theme';

// onSend zwraca true, gdy komentarz został dodany (wtedy pole się czyści).
type Props = { c: Palette; onSend: (text: string) => Promise<boolean> };

// Pole komentarza z przyciskiem wysyłania.
export default function CommentComposer({ c, onSend }: Props) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [focused, setFocused] = useState(false);

  const styles = useMemo(() => getStyles(c), [c]);
  const canSend = !sending && draft.trim().length > 0;

  // Wysyła treść; przy błędzie tekst zostaje w polu.
  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    const sent = await onSend(text);
    setSending(false);
    if (sent) setDraft('');
  };

  return (
    <View>
      <Text style={styles.reminder}>
        Nie podawaj w komentarzu telefonu, adresu ani nazwy szkoły. Pisz miło, a przykre komentarze zgłaszaj przyciskiem „Zgłoś”.
      </Text>
      <View style={styles.composerRow}>
        <TextInput
          style={[
            styles.composerInput,
            { backgroundColor: c.card2, borderColor: focused ? c.accent : c.field, color: c.ink },
          ]}
          placeholder="Napisz komentarz..."
          placeholderTextColor={c.ink3}
          value={draft}
          maxLength={COMMENT_MAX_LENGTH}
          onChangeText={setDraft}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          multiline
        />
        <PressableScale
          onPress={send}
          disabled={!canSend}
          style={[styles.sendBtn, !canSend && styles.sendBtnDisabled]}
          accessibilityRole="button"
          accessibilityLabel="Wyślij komentarz"
        >
          {sending ? <ActivityIndicator color={c.onAccent} /> : <Ionicons name="paper-plane-outline" size={20} color={c.onAccent} />}
        </PressableScale>
      </View>
    </View>
  );
}

// Style pola komentarza zależne od motywu.
const getStyles = (c: Palette) =>
  StyleSheet.create({
    composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
    composerInput: {
      flex: 1,
      minHeight: 48,
      maxHeight: 120,
      borderRadius: radius.sm,
      borderWidth: 1,
      paddingHorizontal: 12,
      paddingVertical: 12,
      fontFamily: fonts.sans,
      fontSize: fontSize.bodyLg,
    },
    sendBtn: {
      width: 48,
      height: 48,
      borderRadius: radius.pill,
      backgroundColor: c.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sendBtnDisabled: { opacity: 0.4 },
    reminder: { fontSize: fontSize.small, lineHeight: 18, fontFamily: fonts.sans, color: c.ink3, marginBottom: 8 },
  });
