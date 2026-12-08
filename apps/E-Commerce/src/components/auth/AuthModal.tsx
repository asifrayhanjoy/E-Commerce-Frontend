"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, X } from "lucide-react";
import GoogleButton from "@/components/auth/GoogleButton";
import BrandLogo from "@/components/brand/BrandLogo";
import useUser from "@/hooks/use.User";
import { useAuthStore } from "@/store/useAuthStor";

type AuthMode = "login" | "register" | "forgot";

export default function AuthModal() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const setLoggedIn = useAuthStore((state) => state.setLoggedIn);
  const isLoggedIn = useAuthStore((state) => state.isLoggedIn);
  const { user, isLoading: isUserLoading } = useUser();
  const requestedMode = searchParams.get("auth");
  const requestedAuthMode: AuthMode | null =
    requestedMode === "login" ||
    requestedMode === "register" ||
    requestedMode === "forgot"
      ? requestedMode
      : null;
  const [mode, setMode] = useState<AuthMode>("login");
  const [open, setOpen] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    mobileNumber: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const removeAuthQuery = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("auth");
    const query = params.toString();
    router.replace(`${pathname}${query ? `?${query}` : ""}`, {
      scroll: false,
    });
  }, [pathname, router, searchParams]);

  useEffect(() => {
    if (!requestedAuthMode) {
      setOpen(false);
      return;
    }

    if (isLoggedIn || user) {
      setOpen(false);
      removeAuthQuery();
      return;
    }

    if (isUserLoading) {
      return;
    }

    setMode(requestedAuthMode);
    setOpen(true);
  }, [
    isLoggedIn,
    isUserLoading,
    removeAuthQuery,
    requestedAuthMode,
    user,
  ]);

  const close = () => {
    setOpen(false);
    setMessage("");
    removeAuthQuery();
  };

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setMessage("");
  };

  const validatePassword = (password: string) =>
    password.length >= 7 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /\d/.test(password) &&
    /[^A-Za-z0-9\s]/.test(password);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      if (mode === "forgot") {
        if (!validatePassword(form.password)) {
          throw new Error("Password must contain 7+ characters, uppercase, lowercase, number, and @ or a symbol.");
        }
        if (form.password !== form.confirmPassword) {
          throw new Error("Passwords do not match.");
        }
        const response = await fetch("/api/v1/auth/reset-password-user", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            email: form.email.trim(),
            newPassword: form.password,
          }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Unable to reset password.");
        setMessage("Password reset successfully. You can sign in now.");
        setMode("login");
        setForm((current) => ({ ...current, password: "", confirmPassword: "" }));
        return;
      }

      if (mode === "login") {
        const response = await fetch("/api/v1/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ email: form.email, password: form.password }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Invalid credentials.");
        if (result?.user) queryClient.setQueryData(["user"], result.user);
        setLoggedIn(true);
        void queryClient.invalidateQueries({ queryKey: ["user"] });
        close();
        router.refresh();
        return;
      }

      if (!validatePassword(form.password)) {
        throw new Error("Password must contain 7+ characters, uppercase, lowercase, number, and @ or a symbol.");
      }
      if (form.password !== form.confirmPassword) {
        throw new Error("Passwords do not match.");
      }
      const response = await fetch("/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          mobileNumber: form.mobileNumber.trim(),
          name: `${form.firstName.trim()} ${form.lastName.trim()}`.trim(),
          phone: form.mobileNumber.trim(),
          email: form.email.trim(),
          password: form.password,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Unable to register.");
      if (result?.user) queryClient.setQueryData(["user"], result.user);
      setLoggedIn(true);
      void queryClient.invalidateQueries({ queryKey: ["user"] });
      close();
      router.push("/");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  const inputClass =
    "w-full rounded-xl border border-white/10 bg-white/[0.06] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-sky-400 focus:ring-4 focus:ring-sky-400/10";

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-slate-950/75 p-3 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Account access">
      <div className="auth-modal-enter relative grid min-h-[650px] max-h-[92vh] w-full max-w-[760px] overflow-y-auto rounded-[24px] border border-white/10 bg-[#0b1020]/95 shadow-[0_30px_100px_rgba(0,0,0,0.55)] md:grid-cols-[0.68fr_1.32fr]">
        <aside className="relative hidden overflow-hidden rounded-l-[28px] border-r border-white/10 bg-[radial-gradient(circle_at_30%_20%,rgba(56,189,248,.18),transparent_35%),linear-gradient(145deg,#10182a,#090d18)] p-8 md:flex md:flex-col md:justify-start">
          <BrandLogo tone="light" />
          <div className="mt-8">
            <p className="text-xs font-black uppercase tracking-[0.24em] text-sky-300">ARJ GROUP</p>
            <h2 className="mt-4 text-4xl font-black leading-tight text-white">Your considered way to shop.</h2>
          </div>
        </aside>

        <section className="relative p-5 sm:p-8">
          <button type="button" onClick={close} aria-label="Close authentication" className="absolute right-4 top-4 grid size-10 place-items-center rounded-full border border-white/10 bg-white/5 text-slate-300 transition hover:bg-white/10 hover:text-white">
            <X size={20} />
          </button>
          <div className="pr-12">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-sky-300">
              {mode === "forgot" ? "ACCOUNT RECOVERY" : "MEMBER ACCESS"}
            </p>
            <h1 className="mt-2 text-2xl font-black text-white">
              {mode === "forgot" ? "Reset your password" : mode === "register" ? "Create your account" : "Welcome back"}
            </h1>
          </div>

          {mode !== "forgot" && (
            <div className="mt-6 grid grid-cols-2 rounded-xl border border-white/10 bg-black/10 p-1">
              {(["login", "register"] as const).map((tab) => (
                <button key={tab} type="button" onClick={() => switchMode(tab)} className={`rounded-lg py-2 text-sm font-bold transition ${mode === tab ? "bg-sky-400 text-slate-950" : "text-slate-400 hover:text-white"}`}>
                  {tab === "login" ? "Sign In" : "Sign Up"}
                </button>
              ))}
            </div>
          )}

          {mode !== "forgot" && <div className="mt-5"><GoogleButton /></div>}

          {message && <p className={`mt-4 rounded-xl border px-4 py-3 text-sm ${message.toLowerCase().includes("complete") || message.toLowerCase().includes("sent") ? "border-emerald-400/20 bg-emerald-400/10 text-emerald-200" : "border-rose-400/20 bg-rose-400/10 text-rose-200"}`}>{message}</p>}

          <form onSubmit={submit} className="mt-5 space-y-3">
            {mode === "register" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <input required value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} className={inputClass} placeholder="First name" autoComplete="given-name" />
                <input required value={form.lastName} onChange={(event) => setForm({ ...form, lastName: event.target.value })} className={inputClass} placeholder="Last name" autoComplete="family-name" />
              </div>
            )}
            {mode === "register" && (
              <input required type="tel" value={form.mobileNumber} onChange={(event) => setForm({ ...form, mobileNumber: event.target.value })} className={inputClass} placeholder="Mobile number" autoComplete="tel" />
            )}
            <input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className={inputClass} placeholder="Email address" autoComplete="email" />
            <div className="relative">
              <input required type={passwordVisible ? "text" : "password"} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className={`${inputClass} pr-12`} placeholder={mode === "forgot" ? "New password" : "Password"} autoComplete={mode === "login" ? "current-password" : "new-password"} />
              <button type="button" onClick={() => setPasswordVisible((visible) => !visible)} aria-label="Toggle password" className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">{passwordVisible ? <Eye size={18} /> : <EyeOff size={18} />}</button>
            </div>
            {(mode === "register" || mode === "forgot") && (
              <input required type={passwordVisible ? "text" : "password"} value={form.confirmPassword} onChange={(event) => setForm({ ...form, confirmPassword: event.target.value })} className={inputClass} placeholder="Confirm password" autoComplete="new-password" />
            )}

            {mode === "login" && (
              <button type="button" onClick={() => switchMode("forgot")} className="text-sm font-bold text-sky-300 hover:text-sky-200">Forgot password?</button>
            )}

            <button type="submit" disabled={loading} className="w-full rounded-xl bg-sky-400 px-5 py-3.5 text-sm font-black text-slate-950 transition hover:-translate-y-0.5 hover:bg-sky-300 disabled:opacity-60">
              {loading ? "Please wait…" : mode === "forgot" ? "Reset password" : mode === "register" ? "Create account" : "Sign In"}
            </button>
          </form>

          {mode === "forgot" && (
            <button type="button" onClick={() => switchMode("login")} className="mt-4 w-full text-sm font-bold text-slate-400 hover:text-white">← Back to sign in</button>
          )}
        </section>
      </div>
    </div>
  );
}
