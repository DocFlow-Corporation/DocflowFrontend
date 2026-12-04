import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../api/client';
import { identityApi } from '../api/identity';
import { AuthLayout } from '../components/AuthLayout';

export function SelfRegisterPage() {
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      await identityApi.selfRegister({
        email: email.trim(),
        displayName: displayName.trim() || null,
      });
      setSubmitted(true);
    } catch (registerError) {
      setError(
        registerError instanceof ApiError
          ? registerError.message
          : 'Не удалось отправить запрос на регистрацию.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <AuthLayout
        title="Проверьте почту"
        description="Если компания с таким доменом уже есть в DocFlow, мы отправили приглашение."
        footer={<Link to="/login">Вернуться ко входу</Link>}
      >
        <div className="notice">
          <strong>Запрос принят</strong>
          <p>
            Перейдите по ссылке из письма, чтобы задать пароль и активировать
            аккаунт. Если письма нет — проверьте папку «Спам» или попросите
            администратора отправить приглашение повторно.
          </p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Регистрация по корпоративной почте"
      description="Подойдёт, если ваша компания уже работает в DocFlow."
      footer={
        <p>
          Нет компании? <Link to="/register">Создать компанию</Link>
        </p>
      }
    >
      <form className="form-stack" onSubmit={onSubmit}>
        <label className="field">
          <span>Рабочая почта</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@company.ru"
            autoComplete="email"
            required
          />
          <small>
            Домен должен совпадать с доменом компании. На эту почту придёт
            приглашение.
          </small>
        </label>

        <label className="field">
          <span>Как вас зовут</span>
          <input
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="Имя и фамилия"
            autoComplete="name"
          />
        </label>

        {error ? <div className="form-error">{error}</div> : null}

        <button
          className="button button--primary button--wide"
          disabled={submitting}
        >
          {submitting ? 'Отправляем…' : 'Запросить приглашение'}
        </button>
      </form>
    </AuthLayout>
  );
}
