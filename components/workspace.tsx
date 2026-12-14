"use client";

import {
  createContext,
  Fragment,
  useContext,
  useEffect,
  useState,
} from "react";
import type { User } from "@supabase/supabase-js";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Archive,
  ClipboardList,
  HardHat,
  ReceiptText,
  ChevronRight,
  Files,
  Mail,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Users,
} from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/browser";
import { packageListUrl, readPackageMenu } from "@/lib/packages";

const UserContext = createContext<User | null>(null);
const AdminContext = createContext(false);
export const useWorkspaceAdmin = () => useContext(AdminContext);

export function AdminOnly({ children }: { children: React.ReactNode }) {
  return useWorkspaceAdmin() ? children : null;
}

export function useWorkspaceUser() {
  const user = useContext(UserContext);
  if (!user) throw new Error("Halaman memerlukan sesi pengguna.");
  return user;
}

const links = [
  { href: "/", label: "Beranda", icon: LayoutDashboard },
  {
    href: packageListUrl("Perencanaan"),
    label: "Perencanaan",
    icon: ClipboardList,
  },
  { href: packageListUrl("Pelaksanaan"), label: "Pelaksanaan", icon: HardHat },
  { href: packageListUrl("Pencairan"), label: "Pencairan", icon: ReceiptText },
  { href: "/dokumen", label: "Dokumen aktif", icon: Files },
  { href: "/surat", label: "Surat", icon: Mail },
  { href: "/arsip", label: "Arsip", icon: Archive },
];

const memberLink = { href: "/pengguna", label: "Pengguna", icon: Users };
export function WorkspaceBreadcrumb({
  section,
  parent,
}: {
  section: string;
  parent?: { href: string; label: string };
}) {
  return (
    <nav
      aria-label="Breadcrumb"
      className="mb-4 flex flex-wrap items-center gap-2 text-sm text-muted"
    >
      <Link href="/">Ruang kerja</Link>
      <ChevronRight size={14} aria-hidden="true" />
      {parent && (
        <>
          <Link
            href={parent.href}
            className="action-link max-w-full break-words"
          >
            {parent.label}
          </Link>
          <ChevronRight size={14} aria-hidden="true" />
        </>
      )}
      <span className="max-w-full break-words" aria-current="page">
        {section}
      </span>
    </nav>
  );
}

function Navigation({ path, admin }: { path: string; admin: boolean }) {
  const params = useSearchParams();
  const isList = path === "/paket";
  const menu =
    isList || path.startsWith("/paket/")
      ? (readPackageMenu(params.get("tahap"), params.get("anggaran")) ??
        (isList ? ({ stage: "Perencanaan", budget: null } as const) : null))
      : null;
  return (
    <nav
      aria-label="Navigasi utama"
      className="space-y-1"
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest("a")) {
          const drawer = event.currentTarget.closest("details");
          if (drawer) drawer.open = false;
        }
      }}
    >
      {(admin ? [...links, memberLink] : links).map(
        ({ href, label, icon: Icon }) => {
          const currentStage = menu?.stage === label;
          return (
            <Fragment key={href}>
              <Link
                href={href}
                aria-current={
                  path === href || (currentStage && isList && !menu?.budget)
                    ? "page"
                    : currentStage
                      ? "location"
                      : undefined
                }
                className="nav-item"
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </Link>
              {label === "Pelaksanaan" && currentStage && (
                <div className="ml-6 space-y-1 border-l border-white/20 pl-2">
                  {(["APBD", "APBD-P"] as const).map((source) => (
                    <Link
                      key={source}
                      href={packageListUrl("Pelaksanaan", source)}
                      className="nav-item"
                      aria-current={
                        menu?.budget === source
                          ? isList
                            ? "page"
                            : "location"
                          : undefined
                      }
                    >
                      {source}
                    </Link>
                  ))}
                </div>
              )}
            </Fragment>
          );
        },
      )}
    </nav>
  );
}

export function Workspace({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState(false);
  const [membership, setMembership] = useState<{
    role: string;
    status: string;
  } | null>(null);
  const [logoutState, setLogoutState] = useState<"idle" | "busy" | "error">(
    "idle",
  );

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const auth = createClient().auth;
    let active = true;
    let verifiedId: string | undefined;
    let redirecting = false;
    function returnToLogin() {
      if (redirecting) return;
      redirecting = true;
      setUser(null);
      const path = window.location.pathname;
      window.location.replace(
        path.startsWith("/verifikasi/")
          ? "/login?kembali=" + encodeURIComponent(path)
          : "/login",
      );
    }
    auth
      .getUser()
      .then(async ({ data, error }) => {
        if (!active || redirecting) return;
        if (data.user) {
          verifiedId = data.user.id;
          setUser(data.user);
          const result = await createClient()
            .from("memberships")
            .select("role,status")
            .eq("id", data.user.id)
            .single();
          if (active && !redirecting)
            setMembership(
              result.error
                ? {
                    role: "",
                    status:
                      result.error.code === "PGRST116"
                        ? "missing"
                        : "unavailable",
                  }
                : result.data,
            );
        } else if (
          !error ||
          error.name === "AuthSessionMissingError" ||
          error.status === 401 ||
          error.status === 403
        ) {
          returnToLogin();
        } else {
          setAuthError(true);
        }
      })
      .catch(() => {
        if (active) setAuthError(true);
      });
    const { data } = auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "SIGNED_OUT" || (event === "INITIAL_SESSION" && !session)) {
        returnToLogin();
      } else if (verifiedId && session && verifiedId !== session.user.id) {
        setUser(null);
        window.location.reload();
      }
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  if (!isSupabaseConfigured || authError || !user || !membership) {
    return (
      <main className="mx-auto max-w-xl p-8">
        <h1 className="mb-3 text-xl font-semibold">SIAP Penataan</h1>
        {!isSupabaseConfigured ? (
          <p>
            Isi variabel Supabase sesuai panduan proyek untuk mengaktifkan ruang
            kerja.
          </p>
        ) : authError ? (
          <div role="alert">
            Sesi belum dapat diperiksa. Periksa koneksi Anda.{" "}
            <button
              className="action-link"
              onClick={() => window.location.reload()}
            >
              Coba lagi
            </button>
          </div>
        ) : (
          <p role="status">Memeriksa akun…</p>
        )}
      </main>
    );
  }

  async function logout() {
    setLogoutState("busy");
    try {
      const { error } = await createClient().auth.signOut();
      if (error) throw error;
    } catch {
      setLogoutState("error");
    }
  }
  if (membership.status !== "active") {
    const messages: Record<string, string> = {
      pending: "Akun Anda menunggu aktivasi admin.",
      missing:
        "Akun Anda tidak terdaftar di ruang kerja. Hubungi admin untuk memeriksa akses.",
      inactive: "Akun Anda dinonaktifkan. Hubungi admin untuk memeriksa akses.",
      unavailable:
        "Anda sudah masuk. Status akses belum dapat dimuat. Hubungi pengelola jika masalah berlanjut.",
    };
    return (
      <main className="mx-auto max-w-xl p-8">
        <h1 className="text-xl font-semibold">Akses ruang kerja</h1>
        <p className="my-4" role="status">
          {messages[membership.status] ?? "Akses belum tersedia."}
        </p>
        <button
          className="button-secondary"
          onClick={() => window.location.reload()}
        >
          Periksa lagi
        </button>{" "}
        <button
          className="button-secondary"
          disabled={logoutState === "busy"}
          onClick={logout}
        >
          Keluar
        </button>
        {logoutState === "error" && (
          <p role="alert">Gagal keluar. Coba lagi.</p>
        )}
      </main>
    );
  }
  const admin = membership.role === "admin";
  const section =
    [
      ...links,
      memberLink,
      { href: "/aktivitas", label: "Aktivitas terbaru" },
    ].find((link) => link.href === path)?.label ??
    (path === "/paket"
      ? "Paket pekerjaan"
      : path === "/paket/baru"
        ? "Buat paket pekerjaan"
        : path.startsWith("/paket/")
          ? "Detail paket"
          : path.startsWith("/surat/")
            ? "Surat"
            : path.startsWith("/verifikasi/")
              ? "Verifikasi surat"
              : "");
  const brand = (
    <span className="text-xl font-semibold tracking-tight">
      SIAP <span className="font-normal">Penataan</span>
    </span>
  );

  return (
    <UserContext.Provider value={user}>
      <AdminContext.Provider value={admin}>
        <a href="#konten" className="skip-link">
          Ke konten utama
        </a>
        <div className="workspace-grid">
          <aside className="side-rail">
            <div className="border-b border-white/20 px-6 py-6">
              {brand}
              <p className="mt-1 text-sm text-slate-300">Bidang Penataan</p>
            </div>
            <div className="px-3 py-6">
              <Navigation path={path} admin={admin} />
            </div>
            <p className="mt-auto border-t border-white/20 px-6 py-5 text-sm text-slate-300">
              DCKTR
              <br />
              Kota Tangerang Selatan
            </p>
          </aside>
          <div className="min-w-0">
            <header>
              <div className="mobile-rail">
                <span>{brand}</span>
                <details key={path}>
                  <summary className="flex cursor-pointer list-none items-center gap-2 p-2">
                    <Menu size={18} aria-hidden="true" /> Menu
                  </summary>
                  <div className="mobile-nav">
                    <Navigation path={path} admin={admin} />
                  </div>
                </details>
              </div>
              <div className="topbar">
                <form
                  action={path === "/arsip" ? "/arsip" : "/dokumen"}
                  role="search"
                  className="header-search"
                >
                  <Search size={17} aria-hidden="true" />
                  <input
                    key={path}
                    type="search"
                    name="q"
                    maxLength={200}
                    aria-label={
                      path === "/arsip"
                        ? "Cari judul atau nama berkas di arsip"
                        : "Cari judul atau nama berkas aktif"
                    }
                    placeholder={
                      path === "/arsip"
                        ? "Cari judul atau nama berkas di arsip"
                        : "Cari judul atau nama berkas aktif"
                    }
                  />
                  <button type="submit">Cari</button>
                </form>
                <div className="flex shrink-0 items-center gap-3 text-sm">
                  <span className="hidden max-w-48 truncate text-muted md:block">
                    {user.email}
                  </span>
                  <button
                    className="flex items-center gap-2 px-1 py-2 font-medium"
                    onClick={logout}
                    disabled={logoutState === "busy"}
                  >
                    <LogOut size={16} aria-hidden="true" />
                    {logoutState === "busy" ? "Keluar…" : "Keluar"}
                  </button>
                </div>
              </div>
              {logoutState === "error" && (
                <p role="alert" className="notice">
                  Gagal keluar. Periksa koneksi lalu pilih Keluar lagi.
                </p>
              )}
            </header>
            <main id="konten" tabIndex={-1} className="work-content">
              {!/^\/paket\/[^/]+\/folder\/[^/]+\/?$/.test(path) && (
                <WorkspaceBreadcrumb section={section} />
              )}
              {[memberLink.href, "/paket/baru", "/surat/baru"].includes(path) &&
              !admin ? (
                <h1>Halaman ini khusus admin.</h1>
              ) : (
                children
              )}
            </main>
          </div>
        </div>
      </AdminContext.Provider>
    </UserContext.Provider>
  );
}
