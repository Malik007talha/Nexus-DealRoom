
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '../components/ui/Button.jsx';
import { Input } from '../components/ui/Input.jsx';
import { authService } from '../services/auth.service.js';

export function ResetPasswordPage() {
  const { token } = useParams();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (!/[A-Za-z]/.test(password) || !/\d/.test(password) || password.length < 8 || password.length > 72) {
      setError('Use 8–72 characters, including at least one letter and one number.');
      return;
    }

    setLoading(true);

    try {
      await authService.resetPassword({ token, password });
      setSuccess(true);
    } catch (err) {
      setError(err.message || 'This reset link is invalid or has expired.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Create a new password</h1>
      <p className="mb-6 mt-1 text-sm text-muted">
        Choose a strong password for your Nexus Dealroom account.
      </p>

      {success ? (
        <div className="space-y-4">
          <p role="status" className="rounded-lg border border-border bg-surface px-3 py-3 text-sm">
            Your password has been reset successfully. You can now sign in.
          </p>
          <Link to="/login" className="block">
            <Button className="w-full">Back to sign in</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-danger">
              {error}
            </p>
          )}

          <Input
            label="New password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          <Input
            label="Confirm new password"
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
          />

          <Button type="submit" loading={loading} className="w-full">
            Reset password
          </Button>
        </form>
      )}
    </div>
  );
}
