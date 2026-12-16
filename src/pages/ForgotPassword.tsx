import { useState } from "react";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { BarterLogo } from "@/components/BarterLogo";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

export default function ForgotPassword() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await resetPassword(email);
    setLoading(false);
    if (error) toast.error(error);
    else setSent(true);
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 bg-background">
      <div className="w-full max-w-md rounded-md border border-border bg-card p-7">
        <div className="flex justify-center mb-6">
          <BarterLogo to="/" />
        </div>
        {sent ? (
          <div className="text-center space-y-3">
            <h1 className="text-lg font-semibold">Check your email</h1>
            <p className="text-xs text-muted-foreground">
              If an account exists for <strong>{email}</strong>, we sent a password reset link.
            </p>
            <Link to="/login" className="inline-block text-xs font-medium text-primary hover:underline">
              Back to sign in
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-lg font-semibold tracking-tight text-center">Reset your password</h1>
            <p className="text-xs text-muted-foreground text-center mt-1">
              Enter your email and we&apos;ll send you a reset link.
            </p>
            <form onSubmit={submit} className="mt-5 space-y-4">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@domain.com"
                className="w-full rounded border border-border bg-background px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-primary"
              />
              <button
                disabled={loading}
                type="submit"
                className="w-full rounded bg-primary text-primary-foreground px-4 py-2 text-xs font-medium hover:opacity-90 transition disabled:opacity-60 inline-flex items-center justify-center gap-2"
              >
                {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Send reset link
              </button>
            </form>
            <div className="mt-4 text-center">
              <Link to="/login" className="text-xs text-muted-foreground hover:text-foreground">
                Back to sign in
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
