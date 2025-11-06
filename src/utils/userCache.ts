import { User } from "@supabase/supabase-js";

const USER_CACHE_KEY = "teso_user_cache";
const CACHE_DURATION = 1000 * 60 * 15; // 15 minutes

interface CachedUserData {
  user: User;
  timestamp: number;
  bookmarks?: string[];
  watchProgress?: Record<string, number>;
}

export const cacheUserData = (
  user: User,
  bookmarks?: string[],
  watchProgress?: Record<string, number>
) => {
  const data: CachedUserData = {
    user,
    timestamp: Date.now(),
    bookmarks,
    watchProgress,
  };
  
  try {
    localStorage.setItem(USER_CACHE_KEY, JSON.stringify(data));
  } catch (error) {
    console.error("Error caching user data:", error);
  }
};

export const getCachedUserData = (): CachedUserData | null => {
  try {
    const cached = localStorage.getItem(USER_CACHE_KEY);
    if (!cached) return null;

    const data: CachedUserData = JSON.parse(cached);
    const isExpired = Date.now() - data.timestamp > CACHE_DURATION;

    if (isExpired) {
      localStorage.removeItem(USER_CACHE_KEY);
      return null;
    }

    return data;
  } catch (error) {
    console.error("Error reading cached user data:", error);
    return null;
  }
};

export const clearUserCache = () => {
  try {
    localStorage.removeItem(USER_CACHE_KEY);
  } catch (error) {
    console.error("Error clearing user cache:", error);
  }
};

export const updateCachedBookmarks = (bookmarks: string[]) => {
  const cached = getCachedUserData();
  if (cached) {
    cacheUserData(cached.user, bookmarks, cached.watchProgress);
  }
};

export const updateCachedWatchProgress = (movieId: string, duration: number) => {
  const cached = getCachedUserData();
  if (cached) {
    const watchProgress = { ...(cached.watchProgress || {}), [movieId]: duration };
    cacheUserData(cached.user, cached.bookmarks, watchProgress);
  }
};
