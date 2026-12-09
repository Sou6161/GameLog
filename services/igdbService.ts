// IGDB data via the backend (/api/games); the app holds no IGDB or Twitch secrets.
import { apiRequest, ApiError } from '@/lib/api';

interface IGDBGame {
  id: number;
  name: string;
  cover?: { id: number; url: string };
  first_release_date?: number;
  rating?: number;
  rating_count?: number;
  platforms?: { id: number; name: string }[];
  genres?: { id: number; name: string }[];
  summary?: string;
  status?: string;
  screenshots?: { id: number; url: string }[];
  videos?: { id: number; name: string; video_id: string }[];
  involved_companies?: { id: number; company: { id: number; name: string }; developer: boolean; publisher: boolean }[];
  game_modes?: { id: number; name: string }[];
  player_perspectives?: { id: number; name: string }[];
  themes?: { id: number; name: string }[];
  keywords?: { id: number; name: string }[];
  storyline?: string;
  total_rating?: number;
  total_rating_count?: number;
  category?: number;
  aggregated_rating?: number;
  aggregated_rating_count?: number;
  follows?: number;
  hypes?: number;
  release_dates?: { id: number; date: number; platform: { id: number; name: string }; region: number }[];
}

interface IGDBScreenshot {
  id: number;
  game: number;
  url: string;
  width: number;
  height: number;
}

interface IGDBVideo {
  id: number;
  game: number;
  name: string;
  video_id: string;
  checksum: string;
}

interface IGDBCompany {
  id: number;
  name: string;
  description?: string;
  logo?: { id: number; url: string };
  country?: number;
  websites?: { id: number; category: number; url: string }[];
}

const list = (path: string, limit: number) =>
  apiRequest<IGDBGame[]>(`/api/games/${path}?limit=${limit}`);

class IGDBService {
  getFeaturedGames(limit: number = 5) { return list('featured', limit); }
  getTrendingGames(limit: number = 5) { return list('trending', limit); }
  getPopularGames(limit: number = 5) { return list('popular', limit); }
  getTopRatedGames(limit: number = 5) { return list('top-rated', limit); }
  getUpcomingGames(limit: number = 5) { return list('upcoming', limit); }
  getIndieGames(limit: number = 5) { return list('indie', limit); }
  getHiddenGems(limit: number = 10) { return list('gems', limit); }
  getRecentlyReleasedGames(limit: number = 10) { return list('recent', limit); }
  getMostAnticipatedGames(limit: number = 10) { return list('anticipated', limit); }
  getRacingGames(limit: number = 10) { return list('racing', limit); }
  getSportsGames(limit: number = 10) { return list('sports', limit); }
  getFightingGames(limit: number = 10) { return list('fighting', limit); }
  getStrategyGames(limit: number = 10) { return list('strategy', limit); }
  getHorrorGames(limit: number = 10) { return list('horror', limit); }
  getGamesByGenre(genreId: number, limit: number = 10) {
    return list(`genre/${encodeURIComponent(String(genreId))}`, limit);
  }

  searchGames(query: string, limit: number = 10): Promise<IGDBGame[]> {
    return apiRequest<IGDBGame[]>('/api/games/search', {
      method: 'POST',
      body: { query, limit },
    });
  }

  // Null when IGDB has no game with this id; other failures are thrown.
  async getGameDetails(gameId: number): Promise<IGDBGame | null> {
    try {
      return await apiRequest<IGDBGame>(`/api/games/${encodeURIComponent(String(gameId))}`);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }
  }

  // Screenshots and videos come with the game details, so these reuse them.
  async getGameScreenshots(gameId: number, limit: number = 10): Promise<IGDBScreenshot[]> {
    const game = await this.getGameDetails(gameId);
    return (game?.screenshots || [])
      .slice(0, limit)
      .map((s) => ({ ...s, game: gameId, width: 0, height: 0 }));
  }

  async getGameVideos(gameId: number, limit: number = 5): Promise<IGDBVideo[]> {
    const game = await this.getGameDetails(gameId);
    return (game?.videos || [])
      .slice(0, limit)
      .map((v) => ({ ...v, game: gameId, checksum: '' }));
  }
}

export const igdbService = new IGDBService();
export type { IGDBGame, IGDBScreenshot, IGDBVideo, IGDBCompany };
