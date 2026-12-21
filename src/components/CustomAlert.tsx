import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { tapHaptic } from '@/lib/haptics';
import { Ionicons } from '@expo/vector-icons';
import { paletteFor, fonts, fontSize, radius, space, touch, shadow } from '@/constants/app-theme';
import { logError } from '@/lib/log';

type CustomAlertProps = {
  visible: boolean;
  title: string;
  message: string;
  type?: 'error' | 'success' | 'info';
  confirmText?: string;
  cancelText?: string;
  onClose: () => void;
  onCancel?: () => void;
};

export default function CustomAlert({
  visible,
  title,
  message,
  type = 'error',
  confirmText = 'OK',
  cancelText,
  onClose,
  onCancel,
}: CustomAlertProps) {
  const systemColorScheme = useColorScheme();
  const [themeMode, setThemeMode] = useState<'system' | 'light' | 'dark'>('system');

  const isDark = themeMode === 'system' ? systemColorScheme === 'dark' : themeMode === 'dark';
  const styles = getStyles(isDark);
  const c = paletteFor(isDark);
  const isError = type === 'error';

  useEffect(() => {
    const loadThemePreference = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem('app_theme_mode');
        if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'system') {
          setThemeMode(savedTheme);
        }
      } catch (e) {
        logError('Błąd wczytywania motywu w CustomAlert:', e);
      }
    };
    if (visible) {
      loadThemePreference();
    }
  }, [visible]);

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.alertBox}>
          <View style={[styles.iconBox, isError ? styles.iconBoxError : styles.iconBoxOk]}>
            <Ionicons
              name={isError ? 'alert-circle-outline' : type === 'success' ? 'checkmark-circle-outline' : 'information-circle-outline'}
              size={24}
              color={isError ? c.redInk : type === 'success' ? c.greenInk : c.accent}
            />
          </View>

          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>

          <View style={styles.buttonContainer}>
            {cancelText && onCancel && (
              <TouchableOpacity
                style={[styles.button, styles.cancelButton]}
                onPress={() => {
                  tapHaptic();
                  onCancel();
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.cancelButtonText}>{cancelText}</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[
                styles.button,
                styles.actionButton,
                cancelText ? { flex: 1 } : { width: '100%' }
              ]}
              onPress={() => {
                tapHaptic();
                onClose();
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.buttonText}>{confirmText}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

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
    alertBox: {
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
    iconBox: {
      width: 48,
      height: 48,
      borderRadius: radius.md + 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconBoxError: {
      backgroundColor: c.tintR,
    },
    iconBoxOk: {
      backgroundColor: c.tintB,
    },
    title: {
      fontFamily: fonts.sansMedium,
      fontSize: fontSize.numberLg,
      lineHeight: 26,
      color: c.ink,
      marginTop: space.md,
    },
    message: {
      fontFamily: fonts.sans,
      fontSize: fontSize.button,
      lineHeight: 22,
      color: c.ink2,
      marginTop: space.sm,
      marginBottom: space.xl - 2,
    },
    buttonContainer: {
      flexDirection: 'row',
      gap: 10,
      width: '100%',
    },
    button: {
      minHeight: touch.min + 2,
      borderRadius: radius.pill,
      paddingHorizontal: space.lg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cancelButton: {
      flex: 1,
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
  });
};
