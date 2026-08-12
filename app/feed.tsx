import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Image, ActivityIndicator, RefreshControl } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { router, useFocusEffect } from 'expo-router';
import { ArrowLeft, Star, GameController, ListBullets, UsersThree } from 'phosphor-react-native';
import { colors, gradients, alpha } from '@/constants/theme';
import { SocialService, FeedItem } from '@/services/socialService';
import { formatReviewDate } from '@/lib/format';

const META = {
  reviewed: { Icon: Star, color: colors.gold, verb: 'reviewed' },
  added_game: { Icon: GameController, color: colors.teal, verb: 'added to library' },
  created_list: { Icon: ListBullets, color: colors.cyan, verb: 'created a list' },
  steam_sync: { Icon: GameController, color: colors.blue, verb: 'synced Steam' },
} as const;

export default function FeedScreen() {
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    const items = await SocialService.getFeed(50);
    setFeed(items);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <LinearGradient colors={gradients.screen} className="flex-1" start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
      <StatusBar style="light" />
      <SafeAreaView className="flex-1" edges={['top', 'left', 'right']}>
        <View className="flex-row items-center px-5 pt-3 pb-3">
          <TouchableOpacity
            onPress={() => (router.canGoBack() ? router.back() : router.push('/(tabs)'))}
            className="w-10 h-10 rounded-full justify-center items-center"
            style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
          >
            <ArrowLeft size={20} color={colors.text} weight="bold" />
          </TouchableOpacity>
          <View className="ml-3">
            <Text className="font-bold text-xl" style={{ color: colors.text }}>Following</Text>
            <Text className="text-xs" style={{ color: colors.textMuted }}>Activity from people you follow</Text>
          </View>
        </View>

        {loading ? (
          <View className="flex-1 justify-center items-center"><ActivityIndicator size="large" color={colors.teal} /></View>
        ) : feed.length === 0 ? (
          <View className="flex-1 justify-center items-center px-10">
            <View className="w-16 h-16 rounded-full items-center justify-center mb-4" style={{ backgroundColor: alpha(colors.teal, 0.14) }}>
              <UsersThree size={30} color={colors.tealBright} weight="fill" />
            </View>
            <Text className="font-bold text-lg mb-1.5" style={{ color: colors.text }}>Your feed is empty</Text>
            <Text className="text-center text-sm mb-5" style={{ color: colors.textMuted }}>
              Follow other gamers to see their reviews and activity here. Tap a reviewer on any game's Community tab to visit their profile.
            </Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/discover')} className="px-5 py-3 rounded-2xl" style={{ backgroundColor: colors.teal }}>
              <Text className="font-bold" style={{ color: colors.void }}>Discover games</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ScrollView
            className="flex-1 px-5"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 32 }}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={colors.teal} />}
          >
            {feed.map((item) => {
              const m = META[item.type] || META.reviewed;
              return (
                <View key={item.id} className="flex-row items-center rounded-2xl p-3 mb-3" style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
                  {/* Actor avatar → profile */}
                  <TouchableOpacity onPress={() => router.push({ pathname: '/user/[id]' as any, params: { id: item.userId } })}>
                    {item.userAvatar ? (
                      <Image source={{ uri: item.userAvatar }} className="w-10 h-10 rounded-full" style={{ borderWidth: 1, borderColor: colors.elevated }} />
                    ) : (
                      <View className="w-10 h-10 rounded-full items-center justify-center" style={{ backgroundColor: colors.teal }}>
                        <Text className="font-bold" style={{ color: colors.void }}>{item.username?.charAt(0)?.toUpperCase() || 'U'}</Text>
                      </View>
                    )}
                  </TouchableOpacity>

                  {/* Text → game detail when it has a game */}
                  <TouchableOpacity
                    className="flex-1 ml-3"
                    activeOpacity={0.8}
                    onPress={() => item.gameId && router.push(`/game/${item.gameId}`)}
                  >
                    <Text className="text-sm" style={{ color: colors.textDim }} numberOfLines={2}>
                      <Text className="font-bold" style={{ color: colors.text }}>{item.username}</Text>
                      <Text style={{ color: m.color }}> {m.verb} </Text>
                      <Text className="font-semibold" style={{ color: colors.text }}>{item.gameName}</Text>
                      {item.type === 'reviewed' && !!item.meta && (
                        <Text style={{ color: colors.gold }}>  ·  {item.meta}/10</Text>
                      )}
                    </Text>
                    <Text className="text-xs mt-1" style={{ color: colors.textMuted }}>{formatReviewDate(item.date)}</Text>
                  </TouchableOpacity>

                  {item.gameCover ? (
                    <Image source={{ uri: item.gameCover }} className="w-10 h-14 rounded-lg ml-2" />
                  ) : null}
                </View>
              );
            })}
          </ScrollView>
        )}
      </SafeAreaView>
    </LinearGradient>
  );
}
