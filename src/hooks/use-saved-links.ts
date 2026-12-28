import { useRouteContext } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { linkKey, remember, recalled, type Result } from "@/lib/reopen-cache";
import { sourceHeaders } from "@/lib/discovery";

export function useSavedLinks<T extends Result>(
  parts: unknown[],
  enabled: boolean,
  lookup: (headers: Record<string, string>) => Promise<T>,
) {
  const uid = useRouteContext({ from: "/_authenticated" }).user.id;
  const key = linkKey(uid, parts);
  const queryKey = ["saved-links", key];
  const client = useQueryClient();
  const query = useQuery<T>({
    queryKey,
    enabled,
    retry: false,
    staleTime: Infinity,
    initialData: () => recalled<T>(key),
    queryFn: async () => {
      const data = await lookup({});
      remember(key, data);
      return data;
    },
  });
  // Only a deliberate button click may access a student's search credentials.
  const manual = useMutation({
    retry: false,
    networkMode: "always",
    mutationFn: async () => {
      const data = await lookup(sourceHeaders());
      const previous = query.data;
      const merged =
        data && "clip" in data && previous && "clip" in previous
          ? {
              ...data,
              clip: data.clip ?? previous.clip,
              article: data.article ?? previous.article,
            }
          : (data ?? previous ?? null);
      remember(key, merged);
      client.setQueryData(queryKey, merged);
    },
  });
  return {
    data: query.data,
    isFetched: query.isFetched || manual.isSuccess,
    isError: manual.isError || (!manual.isSuccess && query.isError),
    isFetching: query.isFetching || manual.isPending,
    search: () => {
      if (!query.isFetching && !manual.isPending) manual.mutate();
    },
  };
}
