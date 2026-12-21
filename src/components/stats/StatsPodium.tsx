// Komponent renderuje podium statystyk zawodników z wykorzystaniem SVG.
import { View, Text } from 'react-native';
import Svg, { G, Path, Ellipse, Text as SvgText } from 'react-native-svg';
import Card from '@/components/ui/Card';
import { fonts, type Palette } from '@/constants/app-theme';
import type { RankRow } from '@/lib/stats';

// Stałe definiujące skalę i przesunięcia dla współrzędnych izometrycznych.
const PS = 26, POX = 260, POY = 20;
// Funkcja zaokrąglająca liczbę do jednego miejsca po przecinku.
const r1 = (n: number) => Math.round(n * 10) / 10;
// Przelicza współrzędne trójwymiarowe na dwuwymiarowe do rysowania w SVG.
const pp = (x: number, y: number, z: number) => [POX + (x - y) * 0.866 * PS, POY + (x + y) * 0.5 * PS - z * PS];
// Generuje ścieżkę SVG (path) z listy punktów trójwymiarowych.
const ppoly = (a: number[][]) => 'M' + a.map((q) => { const p = pp(q[0], q[1], q[2]); return r1(p[0]) + ' ' + r1(p[1]); }).join('L') + 'Z';
// Definicje geometrii podstaw podium dla miejsc 1., 2. i 3.
const PODB = [{ cx: 2.4, cy: 9.6, h: 3 }, { cx: 6, cy: 6, h: 4 }, { cx: 9.6, cy: 2.4, h: 2.2 }];
// Ścieżka SVG przedstawiająca kształt koszulki siatkarskiej.
const KOSZULKA = 'M7.5 2.5L3 4.6L1 9L4.6 10.6L5.6 9.4V21.5H18.4V9.4L19.4 10.6L23 9L21 4.6L16.5 2.5C15.7 4.6 14.1 5.5 12 5.5C9.9 5.5 8.3 4.6 7.5 2.5Z';
// Wyciąga inicjały z pełnej nazwiska zawodnika.
const inicjaly = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]).join('').toUpperCase();

// Główny komponent wyświetlający podium najlepszych graczy meczu.
export default function StatsPodium({ c, isDark, top, played, meId }: { c: Palette; isDark: boolean; top: RankRow[]; played: number; meId: string | null }) {
  // Filtruje i pobiera top 3 zawodników z co najmniej jednym rozegranym meczem.
  const list = top.filter(r => r.matches > 0).slice(0, 3);
  if (list.length < 2) return null;

  const dwa = list.length === 2;
  const kolejnosc = dwa ? [list[1], list[0]] : [list[1], list[0], list[2]];
  const viewBox = dwa ? '0 0 324.5 236' : '0 0 520 236';

  // Funkcja pomocnicza renderująca bryłę podium dla konkretnego miejsca.
  const renderBryla = (r: RankRow, k: number) => {
    const b = PODB[k];
    const x0 = b.cx - 1.6, x1 = b.cx + 1.6, y0 = b.cy - 1.6, y1 = b.cy + 1.6, h = b.h;
    const tc = pp(b.cx, b.cy, h);
    const fc = pp(b.cx, y1, h / 2);
    // Określa numer miejsca (1., 2. lub 3.) na podstawie indeksu w tablicy.
    const miejsce = k === 1 ? 1 : k === 0 ? 2 : 3;
    const zloto = miejsce === 1;

    const topColor = zloto ? '#F5C542' : c.courtA;
    const sideColor = zloto ? '#D9A520' : c.courtB;
    const sideColorDark = zloto ? '#B7800F' : c.courtB;
    const textColor = zloto ? '#6B4A00' : '#FFFFFF';

    // Zwraca grupę elementów SVG tworzących wizualizację podium i koszulki.
    return (
      <G key={r.id}>
        <Path d={ppoly([[x0, y1, 0], [x1, y1, 0], [x1, y1, h], [x0, y1, h]])} fill={sideColor} />
        <Path d={ppoly([[x1, y0, 0], [x1, y1, 0], [x1, y1, h], [x1, y0, h]])} fill={sideColorDark} />
        {!zloto && <Path d={ppoly([[x1, y0, 0], [x1, y1, 0], [x1, y1, h], [x1, y0, h]])} fill="#050A2A" opacity={0.3} />}
        <Path d={ppoly([[x0, y0, h], [x1, y0, h], [x1, y1, h], [x0, y1, h]])} fill={topColor} />
        <Path d={ppoly([[x0 + 0.3, y0 + 0.3, h], [x1 - 0.3, y0 + 0.3, h], [x1 - 0.3, y1 - 0.3, h], [x0 + 0.3, y1 - 0.3, h]])} fill="none" stroke="#FFFFFF" strokeOpacity={0.5} strokeWidth={1.2} />
        <G transform={`matrix(0.866 0.5 0 1 ${r1(fc[0])} ${r1(fc[1])})`}>
          <SvgText x={0} y={15} fontSize={44} fontWeight="600" fontFamily={fonts.display} textAnchor="middle" fill={textColor}>{miejsce}</SvgText>
        </G>
        <G transform={`translate(${r1(tc[0] - 31.2)} ${r1(tc[1] + 6 - 55.9)}) scale(2.6)`}>
          <Path d={KOSZULKA} fill={r.id === meId ? '#4DB58B' : '#FFFFFF'} stroke={r.id === meId ? '#2B7F5E' : 'rgba(10,18,64,0.3)'} strokeWidth={0.6} />
        </G>
        <SvgText x={r1(tc[0])} y={r1(tc[1] - 4)} fontSize={19} fontWeight="700" fontFamily={fonts.sansBold} textAnchor="middle" fill="#0E1433">{inicjaly(r.name)}</SvgText>
      </G>
    );
  };

  // Generuje listę widżetów z podpisami pod każdym miejscem podium.
  const podpisy = list.map((r, i) => {
    const szersze = dwa ? ['60.3%', '39.7%'] : ['37.6%', '24.8%', '37.6%'];
    return (
      <View key={r.id} style={{ width: szersze[i] as import('react-native').DimensionValue, alignItems: 'center', paddingHorizontal: 4 }}>
        <Text numberOfLines={2} style={{ fontFamily: fonts.sansSemiBold, fontSize: 14, color: c.ink, textAlign: 'center' }}>{r.name}{r.id === meId ? ' (Ty)' : ''}</Text>
        <Text style={{ fontFamily: fonts.sans, fontSize: 12, color: c.ink3 }}>{`${r.matches}/${played} · ${r.pct ?? 0}%`}</Text>
        <Text style={{ fontFamily: fonts.sans, fontSize: 12, color: c.ink3 }}>MVP: {r.mvp}</Text>
      </View>
    );
  });

  // Rysuje podium z trzema miejscami i podpisami.
  return (
    <View style={{ marginTop: 20, marginBottom: 16 }}>
      <Card c={c} isDark={isDark} style={{ paddingVertical: 24, paddingHorizontal: 12 }}>
        <View accessible accessibilityLabel={`Podium frekwencji: ${list.map((r, i) => `${i + 1}. ${r.name}`).join(', ')}`}>
          <View style={{ width: dwa ? '62.4%' : '100%', maxWidth: dwa ? 400 : 640, alignSelf: 'center' }}>
            <Svg width="100%" style={{ aspectRatio: dwa ? 324.5 / 236 : 520 / 236 }} viewBox={viewBox}>
              {kolejnosc.map((r, i) => {
                const k = dwa ? (i === 0 ? 0 : 1) : i;
                const b = PODB[k];
                return <Ellipse key={`shadow-${r.id}`} cx={r1(pp(b.cx + 0.5, b.cy + 0.5, 0)[0])} cy={r1(pp(b.cx + 0.5, b.cy + 0.5, 0)[1])} rx={62} ry={22} fill="rgba(6,12,44,0.16)" />;
              })}
              {kolejnosc.map((r, i) => {
                const k = dwa ? (i === 0 ? 0 : 1) : i;
                return renderBryla(r, k);
              })}
            </Svg>
          </View>
          <View style={{ flexDirection: 'row', marginTop: 10, width: dwa ? '62.4%' : '100%', maxWidth: dwa ? 400 : 640, alignSelf: 'center' }}>{podpisy}</View>
        </View>
      </Card>
    </View>
  );
}
