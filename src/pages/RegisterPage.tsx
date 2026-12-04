import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { AuthLayout } from '../components/AuthLayout';

export function RegisterPage() {
  const { status, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    companyName: '',
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    middleName: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [termsRequired, setTermsRequired] = useState<{
    id: string;
    version?: string;
  } | null>(null);

  if (status === 'authenticated') {
    return <Navigate to="/" replace />;
  }

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setTermsRequired(null);
    setSubmitting(true);

    try {
      await register({
        ...form,
        middleName: form.middleName || null,
      });
      navigate('/', { replace: true });
    } catch (registerError) {
      if (
        registerError instanceof ApiError &&
        registerError.code === 'TermsAcceptanceRequired'
      ) {
        const termsVersionId = registerError.details?.termsVersionId;

        if (typeof termsVersionId === 'string') {
          setTermsRequired({
            id: termsVersionId,
            version:
              typeof registerError.details?.termsVersion === 'string'
                ? registerError.details.termsVersion
                : undefined,
          });
          setError('Нужно принять условия использования, чтобы продолжить.');
          return;
        }
      }

      setError(
        registerError instanceof ApiError
          ? registerError.message
          : 'Не удалось создать компанию. Проверьте данные.',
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
      await register({
        ...form,
        middleName: form.middleName || null,
        termsVersionId: termsRequired.id,
      });
      navigate('/', { replace: true });
    } catch (registerError) {
      setError(
        registerError instanceof ApiError
          ? registerError.message
          : 'Не удалось принять условия и создать компанию.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Создать компанию"
      description="Зарегистрируйте рабочее пространство и первого администратора."
      footer={
        <p>
          Уже есть аккаунт? <Link to="/login">Войти</Link>
        </p>
      }
    >
      <form className="form-stack" onSubmit={onSubmit}>
        <label className="field">
          <span>Название компании</span>
          <input
            value={form.companyName}
            onChange={(event) => update('companyName', event.target.value)}
            placeholder="ООО «Пример»"
            autoComplete="organization"
            required
          />
        </label>

        <div className="form-grid form-grid--two">
          <label className="field">
            <span>Имя</span>
            <input
              value={form.firstName}
              onChange={(event) => update('firstName', event.target.value)}
              autoComplete="given-name"
              required
            />
          </label>
          <label className="field">
            <span>Фамилия</span>
            <input
              value={form.lastName}
              onChange={(event) => update('lastName', event.target.value)}
              autoComplete="family-name"
              required
            />
          </label>
        </div>

        <label className="field">
          <span>Отчество</span>
          <input
            value={form.middleName}
            onChange={(event) => update('middleName', event.target.value)}
            autoComplete="additional-name"
          />
        </label>

        <label className="field">
          <span>Рабочая почта</span>
          <input
            type="email"
            value={form.email}
            onChange={(event) => update('email', event.target.value)}
            placeholder="admin@company.ru"
            autoComplete="email"
            required
          />
        </label>

        <label className="field">
          <span>Пароль</span>
          <input
            type="password"
            value={form.password}
            onChange={(event) => update('password', event.target.value)}
            autoComplete="new-password"
            minLength={8}
            required
          />
          <small>Не менее 8 символов, с буквами и цифрами.</small>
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
              Принять условия и создать компанию
            </button>
          </div>
        ) : null}

        <button className="button button--primary button--wide" disabled={submitting}>
          {submitting ? 'Создаём…' : 'Создать компанию'}
        </button>
      </form>
    </AuthLayout>
  );
}
