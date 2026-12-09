import { apiRequest } from '@/lib/api';

export interface XpState {
  xp: number;
  level: number;
  rank: string;
  xpInLevel: number;
  xpPerLevel: number;
  xpToNextLevel: number;
  // XP by source: review | game_added | list_created | achievement | playtime
  breakdown: Record<string, number>;
}

export class XpService {
  static async getXp(): Promise<XpState | null> {
    try {
      return await apiRequest<XpState>('/api/xp', { auth: true });
    } catch (error) {
      console.error('Error fetching XP:', error);
      return null;
    }
  }
}

export default XpService;
