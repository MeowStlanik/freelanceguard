import { useMemo, useState } from "react";
import type { FormEvent } from "react";
import type { CreateDealInput, HexAddress, PendingAction } from "../types";

interface CreateDealModalProps {
  open: boolean;
  account: HexAddress | null;
  pending: PendingAction;
  onClose: () => void;
  onConnect: () => void;
  onSubmit: (input: CreateDealInput) => Promise<void>;
}

const INITIAL_SPEC = [
  "Build and publicly deploy the agreed deliverable at the submitted HTTPS URL.",
  "The implementation must match the approved visual and functional scope.",
  "The repository or page must contain enough public evidence to verify the work.",
].join("\n");

export function CreateDealModal({
  open,
  account,
  pending,
  onClose,
  onConnect,
  onSubmit,
}: CreateDealModalProps) {
  const [freelancer, setFreelancer] = useState("");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("0.1");
  const [deadline, setDeadline] = useState(() => {
    const date = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    return date.toISOString().slice(0, 16);
  });
  const [specText, setSpecText] = useState(INITIAL_SPEC);
  const [error, setError] = useState("");

  const requirementCount = useMemo(
    () => specText.split("\n").map((line) => line.trim()).filter(Boolean).length,
    [specText],
  );

  if (!open) return null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      if (!/^0x[a-fA-F0-9]{40}$/.test(freelancer)) {
        throw new Error("Enter a valid freelancer address.");
      }
      if (requirementCount < 2 || requirementCount > 6) {
        throw new Error("Use 2 to 6 requirements, one requirement per line.");
      }
      const deadlineSeconds = Math.floor(new Date(deadline).getTime() / 1000);
      if (!Number.isFinite(deadlineSeconds) || deadlineSeconds <= Date.now() / 1000) {
        throw new Error("Choose a future deadline.");
      }
      await onSubmit({
        freelancer: freelancer as HexAddress,
        title,
        specText,
        deadline: deadlineSeconds,
        amountGen: amount,
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to create deal.");
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={onClose}>
      <div className="modal-shell" role="dialog" aria-modal="true" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-heading">
          <div>
            <span className="eyebrow compact"><span className="eyebrow-dot" />New escrow</span>
            <h2>Create a protected deal</h2>
            <p>Write one objectively observable requirement per line. The contract numbers them deterministically.</p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close">×</button>
        </div>

        {!account ? (
          <div className="connect-panel">
            <span className="connect-icon">⌁</span>
            <h3>Connect your wallet first</h3>
            <p>The connected account becomes the client and funds the escrow.</p>
            <button className="button button-primary" onClick={onConnect}>Connect wallet</button>
          </div>
        ) : (
          <form className="deal-form" onSubmit={handleSubmit}>
            <div className="form-grid two-columns">
              <label>
                <span>Freelancer address</span>
                <input value={freelancer} onChange={(e) => setFreelancer(e.target.value)} placeholder="0x…" required />
              </label>
              <label>
                <span>Escrow amount</span>
                <div className="input-suffix"><input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" required /><b>GEN</b></div>
              </label>
            </div>
            <label>
              <span>Deal title</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} minLength={5} maxLength={120} placeholder="Landing page implementation" required />
            </label>
            <label>
              <span>Submission deadline</span>
              <input type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} required />
            </label>
            <label>
              <span className="label-row"><span>Requirements</span><small>{requirementCount}/6 criteria</small></span>
              <textarea value={specText} onChange={(e) => setSpecText(e.target.value)} rows={8} maxLength={6000} required />
              <small className="field-help">Each non-empty line becomes C1, C2, C3…; up to six criteria keeps validator consensus reliable.</small>
            </label>
            <div className="settlement-preview">
              <strong>Deterministic payout bands</strong>
              <div><span>90+ and all pass</span><b>100%</b></div>
              <div><span>75–89</span><b>75%</b></div>
              <div><span>50–74</span><b>50%</b></div>
              <div><span>25–49</span><b>25%</b></div>
              <div><span>Below 25</span><b>Refund</b></div>
              <div><span>Evidence truncated or unbound</span><b>Capped</b></div>
            </div>
            <p className="field-help">
              After creation the contract issues a per-deal authorship token. The
              freelancer must publish it inside the delivered artifact, otherwise every
              review returns <b>Needs review</b> and no funds move.
            </p>
            {error && <div className="form-error">{error}</div>}
            <div className="modal-actions">
              <button type="button" className="button button-secondary" onClick={onClose}>Cancel</button>
              <button type="submit" className="button button-primary" disabled={pending === "create"}>
                {pending === "create" ? "Creating deal…" : "Lock funds and create"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
