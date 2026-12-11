import {
  useEffect,
  useState,
  useRef,
  useCallback,
  type ReactNode,
} from "react";
import { type UserStats, UserStatsContext } from "./types";
import { storage } from "../utils/storage";
import { UserStatsSchema } from "../utils/schemas";
import { logger } from "../utils/logger";
import { toast } from "react-toastify";
import { STORAGE_KEYS } from "../constants/storageKeys";
import { getCurrentUser } from "../api/user";

export const UserStatsProvider = ({ children }: { children: ReactNode }) => {
  const defaultStats: UserStats = {
    username: "",
    balance: 0,
    totalWagered: 0,
    gamesPlayed: 0,
    totalWon: 0,
  };

  const [stats, setStats] = useState<UserStats>(() => {
    return storage.get(STORAGE_KEYS.USER_DATA, UserStatsSchema, defaultStats);
  });
  const [isLoading, setIsLoading] = useState(true);
  const [activeGames, setActiveGames] = useState<Set<string>>(new Set());

  const statsRef = useRef(stats);

  useEffect(() => {
    statsRef.current = stats;
    storage.set(STORAGE_KEYS.USER_DATA, stats);
  }, [stats]);

  const fetchUserData = async (forceRefresh = false): Promise<void> => {
    try {
      const user = await getCurrentUser();

      setStats(() => {
        const savedStats = storage.get(
          STORAGE_KEYS.USER_DATA,
          UserStatsSchema,
          defaultStats,
        );
        const hasSavedData = savedStats.username === user.username;

        if (hasSavedData && !forceRefresh) {
          return savedStats;
        }

        const userData: UserStats = {
          username: user.username,
          balance: user.balance ?? 100,
          totalWagered: user.totalWagered ?? 0,
          gamesPlayed: user.gamesPlayed ?? 0,
          totalWon: user.totalWon ?? 0,
        };

        storage.set(STORAGE_KEYS.USER_DATA, userData);
        return userData;
      });
    } catch (error) {
      logger.error("Failed to fetch user data:", error);
      toast.error("Failed to load user data. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUserData();
  }, []);

  const updateStats = (
    amount: number,
    extraStats?: Partial<Omit<UserStats, "balance" | "username">>,
  ) => {
    const currentStats = statsRef.current;

    const newStats = {
      ...currentStats,
      balance: currentStats.balance + amount,
      totalWagered: currentStats.totalWagered + (extraStats?.totalWagered || 0),
      gamesPlayed: currentStats.gamesPlayed + (extraStats?.gamesPlayed || 0),
      totalWon: currentStats.totalWon + (extraStats?.totalWon || 0),
    };

    setStats(newStats);
  };

  const deductBetAndUpdateStats = (betAmount: number) => {
    updateStats(-betAmount, {
      totalWagered: betAmount,
      gamesPlayed: 1,
    });
  };

  const refreshStats = (): Promise<void> => fetchUserData(true);

  const registerGameActivity = useCallback(
    (gameId: string, isActive: boolean) => {
      setActiveGames((prev) => {
        const newSet = new Set(prev);
        if (isActive) {
          newSet.add(gameId);
        } else {
          newSet.delete(gameId);
        }
        return newSet;
      });
    },
    [],
  );

  const unregisterGameActivity = useCallback((gameId: string) => {
    setActiveGames((prev) => {
      const newSet = new Set(prev);
      newSet.delete(gameId);
      return newSet;
    });
  }, []);

  const isAnyGameActive = activeGames.size > 0;

  return (
    <UserStatsContext.Provider
      value={{
        ...stats,
        isLoading,
        updateStats,
        deductBetAndUpdateStats,
        refreshStats,
        isAnyGameActive,
        registerGameActivity,
        unregisterGameActivity,
      }}
    >
      {children}
    </UserStatsContext.Provider>
  );
};
