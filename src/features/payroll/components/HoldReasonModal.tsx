import { useState, type FormEvent } from 'react';
import { Modal } from '../../../shared/ui/Modal';

const MIN = 3;
const MAX = 500;

/** Asks why before a slip goes on hold. Nothing is held until a reason is given. */
export function HoldReasonModal({
  employeeName,
  monthLabel,
  onConfirm,
  onClose,
}: {
  employeeName: string;
  monthLabel: string;
  /** Holds the slip; throws with a message when the server refuses. */
  onConfirm: (reason: string) => Promise<void>;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trimmed = reason.trim();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (trimmed.length < MIN) {
      setError('Enter a reason for the hold.');
      return;
    }
    try {
      setBusy(true);
      setError(null);
      await onConfirm(trimmed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not hold the slip');
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`Hold salary — ${employeeName}`}
      onClose={onClose}
      onSubmit={submit}
      busy={busy}
      error={error}
      maxWidth={480}
      confirm={
        <button className="btn primary" type="submit" disabled={busy || trimmed.length < MIN}>
          {busy ? 'Holding…' : 'Hold salary'}
        </button>
      }
    >
      <p className="hint" style={{ marginTop: 0 }}>
        {employeeName}&rsquo;s {monthLabel} salary will be left out of payment until someone releases it.
      </p>
      <div className="f" style={{ marginTop: 12 }}>
        <label htmlFor="holdReason">
          Reason <span style={{ color: 'var(--red)' }}>*</span>
        </label>
        <textarea
          id="holdReason"
          rows={3}
          maxLength={MAX}
          autoFocus
          placeholder="For example: exit formalities pending, bank proof awaited"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          disabled={busy}
        />
        <p className="hint mt8">
          Shown on the payroll row while the salary is on hold. {reason.length}/{MAX}
        </p>
      </div>
    </Modal>
  );
}
