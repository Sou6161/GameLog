import { apiRequest, setToken, getToken, ApiError } from '@/lib/api';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterCredentials {
  email: string;
  password: string;
  username: string;
  securityQuestion: string;
  securityAnswer: string;
}

interface BackendUser {
  id: string;
  email: string;
  username: string;
  avatarUrl?: string;
  profilePrivate?: boolean;
  showReviews?: boolean;
  showActivity?: boolean;
  createdAt?: string;
}

interface AuthResponse {
  token: string;
  user: BackendUser;
}

// App-facing user shape; keeps the `$id`/`name` fields the rest of the app reads.
export interface AppUser {
  $id: string;
  id: string;
  name: string;
  username: string;
  email: string;
  avatar?: string;
  createdAt?: string;
  profilePrivate?: boolean;
  showReviews?: boolean;
  showActivity?: boolean;
}

function toAppUser(user: BackendUser): AppUser {
  return {
    $id: user.id,
    id: user.id,
    name: user.username,
    username: user.username,
    email: user.email,
    avatar: user.avatarUrl || undefined,
    createdAt: user.createdAt,
    profilePrivate: user.profilePrivate ?? false,
    showReviews: user.showReviews ?? true,
    showActivity: user.showActivity ?? true,
  };
}

class AuthService {
  async register({ email, password, username, securityQuestion, securityAnswer }: RegisterCredentials): Promise<AppUser> {
    try {
      const res = await apiRequest<AuthResponse>('/api/auth/register', {
        method: 'POST',
        body: { email, password, username, securityQuestion, securityAnswer },
      });
      await setToken(res.token);
      return toAppUser(res.user);
    } catch (error) {
      console.error('Registration error:', error);
      throw error;
    }
  }

  async login({ email, password }: LoginCredentials): Promise<AppUser> {
    try {
      const res = await apiRequest<AuthResponse>('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      await setToken(res.token);
      return toAppUser(res.user);
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  }

  async logout(): Promise<void> {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST', auth: true });
    } catch (error) {
      // Logout is best-effort for stateless JWT; ignore network errors.
      console.error('Logout error:', error);
    } finally {
      await setToken(null);
    }
  }

  // Returns null when logged out (no token or 401); throws on transient errors so the session is kept.
  async getCurrentUser(): Promise<AppUser | null> {
    const token = await getToken();
    if (!token) return null;
    try {
      const res = await apiRequest<{ user: BackendUser }>('/api/auth/me', { auth: true });
      return toAppUser(res.user);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        await setToken(null);
        return null;
      }
      throw error;
    }
  }

  async isAuthenticated(): Promise<boolean> {
    const user = await this.getCurrentUser();
    return !!user;
  }

  async uploadImage(dataUri: string, kind: 'avatar' | 'image' | 'video' | 'doc' = 'image'): Promise<string> {
    const res = await apiRequest<{ url: string }>('/api/uploads', {
      method: 'POST',
      auth: true,
      body: { image: dataUri, kind },
    });
    return res.url;
  }

  async updateProfile(patch: {
    avatarUrl?: string;
    username?: string;
    profilePrivate?: boolean;
    showReviews?: boolean;
    showActivity?: boolean;
  }): Promise<AppUser> {
    const res = await apiRequest<{ user: BackendUser }>('/api/auth/me', {
      method: 'PATCH',
      auth: true,
      body: patch,
    });
    return toAppUser(res.user);
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await apiRequest('/api/auth/change-password', {
      method: 'POST',
      auth: true,
      body: { currentPassword, newPassword },
    });
  }

  async getSecurityQuestion(email: string): Promise<string> {
    const res = await apiRequest<{ question: string }>('/api/auth/security-question', {
      method: 'POST',
      body: { email },
    });
    return res.question;
  }

  async resetPassword(email: string, answer: string, newPassword: string): Promise<void> {
    await apiRequest('/api/auth/reset-password', {
      method: 'POST',
      body: { email, answer, newPassword },
    });
  }

  async deleteAccount(): Promise<void> {
    try {
      await apiRequest('/api/users/me', { method: 'DELETE', auth: true });
    } finally {
      await setToken(null);
    }
  }
}

export const authService = new AuthService();
