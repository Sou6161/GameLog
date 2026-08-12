import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFrameworkReady } from '@/hooks/useFrameworkReady';
import { useFonts } from 'expo-font';
import {
  SpaceGrotesk_300Light,
  SpaceGrotesk_400Regular,
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import { Audiowide_400Regular } from '@expo-google-fonts/audiowide';
import { Orbitron_700Bold, Orbitron_900Black } from '@expo-google-fonts/orbitron';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '../global.css';
import { applyGlobalFont } from '@/lib/fonts';

// Make Space Grotesk the app-wide default font (with correct weights).
applyGlobalFont();
import { useAuth } from '@/hooks/useAuth';
import { AuthScreen } from '@/components/AuthScreen';
import SplashScreen from '@/components/SplashScreen';
import { useSplashScreen } from '@/hooks/useSplashScreen';
import AchievementUnlockedModal from '@/components/AchievementUnlockedModal';
import Onboarding from '@/components/Onboarding';


const queryClient = new QueryClient();

function AuthGate() {
  const { isAuthenticated, isLoading } = useAuth();
  const { isLoading: isSplashLoading } = useSplashScreen();

  // First-run onboarding flag (null = still loading).
  const [onboarded, setOnboarded] = useState<boolean | null>(null);
  useEffect(() => {
    AsyncStorage.getItem('@onboarding_done')
      .then((v) => setOnboarded(v === '1'))
      .catch(() => setOnboarded(true));
  }, []);

  // Show splash screen first - this should always show regardless of auth state
  if (isSplashLoading) {
    return <SplashScreen onFinish={() => {}} />;
  }

  // Show onboarding once, before auth, on first launch.
  if (onboarded === null) return null;
  if (!onboarded) {
    return <Onboarding onDone={() => setOnboarded(true)} />;
  }

  // After splash screen, check authentication
  if (isLoading) {
    return null;
  }

  if (!isAuthenticated) {
    return <AuthScreen />;
  }
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        // Smooth iOS-style slide for push/pop on all platforms + edge-swipe back.
        animation: 'slide_from_right',
        animationDuration: 260,
        gestureEnabled: true,
        // Dark scene background so there's no white flash during transitions.
        contentStyle: { backgroundColor: '#0A0E13' },
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="+not-found" />
    </Stack>
  );
}

export default function RootLayout() {
  useFrameworkReady();

  // Keep the whole app in portrait; only the fullscreen video player unlocks to
  // landscape (see MediaPlayerModal). Guarded so it no-ops if the native module
  // isn't in the build yet.
  useEffect(() => {
    (async () => {
      try {
        const ScreenOrientation = await import('expo-screen-orientation');
        await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
      } catch {}
    })();
  }, []);

  // Paint the native root/window background dark so screen transitions never
  // flash white. Guarded so a missing module can't block startup.
  useEffect(() => {
    (async () => {
      try {
        const SystemUI = await import('expo-system-ui');
        await SystemUI.setBackgroundColorAsync('#0A0E13');
      } catch {}
    })();
  }, []);

  const [fontsLoaded, fontError] = useFonts({
    SpaceGrotesk_300Light,
    SpaceGrotesk_400Regular,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
    Audiowide_400Regular,
    Orbitron_700Bold,
    Orbitron_900Black,
  });



  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider>
        <AuthGate />
        <AchievementUnlockedModal />
        <StatusBar style="light" />
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}