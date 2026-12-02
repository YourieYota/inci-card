"use client";

import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard, Settings, Users, Image as ImageIcon,
  LogOut, UserCheck, UserCog, Shield, ChevronRight, Menu, X, CreditCard, Printer, Package, QrCode, Loader2
} from "lucide-react";
import { signOut, useSession } from "next-auth/react";
import { useState, useEffect } from "react";
import { checkAndRunAutoBackupIfNeeded } from "@/app/actions/backup";
import FieldModeBanner from "@/components/ui/FieldModeBanner";
import { resolvePermissions } from "@/lib/permissions";

const navigation = [
  { name: "Dashboard",          href: "/dashboard",          icon: LayoutDashboard, perm: 'dashboard' },
  { name: "Entreprises",        href: "/dashboard/companies", icon: Users,           perm: 'companies_view' },
  { name: "Enrôlement",         href: "/dashboard/employees", icon: UserCheck,       perm: 'employees' },
  { name: "File d'impression",  href: "/dashboard/print-queue", icon: Printer, perm: 'print' },
  { name: "Lots d'expédition",  href: "/dashboard/delivery-batches", icon: Package, perm: 'print' },
  { name: "QR Codes",            href: "/dashboard/qr-codes",         icon: QrCode,  perm: 'employees' },
  { name: "Gestion Cartes",     href: "/dashboard/cards",     icon: CreditCard,      perm: 'studio' },
  { name: "Studio (Création)",  href: "/dashboard/studio",   icon: ImageIcon,       perm: 'studio' },
  { name: "Comptes",            href: "/dashboard/accounts", icon: UserCog,         perm: 'admin' },
  { name: "Rôles & Permissions",href: "/dashboard/roles",    icon: Shield,          perm: 'admin' },
  { name: "Paramètres",         href: "/settings",           icon: Settings,        perm: 'settings' },
];

const ROLE_LABELS: Record<string, string> = {
  ADMIN:     "Administrateur",
  DESIGNER:  "Designer",
  OPERATEUR: "Opérateur",
};

const ROLE_COLORS: Record<string, string> = {
  ADMIN:     "bg-orange-500/15 text-orange-600 dark:text-orange-400",
  DESIGNER:  "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  OPERATEUR: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
};

// --- Sidebar content (shared between desktop & mobile) ------------------------
function SidebarContent({ pathname, role, permissions, name, isLoading, onClose }: {
  pathname: string;
  role: string;
  permissions: Record<string, boolean>;
  name: string;
  isLoading: boolean;
  onClose?: () => void;
}) {
  const isAdmin = role.toUpperCase() === 'ADMIN';
  const visibleLinks = navigation.filter(item => item.perm === 'admin' ? isAdmin : !!permissions[item.perm]);
  const initials = name ? name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() : '?';

  return (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="h-16 flex items-center px-5 border-b border-blue-100/60 dark:border-slate-800/80 gap-2.5 shrink-0 bg-gradient-to-r from-blue-50/40 to-orange-50/20 dark:from-[#111827] dark:to-[#111827]">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-orange-500 flex items-center justify-center shadow-sm shrink-0">
          <img src="/logo-imprimerie.png" className="h-6 object-contain" alt="Logo" />
        </div>
        <span className="font-bold text-sm text-slate-900 dark:text-white truncate">Imprimerie Nationale</span>
        {onClose && (
          <button onClick={onClose} className="ml-auto text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-lg transition">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-5 space-y-0.5 overflow-y-auto">
        {/* Group label */}
        <p className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest px-3 mb-2">Navigation</p>

        {isLoading ? (
          <div className="space-y-2.5 px-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-9 bg-slate-100 dark:bg-slate-800/60 animate-pulse rounded-xl" />
            ))}
          </div>
        ) : (
          visibleLinks.map((item) => {
          const isActive = item.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname.startsWith(item.href);
          return (
            <Link
              key={item.name}
              href={item.href}
              onClick={onClose}
              className={`flex items-center px-3 py-2.5 rounded-xl text-sm font-medium transition-all group ${
                isActive
                  ? "bg-gradient-to-r from-blue-50 to-blue-50/50 text-blue-700 dark:from-blue-600/20 dark:to-indigo-600/10 dark:text-blue-400 shadow-sm border border-blue-100/80 dark:border-blue-500/30 font-bold"
                  : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200"
              }`}
            >
              <item.icon
                className={`mr-3 flex-shrink-0 transition-colors ${
                  isActive ? "text-blue-600 dark:text-blue-400" : "text-slate-400 dark:text-slate-500 group-hover:text-slate-600 dark:group-hover:text-slate-300"
                }`}
                style={{ width: 17, height: 17 }}
              />
              <span className="flex-1">{item.name}</span>
              {isActive && <ChevronRight className="w-3.5 h-3.5 opacity-60 text-blue-600 dark:text-blue-400" />}
            </Link>
          );
        })
      )}
      </nav>

      {/* User card + logout */}
      <div className="p-3 border-t border-slate-200/60 dark:border-slate-800/80 space-y-1 shrink-0">
        {isLoading ? (
          <div className="h-14 bg-slate-50 dark:bg-slate-900/50 animate-pulse rounded-xl border border-slate-100/80 dark:border-slate-800/40" />
        ) : (
          <>
            {/* User info */}
            <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-gradient-to-r from-slate-50 to-blue-50/30 dark:from-slate-900/80 dark:to-slate-900/40 border border-slate-100/80 dark:border-slate-800/80 mb-1">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 shadow-sm ${ROLE_COLORS[role] || 'bg-slate-500/10 text-slate-600'}`}>
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-800 dark:text-white truncate">{name || 'Utilisateur'}</p>
                <p className={`text-[10px] font-semibold truncate ${ROLE_COLORS[role]?.split(' ').filter(c => c.startsWith('text-')).join(' ') || 'text-slate-500'}`}>
                  {ROLE_LABELS[role] || role}
                </p>
              </div>
            </div>

            {/* Logout */}
            <button
              onClick={async () => {
                // NextAuth builds its redirect from NEXTAUTH_URL, which may not match the address
                // in the browser (e.g. "http://localhost" while the app runs on :3000): stay on this origin.
                await signOut({ redirect: false });
                window.location.assign("/login?logout=1");
              }}
              className="flex w-full items-center px-3 py-2.5 rounded-xl text-xs font-semibold text-red-500 hover:bg-red-50 hover:text-red-600 dark:text-red-400 dark:hover:bg-red-950/30 transition-colors"
            >
              <LogOut className="mr-3 flex-shrink-0" style={{ width: 16, height: 16 }} />
              Déconnexion
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// --- Layout -------------------------------------------------------------------
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, status } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);

  // ── Auth guard: redirect to login if unauthenticated ──
  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/login');
    }
  }, [status, router]);

  // ── Automated background backup heartbeat ──
  useEffect(() => {
    if (status === 'authenticated') {
      const runCheck = () => {
        checkAndRunAutoBackupIfNeeded().catch((e) => console.warn('Auto backup background check error:', e));
      };
      runCheck();
      const interval = setInterval(runCheck, 15 * 60 * 1000);
      return () => clearInterval(interval);
    }
  }, [status]);

  // Show loading screen while checking session
  if (status === 'loading' || status === 'unauthenticated') {
    return (
      <div className="h-screen bg-slate-50 dark:bg-[#0b0f19] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
          <p className="text-sm text-slate-500 dark:text-slate-400 font-medium">Vérification de la session…</p>
        </div>
      </div>
    );
  }

  const role = session?.user?.role || 'OPERATEUR';
  // Older sessions may not carry permissions yet: fall back to the role's defaults.
  const permissions = session?.user?.permissions ?? resolvePermissions(role);
  const name = session?.user?.name || '';
  const isLoading = false; // session is confirmed loaded at this point

  return (
    <div className="h-screen bg-slate-50/80 dark:bg-[#0b0f19] flex overflow-hidden">

      {/* -- Desktop sidebar ------------------------------------------- */}
      <div className="w-64 bg-white dark:bg-[#111827] border-r border-slate-200/60 dark:border-slate-800/80 hidden md:flex flex-col h-full shadow-sm">
        <SidebarContent pathname={pathname} role={role} permissions={permissions} name={name} isLoading={isLoading} />
      </div>

      {/* -- Mobile overlay sidebar ------------------------------------ */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          {/* Drawer */}
          <div className="relative w-64 bg-white dark:bg-[#111827] shadow-2xl flex flex-col h-full">
            <SidebarContent
              pathname={pathname}
              role={role}
              permissions={permissions}
              name={name}
              isLoading={isLoading}
              onClose={() => setMobileOpen(false)}
            />
          </div>
        </div>
      )}

      {/* -- Main content ----------------------------------------------- */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile top bar */}
        <div className="h-14 bg-white dark:bg-[#111827] border-b border-slate-200 dark:border-slate-800/80 flex items-center px-4 gap-3 md:hidden shrink-0">
          <button
            onClick={() => setMobileOpen(true)}
            className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition"
          >
            <Menu className="w-5 h-5" />
          </button>
          <img src="/logo-imprimerie.png" className="h-7 object-contain" alt="Logo" />
          <span className="font-bold text-sm text-slate-900 dark:text-white truncate">Imprimerie Nationale</span>
        </div>

        <FieldModeBanner />

        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
