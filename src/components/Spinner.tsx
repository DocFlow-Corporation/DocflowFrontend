export function Spinner({ label = 'Загрузка' }: { label?: string }) {
  return (
    <div className="spinner" role="status" aria-live="polite">
      <span className="spinner__mark" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function FullPageLoader({ label = 'Открываем рабочее пространство' }) {
  return (
    <div className="full-page-loader">
      <div className="full-page-loader__brand">
        <span className="brand-mark">DF</span>
        <span>DocFlow</span>
      </div>
      <Spinner label={label} />
    </div>
  );
}
