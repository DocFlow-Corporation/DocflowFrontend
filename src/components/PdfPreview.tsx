import { useEffect, useRef, useState } from 'react';
import { documentsApi } from '../api/documents';
import type { DocumentVersion, S3FileStatus } from '../api/types';
import { CheckIcon, CloseIcon } from './Icons';

const statusLabels: Record<S3FileStatus, string> = {
  Pending: 'PDF собирается…',
  Processing: 'PDF собирается…',
  Ready: 'PDF готов',
  Failed: 'Не удалось собрать PDF',
};

function PdfStatusStamp({ status }: { status: 'Signed' | 'Rejected' }) {
  const stampRef = useRef<HTMLSpanElement>(null);
  const [entered, setEntered] = useState(false);
  const signed = status === 'Signed';
  const Icon = signed ? CheckIcon : CloseIcon;

  useEffect(() => {
    const stamp = stampRef.current;
    if (!stamp || typeof IntersectionObserver === 'undefined') {
      setEntered(true);
      return;
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      setEntered(true);
      observer.disconnect();
    }, { threshold: 0.4 });

    observer.observe(stamp);
    return () => observer.disconnect();
  }, []);

  return (
    <span
      ref={stampRef}
      role="status"
      className={`pdf-preview__stamp pdf-preview__stamp--${signed ? 'signed' : 'rejected'}${entered ? ' pdf-preview__stamp--entered' : ''}`}
    >
      <Icon size={18} />
      {signed ? 'Подписано' : 'Отклонено'}
    </span>
  );
}

export function PdfPreview({
  documentId,
  versionId,
  showStatusStamp = false,
}: {
  documentId: string;
  versionId?: string | null;
  showStatusStamp?: boolean;
}) {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [version, setVersion] = useState<DocumentVersion | null>(null);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    let loadedPdf: { versionId: string; url: string } | null = null;
    let attempts = 0;

    function releasePdf() {
      if (loadedPdf) URL.revokeObjectURL(loadedPdf.url);
      loadedPdf = null;
    }

    async function load() {
      try {
        const document = await documentsApi.get(documentId);
        if (cancelled) return;

        const version = versionId
          ? document.versions.find((item) => item.id === versionId)
          : document.versions.find((item) => item.id === document.currentVersionId) ?? document.versions[0];

        if (!version) {
          releasePdf();
          setVersion(null);
          setPdfUrl(null);
          setError('Версия документа не найдена.');
          return;
        }

        setVersion(version);
        setError('');

        if (version.pdfStatus === 'Ready') {
          attempts = 0;
          if (loadedPdf?.versionId !== version.id) {
            releasePdf();
            setPdfUrl(null);
            const file = await documentsApi.downloadPdf(documentId, version.id);
            if (cancelled) return;

            const url = URL.createObjectURL(file.blob);
            loadedPdf = { versionId: version.id, url };
            setPdfUrl(url);
          }

          if (showStatusStamp && (version.status === 'OnSignature' || version.status === 'Draft')) {
            timer = window.setTimeout(load, 5000);
          }
          return;
        }

        releasePdf();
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

        if (loadedPdf && showStatusStamp) {
          timer = window.setTimeout(load, 5000);
          return;
        }

        setError(
          loadError instanceof Error
            ? loadError.message
            : 'Не удалось загрузить PDF.',
        );
      }
    }

    setPdfUrl(null);
    setVersion(null);

    void load();

    return () => {
      cancelled = true;

      if (timer) {
        window.clearTimeout(timer);
      }

      releasePdf();
    };
  }, [documentId, versionId, showStatusStamp, retryKey]);

  const fileName = `document-${documentId.slice(0, 8)}.pdf`;
  const status = version?.pdfStatus;
  const stampStatus = version?.status;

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
        <div className="pdf-preview__viewport">
          <iframe
            className="pdf-preview__frame"
            src={pdfUrl}
            title="Предпросмотр PDF"
          />
          {showStatusStamp && (stampStatus === 'Signed' || stampStatus === 'Rejected') && (
            <PdfStatusStamp key={stampStatus} status={stampStatus} />
          )}
        </div>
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
