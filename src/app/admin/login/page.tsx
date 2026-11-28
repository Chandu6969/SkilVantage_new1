"use client";

import { Eye, EyeOff, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LoginScene } from "@/components/admin/login-scene";

export default function AdminLoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [hint, setHint] = useState("");
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setHint("");
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") || "");
    const remember = form.get("remember") === "on";
    try {
      const response = await fetch("/api/v1/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, remember }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        setError(data.error || "Sign-in failed.");
        return;
      }
      router.push("/admin");
      router.refresh();
    } catch {
      setError("Sign-in did not finish. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <LoginScene />
      <form
        onSubmit={onSubmit}
        className="relative z-10 w-full max-w-[440px] rounded-[28px] border border-white/45 bg-white/25 px-8 py-10 text-[#1c2430] shadow-[0_24px_70px_rgb(24_52_96_/_0.22)] backdrop-blur-xl"
      >
        <h1 className="text-center text-2xl font-bold tracking-[0.18em]">LOGIN</h1>
        <p className="sr-only">Career team desk. Sign in with the desk password. The email field is not checked.</p>
        <label className="mt-10 block">
          <span className="sr-only">Email</span>
          <span className="flex items-center gap-2 border-b border-[#1c2430]">
            <input
              name="email"
              type="email"
              autoComplete="username"
              placeholder="Email"
              className="h-11 w-full bg-transparent text-sm outline-none placeholder:text-[#1c2430]"
            />
            <Mail className="size-4 shrink-0" aria-hidden="true" />
          </span>
        </label>
        <label className="mt-8 block">
          <span className="sr-only">Password</span>
          <span className="flex items-center gap-2 border-b border-[#1c2430]">
            <input
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Password"
              required
              minLength={8}
              className="h-11 w-full bg-transparent text-sm outline-none placeholder:text-[#1c2430]"
            />
            <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"} className="text-[#1c2430]">
              {showPassword ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
            </button>
          </span>
        </label>
        <button
          type="button"
          onClick={() => setHint("This desk uses the career-team password. It cannot be reset from this page.")}
          className="mt-2 block w-full text-right text-xs"
        >
          Forgot Password?
        </button>
        <label className="mt-5 flex items-center gap-2 text-sm">
          <input name="remember" type="checkbox" className="size-4 rounded-sm border border-[#1c2430]/50 bg-white/80" />
          Remember Me
        </label>
        {error ? <p className="mt-4 text-sm text-[#9f1239]" role="alert">{error}</p> : null}
        {hint ? <p className="mt-4 text-sm">{hint}</p> : null}
        <button
          type="submit"
          disabled={pending}
          className="mt-6 h-11 w-full rounded-lg bg-gradient-to-r from-[#8ec4ef] to-[#3f86c8] text-sm font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255_/_0.45)] disabled:opacity-60"
        >
          {pending ? "Checking…" : "Login"}
        </button>
        <p className="mt-6 flex items-center justify-between text-sm">
          <span>Don&apos;t have an Account?</span>
          <Link href="/register" className="font-semibold">Register</Link>
        </p>
      </form>
    </main>
  );
}
