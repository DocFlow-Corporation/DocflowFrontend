import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { tokenStore } from '../auth/tokenStore';
import { AuthLayout } from '../components/AuthLayout';

export function LoginPage() {
  const { status, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [tenantId, setTenantId] = useState(tokenStore.tenantId ?? '');
  const [email, setEmail] = useState(tokenStore.email ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [termsRequired, setTermsRequired] = useState<{
    id: string;
    version?: string;
  } | null>(null);

  if (status === 'authenticated') {
    return <Navigate to="/" replace />;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setTermsRequired(null);
    setSubmitting(true);

    try {
      await login({ tenantId: tenantId.trim(), email: email.trim(), password });
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from || '/', { replace: true });
    } catch (loginError) {
      if (loginError instanceof ApiError && loginError.code === 'TermsAcceptanceRequired') {
        const termsVersionId = loginError.details?.termsVersionId;

        if (typeof termsVersionId === 'string') {
          setTermsRequired({
            id: termsVersionId,
            version:
              typeof loginError.details?.termsVersion === 'string'
                ? loginError.details.termsVersion
                : undefined,
          });
          setError('Нужно принять условия использования, чтобы продолжить.');
          return;
        }
      }

      setError(
        loginError instanceof ApiError
          ? loginError.message
          : 'Не удалось войти. Проверьте данные и попробуйте снова.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function acceptTerms() {
    if (!termsRequired) return;
    setSubmitting(true);
    setError('');

    try {
      await login({
        tenantId: tenantId.trim(),
        email: email.trim(),
        password,
        termsVersionId: termsRequired.id,
      });
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from || '/', { replace: true });
    } catch (loginError) {
      setError(
        loginError instanceof ApiError
          ? loginError.message
          : 'Не удалось принять условия и войти.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Вход в рабочее пространство"
      description="Введите идентификатор компании, почту и пароль."
      footer={
        <p>
          Нет компании? <Link to="/register">Создать компанию</Link>
          <br />
          Уже работаете в компании?{' '}
          <Link to="/self-register">Зарегистрироваться по почте</Link>
        </p>
      }
    >
      <form className="form-stack" onSubmit={onSubmit}>
        <label className="field">
          <span>Идентификатор компании</span>
          <input
            name="tenantId"
            value={tenantId}
            onChange={(event) => setTenantId(event.target.value)}
            placeholder="00000000-0000-0000-0000-000000000000"
            autoComplete="organization"
            required
          />
          <small>Его выдаёт администратор компании или он сохраняется после регистрации.</small>
        </label>

        <label className="field">
          <span>Рабочая почта</span>
          <input
            name="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@company.ru"
            autoComplete="email"
            required
          />
        </label>

        <label className="field">
          <span>Пароль</span>
          <input
            name="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
          />
        </label>

        {error ? <div className="form-error">{error}</div> : null}

        {termsRequired ? (
          <div className="notice">
            <strong>
              Условия использования
              {termsRequired.version ? ` версии ${termsRequired.version}` : ''}
            </strong>
            <p>
              Нажимая кнопку ниже, вы подтверждаете согласие с условиями
              использования DocFlow.
            </p>
            <button
              className="button button--primary"
              type="button"
              onClick={() => void acceptTerms()}
              disabled={submitting}
            >
              Принять условия и войти
            </button>
          </div>
        ) : null}

        <button className="button button--primary button--wide" disabled={submitting}>
          {submitting ? 'Входим…' : 'Войти'}
        </button>
      </form>
    </AuthLayout>
  );
}
