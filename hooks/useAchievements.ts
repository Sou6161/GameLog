import { useState, useEffect } from 'react';
import {
  achievementService,
  Achievement,
  UserStats,
} from '@/services/achievementService';
import { useAchievementUiStore } from '@/store/achievementUiStore';

export function useAchievements() {
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [userStats, setUserStats] = useState<UserStats | null>(null);
  const [loading, setLoading] = useState(true);

  // Load achievements and stats on mount
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [achievementsData, statsData] = await Promise.all([
        achievementService.getAchievements(),
        achievementService.getUserStats(),
      ]);
      setAchievements(achievementsData);
      setUserStats(statsData);
    } catch (error) {
      console.error('Error loading achievements:', error);
    } finally {
      setLoading(false);
    }
  };

  // Pop the themed unlock modal. XP for the achievement is awarded server-side
  // when it unlocks, so there's nothing to award here.
  const showAchievementNotification = (achievement: Achievement) => {
    useAchievementUiStore.getState().enqueue([achievement]);
  };

  // After an action that could unlock something (review / list / game added),
  // ask the server to recompute and pop modals for anything newly unlocked.
  // Unlock state is derived from real data, so the specific args no longer
  // matter — they're kept for call-site compatibility.
  const syncAndNotify = async (): Promise<Achievement[]> => {
    try {
      const newlyUnlocked = await achievementService.sync();
      await loadData();
      newlyUnlocked.forEach(showAchievementNotification);
      return newlyUnlocked;
    } catch (error) {
      console.error('Error syncing achievements:', error);
      return [];
    }
  };

  const trackReview = async (_rating: number, _genres?: string[]) => syncAndNotify();
  const trackListCreated = async () => syncAndNotify();
  const trackGameAdded = async (_genres?: string[]) => syncAndNotify();

  // Deletions no longer affect achievements — they're permanent once earned and
  // stats are recomputed from live data. Kept as no-ops for call-site stability.
  const trackListDeleted = async () => {};
  const trackGameRemoved = async (_genres?: string[]) => {};
  const trackReviewDeleted = async (_rating: number, _genres?: string[]) => {};

  const getRecentAchievements = async (): Promise<Achievement[]> => {
    try {
      return await achievementService.getRecentAchievements();
    } catch (error) {
      console.error('Error getting recent achievements:', error);
      return [];
    }
  };

  const getUnlockedCount = async (): Promise<number> => {
    try {
      return await achievementService.getUnlockedCount();
    } catch (error) {
      console.error('Error getting unlocked count:', error);
      return 0;
    }
  };

  const getFavoriteGenres = async (limit: number = 3): Promise<string[]> => {
    try {
      return await achievementService.getFavoriteGenres(limit);
    } catch (error) {
      console.error('Error getting favorite genres:', error);
      return [];
    }
  };

  const resetAchievements = async () => {
    try {
      await achievementService.resetAchievements();
      await loadData();
    } catch (error) {
      console.error('Error resetting achievements:', error);
    }
  };

  return {
    achievements,
    userStats,
    loading,
    trackReview,
    trackListCreated,
    trackListDeleted,
    trackGameAdded,
    trackGameRemoved,
    trackReviewDeleted,
    getRecentAchievements,
    getUnlockedCount,
    getFavoriteGenres,
    resetAchievements,
    refresh: loadData,
  };
}
