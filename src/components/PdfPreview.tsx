import { useEffect, useState } from 'react';
import { documentsApi } from '../api/documents';
import type { S3FileStatus } from '../api/types';

const statusLabels: Record<S3FileStatus, string> = {
  Pending: 'PDF собирается…',
  Processing: 'PDF собирается…',
  Ready: 'PDF готов',
  Failed: 'Не удалось собрать PDF',
};

export function PdfPreview({
  documentId,
  versionId,
}: {
  documentId: string;
  versionId?: string | null;
}) {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<S3FileStatus | null>(null);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    let objectUrl: string | null = null;
    let attempts = 0;

    async function load() {
      try {
        const document = await documentsApi.get(documentId);
        if (cancelled) return;

        const version =
          (versionId
            ? document.versions.find((item) => item.id === versionId)
            : document.versions.find(
                (item) => item.id === document.currentVersionId,
              )) ?? document.versions[0];

        if (!version) {
          setStatus(null);
          setError('Версия документа не найдена.');
          return;
        }

        setStatus(version.pdfStatus);
        setError('');

        if (version.pdfStatus === 'Ready') {
          const file = await documentsApi.downloadPdf(documentId, version.id);
          if (cancelled) return;

          objectUrl = URL.createObjectURL(file.blob);
          setPdfUrl(objectUrl);
          return;
        }

        setPdfUrl(null);

        if (version.pdfStatus === 'Failed') {
          setError('PDF не сформировался. Попробуйте повторить загрузку.');
          return;
        }

        attempts += 1;

        if (attempts >= 30) {
          setError('PDF всё ещё собирается. Попробуйте обновить предпросмотр.');
          return;
        }

        timer = window.setTimeout(load, 2000);
      } catch (loadError) {
        if (cancelled) return;

        setError(
          loadError instanceof Error
            ? loadError.message
            : 'Не удалось загрузить PDF.',
        );
      }
    }

    setPdfUrl(null);

    void load();

    return () => {
      cancelled = true;

      if (timer) {
        window.clearTimeout(timer);
      }

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [documentId, versionId, retryKey]);

  const fileName = `document-${documentId.slice(0, 8)}.pdf`;

  return (
    <section className="pdf-preview">
      <div className="pdf-preview__toolbar">
        <div>
          <strong>Предпросмотр PDF</strong>
          <span>{status ? statusLabels[status] : 'Ожидание файла'}</span>
        </div>

        <div className="pdf-preview__actions">
          {pdfUrl ? (
            <>
              <a
                className="button button--ghost"
                href={pdfUrl}
                target="_blank"
                rel="noreferrer"
              >
                Открыть
              </a>
              <a className="button button--ghost" href={pdfUrl} download={fileName}>
                Скачать
              </a>
            </>
          ) : null}
        </div>
      </div>

      {pdfUrl ? (
        <iframe
          className="pdf-preview__frame"
          src={pdfUrl}
          title="Предпросмотр PDF"
        />
      ) : (
        <div className="pdf-preview__state">
          {error ? (
            <>
              <strong>{error}</strong>
              <button
                className="button button--ghost"
                type="button"
                onClick={() => setRetryKey((value) => value + 1)}
              >
                Повторить
              </button>
            </>
          ) : (
            <>
              <span className="pdf-preview__spinner" aria-hidden="true" />
              <strong>{status ? statusLabels[status] : 'Загружаем PDF…'}</strong>
            </>
          )}
        </div>
      )}
    </section>
  );
}
