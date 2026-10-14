import { apiClient, getTokens, setTokens, type AuthProviderType } from './client';

export interface AuthUser {
  id: string;
  authUserId: string;
  telegramId?: string | null;
  telegramChatId?: string | null;
  googleId?: string | null;
  email?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  username?: string | null;
  photoUrl?: string | null;
  activeGroupId?: string | null;
  botUsername?: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export const loginTelegram = async (data: any): Promise<AuthResponse> => {
  const res = await apiClient.post('/auth/telegram', data);
  const { accessToken, refreshToken, user } = res.data;
  setTokens(accessToken, refreshToken, 'telegram');
  if (user) {
    localStorage.setItem('telegram_user', JSON.stringify(user));
  }
  return res.data;
};

export const loginGoogle = async (credential: string): Promise<AuthResponse> => {
  const res = await apiClient.post('/auth/google', { credential });
  const { accessToken, refreshToken, user } = res.data;
  setTokens(accessToken, refreshToken, 'google');
  if (user) {
    localStorage.setItem('google_user', JSON.stringify(user));
  }
  return res.data;
};

export const getMe = async (): Promise<AuthUser> => {
  const res = await apiClient.get('/auth/me');
  const provider = getTokens().provider;
  if (provider && res.data) {
    localStorage.setItem(`${provider}_user`, JSON.stringify(res.data));
  }
  return res.data;
};

export const logoutApi = async (provider?: AuthProviderType | 'all'): Promise<void> => {
  if (provider === 'all') {
    const gRefresh = localStorage.getItem('google_refreshToken');
    const tgRefresh = localStorage.getItem('telegram_refreshToken');
    if (gRefresh) await apiClient.post('/auth/logout', { refreshToken: gRefresh }).catch(() => {});
    if (tgRefresh) await apiClient.post('/auth/logout', { refreshToken: tgRefresh }).catch(() => {});
  } else if (provider) {
    const refresh = localStorage.getItem(`${provider}_refreshToken`);
    if (refresh) await apiClient.post('/auth/logout', { refreshToken: refresh }).catch(() => {});
  } else {
    const { refreshToken } = getTokens();
    if (refreshToken) {
      await apiClient.post('/auth/logout', { refreshToken }).catch(() => {});
    }
  }
};

export interface TelegramLinkCodeResponse {
  code: string;
  expiresAt: number;
  botUsername: string;
  botUrl: string;
}

export interface TelegramChat {
  id: string;
  chatId: string;
  threadId?: string | null;
  title?: string | null;
  type: string;
  isActive: boolean;
  createdAt: string;
}

export const getTelegramLinkCode = async (): Promise<TelegramLinkCodeResponse> => {
  const res = await apiClient.post('/auth/telegram-link-code');
  return res.data;
};

export const unlinkTelegram = async (): Promise<AuthUser> => {
  const res = await apiClient.post('/auth/telegram-unlink');
  return res.data.userProfile;
};

export const getTelegramChats = async (): Promise<TelegramChat[]> => {
  const res = await apiClient.get('/auth/telegram-chats');
  return res.data;
};

export const toggleTelegramChat = async (chatId: string, isActive: boolean): Promise<void> => {
  await apiClient.patch(`/auth/telegram-chats/${chatId}`, { isActive });
};

export const deleteTelegramChat = async (chatId: string): Promise<void> => {
  await apiClient.delete(`/auth/telegram-chats/${chatId}`);
};
