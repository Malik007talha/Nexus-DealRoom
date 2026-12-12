
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthForm } from '../features/auth/AuthForm.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { loginSchema } from '../validations/auth.schema.js';

const fields = [
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
      <p className="mb-6 mt-1 text-sm text-muted">Pick up your deals where you left them.</p>

      <AuthForm
        schema={loginSchema}
        fields={fields}
        submitLabel="Sign in"
        onSubmit={async (values) => {
          await login(values);
          navigate(state?.from || '/', { replace: true });
        }}
        afterFields={
          <div className="text-right">
            <Link
              to="/forgot-password"
              className="text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              Forgot password?
            </Link>
          </div>
        }
      />

      <p className="mt-6 text-center text-sm text-muted">
        New here?{' '}
        <Link to="/register" className="font-medium text-primary underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </>
  );
}
