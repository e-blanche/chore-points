import { useEffect, useState, type ReactNode } from 'react';
import { hashPin } from '../domain/week';

/** Current time, refreshed every 30 s so "Send to parent" unlocks on its own. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

export function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function PinPrompt({
  pinHash,
  onOk,
  onCancel,
}: {
  pinHash: string;
  onOk: () => void;
  onCancel: () => void;
}) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const check = async () => {
    if ((await hashPin(pin)) === pinHash) onOk();
    else {
      setError(true);
      setPin('');
    }
  };
  return (
    <Modal title="Parent PIN" onClose={onCancel}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void check();
        }}
      >
        <input
          className="pin-input"
          type="password"
          inputMode="numeric"
          autoFocus
          value={pin}
          onChange={(e) => {
            setPin(e.target.value.replace(/\D/g, ''));
            setError(false);
          }}
          placeholder="••••"
          aria-label="PIN"
        />
        {error && <p className="error">Wrong PIN</p>}
        <button className="btn primary block" type="submit" disabled={pin.length < 4}>
          Unlock
        </button>
      </form>
    </Modal>
  );
}

export function StatusBadge({ status }: { status: 'open' | 'submitted' | 'approved' }) {
  const label = { open: 'In progress', submitted: 'Waiting for parent', approved: 'Approved' }[status];
  return <span className={`badge ${status}`}>{label}</span>;
}

/** Says how many of the points come from extra jobs. Empty when there are none. */
export function extraNote(points: number): string {
  return points > 0 ? `incl. ${points} ${points === 1 ? 'pt' : 'pts'} for extra jobs` : '';
}

export function ProgressBar({ value, max, color }: { value: number; max: number; color?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="progress" aria-label={`${value} of ${max}`}>
      <div className="progress-fill" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}
