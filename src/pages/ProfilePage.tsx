import { useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import { identityApi } from '../api/identity';
import type {
  ContactVerificationRequestResult,
  UserContact,
} from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { ErrorState } from '../components/ErrorState';
import { PageHeader } from '../components/PageHeader';
import { Spinner } from '../components/Spinner';
import { StatusBadge } from '../components/StatusBadge';
import { useToast } from '../components/Toast';
import { useApiData } from '../hooks/useApiData';
import { formatDateTime } from '../utils/format';

function channelLabel(channel: UserContact['channel']) {
  switch (channel) {
    case 'Email':
      return 'Почта';
    case 'Phone':
      return 'Телефон';
    case 'Telegram':
      return 'Telegram';
    case 'Sms':
      return 'SMS';
    default:
      return channel;
  }
}

export function ProfilePage() {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const [email, setEmail] = useState(user?.email ?? '');
  const [code, setCode] = useState('');
  const [pendingContactId, setPendingContactId] = useState('');
  const [verification, setVerification] =
    useState<ContactVerificationRequestResult | null>(null);
  const [busy, setBusy] = useState(false);

  const { data, loading, error, reload } = useApiData<UserContact[]>(
    () =>
      user?.tenantId ? identityApi.getContacts(user.tenantId) : Promise.resolve([]),
    [user?.tenantId],
  );

  if (loading) return <Spinner label="Читаем контакты" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const contacts = data ?? [];
  const hasVerifiedEmail = contacts.some(
    (contact) => contact.channel === 'Email' && contact.isVerified,
  );

  async function addEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user?.tenantId || !email.trim()) return;

    setBusy(true);

    try {
      await identityApi.addContact({
        tenantId: user.tenantId,
        channel: 'Email',
        value: email.trim(),
        isPrimary: true,
      });
      pushToast('Контакт добавлен. Подтвердите почту кодом.', 'success');
      reload();
    } catch (addError) {
      pushToast(
        addError instanceof ApiError
          ? addError.message
          : 'Не удалось добавить почту.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  }

  async function requestVerification(contact: UserContact) {
    if (!user?.tenantId) return;

    setBusy(true);
    setPendingContactId(contact.id);
    setVerification(null);
    setCode('');

    try {
      const result = await identityApi.requestContactVerification(
        user.tenantId,
        contact.id,
      );
      setVerification(result);

      if (result.code) {
        setCode(result.code);
      }

      pushToast(
        result.code
          ? `Код подтверждения: ${result.code}`
          : 'Код отправлен на почту.',
        'success',
      );
    } catch (requestError) {
      pushToast(
        requestError instanceof ApiError
          ? requestError.message
          : 'Не удалось отправить код.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user?.tenantId || !pendingContactId || !code.trim()) return;

    setBusy(true);

    try {
      await identityApi.verifyContact(user.tenantId, pendingContactId, code.trim());
      pushToast('Почта подтверждена. Теперь можно подписывать документы.', 'success');
      setPendingContactId('');
      setVerification(null);
      setCode('');
      reload();
    } catch (verifyError) {
      pushToast(
        verifyError instanceof ApiError
          ? verifyError.message
          : 'Не удалось подтвердить код.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page page--narrow">
      <PageHeader
        title="Мои контакты"
        description="Подтверждённая почта нужна для получения OTP-кода и подписания документов."
      />

      {!hasVerifiedEmail ? (
        <div className="notice">
          <strong>Почта ещё не подтверждена</strong>
          <p>
            Добавьте рабочую почту и подтвердите её кодом. Без подтверждённого
            контакта сервис подписания не сможет отправить OTP.
          </p>
        </div>
      ) : null}

      <section className="surface">
        <div className="section-heading">
          <div>
            <h2>Добавить почту</h2>
            <p>Можно использовать основной email аккаунта.</p>
          </div>
        </div>

        <form className="inline-form" onSubmit={addEmail}>
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@company.ru"
              required
            />
          </label>
          <button className="button button--primary" disabled={busy}>
            Добавить контакт
          </button>
        </form>

        {contacts.length === 0 ? (
          <div className="inline-empty">
            <strong>Контактов нет.</strong>
            <p>Добавьте email, чтобы получать коды для подписи.</p>
          </div>
        ) : (
          <div className="contact-list">
            {contacts.map((contact) => (
              <article className="contact-row" key={contact.id}>
                <div>
                  <strong>{contact.value}</strong>
                  <span>
                    {channelLabel(contact.channel)}
                    {contact.isPrimary ? ' · основной' : ''}
                  </span>
                </div>
                <StatusBadge tone={contact.isVerified ? 'success' : 'warning'}>
                  {contact.isVerified ? 'Подтверждён' : 'Не подтверждён'}
                </StatusBadge>
                {contact.verifiedAt ? (
                  <span className="muted">
                    {formatDateTime(contact.verifiedAt)}
                  </span>
                ) : (
                  <button
                    className="text-button"
                    type="button"
                    disabled={busy}
                    onClick={() => void requestVerification(contact)}
                  >
                    Подтвердить
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {pendingContactId ? (
        <section className="surface">
          <div className="section-heading">
            <div>
              <h2>Подтверждение почты</h2>
              <p>
                {verification?.code
                  ? 'В Development код показан ниже.'
                  : `Код отправлен на ${contacts.find((item) => item.id === pendingContactId)?.value ?? 'почту'}.`}
              </p>
            </div>
          </div>

          <form className="signature-form" onSubmit={verify}>
            <label className="field">
              <span>Код из письма</span>
              <input
                value={code}
                onChange={(event) => setCode(event.target.value)}
                inputMode="numeric"
                autoComplete="one-time-code"
                required
              />
            </label>
            <button className="button button--primary" disabled={busy || !code.trim()}>
              {busy ? 'Проверяем…' : 'Подтвердить почту'}
            </button>
          </form>
        </section>
      ) : null}
    </div>
  );
}
