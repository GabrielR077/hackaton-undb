import { Outfit_600SemiBold, Outfit_700Bold, Outfit_800ExtraBold, useFonts } from '@expo-google-fonts/outfit';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export default function Layout() {
 // Outfit is the ELOS brand face. If it fails to load, the system font is used.
 const [loaded, error] = useFonts({ Outfit_600SemiBold, Outfit_700Bold, Outfit_800ExtraBold });
 if (!loaded && !error) return null;
 return <><StatusBar style="dark"/><Stack screenOptions={{headerShown:false}}/></>;
}
