import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { PillButton } from "@/components/app/primitives";
import { Wordmark } from "@/components/app/Wordmark";
import { supabase } from "@/lib/supabase";

const field =
  "w-full rounded-sm border border-line bg-surface px-4 py-3 text-[15px] outline-none transition-colors placeholder:text-ink-3 focus:border-ink";

/** Landing page for the password-reset email: the link signs you in, then you choose a new password. */
export default function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // The client reads the recovery token from the link and opens a session.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady(true);
    });
    const t = setTimeout(
      () =>
        void supabase.auth.getSession().then(({ data: d }) => setReady((r) => r ?? !!d.session)),
      1500,
    );
    return () => {
      data.subscription.unsubscribe();
      clearTimeout(t);
    };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      toast.error("The two passwords don't match.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Password updated. You're signed in.");
    navigate("/app/india", { replace: true });
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center px-5 sm:px-8">
          <Wordmark />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-5 py-16">
        <h1 className="font-display text-[36px] leading-tight">New password</h1>
        {ready === false ? (
          <p className="mt-4 text-[15px] text-ink-2">
            This link has expired or was already used.{" "}
            <Link to="/login" className="underline underline-offset-2 hover:text-ink">
              Request a new one
            </Link>{" "}
            from the sign-in page.
          </p>
        ) : (
          <form onSubmit={submit} className="mt-8 space-y-3">
            <input
              className={field}
              type="password"
              autoComplete="new-password"
              placeholder="New password (8+ characters)"
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <input
              className={field}
              type="password"
              autoComplete="new-password"
              placeholder="Repeat new password"
              minLength={8}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
            />
            <PillButton type="submit" className="w-full py-3" disabled={busy || !ready}>
              {busy ? "Saving…" : "Save password"}
            </PillButton>
          </form>
        )}
      </main>
    </div>
  );
}
