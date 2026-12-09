import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  Modal,
  Platform,
  TextInput,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { colors, gradients, glow, alpha } from '@/constants/theme';
import {
  Gear,
  Trophy,
  Clock,
  Star,
  GameController,
  Calendar,
  CheckCircle,
  Crown,
  Fire,
  Camera,
  X,
  ListBullets,
} from 'phosphor-react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { useGameStore } from '@/store/gameStore';
import { useReviewStore } from '@/store/reviewStore';
import { useListStore } from '@/store/listStore';
import { useAchievements } from '@/hooks/useAchievements';
import SteamConnectionCard from '@/components/SteamConnectionCard';
import { XpService, XpState } from '@/services/xpService';
import { ActivityService, ActivityEvent } from '@/services/activityService';
import { formatReviewDate } from '@/lib/format';
import { useConfirmation } from '@/hooks/useConfirmation';
import ConfirmationModal from '@/components/ConfirmationModal';

interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: any;
  color: string;
  unlocked: boolean;
}

interface UserStats {
  bio: string;
  joinDate: string;
  gamesPlayed: number;
  reviewsWritten: number;
  listsCreated: number;
  achievements: number;
  currentStreak: number;
  longestStreak: number;
  totalPlaytime: string;
  favoriteGenres: string[];
}

const defaultAvatar = 'https://images.pexels.com/photos/220453/pexels-photo-220453.jpeg?auto=compress&cs=tinysrgb&w=120&h=120&crop=face';

const avatarOptions = [
  'https://images.pexels.com/photos/220453/pexels-photo-220453.jpeg?auto=compress&cs=tinysrgb&w=120&h=120&crop=face',
  'https://images.pexels.com/photos/1222271/pexels-photo-1222271.jpeg?auto=compress&cs=tinysrgb&w=120&h=120&crop=face',
  'https://images.pexels.com/photos/774909/pexels-photo-774909.jpeg?auto=compress&cs=tinysrgb&w=120&h=120&crop=face',
  'https://images.pexels.com/photos/1462630/pexels-photo-1462630.jpeg?auto=compress&cs=tinysrgb&w=120&h=120&crop=face',
  'https://images.pexels.com/photos/1689731/pexels-photo-1689731.jpeg?auto=compress&cs=tinysrgb&w=120&h=120&crop=face',
  'https://images.pexels.com/photos/1516680/pexels-photo-1516680.jpeg?auto=compress&cs=tinysrgb&w=120&h=120&crop=face',
];

export default function ProfileScreen() {
  const { user, isLoading, isAuthenticated, updateAvatar, saveAvatarUrl } = useAuth();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('overview');
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [selectedAvatar, setSelectedAvatar] = useState(defaultAvatar);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  
  const { confirmationState, showConfirmation, hideConfirmation } = useConfirmation();
  
  const userName = user?.username || 'Guest User';
  
  const {
    achievements: achievementsList,
    userStats: achievementStats,
    loading: achievementsLoading,
    getRecentAchievements,
    getUnlockedCount,
    getFavoriteGenres,
  } = useAchievements();
  
  const [userStats, setUserStats] = useState<UserStats>({
    bio: '',
    joinDate: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    gamesPlayed: 0,
    reviewsWritten: 0,
    listsCreated: 0,
    achievements: 0,
    currentStreak: 0,
    longestStreak: 0,
    totalPlaytime: '0h',
    favoriteGenres: [],
  });
  
  const [xpState, setXpState] = useState<XpState | null>(null);

  const libraryGames = useGameStore((s) => s.libraryGames);
  const myReviews = useReviewStore((s) => s.reviews);
  const fetchUserReviews = useReviewStore((s) => s.fetchUserReviews);

  const gamesCount = libraryGames.length;
  const reviewsCount = myReviews.length;
  const listsCount = useListStore((s) => s.lists.length);
  const fetchLists = useListStore((s) => s.fetchLists);

  const totalPlaytime = React.useMemo(() => {
    const minutes = libraryGames.reduce((sum, g) => sum + (g.steamPlaytimeMinutes || 0), 0);
    if (minutes <= 0) return '0h';
    return `${Math.round(minutes / 60).toLocaleString()}h`;
  }, [libraryGames]);

  const joinDate = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
    : '—';

  const [recentActivity, setRecentActivity] = useState<ActivityEvent[]>([]);
  const [streak, setStreak] = useState(0);
  
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  
  const [showBioModal, setShowBioModal] = useState(false);
  const [bioText, setBioText] = useState('');
  const [isEditingBio, setIsEditingBio] = useState(false);
  
  useEffect(() => {
    loadAchievementData();
  }, [achievementsList, achievementStats]);

  // Refresh XP on focus so Steam syncs and new reviews show up right away.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      XpService.getXp().then((s) => {
        if (!cancelled && s) setXpState(s);
      });
      ActivityService.getActivity(30).then((a) => {
        if (!cancelled) setRecentActivity(a);
      });
      ActivityService.getStreak().then((s) => {
        if (!cancelled) setStreak(s);
      });
      // Refetch my review count; the shared review store may be holding a game's reviews instead.
      if (user?.id) {
        fetchUserReviews(user.id);
        fetchLists();
      }
      return () => {
        cancelled = true;
      };
    }, [user?.id])
  );
  
  // Pull-to-refresh: re-run every data source the profile shows.
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        XpService.getXp().then((s) => s && setXpState(s)),
        ActivityService.getActivity(30).then(setRecentActivity),
        ActivityService.getStreak().then(setStreak),
        user?.id ? fetchUserReviews(user.id) : Promise.resolve(),
        fetchLists(),
        loadAchievementData(),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadBioFromStorage();
  }, []);
  
  const loadBioFromStorage = async () => {
    try {
      const savedBio = await AsyncStorage.getItem('user_bio');
      
      if (savedBio && savedBio.trim().length > 0) {
        setUserStats(prev => ({ ...prev, bio: savedBio }));
        setBioText(savedBio);
      }
    } catch (error) {
      console.error('Error loading bio from storage:', error);
    }
  };
  
  const saveBioToStorage = async (bio: string) => {
    try {
      await AsyncStorage.setItem('user_bio', bio);
      setUserStats(prev => ({ ...prev, bio }));
      console.log('Bio saved successfully');
    } catch (error) {
      console.error('Error saving bio to storage:', error);
      Alert.alert('Error', 'Failed to save bio. Please try again.');
    }
  };
  
  const loadAchievementData = async () => {
    if (achievementStats) {
      // Stats come from server data; device-local achievementStats counters drift and are not trusted.
      setUserStats(prev => ({
        ...prev,
        listsCreated: achievementStats.listCount,
        currentStreak: achievementStats.currentStreak,
        longestStreak: achievementStats.longestStreak,
      }));
    }
    
    const recent = await getRecentAchievements();
    setAchievements(Array.isArray(recent) ? recent : []);
    
    const count = await getUnlockedCount();
    
    const genres = await getFavoriteGenres(3);
    
    setUserStats(prev => ({ 
      ...prev, 
      bio: prev.bio,
      achievements: count,
      favoriteGenres: genres 
    }));
  };

  useEffect(() => {
    if (user?.avatar) setSelectedAvatar(user.avatar);
  }, [user?.avatar]);

  const handleAvatarSelect = async (avatar: string) => {
    setSelectedAvatar(avatar);
    setShowAvatarModal(false);
    try {
      await saveAvatarUrl(avatar);
    } catch (error) {
      console.error('Failed to save avatar:', error);
      showConfirmation('Error', 'Could not save your avatar. Please try again.', () => {}, 'warning', 'OK', '');
    }
  };

  const handleUploadPhoto = async () => {
    try {
      // Load the native picker lazily so a missing module never blocks app start.
      const ImagePicker = await import('expo-image-picker');
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setShowAvatarModal(false);
        showConfirmation('Permission needed', 'Please allow photo access to upload a picture.', () => {}, 'warning', 'OK', '');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
        base64: true,
      });
      if (result.canceled || !result.assets?.length) return;

      const asset = result.assets[0];
      if (!asset.base64) {
        showConfirmation('Error', 'Could not read the selected image.', () => {}, 'warning', 'OK', '');
        return;
      }
      setShowAvatarModal(false);
      setUploadingAvatar(true);
      const dataUri = `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`;
      const url = await updateAvatar(dataUri);
      setSelectedAvatar(url);
    } catch (error) {
      console.error('Avatar upload failed:', error);
      showConfirmation('Upload failed', 'Could not upload your photo. Please try again.', () => {}, 'warning', 'OK', '');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleEditBio = () => {
    setBioText(userStats.bio);
    setIsEditingBio(true);
    setShowBioModal(true);
  };

  const handleSaveBio = async () => {
    const trimmedBio = bioText.trim();
    
    try {
      await AsyncStorage.setItem('user_bio', trimmedBio);
      
      setUserStats(prev => ({ ...prev, bio: trimmedBio }));
      
      setIsEditingBio(false);
      setShowBioModal(false);
      
    } catch (error) {
      console.error('Error saving bio:', error);
      Alert.alert('Error', 'Failed to save bio. Please try again.');
    }
  };

  const handleCancelBio = () => {
    setBioText(userStats.bio);
    setIsEditingBio(false);
    setShowBioModal(false);
  };

  // Level comes from server-stored XP, so deleting a review or game never lowers it.
  const xp = xpState?.xp ?? 0;
  const level = xpState?.level ?? 1;
  const rank = xpState?.rank ?? 'Rookie';
  const XP_PER_LEVEL = xpState?.xpPerLevel ?? 500;
  const xpInLevel = xpState?.xpInLevel ?? 0;
  const levelProgress = Math.max(0.03, xpInLevel / XP_PER_LEVEL);

  const renderOverview = () => (
    <View className="mt-2">
      <SteamConnectionCard />

      <View className="mb-8 rounded-2xl p-5" style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
        <View className="flex-row items-center mb-4">
          <View
            className="w-16 h-16 rounded-2xl items-center justify-center mr-4"
            style={{ backgroundColor: colors.teal, ...glow(colors.teal, 0.4, 12) }}
          >
            <Text className="text-[10px] font-bold" style={{ color: alpha(colors.void, 0.7) }}>LVL</Text>
            <Text className="text-2xl font-bold -mt-1" style={{ color: colors.void }}>{level}</Text>
          </View>
          <View className="flex-1">
            <Text className="font-bold text-lg" style={{ color: colors.text }}>Gamer Level</Text>
            <View className="self-start px-2.5 py-1 rounded-full mt-1" style={{ backgroundColor: alpha(colors.teal, 0.16) }}>
              <Text className="text-xs font-bold" style={{ color: colors.tealBright }}>{rank}</Text>
            </View>
          </View>
          {/* flexShrink:0 + minWidth stop Android clipping "Total XP" to "Total". */}
          <View className="items-end ml-2" style={{ flexShrink: 0, minWidth: 72 }}>
            <Text
              className="font-bold text-base"
              style={{ color: colors.gold, alignSelf: 'stretch', textAlign: 'right' }}
            >
              {xp.toLocaleString()}
            </Text>
            <Text
              className="text-xs"
              style={{ color: colors.textMuted, alignSelf: 'stretch', textAlign: 'right' }}
            >
              Total XP
            </Text>
          </View>
        </View>
        <View className="h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: colors.elevated }}>
          <View style={{ height: '100%', width: `${levelProgress * 100}%`, backgroundColor: colors.teal, borderRadius: 999 }} />
        </View>
        <Text className="text-xs mt-1.5" style={{ color: colors.textMuted }}>
          {xpInLevel} / {XP_PER_LEVEL} XP to Level {level + 1}
        </Text>
      </View>

      <View className="mb-8">
        <Text className="font-bold text-xl text-white mb-4">
          Gaming Overview
        </Text>
        <View className="flex-row flex-wrap justify-between">
          <View className="w-[48%] mb-4 rounded-2xl p-4 items-center h-32" style={{ backgroundColor: colors.red }}>
            <Fire size={28} color={colors.void} weight="fill" />
            <Text className="font-bold text-2xl mt-2" style={{ color: colors.void }}>{streak}</Text>
            <Text className="text-sm font-semibold" style={{ color: alpha(colors.void, 0.75), alignSelf: 'stretch', textAlign: 'center' }}>Day Streak</Text>
          </View>

          <View className="w-[48%] mb-4 rounded-2xl p-4 items-center h-32" style={{ backgroundColor: colors.teal }}>
            <Clock size={28} color={colors.void} weight="fill" />
            <Text className="font-bold text-xl mt-2" style={{ color: colors.void }}>{totalPlaytime}</Text>
            <Text className="text-sm font-semibold" style={{ color: alpha(colors.void, 0.75), alignSelf: 'stretch', textAlign: 'center' }}>Total Time</Text>
          </View>

          <View className="w-[48%] mb-4 rounded-2xl p-4 items-center h-32" style={{ backgroundColor: colors.gold }}>
            <Trophy size={28} color={colors.void} weight="fill" />
            <Text className="font-bold text-2xl mt-2" style={{ color: colors.void }}>{userStats.achievements}</Text>
            <Text className="text-sm font-semibold" style={{ color: alpha(colors.void, 0.75), alignSelf: 'stretch', textAlign: 'center' }}>Achievements</Text>
          </View>

          <View className="w-[48%] mb-4 rounded-2xl p-4 items-center h-32" style={{ backgroundColor: colors.cyan }}>
            <Calendar size={28} color={colors.void} weight="fill" />
            <Text className="font-bold text-lg mt-2" style={{ color: colors.void }}>{joinDate}</Text>
            <Text className="text-sm font-semibold" style={{ color: alpha(colors.void, 0.75), alignSelf: 'stretch', textAlign: 'center' }}>Member Since</Text>
          </View>
        </View>
      </View>

      <View className="mb-8">
        <Text className="font-bold text-xl text-white mb-4">
          Favorite Genres
        </Text>
        {userStats.favoriteGenres.length > 0 ? (
          <View className="flex-row flex-wrap gap-3">
            {userStats.favoriteGenres.map((genre, index) => (
              <View key={index} className="bg-[#12171E] px-4 py-3 rounded-full border border-[#232C37]">
                <Text className="text-white font-medium">{genre}</Text>
              </View>
            ))}
          </View>
        ) : (
          <View className="bg-[#12171E] rounded-xl p-6 border border-[#232C37] items-center">
            <GameController size={32} color="#AEB9C4" weight="bold" />
            <Text className="text-white font-bold text-lg mt-3 mb-2">No Favorite Genres Yet</Text>
            <Text className="text-[#AEB9C4] text-center leading-5">
              Start reviewing games to discover your favorite genres!
            </Text>
          </View>
        )}
      </View>

      <View className="mb-6">
        <Text className="font-bold text-xl text-white mb-4">
          Recent Achievements
        </Text>
        {achievements && achievements.length > 0 ? (
          <View className="space-y-3">
            {achievements.filter(achievement => achievement && achievement.id).slice(0, 3).map((achievement) => {
              if (!achievement || !achievement.id) {
                return null;
              }
              
              const IconComponent = achievement.icon || Trophy;
              
              return (
                <View key={achievement.id} className={`bg-[#12171E] rounded-xl p-4 mt-2 border ${
                  achievement.unlocked ? 'border-[#14C8B0]/30' : 'border-[#232C37]'
                } ${!achievement.unlocked ? 'opacity-60' : ''}`}>
                  <View className="flex-row items-center">
                    <View
                      className="w-12 h-12 rounded-full justify-center items-center mr-4"
                      style={{ backgroundColor: achievement.unlocked ? achievement.color : '#232C37' }}
                    >
                      <IconComponent
                        size={24}
                        color={achievement.unlocked ? '#FFFFFF' : '#6E7B88'}
                        weight="fill"
                      />
                    </View>
                    <View className="flex-1">
                      <Text className={`font-bold text-base ${
                        achievement.unlocked ? 'text-white' : 'text-gray-400'
                      }`}>
                        {achievement.title || 'Unknown Achievement'}
                      </Text>
                      <Text className={`text-sm mt-1 ${
                        achievement.unlocked ? 'text-[#AEB9C4]' : 'text-gray-500'
                      }`}>
                        {achievement.description || 'No description available'}
                      </Text>
                    </View>
                    {achievement.unlocked && (
                      <CheckCircle size={20} color="#34D399" weight="fill" />
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        ) : (
          <View className="bg-[#12171E] rounded-xl p-6 border border-[#232C37] items-center">
            <Trophy size={32} color="#AEB9C4" weight="bold" />
            <Text className="text-white font-bold text-lg mt-3 mb-2">No Achievements Yet</Text>
            <Text className="text-[#AEB9C4] text-center leading-5">
              Complete activities to unlock achievements and track your progress!
            </Text>
          </View>
        )}
      </View>
    </View>
  );

  const activityMeta = (type: ActivityEvent['type']) => {
    switch (type) {
      case 'reviewed': return { Icon: Star, color: colors.gold, verb: 'Reviewed' };
      case 'added_game': return { Icon: GameController, color: colors.teal, verb: 'Added to library' };
      case 'created_list': return { Icon: ListBullets, color: colors.cyan, verb: 'Created list' };
      case 'steam_sync': return { Icon: GameController, color: colors.blue, verb: 'Synced Steam' };
      default: return { Icon: GameController, color: colors.textMuted, verb: 'Activity' };
    }
  };

  const renderActivity = () => (
    <View className="mt-2">
      <Text className="font-bold text-xl text-white mb-4">Recent Activity</Text>
      {recentActivity.length > 0 ? (
        <View>
          {recentActivity.map((item) => {
            const { Icon, color, verb } = activityMeta(item.type);
            return (
              <View
                key={item.id}
                className="flex-row items-center rounded-2xl p-3.5 mb-3"
                style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
              >
                {item.gameCover ? (
                  <Image source={{ uri: item.gameCover }} className="w-12 h-16 rounded-lg" />
                ) : (
                  <View className="w-12 h-16 rounded-lg items-center justify-center" style={{ backgroundColor: alpha(color, 0.16) }}>
                    <Icon size={22} color={color} weight="fill" />
                  </View>
                )}
                <View className="flex-1 ml-3">
                  <View className="flex-row items-center mb-0.5">
                    <Icon size={13} color={color} weight="fill" />
                    <Text className="text-xs font-bold ml-1.5" style={{ color }}>{verb}</Text>
                  </View>
                  <Text className="font-semibold text-base" style={{ color: colors.text }} numberOfLines={1}>
                    {item.gameName}
                  </Text>
                  <View className="flex-row items-center mt-1">
                    {item.type === 'reviewed' && !!item.meta && (
                      <View className="flex-row items-center mr-2">
                        <Star size={12} color={colors.gold} weight="fill" />
                        <Text className="text-xs font-bold ml-0.5" style={{ color: colors.gold }}>{item.meta}/10</Text>
                      </View>
                    )}
                    <Text className="text-xs" style={{ color: colors.textMuted }}>{formatReviewDate(item.date)}</Text>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      ) : (
        <View className="flex-1 justify-center items-center py-20">
          <View className="w-20 h-20 rounded-full justify-center items-center mb-4" style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
            <GameController size={32} color={colors.textMuted} weight="bold" />
          </View>
          <Text className="text-white text-xl font-bold mb-2">No Activity Yet</Text>
          <Text className="text-center px-8" style={{ color: colors.textMuted }}>
            Review a game, add to your library, or sync Steam to see your activity here.
          </Text>
        </View>
      )}
    </View>
  );

  const renderStats = () => (
    <View className="mt-2">
      <Text className="font-bold text-xl text-white mb-4">
        Detailed Statistics
      </Text>
      
      <View className="bg-[#12171E] rounded-2xl p-5 mb-6 border border-[#232C37]">
        <View className="space-y-4">
          <View className="flex-row justify-between items-center py-2">
            <View className="flex-row items-center">
              <Calendar size={20} color="#14C8B0" weight="fill" />
              <Text className="text-[#AEB9C4] ml-3 font-medium">Member Since</Text>
            </View>
            <Text className="font-bold text-white text-lg">{joinDate}</Text>
          </View>
          
          <View className="h-px bg-[#232C37]" />
          
          <View className="flex-row justify-between items-center py-2">
            <View className="flex-row items-center">
              <GameController size={20} color="#14C8B0" weight="fill" />
              <Text className="text-[#AEB9C4] ml-3 font-medium">Games Played</Text>
            </View>
            <Text className="font-bold text-white text-lg">{gamesCount}</Text>
          </View>
          
          <View className="h-px bg-[#232C37]" />
          
          <View className="flex-row justify-between items-center py-2">
            <View className="flex-row items-center">
              <Clock size={20} color="#14C8B0" weight="fill" />
              <Text className="text-[#AEB9C4] ml-3 font-medium">Total Playtime</Text>
            </View>
            <Text className="font-bold text-white text-lg">{totalPlaytime}</Text>
          </View>
          
          <View className="h-px bg-[#232C37]" />
          
          <View className="flex-row justify-between items-center py-2">
            <View className="flex-row items-center">
              <Star size={20} color="#14C8B0" weight="fill" />
              <Text className="text-[#AEB9C4] ml-3 font-medium">Reviews Written</Text>
            </View>
            <Text className="font-bold text-white text-lg">{reviewsCount}</Text>
          </View>
        </View>
      </View>
      
      <View className="bg-[#12171E] rounded-2xl p-5 border border-[#232C37]">
        <Text className="font-bold text-lg text-white mb-4">Activity Streaks</Text>
        <View className="space-y-3">
          <View className="flex-row justify-between items-center">
            <View className="flex-row items-center">
              <Fire size={18} color="#EF4444" weight="fill" />
              <Text className="text-[#AEB9C4] ml-3 font-medium">Current Streak</Text>
            </View>
            <Text className="font-bold text-white">{userStats.currentStreak} days</Text>
          </View>
          <View className="flex-row justify-between items-center">
            <View className="flex-row items-center">
              <Crown size={18} color="#FBBF24" weight="fill" />
              <Text className="text-[#AEB9C4] ml-3 font-medium">Longest Streak</Text>
            </View>
            <Text className="font-bold text-white">{userStats.longestStreak} days</Text>
          </View>
        </View>
      </View>
    </View>
  );

  if (isLoading) {
    return (
      <LinearGradient
        colors={gradients.screen}
        className="flex-1"
      >
        <SafeAreaView className="flex-1 justify-center items-center">
          <View className="w-16 h-16 rounded-full bg-[#14C8B0] justify-center items-center mb-4">
            <GameController size={32} color="#FFFFFF" weight="fill" />
          </View>
          <Text className="text-white text-xl font-bold mb-2">Loading Profile...</Text>
          <Text className="text-[#AEB9C4] text-center px-8">
            Please wait while we load your profile data
          </Text>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <LinearGradient
        colors={gradients.screen}
        className="flex-1"
      >
        <SafeAreaView className="flex-1 justify-center items-center px-8">
          <View className="w-20 h-20 rounded-full bg-[#12171E] justify-center items-center mb-6 border border-[#232C37]">
            <GameController size={40} color="#AEB9C4" weight="bold" />
          </View>
          <Text className="text-white text-2xl font-bold mb-4 text-center">Welcome to GameLog!</Text>
          <Text className="text-[#AEB9C4] text-center mb-8 leading-6">
            Sign in to track your games, write reviews, and unlock achievements
          </Text>
          <TouchableOpacity
            className="bg-[#14C8B0] py-4 px-8 rounded-xl"
            onPress={() => router.push('/settings' as any)}
          >
            <Text className="text-white font-bold text-lg">Go to Settings</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={gradients.screen} className="flex-1" start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
      <StatusBar style="light" />
      <SafeAreaView className="flex-1" edges={['top', 'left', 'right']}>
        <View className="flex-row items-center justify-between px-5 pt-3 pb-4">
          <Text className="font-bold text-[24px]" style={{ color: colors.text }}>Profile</Text>
          <TouchableOpacity
            className="w-10 h-10 rounded-full justify-center items-center"
            style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}
            onPress={() => router.push('/settings' as any)}
          >
            <Gear size={20} color={colors.text} weight="bold" />
          </TouchableOpacity>
        </View>

        <ScrollView
          className="flex-1"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: Platform.OS === 'web' ? 120 : 100 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.teal} colors={[colors.teal]} />}
        >
          <View className="px-5 pb-8">
            <View className="items-center mb-8">
              <TouchableOpacity
                className="relative mb-6"
                onPress={() => setShowAvatarModal(true)}
              >
                <View
                  style={{ width: 116, height: 116, borderRadius: 58, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.teal, ...glow(colors.teal, 0.5, 18) }}
                >
                  <View className="w-[108px] h-[108px] rounded-full overflow-hidden" style={{ borderWidth: 3, borderColor: colors.bg }}>
                    <Image source={{ uri: selectedAvatar }} className="w-full h-full rounded-full" />
                    {uploadingAvatar && (
                      <View className="absolute inset-0 rounded-full justify-center items-center" style={{ backgroundColor: 'rgba(6,9,13,0.6)' }}>
                        <ActivityIndicator color={colors.teal} />
                      </View>
                    )}
                  </View>
                </View>
                <View
                  className="absolute bottom-0 right-0 w-10 h-10 rounded-full justify-center items-center"
                  style={{ backgroundColor: colors.teal, borderWidth: 3, borderColor: colors.bg, ...glow(colors.teal, 0.6, 8) }}
                >
                  <Camera size={18} color={colors.void} weight="fill" />
                </View>
              </TouchableOpacity>

              <Text className="font-bold text-3xl mb-2" style={{ color: colors.text }}>
                {userName}
              </Text>

              <View className="flex-row items-center px-3 py-1.5 rounded-full mb-3" style={{ backgroundColor: alpha(colors.teal, 0.14), borderWidth: 1, borderColor: alpha(colors.teal, 0.3) }}>
                <Trophy size={13} color={colors.tealBright} weight="fill" />
                <Text className="font-bold text-xs ml-1.5" style={{ color: colors.tealBright }}>{rank} · Level {level}</Text>
              </View>

              <View className="mb-6">
                <View className="bg-[#12171E] rounded-2xl p-5 border border-[#232C37] min-w-full shadow-lg">
                  <View className="flex-row items-start justify-between mb-3">
                    <View className="flex-1 min-w-full">
                      <Text className="text-[#F2F6F8] text-base leading-6">
                        {userStats.bio || "Tell others about your gaming interests, favorite genres, or what you're currently playing..."}
                      </Text>
                    </View>
                  </View>
                  
                  <TouchableOpacity
                    className="py-3 px-4 rounded-xl flex-row items-center justify-center"
                    style={{ backgroundColor: colors.teal }}
                    activeOpacity={0.9}
                    onPress={handleEditBio}
                  >
                    <Text className="font-bold text-sm" style={{ color: colors.void }}>Edit Bio</Text>
                  </TouchableOpacity>
                </View>
              </View>
              
              <View className="flex-row space-x-6 mt-2">
                <View className="items-center">
                  <Text className="font-bold text-2xl text-white">{gamesCount}</Text>
                  <Text className="text-[#AEB9C4] text-sm mt-1">Games</Text>
                </View>
                <View className="items-center">
                  <Text className="font-bold text-2xl text-white">{reviewsCount}</Text>
                  <Text className="text-[#AEB9C4] text-sm mt-1">Reviews</Text>
                </View>
                <View className="items-center">
                  <Text className="font-bold text-2xl text-white">{listsCount}</Text>
                  <Text className="text-[#AEB9C4] text-sm mt-1">Lists</Text>
                </View>
              </View>
            </View>

            <View className="flex-row mb-6 gap-2.5">
              {[
                { id: 'overview', label: 'Overview' },
                { id: 'activity', label: 'Activity' },
                { id: 'stats', label: 'Stats' },
              ].map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <TouchableOpacity key={tab.id} className="flex-1 rounded-2xl overflow-hidden" activeOpacity={0.85} onPress={() => setActiveTab(tab.id)}>
                    {active ? (
                      <View className="py-3" style={{ backgroundColor: colors.teal, ...glow(colors.teal, 0.4, 10) }}>
                        <Text className="font-bold text-center" style={{ color: colors.void }}>{tab.label}</Text>
                      </View>
                    ) : (
                      <View className="py-3" style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
                        <Text className="font-semibold text-center" style={{ color: colors.textDim }}>{tab.label}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            {activeTab === 'overview' && renderOverview()}
            {activeTab === 'activity' && renderActivity()}
            {activeTab === 'stats' && renderStats()}
          </View>
        </ScrollView>

        <Modal
          visible={showAvatarModal}
          transparent={true}
          animationType="slide"
          onRequestClose={() => setShowAvatarModal(false)}
        >
          <View className="flex-1 bg-black/50 justify-end">
            <View className="bg-[#12171E] rounded-t-3xl p-6 border-t border-[#232C37]">
              <View className="flex-row items-center justify-between mb-6">
                <Text className="font-bold text-xl text-white">
                  Choose Avatar
                </Text>
                <TouchableOpacity
                  className="w-10 h-10 rounded-full justify-center items-center"
                  onPress={() => setShowAvatarModal(false)}
                >
                  <X size={24} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              <View className="flex-row flex-wrap justify-between">
                {avatarOptions.map((avatar, index) => (
                  <TouchableOpacity
                    key={index}
                    className={`w-20 h-20 rounded-full border-3 mb-4 ${
                      selectedAvatar === avatar
                        ? 'border-[#14C8B0]'
                        : 'border-[#232C37]'
                    }`}
                    onPress={() => handleAvatarSelect(avatar)}
                  >
                    <Image
                      source={{ uri: avatar }}
                      className="w-full h-full rounded-full"
                    />
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity
                className="mt-6 bg-[#14C8B0] py-3 px-4 rounded-xl flex-row items-center justify-center"
                onPress={handleUploadPhoto}
              >
                <Camera size={20} color="#FFFFFF" weight="fill" />
                <Text className="text-white font-medium ml-2">
                  Upload Your Photo
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        <Modal
          visible={showBioModal}
          transparent={true}
          animationType="fade"
          onRequestClose={handleCancelBio}
        >
          <View className="flex-1 bg-black/50 justify-center items-center px-4">
            <View className="bg-[#12171E] rounded-2xl p-6 border border-[#232C37] w-full max-w-md shadow-2xl">
              <View className="flex-row items-center justify-between mb-6">
                <Text className="font-bold text-xl text-white">
                  {isEditingBio ? 'Edit Bio' : 'Add Bio'}
                </Text>
                <TouchableOpacity
                  className="w-10 h-10 rounded-full justify-center items-center"
                  onPress={handleCancelBio}
                >
                  <X size={24} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              <TextInput
                className="bg-[#0A0E13] border border-[#232C37] rounded-xl p-4 text-white text-lg mb-6 min-h-[120px]"
                placeholder="Tell others about your gaming interests, favorite genres, or what you're currently playing..."
                placeholderTextColor="#6E7B88"
                value={bioText}
                onChangeText={setBioText}
                multiline={true}
                textAlignVertical="top"
                maxLength={200}
              />

              <View className="flex-row space-x-3">
                <TouchableOpacity
                  className="flex-1 bg-[#232C37] py-3 px-4 rounded-xl"
                  onPress={handleCancelBio}
                >
                  <Text className="text-white font-medium text-center">
                    Cancel
                  </Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  className="flex-1 bg-[#14C8B0] py-3 px-4 rounded-xl"
                  onPress={handleSaveBio}
                >
                  <Text className="text-white font-medium text-center">
                    Save Bio
                  </Text>
                </TouchableOpacity>
              </View>

              <Text className="text-[#6E7B88] text-sm text-center mt-3">
                {bioText.length}/200 characters
              </Text>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
      
      <ConfirmationModal
        visible={confirmationState.visible}
        onClose={hideConfirmation}
        onConfirm={confirmationState.onConfirm}
        title={confirmationState.title}
        message={confirmationState.message}
        type={confirmationState.type}
        confirmText={confirmationState.confirmText}
        cancelText={confirmationState.cancelText}
      />
    </LinearGradient>
  );
}

