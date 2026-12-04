import { ApiError } from '../api/client';

export function ErrorState({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry?: () => void;
}) {
  const message =
    error instanceof ApiError
      ? error.message
      : 'Не удалось загрузить данные. Попробуйте ещё раз.';

  return (
    <div className="error-state" role="alert">
      <strong>Что-то пошло не так</strong>
      <p>{message}</p>
      {onRetry ? (
        <button className="button button--ghost" type="button" onClick={onRetry}>
          Повторить
        </button>
      ) : null}
    </div>
  );
}
