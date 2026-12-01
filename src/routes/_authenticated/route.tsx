import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { meQuery } from "@/lib/files/queries";
import WorkspaceShell from "@/components/workspace/WorkspaceShell";

// The session lives in browser storage, so this gate runs only in the browser.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      throw redirect({ to: "/auth", search: { redirect: location.href } });
    }
    return { userId: data.user.id };
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(meQuery()),
  component: WorkspaceShell,
});
