import React, { useRef, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Dimensions, NativeSyntheticEvent, NativeScrollEvent } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GameController, Compass, UsersThree, ArrowRight } from 'phosphor-react-native';
import { colors, gradients, glow, alpha } from '@/constants/theme';

const { width } = Dimensions.get('window');

const SLIDES = [
  {
    Icon: GameController,
    color: colors.teal,
    title: 'Track your games',
    text: 'Log everything you play — ratings, reviews, playtime and status, all in one place.',
  },
  {
    Icon: Compass,
    color: colors.cyan,
    title: 'Discover what to play next',
    text: 'Explore trending games, hidden gems, trailers and live streams powered by real game data.',
  },
  {
    Icon: UsersThree,
    color: colors.coral,
    title: 'Import & connect',
    text: 'Import your whole Steam library in one tap, follow other gamers, and see their activity in your feed.',
  },
];

export default function Onboarding({ onDone }: { onDone: () => void }) {
  const [index, setIndex] = useState(0);
  const scrollRef = useRef<ScrollView>(null);

  const finish = async () => {
    try {
      await AsyncStorage.setItem('@onboarding_done', '1');
    } catch {}
    onDone();
  };

  const next = () => {
    if (index < SLIDES.length - 1) {
      const n = index + 1;
      scrollRef.current?.scrollTo({ x: n * width, animated: true });
      setIndex(n);
    } else {
      finish();
    }
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  const last = index === SLIDES.length - 1;

  return (
    <LinearGradient colors={gradients.screen} className="flex-1" start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
      <StatusBar style="light" />
      <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
        {/* Skip */}
        <View className="flex-row justify-end px-5 pt-2">
          <TouchableOpacity onPress={finish} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Text className="text-sm font-semibold" style={{ color: colors.textMuted }}>Skip</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onScroll}
          className="flex-1"
        >
          {SLIDES.map((s) => (
            <View key={s.title} style={{ width }} className="flex-1 items-center justify-center px-10">
              <View className="w-28 h-28 rounded-[32px] items-center justify-center mb-10" style={{ backgroundColor: s.color, ...glow(s.color, 0.5, 28) }}>
                <s.Icon size={54} color={colors.void} weight="fill" />
              </View>
              <Text className="font-bold text-[26px] text-center mb-3" style={{ color: colors.text }}>{s.title}</Text>
              <Text className="text-base text-center leading-6" style={{ color: colors.textDim }}>{s.text}</Text>
            </View>
          ))}
        </ScrollView>

        {/* Dots */}
        <View className="flex-row justify-center mb-6" style={{ gap: 8 }}>
          {SLIDES.map((_, i) => (
            <View
              key={i}
              className="h-2 rounded-full"
              style={{ width: i === index ? 22 : 8, backgroundColor: i === index ? colors.teal : alpha(colors.text, 0.2) }}
            />
          ))}
        </View>

        {/* CTA */}
        <View className="px-6 pb-4">
          <TouchableOpacity
            onPress={next}
            activeOpacity={0.9}
            className="rounded-2xl py-4 flex-row items-center justify-center"
            style={{ backgroundColor: colors.teal, ...glow(colors.teal, 0.4, 16) }}
          >
            <Text className="font-bold text-base mr-2" style={{ color: colors.void }}>{last ? 'Get Started' : 'Next'}</Text>
            <ArrowRight size={18} color={colors.void} weight="bold" />
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}
