import type {
  DefinitionStatus,
  DocumentStatus,
  DocumentTemplateType,
  WorkflowDecisionType,
  WorkflowInstanceStatus,
  WorkflowSignaturePurpose,
  WorkflowStepKind,
  WorkflowStepStatus,
  WorkflowTaskStatus,
} from '../api/types';

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const dateTimeFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const timeFormatter = new Intl.DateTimeFormat('ru-RU', {
  hour: '2-digit',
  minute: '2-digit',
});

export function formatDate(value?: string | null) {
  if (!value) return '—';
  return dateFormatter.format(new Date(value));
}

export function formatDateTime(value?: string | null) {
  if (!value) return '—';
  return dateTimeFormatter.format(new Date(value));
}

export function formatTime(value?: string | null) {
  if (!value) return '—';
  return timeFormatter.format(new Date(value));
}

export function formatNumber(value: number | null | undefined) {
  if (value === null || value === undefined) return '—';
  return new Intl.NumberFormat('ru-RU').format(value);
}

export function shortId(value?: string | null) {
  return value ? value.slice(0, 8) : '—';
}

export function initials(name: string, email?: string) {
  const parts = name
    .split(/\s+/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length > 0) {
    return parts
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('');
  }

  return email?.[0]?.toUpperCase() || '?';
}

export function displayUserName(
  firstName?: string | null,
  lastName?: string | null,
  email?: string | null,
) {
  const name = [firstName, lastName].filter(Boolean).join(' ').trim();
  return name || email || 'Пользователь';
}

export const DOCUMENT_TEMPLATE_LABELS: Record<DocumentTemplateType, string> = {
  PersonalData: 'Персональные данные',
  VacationRequest: 'Заявление на отпуск',
  TerminationOrder: 'Приказ о прекращении договора',
};

export const DOCUMENT_STATUS_LABELS: Record<DocumentStatus, string> = {
  Draft: 'Черновик',
  OnSignature: 'На подписании',
  Rejected: 'Отклонён',
  Signed: 'Подписан',
  Canceled: 'Отменён',
};

export function documentTemplateLabel(value: DocumentTemplateType) {
  return DOCUMENT_TEMPLATE_LABELS[value] ?? value;
}

export function documentStatusLabel(value?: DocumentStatus | null) {
  return value ? DOCUMENT_STATUS_LABELS[value] ?? value : 'Без статуса';
}

export function workflowStatusLabel(value: WorkflowInstanceStatus) {
  switch (value) {
    case 0:
      return 'В работе';
    case 1:
      return 'Приостановлен';
    case 2:
      return 'Завершён';
    case 3:
      return 'Отклонён';
    case 4:
      return 'Отменён';
    default:
      return 'Неизвестно';
  }
}

export function stepStatusLabel(value: WorkflowStepStatus) {
  switch (value) {
    case 0:
      return 'Ожидает';
    case 1:
      return 'Активен';
    case 2:
      return 'Завершён';
    case 3:
      return 'Отклонён';
    case 4:
      return 'Пропущен';
    case 5:
      return 'Просрочен';
    case 6:
      return 'Отменён';
    default:
      return 'Неизвестно';
  }
}

export function taskStatusLabel(value: WorkflowTaskStatus) {
  switch (value) {
    case 0:
      return 'Ожидает';
    case 1:
      return 'В работе';
    case 2:
      return 'Завершена';
    case 3:
      return 'Отклонена';
    case 4:
      return 'Отменена';
    case 5:
      return 'Просрочена';
    default:
      return 'Неизвестно';
  }
}

export function stepKindLabel(value: WorkflowStepKind) {
  switch (value) {
    case 0:
      return 'Согласование';
    case 1:
      return 'Подписание';
    case 2:
      return 'Проверка';
    case 3:
      return 'Ознакомление';
    default:
      return 'Шаг';
  }
}

export function signaturePurposeLabel(value?: WorkflowSignaturePurpose | null) {
  switch (value) {
    case 0:
      return 'Подпись';
    case 1:
      return 'Согласование';
    case 2:
      return 'Свидетельствование';
    default:
      return 'Подписание';
  }
}

export function definitionStatusLabel(value: DefinitionStatus) {
  switch (value) {
    case 0:
      return 'Черновик';
    case 1:
      return 'Активен';
    case 2:
      return 'В архиве';
    default:
      return 'Неизвестно';
  }
}

export function decisionTypeLabel(value: WorkflowDecisionType) {
  switch (value) {
    case 0:
      return 'Согласовал';
    case 1:
      return 'Отклонил';
    case 2:
      return 'Подписал';
    case 3:
      return 'Вернул на доработку';
    default:
      return 'Решение';
  }
}

export function roleLabel(role: string) {
  const labels: Record<string, string> = {
    Admin: 'Администратор',
    Owner: 'Владелец',
    Member: 'Сотрудник',
    Manager: 'Руководитель',
    HR: 'HR',
    Director: 'Директор',
    Lawyer: 'Юрист',
    Accountant: 'Бухгалтер',
    Auditor: 'Аудитор',
  };

  return labels[role] ?? role;
}

export function documentStatusTone(
  value?: DocumentStatus | null,
): 'neutral' | 'active' | 'success' | 'danger' | 'warning' {
  switch (value) {
    case 'Draft':
      return 'neutral';
    case 'OnSignature':
      return 'active';
    case 'Signed':
      return 'success';
    case 'Rejected':
    case 'Canceled':
      return 'danger';
    default:
      return 'neutral';
  }
}

export function workflowStatusTone(
  value: WorkflowInstanceStatus,
): 'neutral' | 'active' | 'success' | 'danger' | 'warning' {
  switch (value) {
    case 0:
      return 'active';
    case 1:
      return 'warning';
    case 2:
      return 'success';
    case 3:
    case 4:
      return 'danger';
    default:
      return 'neutral';
  }
}

export function taskStatusTone(
  value: WorkflowTaskStatus,
): 'neutral' | 'active' | 'success' | 'danger' | 'warning' {
  switch (value) {
    case 0:
      return 'warning';
    case 1:
      return 'active';
    case 2:
      return 'success';
    case 3:
    case 4:
      return 'danger';
    case 5:
      return 'warning';
    default:
      return 'neutral';
  }
}

export function stepStatusTone(
  value: WorkflowStepStatus,
): 'neutral' | 'active' | 'success' | 'danger' | 'warning' {
  switch (value) {
    case 0:
      return 'neutral';
    case 1:
      return 'active';
    case 2:
      return 'success';
    case 3:
    case 6:
      return 'danger';
    case 4:
      return 'neutral';
    case 5:
      return 'warning';
    default:
      return 'neutral';
  }
}

export function definitionStatusTone(
  value: DefinitionStatus,
): 'neutral' | 'active' | 'success' | 'danger' | 'warning' {
  switch (value) {
    case 0:
      return 'neutral';
    case 1:
      return 'success';
    case 2:
      return 'warning';
    default:
      return 'neutral';
  }
}
