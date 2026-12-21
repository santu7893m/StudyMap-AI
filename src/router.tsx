import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // Keep fetched data "fresh" for a minute so navigating back to a page
        // (dashboard, roadmap, etc.) uses the cache instead of re-showing
        // spinners and refetching on every visit.
        staleTime: 60_000,
        // Keep unused data around for 5 min before garbage-collecting it.
        gcTime: 5 * 60_000,
        // Don't refetch everything just because the window regained focus.
        refetchOnWindowFocus: false,
        // Avoid hammering the server on transient errors.
        retry: 1,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
