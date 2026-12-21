import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    // Read the persisted session from localStorage (instant) instead of
    // getUser() which does a network round-trip on every page load. This is
    // only a client-side redirect guard — every server function independently
    // validates the token via the requireSupabaseAuth middleware.
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session?.user) throw redirect({ to: "/auth" });
    return { user: data.session.user };
  },
  component: () => <Outlet />,
});
