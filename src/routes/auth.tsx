import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Logo } from "@/components/app/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Loader2,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Sparkles,
  Shield,
  ArrowRight,
  CheckCircle2,
  BookOpen,
  Brain,
  GraduationCap,
  KeyRound,
} from "lucide-react";

export const Route = createFileRoute("/auth")({
  validateSearch: (query: Record<string, unknown>): { mode?: "signup" } =>
    query.mode === "signup" ? { mode: "signup" } : {},
  head: () => ({ meta: [{ title: "Account — StudyMap AI" }] }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<string>(
    Route.useSearch().mode ?? "signin",
  );
  const [view, setView] = useState<"auth" | "forgot">("auth");
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) navigate({ to: "/dashboard" });
    });
  }, [navigate]);

  const signIn = async () => {
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setLoading(false);
    if (error) return toast.error(error.message);
    navigate({ to: "/dashboard" });
  };

  const signUp = async () => {
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin + "/dashboard" },
    });
    setLoading(false);
    if (error) return toast.error(error.message);
    if (!data.session) {
      setActiveTab("signin");
      return toast.success(
        "Check your email to confirm your account, then sign in here to continue.",
      );
    }
    toast.success("Account created! You're signed in.");
    navigate({ to: "/dashboard" });
  };

  const google = async () => {
    setLoading(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin + "/dashboard",
    });
    if (result.error) {
      setLoading(false);
      return toast.error(result.error.message);
    }
    if (result.redirected) return;
    navigate({ to: "/dashboard" });
  };

  const sendResetLink = async () => {
    if (!email) return toast.error("Please enter your email address");
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + "/auth",
    });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Reset link sent! Check your inbox.");
    setView("auth");
  };

  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center">
      {/* Background gradient: deep navy to purple */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(135deg, #080B12 0%, #0c1220 35%, #130d1f 70%, #0f1724 100%)",
        }}
      />

      {/* Ambient glow orbs */}
      <div
        className="absolute top-[-10%] left-[-10%] w-[50vw] h-[50vw] rounded-full opacity-20 blur-[120px] pointer-events-none"
        style={{
          background: "radial-gradient(circle, #00C9A7, transparent 70%)",
        }}
      />
      <div
        className="absolute bottom-[-10%] right-[-10%] w-[50vw] h-[50vw] rounded-full opacity-15 blur-[120px] pointer-events-none"
        style={{
          background: "radial-gradient(circle, #7c3aed, transparent 70%)",
        }}
      />

      {/* Subtle dot grid */}
      <div className="absolute inset-0 dot-grid opacity-30 pointer-events-none" />

      {/* Constellation lines */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none opacity-20"
        xmlns="http://www.w3.org/2000/svg"
      >
        <line
          x1="15%"
          y1="20%"
          x2="35%"
          y2="15%"
          stroke="rgba(0,201,167,0.25)"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <line
          x1="35%"
          y1="15%"
          x2="55%"
          y2="25%"
          stroke="rgba(0,201,167,0.15)"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <line
          x1="55%"
          y1="25%"
          x2="75%"
          y2="18%"
          stroke="rgba(124,58,237,0.2)"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <line
          x1="10%"
          y1="70%"
          x2="30%"
          y2="60%"
          stroke="rgba(124,58,237,0.15)"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <line
          x1="30%"
          y1="60%"
          x2="50%"
          y2="75%"
          stroke="rgba(0,201,167,0.2)"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <line
          x1="80%"
          y1="80%"
          x2="60%"
          y2="65%"
          stroke="rgba(0,153,255,0.15)"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <circle cx="15%" cy="20%" r="3" fill="rgba(0,201,167,0.5)" />
        <circle cx="35%" cy="15%" r="2.5" fill="rgba(0,201,167,0.4)" />
        <circle cx="55%" cy="25%" r="3" fill="rgba(0,201,167,0.35)" />
        <circle cx="75%" cy="18%" r="2" fill="rgba(124,58,237,0.4)" />
        <circle cx="10%" cy="70%" r="2.5" fill="rgba(124,58,237,0.35)" />
        <circle cx="30%" cy="60%" r="3" fill="rgba(0,201,167,0.4)" />
        <circle cx="50%" cy="75%" r="2" fill="rgba(0,201,167,0.3)" />
        <circle cx="80%" cy="80%" r="2.5" fill="rgba(0,153,255,0.35)" />
        <circle cx="60%" cy="65%" r="2" fill="rgba(0,153,255,0.3)" />
      </svg>

      <div className="relative z-10 flex w-full max-w-[1280px] mx-auto">
        {/* Left panel — Auth form */}
        <div className="w-full lg:w-1/2 flex flex-col items-center justify-center px-6 py-10 lg:py-16">
          <div className="flex justify-center mb-6">
            <Logo size="lg" />
          </div>

          <div className="w-full max-w-[420px]">
            <div className="glass rounded-3xl p-7 sm:p-9 shadow-2xl relative overflow-hidden">
              {/* Subtle top glow inside card */}
              <div
                className="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 h-px opacity-60"
                style={{
                  background:
                    "linear-gradient(90deg, transparent, #00C9A7, transparent)",
                }}
              />

              {/* Headline */}
              <h1 className="text-2xl sm:text-[1.65rem] font-display font-bold text-center tracking-tight leading-tight">
                {view === "forgot"
                  ? "Reset your password"
                  : activeTab === "signin"
                    ? "Welcome back, Student! 👋"
                    : "Greetings, Future Topper! 🎓"}
              </h1>
              <p className="text-sm text-muted-foreground text-center mt-2 leading-relaxed">
                {view === "forgot"
                  ? "Enter your email and we'll send you a reset link"
                  : "ChatGPT grants access to this private site. Sign in separately to StudyMap to load your saved plans and progress."}
              </p>

              {view === "auth" && (
                <>
                  {/* Google button */}
                  <Button
                    onClick={google}
                    disabled={loading}
                    variant="outline"
                    className="w-full mt-6 h-12 text-sm font-medium rounded-xl border-white/10 bg-white/[0.04] hover:bg-white/[0.08] hover:border-white/20 transition-all duration-200"
                  >
                    <svg className="h-5 w-5 mr-2.5" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"
                      />
                    </svg>
                    Continue with Google
                  </Button>

                  {/* Trust badge */}
                  <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground/70">
                    <Shield className="h-3 w-3 text-teal" />
                    <span>Secured with Google OAuth</span>
                  </div>

                  {/* Divider */}
                  <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground/60">
                    <div className="h-px flex-1 bg-border/60" />
                    <span className="whitespace-nowrap">or use your email</span>
                    <div className="h-px flex-1 bg-border/60" />
                  </div>

                  {/* Tabs */}
                  <Tabs value={activeTab} onValueChange={setActiveTab}>
                    <TabsList className="grid grid-cols-2 w-full h-11 bg-surface/60 rounded-xl p-1">
                      <TabsTrigger
                        value="signin"
                        className="rounded-lg text-sm font-medium data-[state=active]:bg-gradient-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-glow transition-all"
                      >
                        Sign in
                      </TabsTrigger>
                      <TabsTrigger
                        value="signup"
                        className="rounded-lg text-sm font-medium data-[state=active]:bg-gradient-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-glow transition-all"
                      >
                        Sign up
                      </TabsTrigger>
                    </TabsList>

                    <TabsContent value="signin" className="mt-5 space-y-4">
                      <Field
                        id="email"
                        label="Email address"
                        type="email"
                        icon={<Mail className="h-4 w-4" />}
                        value={email}
                        onChange={setEmail}
                        placeholder="you@college.edu"
                      />
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label
                            htmlFor="password"
                            className="text-sm font-medium"
                          >
                            Password
                          </Label>
                        </div>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/50" />
                          <Input
                            id="password"
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Enter your password"
                            className="h-12 pl-10 pr-10 bg-surface/40 border-border/60 rounded-xl text-sm transition-all focus-visible:border-teal/50 focus-visible:ring-2 focus-visible:ring-teal/20"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((s) => !s)}
                            aria-label={showPassword ? "Hide password" : "Show password"}
                            aria-pressed={showPassword}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground/50 hover:text-foreground/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                          >
                            {showPassword ? (
                              <EyeOff className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => setView("forgot")}
                          className="text-xs text-teal hover:text-teal/80 hover:underline transition-colors"
                        >
                          Forgot Password?
                        </button>
                      </div>

                      <Button
                        onClick={signIn}
                        disabled={loading || !email || !password}
                        className="w-full h-12 text-sm font-semibold rounded-xl text-primary-foreground shadow-glow hover:shadow-[0_0_0_1px_rgba(0,201,167,0.4),0_12px_40px_-8px_rgba(0,201,167,0.5)] hover:translate-y-[-1px] active:translate-y-0 transition-all duration-200"
                        style={{
                          background:
                            "linear-gradient(135deg, #0099FF, #00C9A7)",
                        }}
                      >
                        {loading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <>
                            Sign in
                            <ArrowRight className="h-4 w-4 ml-1" />
                          </>
                        )}
                      </Button>
                    </TabsContent>

                    <TabsContent value="signup" className="mt-5 space-y-4">
                      <Field
                        id="email2"
                        label="Email address"
                        type="email"
                        icon={<Mail className="h-4 w-4" />}
                        value={email}
                        onChange={setEmail}
                        placeholder="you@college.edu"
                      />
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="password2"
                          className="text-sm font-medium"
                        >
                          Password
                        </Label>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/50" />
                          <Input
                            id="password2"
                            type={showPassword ? "text" : "password"}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Min. 6 characters"
                            className="h-12 pl-10 pr-10 bg-surface/40 border-border/60 rounded-xl text-sm transition-all focus-visible:border-teal/50 focus-visible:ring-2 focus-visible:ring-teal/20"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((s) => !s)}
                            aria-label={showPassword ? "Hide password" : "Show password"}
                            aria-pressed={showPassword}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground/50 hover:text-foreground/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                          >
                            {showPassword ? (
                              <EyeOff className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                      </div>

                      <Button
                        onClick={signUp}
                        disabled={loading || !email || password.length < 6}
                        className="w-full h-12 text-sm font-semibold rounded-xl text-primary-foreground shadow-glow hover:shadow-[0_0_0_1px_rgba(0,201,167,0.4),0_12px_40px_-8px_rgba(0,201,167,0.5)] hover:translate-y-[-1px] active:translate-y-0 transition-all duration-200"
                        style={{
                          background:
                            "linear-gradient(135deg, #0099FF, #00C9A7)",
                        }}
                      >
                        {loading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <>
                            Create account
                            <ArrowRight className="h-4 w-4 ml-1" />
                          </>
                        )}
                      </Button>
                    </TabsContent>
                  </Tabs>

                  {/* Bottom link */}
                  <p className="text-center text-xs text-muted-foreground mt-5">
                    {activeTab === "signin" ? (
                      <>
                        Don't have an account?{" "}
                        <button
                          type="button"
                          onClick={() => setActiveTab("signup")}
                          className="text-teal font-medium hover:underline transition-colors"
                        >
                          Sign up
                        </button>
                      </>
                    ) : (
                      <>
                        Already have an account?{" "}
                        <button
                          type="button"
                          onClick={() => setActiveTab("signin")}
                          className="text-teal font-medium hover:underline transition-colors"
                        >
                          Sign in
                        </button>
                      </>
                    )}
                  </p>
                </>
              )}

              {view === "forgot" && (
                <div className="mt-6 space-y-4">
                  <Field
                    id="reset-email"
                    label="Email address"
                    type="email"
                    icon={<Mail className="h-4 w-4" />}
                    value={email}
                    onChange={setEmail}
                    placeholder="you@college.edu"
                  />
                  <Button
                    onClick={sendResetLink}
                    disabled={loading || !email}
                    className="w-full h-12 text-sm font-semibold rounded-xl text-primary-foreground shadow-glow hover:shadow-[0_0_0_1px_rgba(0,201,167,0.4),0_12px_40px_-8px_rgba(0,201,167,0.5)] hover:translate-y-[-1px] active:translate-y-0 transition-all duration-200"
                    style={{
                      background: "linear-gradient(135deg, #0099FF, #00C9A7)",
                    }}
                  >
                    {loading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        Send reset link
                        <KeyRound className="h-4 w-4 ml-1.5" />
                      </>
                    )}
                  </Button>
                  <button
                    type="button"
                    onClick={() => setView("auth")}
                    className="w-full text-center text-xs text-muted-foreground hover:text-teal transition-colors"
                  >
                    ← Back to sign in
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right panel — Desktop illustration */}
        <div className="hidden lg:flex lg:w-1/2 relative items-center justify-center p-8">
          <div className="relative w-full max-w-lg aspect-square">
            {/* Glow behind image */}
            <div
              className="absolute inset-0 rounded-3xl blur-2xl opacity-30 scale-90"
              style={{
                background:
                  "radial-gradient(circle, #00C9A7, #7c3aed, transparent 70%)",
              }}
            />

            {/* Illustration image */}
            <div className="relative w-full h-full rounded-3xl overflow-hidden border border-white/5 shadow-2xl">
              <img
                src="/student-illustration.png"
                alt="Student studying with AI roadmap"
                className="w-full h-full object-cover"
                width={1024}
                height={1024}
              />
              {/* Bottom fade overlay */}
              <div
                className="absolute inset-x-0 bottom-0 h-1/3"
                style={{
                  background: "linear-gradient(to top, #0f1724, transparent)",
                }}
              />
              {/* Left fade overlay to blend with card side */}
              <div
                className="absolute inset-y-0 left-0 w-1/4"
                style={{
                  background:
                    "linear-gradient(to right, rgba(8,11,18,0.6), transparent)",
                }}
              />
            </div>

            {/* Floating badge: AI Tutor */}
            <div className="absolute top-6 right-6 flex items-center gap-2 glass rounded-full px-4 py-2 animate-float">
              <Sparkles className="h-4 w-4 text-teal" />
              <span className="text-xs font-semibold">Atlas AI Tutor</span>
            </div>

            {/* Floating badge: Roadmap */}
            <div
              className="absolute bottom-10 left-[-20px] flex items-center gap-2 glass rounded-full px-4 py-2 animate-float"
              style={{ animationDelay: "1.5s" }}
            >
              <Brain className="h-4 w-4 text-coral" />
              <span className="text-xs font-semibold">Smart Roadmaps</span>
            </div>

            {/* Floating badge: Study */}
            <div
              className="absolute top-1/2 right-[-16px] flex items-center gap-2 glass rounded-full px-4 py-2 animate-float"
              style={{ animationDelay: "3s" }}
            >
              <BookOpen className="h-4 w-4 text-teal" />
              <span className="text-xs font-semibold">Curated Resources</span>
            </div>

            {/* Small decorative nodes */}
            <div className="absolute top-[20%] left-[10%] h-2 w-2 rounded-full bg-teal/60 animate-pulse" />
            <div
              className="absolute bottom-[25%] right-[12%] h-1.5 w-1.5 rounded-full bg-coral/60 animate-pulse"
              style={{ animationDelay: "0.5s" }}
            />
            <div
              className="absolute top-[60%] left-[5%] h-2 w-2 rounded-full bg-blue-400/50 animate-pulse"
              style={{ animationDelay: "1s" }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({
  id,
  label,
  type,
  icon,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  label: string;
  type: string;
  icon: React.ReactNode;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-sm font-medium">
        {label}
      </Label>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground/50">
          {icon}
        </span>
        <Input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="h-12 pl-10 bg-surface/40 border-border/60 rounded-xl text-sm transition-all focus-visible:border-teal/50 focus-visible:ring-2 focus-visible:ring-teal/20"
        />
      </div>
    </div>
  );
}
