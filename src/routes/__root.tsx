import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { LanguageProvider } from "../lib/i18n";
import { ThemeProvider } from "../lib/theme";
import { Toaster } from "../components/ui/sonner";
import { supabase } from "../integrations/supabase/client";
import NotFound from "../components/pages/NotFound";
import { BotButton } from "../components/bot/BotButton";
import { OfflineIndicator } from "../components/pwa/OfflineIndicator";

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div
      dir="rtl"
      className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground"
    >
      <div className="max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-[#F27D16]">
          العزب ارت · ALAZAB ART
        </p>
        <h1 className="mt-2 font-display text-xl font-bold tracking-tight text-foreground">
          تعذّر تحميل هذه الصفحة مؤقتًا
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          حدث خطأ غير متوقع أثناء عرض الصفحة. يمكنك إعادة المحاولة أو العودة إلى الصفحة الرئيسية.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex h-10 items-center justify-center rounded-lg bg-[#F27D16] px-4 text-sm font-bold text-[#111318] transition-colors hover:bg-[#ff8e2b]"
          >
            إعادة المحاولة
          </button>
          <a
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-lg border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:border-[#F27D16]"
          >
            الصفحة الرئيسية
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Each content route sets its own title/description. Never add og:image or twitter:image here.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#111318" },
      { name: "color-scheme", content: "light dark" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "العزب ارت" },
      { name: "author", content: "العزب ارت — ALAZAB ART | شركة العزب للمقاولات" },
      { title: "العزب ارت | ALAZAB ART — المنصة الرقمية وخدمات المشروعات" },
      {
        name: "description",
        content:
          "المنصة الرقمية الموحدة لعلامة العزب ارت (ALAZAB ART) التابعة لشركة العزب للمقاولات: البوابة العامة، معرض الأعمال والنماذج ثلاثية الأبعاد، مركز المستندات، التوقيع الإلكتروني AZ-SIGN، إشعارات واتساب، ومساحة العمل الإنتاجية.",
      },
      { property: "og:site_name", content: "العزب ارت · ALAZAB ART" },
      { property: "og:title", content: "العزب ارت | ALAZAB ART — المنصة الرقمية وخدمات المشروعات" },
      {
        property: "og:description",
        content:
          "المنصة الرقمية الموحدة لعلامة العزب ارت (ALAZAB ART): معرض الأعمال 3D، مركز المستندات، التوقيع الإلكتروني، ومساحة العمل الإنتاجية.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "icon", href: "/favicon.ico", sizes: "any" },
      { rel: "icon", href: "/a/favicon-b16.png", sizes: "16x16", type: "image/png" },
      { rel: "icon", href: "/a/favicon-b32.png", sizes: "32x32", type: "image/png" },
      { rel: "icon", href: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFound,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  // One listener for sign-in/sign-out: refresh route guards and cached gallery data.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, queryClient]);

  // Register PWA service worker on mount when supported by the browser.
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // ignore service worker registration failures in restricted sandboxes
    });
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <ThemeProvider>
        <LanguageProvider>
          <Outlet />
          <OfflineIndicator />
          <BotButton />
          <Toaster position="top-center" richColors />
        </LanguageProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
