import { useState } from "react";
import { X, CheckCircle2 } from "lucide-react";
import { readLocalStore, writeLocalStore } from "@/lib/localStore";
import { toast } from "sonner";

interface FeedbackEntry {
  id: string;
  submittedAt: string;
  goal: string;
  didHelp: string;
  confusingParts: string;
  requestedFeatures: string;
  contact: string;
}

export function FeedbackDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [goal, setGoal] = useState("");
  const [didHelp, setDidHelp] = useState("");
  const [confusingParts, setConfusingParts] = useState("");
  const [requestedFeatures, setRequestedFeatures] = useState("");
  const [contact, setContact] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goal.trim() && !confusingParts.trim() && !requestedFeatures.trim()) {
      toast.error("Please share at least one note before submitting.");
      return;
    }
    setSubmitting(true);
    const entry: FeedbackEntry = {
      id: `fb-${Date.now()}`,
      submittedAt: new Date().toISOString(),
      goal: goal.trim(),
      didHelp: didHelp || "Not specified",
      confusingParts: confusingParts.trim(),
      requestedFeatures: requestedFeatures.trim(),
      contact: contact.trim(),
    };
    const prev = readLocalStore<FeedbackEntry[]>("barter_beta_feedback", []);
    writeLocalStore("barter_beta_feedback", [entry, ...prev]);

    try {
      await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          experienceLevel: `Goal: ${entry.goal || "—"}`,
          wouldUseAgain: entry.didHelp,
          researchProblem: entry.goal,
          valuableFeatures: entry.didHelp,
          confusingFeatures: entry.confusingParts,
          missingFeatures: entry.requestedFeatures,
          contact: entry.contact,
        }),
      });
      toast.success("Thank you — feedback recorded.");
    } catch {
      toast.success("Feedback saved locally.");
    } finally {
      setSubmitting(false);
      setSubmitted(true);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-md border border-border bg-card p-6 shadow-lg space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div>
            <h2 className="font-editorial text-lg font-semibold">Public Beta Feedback</h2>
            <p className="text-xs text-muted-foreground">Help shape Barter with honest notes.</p>
          </div>
          <button onClick={onClose} className="rounded p-1 hover:bg-accent" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitted ? (
          <div className="rounded border border-primary/30 bg-secondary/50 p-4 flex items-start gap-3 text-xs">
            <CheckCircle2 className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-semibold text-foreground">Thank you for your feedback</div>
              <p className="text-muted-foreground">Your response has been recorded.</p>
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setGoal("");
                  setDidHelp("");
                  setConfusingParts("");
                  setRequestedFeatures("");
                }}
                className="text-primary font-medium hover:underline pt-1"
              >
                Submit another response
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3 text-xs">
            <div>
              <label className="font-medium text-muted-foreground block mb-1">What were you trying to achieve?</label>
              <input
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="e.g., Check my portfolio's sector exposure"
                className="w-full rounded border border-border bg-background px-3 py-2 outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="font-medium text-muted-foreground block mb-1">Did Barter help?</label>
              <select
                value={didHelp}
                onChange={(e) => setDidHelp(e.target.value)}
                className="w-full rounded border border-border bg-background px-3 py-2 outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="">Select an option…</option>
                <option value="Yes">Yes</option>
                <option value="Partially">Partially</option>
                <option value="No">No</option>
              </select>
            </div>
            <div>
              <label className="font-medium text-muted-foreground block mb-1">What was difficult to understand?</label>
              <input
                value={confusingParts}
                onChange={(e) => setConfusingParts(e.target.value)}
                placeholder="Optional"
                className="w-full rounded border border-border bg-background px-3 py-2 outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="font-medium text-muted-foreground block mb-1">What functionality would make you use it regularly?</label>
              <input
                value={requestedFeatures}
                onChange={(e) => setRequestedFeatures(e.target.value)}
                placeholder="Optional"
                className="w-full rounded border border-border bg-background px-3 py-2 outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="font-medium text-muted-foreground block mb-1">Contact (optional)</label>
              <input
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="Email or phone for follow-up"
                className="w-full rounded border border-border bg-background px-3 py-2 outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded border border-border px-3 py-2 font-medium hover:bg-accent"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded bg-primary px-4 py-2 font-medium text-primary-foreground hover:opacity-90 disabled:opacity-60"
              >
                {submitting ? "Sending..." : "Submit Feedback"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
