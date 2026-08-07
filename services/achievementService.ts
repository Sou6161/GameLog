import {
  Star,
  Trophy,
  Fire,
  Crown,
  GameController,
  ListBullets,
  Heart,
} from 'phosphor-react-native';
import { apiRequest } from '@/lib/api';

// Achievement types
export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: any;
  color: string;
  unlocked: boolean;
  unlockedAt?: string;
  category: 'reviews' | 'gaming' | 'social' | 'dedication';
  requirement: {
    type: 'review_count' | 'list_count' | 'game_count' | 'streak_count' | 'rating_count';
    target: number;
  };
}

// Display metadata for every achievement. Unlock STATE now comes from the server
// (which evaluates these same thresholds against real data), so this is only the
// title/icon/colour used to render each one.
export const ACHIEVEMENT_DEFINITIONS: Achievement[] = [
  { id: 'first_review', title: 'First Steps', description: 'Write your first review', icon: Star, color: '#F59E0B', unlocked: false, category: 'reviews', requirement: { type: 'review_count', target: 1 } },
  { id: 'review_master_5', title: 'Review Enthusiast', description: 'Write 5 reviews', icon: Star, color: '#F59E0B', unlocked: false, category: 'reviews', requirement: { type: 'review_count', target: 5 } },
  { id: 'review_master_20', title: 'Review Master', description: 'Write 20 reviews', icon: Star, color: '#F59E0B', unlocked: false, category: 'reviews', requirement: { type: 'review_count', target: 20 } },
  { id: 'review_master_50', title: 'Review Legend', description: 'Write 50 reviews', icon: Star, color: '#F59E0B', unlocked: false, category: 'reviews', requirement: { type: 'review_count', target: 50 } },
  { id: 'first_list', title: 'List Starter', description: 'Create your first custom list', icon: ListBullets, color: '#22C55E', unlocked: false, category: 'social', requirement: { type: 'list_count', target: 1 } },
  { id: 'list_creator', title: 'List Creator', description: 'Create 5 custom lists', icon: ListBullets, color: '#22C55E', unlocked: false, category: 'social', requirement: { type: 'list_count', target: 5 } },
  { id: 'list_master', title: 'List Master', description: 'Create 10 custom lists', icon: Trophy, color: '#22C55E', unlocked: false, category: 'social', requirement: { type: 'list_count', target: 10 } },
  { id: 'game_explorer_10', title: 'Game Explorer', description: 'Add 10 games to your library', icon: GameController, color: '#00D2FF', unlocked: false, category: 'gaming', requirement: { type: 'game_count', target: 10 } },
  { id: 'game_collector_50', title: 'Game Collector', description: 'Add 50 games to your library', icon: GameController, color: '#00D2FF', unlocked: false, category: 'gaming', requirement: { type: 'game_count', target: 50 } },
  { id: 'game_enthusiast_100', title: 'Game Enthusiast', description: 'Add 100 games to your library', icon: Trophy, color: '#00D2FF', unlocked: false, category: 'gaming', requirement: { type: 'game_count', target: 100 } },
  { id: 'streak_3', title: 'Getting Started', description: '3 day activity streak', icon: Fire, color: '#F43F5E', unlocked: false, category: 'dedication', requirement: { type: 'streak_count', target: 3 } },
  { id: 'streak_7', title: 'Streak Master', description: '7 day activity streak', icon: Fire, color: '#F43F5E', unlocked: false, category: 'dedication', requirement: { type: 'streak_count', target: 7 } },
  { id: 'streak_30', title: 'Dedication Champion', description: '30 day activity streak', icon: Crown, color: '#F43F5E', unlocked: false, category: 'dedication', requirement: { type: 'streak_count', target: 30 } },
  { id: 'perfectionist', title: 'Perfectionist', description: 'Rate 10 games 9+/10', icon: Heart, color: '#8B5CF6', unlocked: false, category: 'reviews', requirement: { type: 'rating_count', target: 10 } },
];

const DEFS_BY_ID = new Map(ACHIEVEMENT_DEFINITIONS.map((a) => [a.id, a]));

export interface UserStats {
  reviewCount: number;
  listCount: number;
  gameCount: number;
  currentStreak: number;
  longestStreak: number;
  fiveStarCount: number;
  favoriteGenres: string[];
}

interface AchievementsResponse {
  stats: UserStats;
  newlyUnlocked: string[];
  unlocked: { id: string; unlockedAt: string }[];
}

const EMPTY_STATS: UserStats = {
  reviewCount: 0, listCount: 0, gameCount: 0,
  currentStreak: 0, longestStreak: 0, fiveStarCount: 0, favoriteGenres: [],
};

// Merge server unlock state onto the display definitions.
function mergeUnlocked(unlocked: { id: string; unlockedAt: string }[]): Achievement[] {
  const map = new Map(unlocked.map((u) => [u.id, u.unlockedAt]));
  return ACHIEVEMENT_DEFINITIONS.map((def) => ({
    ...def,
    unlocked: map.has(def.id),
    unlockedAt: map.get(def.id),
  }));
}

function idsToAchievements(ids: string[]): Achievement[] {
  return ids
    .map((id) => DEFS_BY_ID.get(id))
    .filter((d): d is Achievement => !!d)
    .map((d) => ({ ...d, unlocked: true, unlockedAt: new Date().toISOString() }));
}

class AchievementService {
  private cache: AchievementsResponse | null = null;

  private async fetch(): Promise<AchievementsResponse> {
    try {
      this.cache = await apiRequest<AchievementsResponse>('/api/achievements', { auth: true });
      return this.cache;
    } catch (error) {
      console.error('Error loading achievements:', error);
      return this.cache || { stats: EMPTY_STATS, newlyUnlocked: [], unlocked: [] };
    }
  }

  async getAchievements(): Promise<Achievement[]> {
    const res = await this.fetch();
    return mergeUnlocked(res.unlocked);
  }

  async getUserStats(): Promise<UserStats> {
    const res = await this.fetch();
    return res.stats;
  }

  // Recompute after an action; returns achievements newly unlocked this call so
  // the app can show the unlock modal. XP for them is awarded server-side.
  async sync(): Promise<Achievement[]> {
    try {
      const res = await apiRequest<AchievementsResponse>('/api/achievements/sync', {
        method: 'POST',
        auth: true,
      });
      this.cache = res;
      return idsToAchievements(res.newlyUnlocked);
    } catch (error) {
      console.error('Error syncing achievements:', error);
      return [];
    }
  }

  async getRecentAchievements(): Promise<Achievement[]> {
    const res = await this.fetch();
    return [...res.unlocked]
      .sort((a, b) => new Date(b.unlockedAt).getTime() - new Date(a.unlockedAt).getTime())
      .slice(0, 3)
      .map((u) => ({ ...(DEFS_BY_ID.get(u.id) as Achievement), unlocked: true, unlockedAt: u.unlockedAt }))
      .filter((a) => !!a.id);
  }

  async getFavoriteGenres(limit: number = 3): Promise<string[]> {
    const res = await this.fetch();
    return (res.stats.favoriteGenres || []).slice(0, limit);
  }

  async getUnlockedCount(): Promise<number> {
    const res = await this.fetch();
    return res.unlocked.length;
  }

  async resetAchievements(): Promise<void> {
    try {
      await apiRequest('/api/achievements/reset', { method: 'POST', auth: true });
      this.cache = null;
    } catch (error) {
      console.error('Error resetting achievements:', error);
    }
  }

  // Drop the in-memory cache (e.g. on logout) so the next user starts fresh.
  clearCache() {
    this.cache = null;
  }
}

export const achievementService = new AchievementService();
