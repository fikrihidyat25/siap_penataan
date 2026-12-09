"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/browser";

function destination() {
  const path = new URLSearchParams(window.location.search).get("kembali") ?? "";
  return /^\/verifikasi\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(
    path,
  )
    ? path
    : "/";
}
export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    createClient()
      .auth.getUser()
      .then(({ data }) => {
        if (data.user) router.replace(destination());
      });
  }, [router]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const supabase = createClient();
      if (mode === "login") {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (authError) throw authError;
        router.replace(destination());
      } else {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (authError) throw authError;
        if (data.session) router.replace("/");
        else
          setMessage(
            "Periksa email untuk verifikasi, lalu masuk. Admin perlu mengaktifkan akun sebelum Anda dapat membuka dokumen.",
          );
      }
    } catch (cause) {
      const text =
        cause instanceof Error ? cause.message : "Permintaan gagal. Coba lagi.";
      setError(
        text === "Invalid login credentials"
          ? "Email atau kata sandi tidak cocok."
          : text,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-5 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 border-l-4 border-accent pl-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted">
            Ruang kerja internal
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            Siap Penataan
          </h1>
          <p className="mt-2 text-sm text-muted">
            Kelola dokumen kerja dalam satu tempat.
          </p>
        </div>
        <div className="border border-line bg-surface p-6 sm:p-8">
          <h2 className="text-xl font-semibold">
            {mode === "login" ? "Masuk ke akun" : "Buat akun"}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {mode === "login"
              ? "Gunakan email dan kata sandi Anda."
              : "Gunakan email yang dapat Anda akses."}
          </p>
          {!isSupabaseConfigured ? (
            <p role="alert" className="mt-6 text-sm text-error">
              Koneksi Supabase belum disiapkan. Isi .env.local terlebih dahulu.
            </p>
          ) : (
            <form className="mt-6 space-y-4" onSubmit={submit}>
              <div>
                <label htmlFor="email" className="label">
                  Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="input mt-1 w-full"
                />
              </div>
              <div>
                <label htmlFor="password" className="label">
                  Kata sandi
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  minLength={6}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="input mt-1 w-full"
                />
              </div>
              {error && (
                <p role="alert" className="text-sm text-error">
                  {error}
                </p>
              )}
              {message && (
                <p role="status" className="text-sm text-success">
                  {message}
                </p>
              )}
              <button
                className="button-primary w-full"
                type="submit"
                disabled={busy}
              >
                {busy ? "Memproses..." : mode === "login" ? "Masuk" : "Daftar"}
              </button>
            </form>
          )}
          {isSupabaseConfigured && (
            <p className="mt-6 border-t border-line pt-5 text-sm text-muted">
              {mode === "login" ? "Belum punya akun?" : "Sudah punya akun?"}{" "}
              <button
                className="font-semibold text-ink underline-offset-4 hover:underline"
                onClick={() => {
                  setMode(mode === "login" ? "register" : "login");
                  setError(null);
                  setMessage(null);
                }}
              >
                {mode === "login" ? "Daftar" : "Masuk"}
              </button>
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
