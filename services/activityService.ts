import { apiRequest } from '@/lib/api';

export interface ActivityEvent {
  id: string;
  type: 'reviewed' | 'added_game' | 'created_list' | 'steam_sync';
  gameId?: string;
  gameName: string;
  gameCover: string;
  meta: string;
  date: string;
}

export class ActivityService {
  static async getActivity(limit = 30): Promise<ActivityEvent[]> {
    try {
      const res = await apiRequest<{ activity: ActivityEvent[] }>(
        `/api/activity?limit=${limit}`,
        { auth: true }
      );
      return res.activity;
    } catch (error) {
      console.error('Error fetching activity:', error);
      return [];
    }
  }

  static async getStreak(): Promise<number> {
    try {
      const res = await apiRequest<{ streak: number }>('/api/activity/streak', { auth: true });
      return res.streak;
    } catch (error) {
      console.error('Error fetching streak:', error);
      return 0;
    }
  }
}

export default ActivityService;
