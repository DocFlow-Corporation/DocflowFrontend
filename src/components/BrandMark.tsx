export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <svg className={`brand-symbol ${className}`} viewBox="0 0 52 46" fill="none" aria-hidden="true">
      <path d="M25 42 3 25 3 10 25 31Z" fill="#55A83B" />
      <path d="M25 31 11 8 24 2 32 27Z" fill="#E84439" />
      <path d="M32 27 30 1 43 7 39 29Z" fill="#F5BD24" />
      <path d="M39 29 49 12 51 27 37 39Z" fill="#1599CD" />
      <path d="M25 42 32 30 37 39 30 45Z" fill="#59646D" />
    </svg>
  );
}
