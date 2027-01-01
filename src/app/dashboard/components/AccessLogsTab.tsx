'use client';

import { useEffect, useState } from 'react';
import { Eye, Loader2 } from 'lucide-react';
import { apiFetch } from '@/lib/api/client';
import { useLocale } from '@/lib/LocaleContext';
import { UI } from '@/lib/i18n';

interface AccessLogRow {
  id: string;
  userId: string;
  userName: string;
  fileId: string;
  fileTitle: string;
  viewedAt: string;
}

/**
 * The medical file access log, for clinic staff.
 *
 * It answers "who looked at which file, and when" — the question a clinic
 * must be able to answer about access to a patient's medical records.
 */
export default function AccessLogsTab({
  fileId,
  onClearFilter,
}: {
  fileId?: string;
  onClearFilter?: () => void;
}) {
  const { locale } = useLocale();
  const t = UI[locale];

  const [rows, setRows] = useState<AccessLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setLoading(true);
      setError(false);
      try {
        const qs = fileId
          ? `?limit=100&fileId=${encodeURIComponent(fileId)}`
          : '?limit=100';
        const data = await apiFetch<AccessLogRow[]>(`/admin/access-logs${qs}`);
        if (!cancelled) setRows(data);
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [fileId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-[#8a6a6a]">
        <Loader2 size={20} className="animate-spin" aria-hidden="true" />
        <span className="ms-2">{t.loading}</span>
      </div>
    );
  }

  if (error) {
    return <div className="py-12 text-center text-red-600">{t.genericError}</div>;
  }

  if (rows.length === 0) {
    return (
      <div className="py-12 text-center text-[#8a6a6a]">
        <Eye size={24} className="mx-auto mb-2 opacity-40" aria-hidden="true" />
        {t.noAccessLogs}
        {fileId && onClearFilter && (
          <button
            type="button"
            onClick={onClearFilter}
            className="mt-3 block mx-auto text-sm font-semibold text-[#C2185B] hover:underline"
          >
            {t.showAllAccessLogs}
          </button>
        )}
      </div>
    );
  }

  return (
    <div>
      {fileId && onClearFilter && (
        <button
          type="button"
          onClick={onClearFilter}
          className="mb-3 block text-sm font-semibold text-[#C2185B] hover:underline"
        >
          {t.showAllAccessLogs}
        </button>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
        <thead>
          <tr className="text-right text-[#8a6a6a] border-b border-[#fad4db]/60">
            <th className="py-3 px-3 font-semibold">{t.accessLogPatient}</th>
            <th className="py-3 px-3 font-semibold">{t.accessLogFile}</th>
            <th className="py-3 px-3 font-semibold">{t.accessLogViewedAt}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-[#fad4db]/30">
              <td className="py-3 px-3">{row.userName}</td>
              <td className="py-3 px-3">{row.fileTitle}</td>
              <td className="py-3 px-3 whitespace-nowrap" dir="ltr">
                {new Date(row.viewedAt).toLocaleString(locale === 'ar' ? 'ar-EG' : 'en-GB')}
              </td>
            </tr>
          ))}
        </tbody>
        </table>
      </div>
    </div>
  );
}
