import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { BarterLogo } from "@/components/BarterLogo";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

export default function ResetPassword() {
  const { updatePassword } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      toast.error("Passwords don't match");
      return;
    }
    if (password.length < 8) {
      toast.error("Use at least 8 characters");
      return;
    }
    setLoading(true);
    const { error } = await updatePassword(password);
    setLoading(false);
    if (error) toast.error(error);
    else {
      toast.success("Password updated");
      navigate("/login");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-8 bg-background">
      <div className="w-full max-w-md rounded-md border border-border bg-card p-7">
        <div className="flex justify-center mb-6">
          <BarterLogo to="/" />
        </div>
        <h1 className="text-lg font-semibold tracking-tight text-center">Set a new password</h1>
        <form onSubmit={submit} className="mt-5 space-y-4">
          <input
            type="password"
            placeholder="New password (min 8 characters)"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded border border-border bg-background px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-primary"
          />
          <input
            type="password"
            placeholder="Confirm password"
            required
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="w-full rounded border border-border bg-background px-3 py-2 text-xs outline-none focus:ring-1 focus:ring-primary"
          />
          <ul className="text-[11px] text-muted-foreground space-y-1">
            <li>• At least 8 characters</li>
            <li>• Mix of uppercase letters and numbers recommended</li>
          </ul>
          <button
            disabled={loading}
            type="submit"
            className="w-full rounded bg-primary text-primary-foreground px-4 py-2 text-xs font-medium hover:opacity-90 transition disabled:opacity-60 inline-flex items-center justify-center gap-2"
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Update password
          </button>
        </form>
        <div className="mt-4 text-center">
          <Link to="/login" className="text-xs text-muted-foreground hover:text-foreground">
            Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}
