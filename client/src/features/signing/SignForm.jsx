import { Eraser } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Input.jsx';
import { signingService } from '../../services/signing.service.js';
import { SignaturePad } from './SignaturePad.jsx';

/** The button stays disabled until a name, consent and a real drawn signature all exist. */
export function SignForm({ token, onSigned }) {
  const pad = useRef(null);
  const [name, setName] = useState('');
  const [consent, setConsent] = useState(false);
  const [hasInk, setHasInk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const nameOk = name.trim().length >= 2;
  const ready = nameOk && consent && hasInk;
  const missing = !hasInk
    ? 'Draw your signature in the box.'
    : !nameOk
      ? 'Enter your full name.'
      : !consent
        ? 'Tick the box to agree.'
        : '';

  const submit = async (e) => {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError('');
    try {
      await signingService.sign(token, {
        signerName: name.trim(),
        consent: true,
        signature: pad.current.toDataUrl(),
      });
      onSigned();
    } catch (err) {
      // Already signed, or the link stopped working: reload the page so it shows the real state.
      if (err.status === 409 || err.status === 410) onSigned();
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div>
        <p className="mb-1.5 text-sm font-medium">Your signature</p>
        <SignaturePad ref={pad} onInkChange={setHasInk} />
        <Button variant="ghost" onClick={() => pad.current.clear()} disabled={!hasInk} className="mt-1">
          <Eraser className="h-4 w-4" aria-hidden="true" />
          Clear and redraw
        </Button>
      </div>

      <Input
        label="Your full name"
        autoComplete="name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={120}
      />

      <label className="flex min-h-11 items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--primary)]"
        />
        <span>
          I agree to sign this proposal electronically, and I understand that my drawn signature has the same effect
          as a handwritten one.
        </span>
      </label>

      {error && (
        <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-danger">{error}</p>
      )}

      <Button type="submit" loading={busy} disabled={!ready} className="w-full sm:w-auto">
        Sign proposal
      </Button>
      {missing && <p className="text-sm text-muted" aria-live="polite">{missing}</p>}
    </form>
  );
}