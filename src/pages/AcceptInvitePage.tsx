import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { identityApi } from '../api/identity';
import type { InvitationPreview } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { AuthLayout } from '../components/AuthLayout';
import { Spinner } from '../components/Spinner';
import { formatDateTime } from '../utils/format';

function readToken(search: string, hash: string) {
  const queryToken = new URLSearchParams(search).get('token');
  const hashToken = new URLSearchParams(
    hash.startsWith('#') ? hash.slice(1) : hash,
  ).get('token');

  return queryToken || hashToken || '';
}

export function AcceptInvitePage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { acceptInvite } = useAuth();
  const token = readToken(location.search, location.hash);
  const [preview, setPreview] = useState<InvitationPreview | null>(null);
  const [loading, setLoading] = useState(Boolean(token));
  const [loadError, setLoadError] = useState('');
  const [password, setPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      setLoadError('В ссылке нет токена приглашения.');
      return;
    }

    let cancelled = false;
    setLoading(true);

    identityApi
      .getInvitation(token)
      .then((result) => {
        if (!cancelled) setPreview(result);
      })
      .catch((requestError) => {
        if (!cancelled) {
          setLoadError(
            requestError instanceof ApiError
              ? requestError.message
              : 'Приглашение не найдено или ссылка устарела.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      await acceptInvite({
        token,
        password,
        termsVersionId: preview?.termsVersionId ?? null,
      });
      navigate('/', { replace: true });
    } catch (acceptError) {
      setError(
        acceptError instanceof ApiError
          ? acceptError.message
          : 'Не удалось активировать приглашение.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!token) {
    return (
      <AuthLayout
        title="Ссылка неполная"
        description="Похоже, из адреса пропал токен приглашения."
        footer={<Link to="/login">Вернуться ко входу</Link>}
      >
        <div className="notice">Попросите администратора отправить приглашение ещё раз.</div>
      </AuthLayout>
    );
  }

  if (loading) {
    return (
      <AuthLayout
        title="Проверяем приглашение"
        description="Это займёт пару секунд."
        footer={<Link to="/login">Вернуться ко входу</Link>}
      >
        <Spinner label="Читаем приглашение" />
      </AuthLayout>
    );
  }

  if (loadError || !preview) {
    return (
      <AuthLayout
        title="Приглашение недоступно"
        description="Ссылка могла истечь или уже быть использованной."
        footer={<Link to="/login">Вернуться ко входу</Link>}
      >
        <div className="form-error">{loadError || 'Приглашение не найдено.'}</div>
      </AuthLayout>
    );
  }

  const unavailable = preview.status !== 'Pending';

  return (
    <AuthLayout
      title={`Вас пригласили в ${preview.tenantName}`}
      description={`Приглашение для ${preview.maskedEmail}.`}
      footer={<Link to="/login">Вернуться ко входу</Link>}
    >
      <dl className="auth-details">
        <div>
          <dt>Действует до</dt>
          <dd>{formatDateTime(preview.expiresAt)}</dd>
        </div>
        <div>
          <dt>Статус</dt>
          <dd>
            {preview.status === 'Pending'
              ? 'Активно'
              : preview.status === 'Consumed'
                ? 'Использовано'
                : preview.status === 'Revoked'
                  ? 'Отозвано'
                  : 'Истекло'}
          </dd>
        </div>
      </dl>

      {unavailable ? (
        <div className="form-error">
          Приглашение уже использовано, отозвано или истекло. Попросите
          администратора отправить новое.
        </div>
      ) : (
        <form className="form-stack" onSubmit={onSubmit}>
          <label className="field">
            <span>Придумайте пароль</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
            <small>Не менее 8 символов, с буквами и цифрами.</small>
          </label>

          {preview.requireTerms ? (
            <label className="check-row">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(event) => setTermsAccepted(event.target.checked)}
                required
              />
              <span>
                Принимаю условия использования
                {preview.termsVersion ? ` версии ${preview.termsVersion}` : ''}.
              </span>
            </label>
          ) : null}

          {error ? <div className="form-error">{error}</div> : null}

          <button
            className="button button--primary button--wide"
            disabled={submitting || (preview.requireTerms && !termsAccepted)}
          >
            {submitting ? 'Активируем…' : 'Активировать аккаунт'}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
