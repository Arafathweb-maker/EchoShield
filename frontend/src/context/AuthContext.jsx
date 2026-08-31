import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";

import { supabase } from "../lib/supabase";
import profileService from "../services/profileService";

const AuthContext = createContext(null);
const CACHED_USER_KEY = "echoshield_cached_auth_user";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const cached = localStorage.getItem(CACHED_USER_KEY);
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadUserProfile = useCallback(async (authUser) => {
    if (!authUser) {
      setProfile(null);
      return null;
    }
    try {
      const prof = await profileService.getProfile(authUser);
      setProfile(prof);
      return prof;
    } catch (err) {
      console.error("Failed to load user profile:", err);
      return null;
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    if (!supabase) {
      setLoading(false);
      return;
    }

    const loadSession = async () => {
      try {
        const {
          data: { session },
          error,
        } = await supabase.auth.getSession();

        if (error) {
          console.error("Failed to get session:", error.message);
        }

        if (mounted) {
          const authUser = session?.user ?? null;
          setUser(authUser);
          if (authUser) {
            try {
              localStorage.setItem(CACHED_USER_KEY, JSON.stringify(authUser));
            } catch {
              // ignore
            }
            await loadUserProfile(authUser);
          } else {
            localStorage.removeItem(CACHED_USER_KEY);
            setProfile(null);
          }
          setLoading(false);
        }
      } catch (err) {
        console.error("Auth session load exception:", err);
        if (mounted) {
          setLoading(false);
        }
      }
    };

    loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (mounted) {
        const authUser = session?.user ?? null;
        setUser(authUser);
        if (authUser) {
          try {
            localStorage.setItem(CACHED_USER_KEY, JSON.stringify(authUser));
          } catch {
            // ignore
          }
          await loadUserProfile(authUser);
        } else {
          localStorage.removeItem(CACHED_USER_KEY);
          setProfile(null);
        }
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription?.unsubscribe();
    };
  }, [loadUserProfile]);

  const refreshProfile = useCallback(async () => {
    if (user) {
      return await loadUserProfile(user);
    }
    return null;
  }, [user, loadUserProfile]);

  const login = async (userData) => {
    setUser(userData);
    if (userData) {
      try {
        localStorage.setItem(CACHED_USER_KEY, JSON.stringify(userData));
      } catch {
        // ignore
      }
      await loadUserProfile(userData);
    }
  };

  const logout = async () => {
    localStorage.removeItem(CACHED_USER_KEY);
    if (supabase) {
      try {
        const { error } = await supabase.auth.signOut();
        if (error) {
          console.warn("Supabase signOut notice:", error.message);
        }
      } catch (err) {
        console.warn("Supabase signOut error:", err);
      }
    }
    setUser(null);
    setProfile(null);
  };

  // Authoritative role resolution from public.profiles
  const rawRole =
    profile?.role ||
    user?.user_metadata?.role ||
    user?.app_metadata?.role ||
    (user?.role === "authenticated" ? "USER" : user?.role) ||
    "USER";
  const userRole = String(rawRole).toUpperCase();
  const isAdmin = userRole === "ADMIN";

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        userRole,
        isAdmin,
        loading,
        login,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}