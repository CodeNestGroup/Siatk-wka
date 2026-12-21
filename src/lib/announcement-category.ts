// Definicje typów metadanych dla kategorii ogłoszeń.
import type { CardAccent } from '@/components/ui/Card';
import type { PillVariant } from '@/components/ui/Pill';

// Typ obiektu zawierającego konfigurację wizualną i etykietę kategorii.
export type CategoryMeta = { accent: CardAccent; pillVariant: PillVariant; label: string };

// Mapa nazw kategorii do ich konkretnych atrybutów stylizacyjnych.
const CATEGORY_META: Record<string, CategoryMeta> = {
  'ważne': { accent: 'amber', pillVariant: 'amber', label: 'Ważne' },
  'ogólne': { accent: 'blue', pillVariant: 'blue', label: 'Ogólne' },
  'spotkanie odwołane': { accent: 'red', pillVariant: 'red', label: 'Spotkanie odwołane' },
  'zaproszenie na spotkanie': { accent: 'green', pillVariant: 'green', label: 'Zaproszenie na spotkanie' },
};
// Domyślna konfiguracja dla nieznanych lub pustych kategorii.
const DEFAULT_META: CategoryMeta = { accent: 'blue', pillVariant: 'neutral', label: 'Ogólne' };

// Zwraca metadane kategorii, używając domyślnych wartości w razie braku danych.
export function getCategoryMeta(categoryName?: string | null): CategoryMeta {
  if (!categoryName) return DEFAULT_META;
  return CATEGORY_META[categoryName.toLowerCase()] ?? { accent: 'blue', pillVariant: 'neutral', label: categoryName };
}
