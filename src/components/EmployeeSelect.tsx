import { useEffect, useMemo, useRef, useState } from 'react';

export interface EmployeeOption {
  id: string;
  email: string;
  displayName?: string | null;
  firstName?: string | null;
  lastName?: string | null;
}

export function employeeName(employee: EmployeeOption) {
  const fullName = [employee.firstName, employee.lastName]
    .filter(Boolean)
    .join(' ')
    .trim();

  return employee.displayName?.trim() || fullName || employee.email;
}

export function EmployeeSelect({
  users,
  value,
  onChange,
  placeholder = 'Выберите сотрудника',
  disabled = false,
  loading = false,
}: {
  users: EmployeeOption[];
  value: string;
  onChange: (id: string, employee: EmployeeOption | null) => void;
  placeholder?: string;
  disabled?: boolean;
  loading?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const selected = users.find((employee) => employee.id === value) ?? null;

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    if (!normalized) return users;

    return users.filter((employee) =>
      `${employeeName(employee)} ${employee.email}`
        .toLowerCase()
        .includes(normalized),
    );
  }, [query, users]);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handlePointerDown);

    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => searchRef.current?.focus(), 0);
    }
  }, [open]);

  return (
    <div className="employee-select" ref={rootRef}>
      <button
        className={`employee-select__trigger ${
          selected ? '' : 'employee-select__trigger--empty'
        }`}
        type="button"
        disabled={disabled || loading}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            event.stopPropagation();
            setOpen(false);
          }
        }}
      >
        <span>{selected ? employeeName(selected) : loading ? 'Загрузка сотрудников…' : placeholder}</span>
        <span className="employee-select__chevron" aria-hidden="true">
          ▾
        </span>
      </button>

      {open ? (
        <div className="employee-select__menu">
          <input
            ref={searchRef}
            className="employee-select__search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Поиск по имени или email"
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.stopPropagation();
                setOpen(false);
                rootRef.current?.querySelector('button')?.focus();
              }
              if (event.key === 'Enter') event.preventDefault();
            }}
          />

          <div className="employee-select__options" role="listbox">
            {filtered.length === 0 ? (
              <div className="employee-select__empty">Сотрудники не найдены</div>
            ) : (
              filtered.map((employee) => (
                <button
                  key={employee.id}
                  className={`employee-select__option ${
                    employee.id === value ? 'employee-select__option--active' : ''
                  }`}
                  type="button"
                  role="option"
                  aria-selected={employee.id === value}
                  onClick={() => {
                    onChange(employee.id, employee);
                    setOpen(false);
                    setQuery('');
                  }}
                >
                  <strong>{employeeName(employee)}</strong>
                  <span>{employee.email}</span>
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
