import * as React from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, KeyRound, LockKeyhole, ShieldCheck, UserRound } from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { InlineAlert, Spinner } from "@/components/ui/misc";
import { useAuth } from "@/hooks/use-auth";
import { errorMessage } from "@/lib/utils";

const demoAccounts = [
  { label: "Safety Manager", email: "safety.manager@nilesky.demo" },
  { label: "Safety Officer", email: "safety.officer@nilesky.demo" },
  { label: "Accountable Manager", email: "admin@nilesky.demo" },
  { label: "Technician", email: "technician@nilesky.demo" },
];

export function LoginPage() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = React.useState("safety.manager@nilesky.demo");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState("");

  if (!loading && user) return <Navigate to="/overview" replace />;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email, password);
      const target = (location.state as { from?: string } | null)?.from;
      navigate(target && target !== "/login" ? target : "/overview", { replace: true });
    } catch (loginError) {
      setError(errorMessage(loginError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <section className="relative hidden w-[52%] flex-col justify-between overflow-hidden bg-slate-950 p-10 lg:flex xl:p-14">
        <div className="aviation-grid absolute inset-0 opacity-40" />
        <div className="absolute -right-32 top-20 h-96 w-96 rounded-full bg-primary-600/20 blur-3xl" />
        <div className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="relative">
          <Brand light />
          <div className="mt-16 max-w-xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-300">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Academic SMS Prototype
            </span>
            <h1 className="mt-6 text-balance text-4xl font-semibold leading-[1.12] tracking-tight text-white xl:text-5xl">
              One safety picture for a safer maintenance operation.
            </h1>
            <p className="mt-5 max-w-lg text-sm leading-relaxed text-slate-400">
              NileSky Maintenance Services demonstrates the four ICAO SMS components through reporting, hazard
              and risk management, verified actions, assurance and safety promotion.
            </p>
            <div className="mt-8 grid grid-cols-2 gap-3">
              {[
                ["Safety Policy", "Governance & accountability"],
                ["Safety Risk Management", "5×5 assessment workflow"],
                ["Safety Assurance", "SPIs, audits & findings"],
                ["Safety Promotion", "Bulletins & training"],
              ].map(([title, subtitle]) => (
                <div key={title} className="rounded-lg border border-white/10 bg-white/[0.04] px-4 py-3">
                  <p className="text-xs font-semibold text-slate-200">{title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">{subtitle}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="relative max-w-lg rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3">
          <p className="text-[11px] leading-relaxed text-amber-100/80">
            Fictional organization. This prototype is not an ECAA-approved organization, a certified SMS, or a
            substitute for applicable regulatory requirements. Alignment statements are documented academic
            assessments, not certification claims.
          </p>
        </div>
      </section>

      <section className="flex flex-1 items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Brand />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary-700">Secure sign in</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">Welcome to NileSky SMS</h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Sign in with your organizational account. Access is role-based and enforced by the server.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <Field label="Email address" required>
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="pl-9"
                  autoComplete="username"
                  required
                  data-testid="login-email"
                />
              </div>
            </Field>
            <Field label="Password" required>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="pl-9 pr-10"
                  autoComplete="current-password"
                  required
                  data-testid="login-password"
                />
                <button
                  type="button"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </Field>
            {error ? <InlineAlert tone="danger">{error}</InlineAlert> : null}
            <Button type="submit" className="w-full" size="lg" disabled={submitting} data-testid="login-submit">
              {submitting ? <Spinner /> : <KeyRound className="h-4 w-4" />}
              {submitting ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          <div className="mt-7 rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-slate-800">Demonstration accounts</p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Select a role to fill its fictional demo account email. Use the private password configured for your local demo data.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {demoAccounts.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => {
                    setEmail(account.email);
                    setError("");
                  }}
                  className="rounded-md border border-slate-200 px-2.5 py-2 text-left text-[11px] font-medium text-slate-600 transition-colors hover:border-primary-200 hover:bg-primary-50 hover:text-primary-800"
                >
                  {account.label}
                  <span className="mt-0.5 block truncate text-[9px] font-normal text-slate-400">{account.email}</span>
                </button>
              ))}
            </div>
          </div>
          <p className="mt-5 text-center text-[10px] leading-relaxed text-slate-400">
            Academic prototype · Fictional organization · Not for operational use
          </p>
        </div>
      </section>
    </div>
  );
}
