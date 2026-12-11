import { useState, useEffect, startTransition } from "react";
import { z } from "zod";
import { storage } from "../utils/storage";

interface CacheOptions<T> {
  ttl?: number;
  key: string;
  schema?: z.ZodSchema<T>;
}

export const useCachedData = <T>(
  fetchFn: () => Promise<T>,
  options: CacheOptions<T>,
) => {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const cached = storage.getString(options.key);
    const cachedTime = storage.getString(`${options.key}_time`);

    if (cached && cachedTime) {
      const age = Date.now() - parseInt(cachedTime, 10);
      if (!options.ttl || age < options.ttl) {
        try {
          const parsedData: T = options.schema
            ? options.schema.parse(JSON.parse(cached))
            : JSON.parse(cached);

          startTransition(() => {
            setData(parsedData);
            setLoading(false);
          });
          return;
        } catch {
          // If parsing fails, fetch fresh data.
        }
      }
    }

    fetchFn()
      .then((result) => {
        startTransition(() => {
          setData(result);
          setError(null);
        });
        storage.set(options.key, result);
        storage.set(`${options.key}_time`, Date.now().toString());
      })
      .catch((err) => {
        startTransition(() => {
          setError(err as Error);
        });
      })
      .finally(() => {
        startTransition(() => {
          setLoading(false);
        });
      });
  }, [fetchFn, options.key, options.ttl, options.schema]);

  return { data, loading, error };
};
