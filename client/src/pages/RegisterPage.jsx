import { Link, useNavigate } from 'react-router-dom';
import { AuthForm } from '../features/auth/AuthForm.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { registerSchema } from '../validations/auth.schema.js';

const fields = [
  { name: 'name', label: 'Full name', type: 'text', autoComplete: 'name' },
  { name: 'email', label: 'Work email', type: 'email', autoComplete: 'email' },
  {
    name: 'password',
    label: 'Password',
    type: 'password',
    autoComplete: 'new-password',
    hint: 'At least 8 characters, with a letter and a number.',
  },
];

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
      <p className="mb-6 mt-1 text-sm text-muted">New accounts start as sales representatives.</p>
      <AuthForm
        schema={registerSchema}
        fields={fields}
        submitLabel="Create account"
        onSubmit={async (values) => {
          await register(values);
          navigate('/', { replace: true });
        }}
      />
      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
