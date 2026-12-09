import { apiRequest } from '@/lib/api';

export interface FeedItem {
  id: string;
  userId: string;
  username: string;
  userAvatar: string;
  type: 'reviewed' | 'added_game' | 'created_list' | 'steam_sync';
  gameId?: string;
  gameName: string;
  gameCover: string;
  meta: string;
  date: string;
}

export class SocialService {
  static async toggleFollow(userId: string): Promise<{ following: boolean; followers: number }> {
    return apiRequest<{ following: boolean; followers: number }>(
      `/api/users/${encodeURIComponent(userId)}/follow`,
      { method: 'POST', auth: true }
    );
  }

  static async getFeed(limit = 40): Promise<FeedItem[]> {
    try {
      const res = await apiRequest<{ feed: FeedItem[] }>(`/api/activity/feed?limit=${limit}`, {
        auth: true,
      });
      return res.feed;
    } catch (error) {
      console.error('Error fetching feed:', error);
      return [];
    }
  }
}

export default SocialService;
