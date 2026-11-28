"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Globe2,
  ArrowRight,
  ShieldCheck,
  LoaderCircle
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function AuthForm({
  mode
}: {
  mode: "login" | "register"
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const registering = mode === "register";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const supabase = createClient();

      if (registering) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: name.trim() },
            emailRedirectTo:
              `${window.location.origin}/auth/callback`
          }
        });

        if (error) throw error;

        if (data.session) {
          router.replace("/onboarding");
          router.refresh();
        } else {
          setMessage(
            "Check your email to confirm your account before signing in."
          );
        }
      } else {
        const { error } =
          await supabase.auth.signInWithPassword({
            email: email.trim(),
            password
          });

        if (error) throw error;

        router.replace("/workspace");
        router.refresh();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Authentication failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen grid lg:grid-cols-2">
      <section className="hidden lg:flex flex-col justify-between
        p-16 border-r border-[#243244] bg-[#111c2b]">

        <Link href="/" className="flex items-center gap-3">
          <Globe2 size={36} className="accent"/>
          <span className="text-2xl font-bold">TradeOS</span>
        </Link>

        <div>
          <p className="accent text-xs tracking-widest mb-6">
            GLOBAL TRADE INFRASTRUCTURE
          </p>

          <h1 className="text-5xl font-bold leading-tight">
            Global trade.
            <br/>
            Without the fragmentation.
          </h1>

          <p className="muted mt-6 max-w-lg leading-relaxed">
            One operating system for industrial identity,
            regulatory intelligence, compliance evidence
            and cross-border execution.
          </p>

          <div className="grid grid-cols-3 gap-4 mt-12">
            {["Export", "Import", "Professional"].map(item => (
              <div key={item} className="panel p-4">
                <p className="accent text-sm">{item}</p>
                <p className="muted text-xs mt-2">
                  Dedicated workspace
                </p>
              </div>
            ))}
          </div>
        </div>

        <p className="muted text-xs flex items-center gap-2">
          <ShieldCheck size={16}/>
          Organisation-based access controls
        </p>
      </section>

      <section className="flex items-center justify-center p-8">
        <div className="w-full max-w-md">

          <Link href="/" className="flex items-center gap-2 mb-10">
            <Globe2 className="accent" size={26}/>
            <span className="font-bold">TradeOS</span>
          </Link>

          <h2 className="text-3xl font-bold">
            {registering ? "Create your account" : "Welcome back"}
          </h2>

          <p className="muted text-sm mt-3 mb-8">
            {registering
              ? "Set up your industrial trade workspace."
              : "Sign in to your TradeOS workspace."}
          </p>

          <form onSubmit={submit} className="space-y-5">

            {registering && (
              <div>
                <label htmlFor="name" className="text-sm">
                  Full name
                </label>
                <input
                  id="name"
                  className="field w-full mt-2"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  autoComplete="name"
                  required
                />
              </div>
            )}

            <div>
              <label htmlFor="email" className="text-sm">
                Work email
              </label>
              <input
                id="email"
                type="email"
                className="field w-full mt-2"
                value={email}
                onChange={e => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>

            <div>
              <label htmlFor="password" className="text-sm">
                Password
              </label>
              <input
                id="password"
                type="password"
                className="field w-full mt-2"
                value={password}
                onChange={e => setPassword(e.target.value)}
                minLength={registering ? 8 : undefined}
                autoComplete={
                  registering ? "new-password" : "current-password"
                }
                required
              />
            </div>

            {error && (
              <p role="alert" className="text-red-400 text-sm">
                {error}
              </p>
            )}

            {message && (
              <p role="status" className="accent text-sm">
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full flex items-center
                justify-center gap-2 disabled:opacity-50"
            >
              {loading
                ? <LoaderCircle className="animate-spin" size={18}/>
                : <>
                    {registering ? "Create account" : "Sign in"}
                    <ArrowRight size={18}/>
                  </>
              }
            </button>
          </form>

          <p className="muted text-sm mt-6">
            {registering
              ? "Already have an account? "
              : "New to TradeOS? "}
            <Link
              className="accent"
              href={registering ? "/login" : "/register"}
            >
              {registering ? "Sign in" : "Create an account"}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
