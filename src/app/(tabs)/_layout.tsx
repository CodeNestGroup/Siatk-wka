import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Pressable, LayoutChangeEvent, Text, ScrollView } from 'react-native';
import { createMaterialTopTabNavigator } from 'expo-router/js-top-tabs';
import { withLayoutContext } from 'expo-router';
import { ParamListBase, TabNavigationState, RouteProp } from 'expo-router/react-navigation';
import {
  MaterialTopTabNavigationOptions,
  MaterialTopTabNavigationEventMap,
} from '@react-navigation/material-top-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { getCurrentPlayer } from '@/lib/player';
import { supabase } from '@/lib/supabase';
import { syncMatchNotifications } from '@/services/notificationService';
import { tapHaptic } from '@/lib/haptics';
import { useAppTheme } from '@/hooks/use-theme';
import { useBadgeCounts } from '@/hooks/use-badges';
import { brand, motion, radius, touch, type Palette, fonts } from '@/constants/app-theme';

const { Navigator } = createMaterialTopTabNavigator();

export const MaterialTopTabs = withLayoutContext<
  MaterialTopTabNavigationOptions,
  typeof Navigator,
  TabNavigationState<ParamListBase>,
  MaterialTopTabNavigationEventMap
>(Navigator);

const EASING = Easing.bezier(0.2, 0.8, 0.2, 1);

const TAB_META: Record<
  string,
  { active: keyof typeof Ionicons.glyphMap; inactive: keyof typeof Ionicons.glyphMap; label: string }
> = {
  ogloszenia: { active: 'megaphone', inactive: 'megaphone-outline', label: 'Ogłoszenia' },
  terminarz: { active: 'calendar', inactive: 'calendar-outline', label: 'Terminarz' },
  index: { active: 'home', inactive: 'home-outline', label: 'Start' },
  'moje-zapisy': { active: 'checkbox', inactive: 'checkbox-outline', label: 'Moje zapisy' },
  profil: { active: 'person', inactive: 'person-outline', label: 'Ustawienia' },
  statystyki: { active: 'stats-chart', inactive: 'stats-chart-outline', label: 'Statystyki' },
  finanse: { active: 'wallet', inactive: 'wallet-outline', label: 'Finanse' },
};

type TopTabBarProps = {
  state: TabNavigationState<ParamListBase>;
  navigation: any;
};

function TabButton({
  routeName,
  isFocused,
  onPress,
  c,
  showDot,
  onLayout,
}: {
  routeName: string;
  isFocused: boolean;
  onPress: () => void;
  c: Palette;
  showDot: boolean;
  onLayout?: (e: LayoutChangeEvent) => void;
}) {
  const meta = TAB_META[routeName] ?? { active: 'ellipse', inactive: 'ellipse-outline', label: routeName };
  const progress = useSharedValue(isFocused ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(isFocused ? 1 : 0, { duration: motion.enterMin, easing: EASING });
  }, [isFocused, progress]);

  const pillStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], ['transparent', c.accent]),
  }));


  return (
    <Pressable
      style={styles.tabItemWrapper}
      onPress={() => {
        tapHaptic();
        onPress();
      }}
      accessibilityRole="tab"
      accessibilityLabel={meta.label}
      accessibilityState={{ selected: isFocused }}
      onLayout={onLayout}
    >
      <Animated.View
        style={[
          styles.pill,
          pillStyle,
        ]}
      >
        <Ionicons name={isFocused ? meta.active : meta.inactive} size={24} color={isFocused ? c.onAccent : c.ink2} />
        {showDot && <View style={[styles.dot, { borderColor: c.card, backgroundColor: c.accent }]} />}
      </Animated.View>
      <Text
        numberOfLines={1}
        style={{
          fontSize: 11,
          fontFamily: fonts.sansMedium,
          color: isFocused ? c.ink : c.ink2,
          marginTop: 2,
        }}
        allowFontScaling={false}
      >
        {meta.label}
      </Text>
    </Pressable>
  );
}

// Pełnoekranowy dolny pasek nawigacyjny do samego dołu ekranu
function BottomTabBar({ state, navigation }: TopTabBarProps) {
  const insets = useSafeAreaInsets();
  const { c } = useAppTheme();
  const { announcementsCount, matchesCount } = useBadgeCounts();

  const scrollRef = useRef<ScrollView>(null);
  const layouts = useRef<Record<string, { x: number; width: number }>>({});
  const scrollWidth = useRef(0);
  const contentW = useRef(0);
  const scrollX = useRef(0);
  const [edges, setEdges] = useState({ left: false, right: false });
  const activeKey = state.routes[state.index]?.key;
  const pinned = state.routes.find((r) => r.name === 'profil');
  const scrollRoutes = state.routes.filter((r) => r.name !== 'profil');
  useEffect(() => { const l = activeKey ? layouts.current[activeKey] : undefined; if (l) scrollRef.current?.scrollTo({ x: Math.max(0, l.x - (scrollWidth.current - l.width) / 2), animated: true }); }, [activeKey]);
  const dotFor = (name: string) => (name === 'ogloszenia' && announcementsCount > 0) || (name === 'terminarz' && matchesCount > 0);

  const updateEdges = (x: number) => { const max = contentW.current - scrollWidth.current; const next = { left: x > 4, right: max - x > 4 }; setEdges((p) => (p.left === next.left && p.right === next.right ? p : next)); };
  const scrollBy = (dir: 1 | -1) => { scrollRef.current?.scrollTo({ x: Math.max(0, scrollX.current + dir * scrollWidth.current * 0.7), animated: true }); };

  const handleTabPress = (route: RouteProp<ParamListBase>, isFocused: boolean) => {
    const event = navigation.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });
    if (!isFocused && !event.defaultPrevented) {
      navigation.navigate(route.name);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: c.card, borderTopColor: c.line }]}>
      <View style={styles.tabBar}>
        <View style={{ flex: 1, height: '100%' }}>
          <ScrollView ref={scrollRef} horizontal showsHorizontalScrollIndicator={false} scrollEventThrottle={32} onScroll={(e) => { scrollX.current = e.nativeEvent.contentOffset.x; updateEdges(scrollX.current); }} onContentSizeChange={(w) => { contentW.current = w; updateEdges(scrollX.current); }} onLayout={(e) => { scrollWidth.current = e.nativeEvent.layout.width; updateEdges(scrollX.current); }} contentContainerStyle={styles.scrollContent}>
            {scrollRoutes.map((route) => { const isFocused = route.key === activeKey; return (<TabButton key={route.key} routeName={route.name} isFocused={isFocused} onPress={() => handleTabPress(route, isFocused)} c={c} showDot={dotFor(route.name)} onLayout={(e) => { layouts.current[route.key] = { x: e.nativeEvent.layout.x, width: e.nativeEvent.layout.width }; }} />); })}
          </ScrollView>
          {edges.left && (<Pressable onPress={() => scrollBy(-1)} style={styles.edgeLeft} accessibilityRole="button" accessibilityLabel="Pokaż poprzednie karty" hitSlop={8}><LinearGradient pointerEvents="none" colors={[c.card, c.card, c.card + '00']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} /><Ionicons name="chevron-back" size={20} color={c.ink} /></Pressable>)}
          {edges.right && (<Pressable onPress={() => scrollBy(1)} style={styles.edgeRight} accessibilityRole="button" accessibilityLabel="Pokaż więcej kart" hitSlop={8}><LinearGradient pointerEvents="none" colors={[c.card + '00', c.card, c.card]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} /><Ionicons name="chevron-forward" size={20} color={c.ink} /></Pressable>)}
        </View>
        {pinned && (<View style={[styles.pinned, { borderLeftColor: c.line }]}><TabButton routeName={pinned.name} isFocused={pinned.key === activeKey} onPress={() => handleTabPress(pinned, pinned.key === activeKey)} c={c} showDot={false} /></View>)}
      </View>
      <View style={[styles.systemButtonsSpacer, { height: Math.max(insets.bottom, 26), backgroundColor: c.card }]} />
    </View>
  );
}

export default function TabsLayout() {
  const { isDark, c } = useAppTheme();

  useEffect(() => {
    const initializeNotifications = async () => {
      try {
        const player = await getCurrentPlayer();
        if (!player) return;

        // przypomnienia dotyczą tylko przyszłych meczów, więc pobieramy tylko potrzebne kolumny i daty od dziś
        const now = new Date();
        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const { data: matchesData } = await supabase.from('matches').select('id, title, date, time_start, location, status_id').gte('date', today);
        const { data: regsData } = await supabase
          .from('match_registrations')
          .select('match_id, player_id')
          .eq('player_id', player.id);

        if (matchesData) {
          const registeredMatchIds = new Set((regsData || []).map((r) => r.match_id));
          const formattedMatches = matchesData.map((m) => ({
            id: m.id,
            title: m.title,
            date: m.date,
            time_start: m.time_start,
            location: m.location,
            status_id: m.status_id,
            isRegistered: registeredMatchIds.has(m.id),
          }));
          await syncMatchNotifications(formattedMatches);
        }
      } catch (error) {
        console.error('Błąd synchronizacji powiadomień:', error);
      }
    };

    initializeNotifications();
  }, []);

  return (
    <MaterialTopTabs
      key={isDark ? 'dark' : 'light'}
      tabBar={(props: any) => <BottomTabBar {...props} />}
      tabBarPosition="bottom"
      initialRouteName="index"
      screenOptions={{
        swipeEnabled: true,
        animationEnabled: true,
        lazy: false,
        sceneStyle: {
          backgroundColor: c.bg,
        },
      }}
    >
      <MaterialTopTabs.Screen name="ogloszenia" options={{ title: 'Ogłoszenia' }} />
      <MaterialTopTabs.Screen name="terminarz" options={{ title: 'Terminarz' }} />
      <MaterialTopTabs.Screen name="index" options={{ title: 'Start' }} />
      <MaterialTopTabs.Screen name="moje-zapisy" options={{ title: 'Moje zapisy' }} />
      <MaterialTopTabs.Screen name="statystyki" options={{ title: 'Statystyki' }} />
      <MaterialTopTabs.Screen name="finanse" options={{ title: 'Finanse' }} />
      <MaterialTopTabs.Screen name="profil" options={{ title: 'Profil' }} />
    </MaterialTopTabs>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    borderTopWidth: 1,
  },
  systemButtonsSpacer: {
    width: '100%',
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    width: '100%',
    height: 64,
  },
  scrollContent: { alignItems: 'center', paddingHorizontal: 4, paddingRight: 34, paddingLeft: 4 },
  edgeRight: { position: 'absolute', top: 0, bottom: 0, right: 0, width: 34, alignItems: 'flex-end', justifyContent: 'center', paddingRight: 2 },
  edgeLeft: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 34, alignItems: 'flex-start', justifyContent: 'center', paddingLeft: 2 },
  pinned: { height: '100%', justifyContent: 'center', borderLeftWidth: StyleSheet.hairlineWidth, paddingHorizontal: 2 },
  tabItemWrapper: {
    width: 76,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: touch.min,
    paddingVertical: 4,
  },
  pill: {
    width: 56,
    height: 32,
    borderRadius: radius.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dot: {
    position: 'absolute',
    top: 3,
    right: 12,
    width: 8,
    height: 8,
    borderRadius: radius.pill,
    borderWidth: 2,
  },
});
