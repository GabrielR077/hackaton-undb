import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Image, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { C, F } from '../lib/theme';

// Vector sources live in assets/illustrations/src; these PNGs are rendered from them at 3x.
const art = {
 maker: require('../assets/illustrations/empreendedora.png'),
 craft: require('../assets/illustrations/icone-artesanato.png'),
 food: require('../assets/illustrations/icone-gastronomia.png'),
 tiles: require('../assets/illustrations/azulejo-fundo.png'),
};

function useEntrance(count: number) {
 const values = useRef(Array.from({ length: count }, () => new Animated.Value(0))).current;
 useEffect(() => {
  let active = true;
  const showAll = () => values.forEach(value => value.setValue(1));
  AccessibilityInfo.isReduceMotionEnabled().then(reduce => {
   if (!active) return;
   if (reduce) { showAll(); return; }
   // One opening sequence: maker, then craft and food land, then the ELOS dots.
   Animated.parallel(values.map((value, index) => Animated.timing(value, {
    toValue: 1, duration: index === 0 ? 420 : 320, delay: [0, 260, 340, 520][index] ?? 0,
    useNativeDriver: Platform.OS !== 'web',
   }))).start();
  }).catch(showAll);
  return () => { active = false; };
 }, [values]);
 return values;
}

function Category({ source, label, size, progress }: {
 source: number; label: string; size: number; progress: Animated.Value;
}) {
 return (
  <Animated.View style={[styles.category, {
   opacity: progress,
   transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
  }]}>
   <View style={[styles.badge, { width: size, height: size, borderRadius: size / 2 }]}>
    <Image source={source} style={{ width: size * 0.74, height: size * 0.74 }} accessibilityIgnoresInvertColors />
   </View>
   <Text style={styles.categoryLabel}>{label}</Text>
  </Animated.View>
 );
}

export function WelcomeScreen({ onStart }: { onStart: () => void }) {
 const { width, height } = useWindowDimensions();
 const wide = width >= 760;
 const short = height < 700;
 const [maker, craft, food, dots] = useEntrance(4);

 const stageHeight = wide ? Math.max(height, 560) : Math.max(300, Math.round(height * (short ? 0.45 : 0.55)));
 const stageWidth = wide ? Math.min(width, 1040) * 0.55 : width;
 const makerHeight = Math.min(stageHeight * 0.8, stageWidth * 0.95 * 1.1);
 const badge = wide ? 104 : width < 380 ? 76 : 84;

 return (
  <SafeAreaView style={styles.safe} edges={['bottom']}>
   <ScrollView contentContainerStyle={{ flexGrow: 1 }} bounces={false}>
    <View style={[styles.frame, wide && styles.frameWide]}>
     <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="Ilustração de uma empreendedora maranhense com um cesto de buriti e um bolo"
      style={[styles.stage, { height: stageHeight }, wide && styles.stageWide]}>
      <Image source={art.tiles} resizeMode="cover" style={StyleSheet.absoluteFill} />
      <Animated.View style={[styles.dots, { opacity: dots }]}>
       {Array.from({ length: 12 }, (_, index) => <View key={index} style={styles.dot} />)}
      </Animated.View>
      <Animated.Image source={art.maker} resizeMode="contain" style={[styles.maker, {
       height: makerHeight, width: makerHeight * (400 / 440), opacity: maker,
       transform: [{ scale: maker.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }],
      }]} />
      <View style={[styles.categories, { bottom: stageHeight * 0.1 }]}>
       <Category source={art.craft} label="Artesanato" size={badge} progress={craft} />
       <Category source={art.food} label="Gastronomia" size={badge} progress={food} />
      </View>
     </View>

     <View style={[styles.copy, wide && styles.copyWide]}>
      <Text style={styles.brand}>Firmina</Text>
      <Text accessibilityRole="header" style={styles.title}>Compre de quem faz.</Text>
      <Text style={styles.body}>Artesanato e comida feitos por mulheres de São Luís. Cada compra é renda para quem faz.</Text>
      <Pressable accessibilityRole="button" onPress={onStart}
       style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [
        styles.cta, pressed && { opacity: 0.85 }, focused && styles.ctaFocused,
       ]}>
       <Text style={styles.ctaText}>Entrar ou criar conta</Text>
      </Pressable>
      <View style={styles.footer}>
       <Image source={require('../docs/logo SEMMU.jpg')} style={styles.logo} accessibilityLabel="Logo da SEMMU" />
       <Text style={styles.footerText}>Uma iniciativa da SEMMU, Prefeitura de São Luís</Text>
      </View>
     </View>
    </View>
   </ScrollView>
  </SafeAreaView>
 );
}

const styles = StyleSheet.create({
 safe: { flex: 1, backgroundColor: C.cream },
 frame: { flexGrow: 1, width: '100%' },
 frameWide: { flexDirection: 'row', maxWidth: 1040, alignSelf: 'center', alignItems: 'stretch' },
 stage: {
  backgroundColor: C.plum, overflow: 'hidden', borderBottomLeftRadius: 44,
  alignItems: 'center', justifyContent: 'flex-end',
 },
 stageWide: { width: '55%', borderBottomLeftRadius: 0, borderBottomRightRadius: 44 },
 dots: { position: 'absolute', top: 28, right: 24, width: 62, flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
 dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.yellow },
 maker: { marginBottom: -2 },
 categories: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
 category: { alignItems: 'center', gap: 8 },
 badge: {
  backgroundColor: C.cream, borderWidth: 3, borderColor: C.yellow,
  alignItems: 'center', justifyContent: 'center',
 },
 categoryLabel: {
  fontFamily: F.semi, fontSize: 14, color: C.white, backgroundColor: C.plum,
  paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10, overflow: 'hidden',
 },
 copy: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 24 },
 copyWide: { flex: 1, maxWidth: 440, justifyContent: 'center', paddingHorizontal: 48 },
 brand: { fontFamily: F.display, fontSize: 44, lineHeight: 46, color: C.plum, letterSpacing: -1 },
 title: { fontFamily: F.bold, fontSize: 28, lineHeight: 34, color: C.ink, marginTop: 6 },
 body: { fontSize: 16, lineHeight: 24, color: C.ink, marginTop: 10, maxWidth: 380 },
 cta: {
  marginTop: 24, minHeight: 56, borderRadius: 16, backgroundColor: C.purple,
  alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, borderWidth: 3, borderColor: 'transparent',
 },
 ctaFocused: { borderColor: C.yellow },
 ctaText: { fontFamily: F.bold, fontSize: 18, color: C.white },
 footer: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 24 },
 logo: { width: 32, height: 32, borderRadius: 8 },
 footerText: { flex: 1, fontSize: 13, lineHeight: 18, color: C.muted },
});
