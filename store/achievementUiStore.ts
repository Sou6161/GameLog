import { create } from 'zustand';
import type { Achievement } from '@/services/achievementService';

// Queue of unlocked achievements, shown one at a time by a single modal at the root.
interface AchievementUiState {
  queue: Achievement[];
  current: Achievement | null;
  enqueue: (achievements: Achievement[]) => void;
  dismissCurrent: () => void;
}

export const useAchievementUiStore = create<AchievementUiState>((set, get) => ({
  queue: [],
  current: null,
  enqueue: (achievements) => {
    if (!achievements || achievements.length === 0) return;
    set((state) => {
      if (!state.current) {
        return { current: achievements[0], queue: [...state.queue, ...achievements.slice(1)] };
      }
      return { queue: [...state.queue, ...achievements] };
    });
  },
  dismissCurrent: () => {
    const { queue } = get();
    if (queue.length > 0) {
      set({ current: queue[0], queue: queue.slice(1) });
    } else {
      set({ current: null });
    }
  },
}));
