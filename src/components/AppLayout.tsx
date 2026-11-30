import { Link, NavLink, Navigate, Outlet, useLocation } from "react-router-dom";
import { FilePlus2, Files, LogOut, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/sign/Brand";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/", label: "المستندات", icon: Files, end: true },
  { to: "/documents/new", label: "مستند جديد", icon: FilePlus2 },
  { to: "/verify", label: "التحقق", icon: ShieldCheck },
];

export default function AppLayout() {
  const { user, loading, accessLoading, isStaff, signOut } = useAuth();
  const location = useLocation();

  if (loading || accessLoading) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">جارٍ التحميل…</div>;
  }
  if (!user) return <Navigate to="/auth" replace state={{ from: location.pathname }} />;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5">
          <Link to="/" aria-label="AZ-SIGN"><Brand /></Link>
          <nav className="order-3 flex w-full gap-1 overflow-x-auto md:order-none md:w-auto md:flex-1" aria-label="التنقل الرئيسي">
            {NAV.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) => cn(
                  "flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  isActive ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                )}
              >
                <Icon className="h-4 w-4" />{label}
              </NavLink>
            ))}
          </nav>
          <div className="ms-auto flex items-center gap-2">
            <span className="hidden text-xs text-muted-foreground sm:inline" dir="ltr">{user.email}</span>
            <Button variant="ghost" size="sm" onClick={signOut}><LogOut className="me-1 h-4 w-4" />خروج</Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">
        {isStaff ? <Outlet /> : (
          <div className="mx-auto mt-16 max-w-md rounded-lg border bg-card p-8 text-center">
            <h1 className="text-lg font-semibold">حسابك غير مفعّل بعد</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              تم تسجيل دخولك بالبريد <span dir="ltr">{user.email}</span>، لكنه غير مضاف إلى قائمة موظفي AZ-SIGN. اطلب من مدير النظام إضافة بريدك ثم أعد تحميل الصفحة.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
