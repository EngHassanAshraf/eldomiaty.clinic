"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Eye, EyeOff, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  articlesApi,
  type ArticleInput,
  type ArticleSummary,
} from "@/lib/api/articles";
import { useLocale } from "@/lib/LocaleContext";
import { UI } from "@/lib/i18n";
import { createPortal } from "react-dom";
import { ApiError } from "@/lib/api/types";
import { describeApiError } from "@/lib/api/error-messages";

/**
 * The admin articles tab.
 *
 * The logic lives here rather than in `dashboard/page.tsx` so the dashboard
 * page stays under the 250-line guidance.
 *
 * The editor is a plain `<textarea>` — **no WYSIWYG library**. A rich-text
 * editor produces HTML, and the renderer deliberately does not interpret raw
 * HTML (see `src/components/ArticleBody.tsx`). An editor that emits HTML
 * would be storing markup the renderer would show as literal text.
 *
 * A delete requires a confirmation, and a failed action shows the API error
 * in a toast and leaves the list unchanged.
 */

interface EditorState {
  mode: "create" | "edit";
  id?: string;
  titleAr: string;
  titleEn: string;
  excerptAr: string;
  excerptEn: string;
  bodyAr: string;
  bodyEn: string;
  slug: string;
  coverImageUrl: string;
  isPublished: boolean;
}

const EMPTY_EDITOR: EditorState = {
  mode: "create",
  titleAr: "",
  titleEn: "",
  excerptAr: "",
  excerptEn: "",
  bodyAr: "",
  bodyEn: "",
  slug: "",
  coverImageUrl: "",
  isPublished: false,
};

const SLUG_PATTERN = /^[a-z0-9-]{3,200}$/;

export default function ArticlesTab() {
  const { locale } = useLocale();
  const t = UI[locale];

  const [articles, setArticles] = useState<ArticleSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [bodyLoading, setBodyLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [confirmingDelete, setConfirmingDelete] =
    useState<ArticleSummary | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await articlesApi.list({ limit: 100 });
      setArticles(data.articles);
    } catch {
      toast.error(t.genericError);
    } finally {
      setLoading(false);
    }
  }, [t.genericError]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setFieldErrors({});
    setEditor({ ...EMPTY_EDITOR });
  };

  const openEdit = async (article: ArticleSummary) => {
    setFieldErrors({});
    setEditor({
      mode: "edit",
      id: article.id,
      titleAr: article.titleAr,
      titleEn: article.titleEn ?? "",
      excerptAr: article.excerptAr ?? "",
      excerptEn: article.excerptEn ?? "",
      bodyAr: "",
      bodyEn: "",
      slug: article.slug,
      coverImageUrl: article.coverImageUrl ?? "",
      isPublished: article.isPublished,
    });
    setBodyLoading(true);
    try {
      const detail = await articlesApi.get(article.id);
      setEditor((prev) =>
        prev && prev.id === article.id
          ? { ...prev, bodyAr: detail.bodyAr, bodyEn: detail.bodyEn ?? "" }
          : prev,
      );
    } catch {
      toast.error(t.genericError);
      setEditor(null);
    } finally {
      setBodyLoading(false);
    }
  };

  const fieldMessages = (err: unknown): Record<string, string> => {
    if (!(err instanceof ApiError) || !err.fields) return {};
    const map: Record<string, string> = {
      titleAr: t.errArticleTitleAr,
      titleEn: t.errArticleTitleEn,
      excerptAr: t.errArticleExcerpt,
      excerptEn: t.errArticleExcerpt,
      bodyAr: t.errArticleBodyAr,
      slug:
        err.statusCode === 409
          ? t.errArticleSlugTaken
          : t.errArticleSlugInvalid,
      coverImageUrl: t.errArticleCoverInvalid,
    };
    const out: Record<string, string> = {};
    for (const key of Object.keys(err.fields))
      out[key] = map[key] ?? t.errArticleFixFields;
    return out;
  };

  const save = async () => {
    if (!editor) return;

    const slug = editor.slug.trim();
    const originalSlug =
      editor.mode === "edit"
        ? (articles.find((a) => a.id === editor.id)?.slug ?? "")
        : "";
    const slugChanged = slug !== originalSlug;

    const errors: Record<string, string> = {};
    if (!editor.titleAr.trim() || editor.titleAr.trim().length > 300) {
      errors.titleAr = t.errArticleTitleAr;
    }
    if (!editor.bodyAr.trim()) errors.bodyAr = t.errArticleBodyAr;
    if (slugChanged && slug && !SLUG_PATTERN.test(slug))
      errors.slug = t.errArticleSlugInvalid;

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      toast.error(t.errArticleFixFields);
      return;
    }

    const payload: ArticleInput = {
      titleAr: editor.titleAr.trim(),
      titleEn: editor.titleEn.trim() || null,
      excerptAr: editor.excerptAr.trim() || null,
      excerptEn: editor.excerptEn.trim() || null,
      bodyAr: editor.bodyAr.trim(),
      bodyEn: editor.bodyEn.trim() || null,
      slug: slugChanged ? slug || null : undefined,
      coverImageUrl: editor.coverImageUrl.trim() || null,
      isPublished: editor.isPublished,
    };

    setSaving(true);
    setFieldErrors({});

    try {
      if (editor.mode === "create") {
        await articlesApi.create(payload);
        toast.success(t.articleCreated);
      } else if (editor.id) {
        await articlesApi.update(editor.id, payload);
        toast.success(t.articleUpdated);
      }
      setEditor(null);
      await load();
    } catch (err) {
      const fields = fieldMessages(err);
      if (Object.keys(fields).length > 0) {
        setFieldErrors(fields);
        toast.error(t.errArticleFixFields);
      } else {
        toast.error(describeApiError(err, t));
      }
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (article: ArticleSummary) => {
    setBusyId(article.id);
    try {
      await articlesApi.update(article.id, {
        isPublished: !article.isPublished,
      });
      toast.success(t.articleUpdated);
      await load();
    } catch (err) {
      toast.error(describeApiError(err, t));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (article: ArticleSummary) => {
    try {
      await articlesApi.remove(article.id);
      toast.success(t.articleDeleted);
      setConfirmingDelete(null);
      await load();
    } catch (err) {
      toast.error(describeApiError(err, t));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-[#8a6a6a]">
        <Loader2 size={20} className="animate-spin" aria-hidden="true" />
        <span className="ms-2">{t.loading}</span>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-lg font-bold text-[#2d1a1a]">
          {t.articlesManagement}
        </h2>
        <button
          type="button"
          onClick={openCreate}
          className="grad-rose inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-rose"
        >
          <Plus size={16} />
          {t.newArticle}
        </button>
      </div>

      {articles.length === 0 ? (
        <p className="py-10 text-center text-[#8a6a6a]">{t.noArticlesYet}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-right text-[#8a6a6a] border-b border-[#fad4db]/60">
                <th className="py-3 px-3 font-semibold">{t.articleTitle}</th>
                <th className="py-3 px-3 font-semibold">{t.status}</th>
                <th className="py-3 px-3 font-semibold">{t.publishedOn}</th>
                <th className="py-3 px-3 font-semibold">{t.articleBy}</th>
                <th className="py-3 px-3 font-semibold">{t.totalViews}</th>
                <th className="py-3 px-3 font-semibold">{t.updatedAt}</th>
                <th className="py-3 px-3 font-semibold">{t.actions}</th>
              </tr>
            </thead>
            <tbody>
              {articles.map((article) => (
                <tr key={article.id} className="border-b border-[#fad4db]/30">
                  <td className="py-3 px-3">
                    <a
                      href={`/articles/${article.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#2d1a1a] hover:text-[#e8294a]"
                    >
                      {article.titleAr}
                    </a>
                    <p className="text-xs text-[#8a6a6a]" dir="ltr">
                      {article.slug}
                    </p>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                        article.isPublished
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {article.isPublished ? t.published : t.draft}
                    </span>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap" dir="ltr">
                    {article.isPublished && article.publishedAt
                      ? new Date(article.publishedAt).toLocaleDateString(
                          locale === "ar" ? "ar-EG" : "en-GB",
                        )
                      : "—"}
                  </td>
                  <td className="py-3 px-3">{article.authorName ?? "—"}</td>
                  <td className="py-3 px-3">{article.viewCount}</td>
                  <td className="py-3 px-3 whitespace-nowrap" dir="ltr">
                    {new Date(article.updatedAt).toLocaleDateString(
                      locale === "ar" ? "ar-EG" : "en-GB",
                    )}
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(article)}
                        aria-label={t.editArticle}
                        className="rounded-lg p-1.5 text-[#6b4c4c] hover:bg-[#FDE8EF] hover:text-[#E91E63]"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => togglePublish(article)}
                        disabled={busyId === article.id}
                        aria-label={
                          article.isPublished
                            ? t.unpublishArticle
                            : t.publishArticle
                        }
                        className="rounded-lg p-1.5 text-[#6b4c4c] hover:bg-[#FDE8EF] hover:text-[#E91E63] disabled:opacity-60"
                      >
                        {busyId === article.id ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : article.isPublished ? (
                          <EyeOff size={15} />
                        ) : (
                          <Eye size={15} />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingDelete(article)}
                        aria-label={t.deleteArticle}
                        className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editor && typeof document !== "undefined"
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t.articleEditor}
              className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 pt-16"
            >
              <div className="card-base w-full max-w-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-[#2d1a1a]">
                    {editor.mode === "create" ? t.newArticle : t.editArticle}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditor(null)}
                    aria-label={t.close}
                    className="rounded-lg p-1.5 hover:bg-[#f5f0ee]"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t.titleAr} error={fieldErrors.titleAr}>
                    <input
                      type="text"
                      value={editor.titleAr}
                      onChange={(e) =>
                        setEditor({ ...editor, titleAr: e.target.value })
                      }
                      className="editor-input"
                      dir="rtl"
                    />
                  </Field>

                  <Field label={t.titleEn} error={fieldErrors.titleEn}>
                    <input
                      type="text"
                      value={editor.titleEn}
                      onChange={(e) =>
                        setEditor({ ...editor, titleEn: e.target.value })
                      }
                      className="editor-input"
                      dir="ltr"
                    />
                  </Field>

                  <Field label={t.excerptAr} error={fieldErrors.excerptAr}>
                    <textarea
                      value={editor.excerptAr}
                      onChange={(e) =>
                        setEditor({ ...editor, excerptAr: e.target.value })
                      }
                      rows={2}
                      className="editor-input"
                      dir="rtl"
                    />
                  </Field>

                  <Field label={t.excerptEn} error={fieldErrors.excerptEn}>
                    <textarea
                      value={editor.excerptEn}
                      onChange={(e) =>
                        setEditor({ ...editor, excerptEn: e.target.value })
                      }
                      rows={2}
                      className="editor-input"
                      dir="ltr"
                    />
                  </Field>
                </div>

                <Field label={t.bodyAr} error={fieldErrors.bodyAr}>
                  <textarea
                    value={editor.bodyAr}
                    onChange={(e) =>
                      setEditor({ ...editor, bodyAr: e.target.value })
                    }
                    rows={8}
                    className="editor-input font-mono text-xs"
                    dir="rtl"
                  />
                </Field>

                <Field label={t.bodyEn} error={fieldErrors.bodyEn}>
                  <textarea
                    value={editor.bodyEn}
                    onChange={(e) =>
                      setEditor({ ...editor, bodyEn: e.target.value })
                    }
                    rows={6}
                    className="editor-input font-mono text-xs"
                    dir="ltr"
                  />
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t.slug} error={fieldErrors.slug}>
                    <input
                      type="text"
                      value={editor.slug}
                      onChange={(e) =>
                        setEditor({ ...editor, slug: e.target.value })
                      }
                      className="editor-input"
                      dir="ltr"
                    />
                    <p className="mt-1 text-xs text-[#8a6a6a]">
                      {t.articleSlugHint}
                    </p>
                  </Field>

                  <Field
                    label={t.coverImageUrl}
                    error={fieldErrors.coverImageUrl}
                  >
                    <input
                      type="text"
                      value={editor.coverImageUrl}
                      onChange={(e) =>
                        setEditor({ ...editor, coverImageUrl: e.target.value })
                      }
                      className="editor-input"
                      dir="ltr"
                    />
                  </Field>
                </div>

                <label className="flex items-center gap-2 text-sm font-medium text-[#4a3232]">
                  <input
                    type="checkbox"
                    checked={editor.isPublished}
                    onChange={(e) =>
                      setEditor({ ...editor, isPublished: e.target.checked })
                    }
                    className="h-4 w-4"
                  />
                  {t.publishArticle}
                </label>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditor(null)}
                    className="rounded-xl border border-[#fad4db]/60 px-4 py-2 text-sm font-semibold text-[#6b4c4c]"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={save}
                    disabled={saving || bodyLoading}
                    className="grad-rose rounded-xl px-5 py-2 text-sm font-semibold text-white shadow-rose disabled:opacity-60"
                  >
                    {saving ? t.saving : t.save}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}

      {confirmingDelete && typeof document !== "undefined"
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t.confirmDeleteArticle}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
            >
              <div className="card-base w-full max-w-sm p-6 space-y-4 text-center">
                <p className="text-sm text-[#4a3232]">
                  {t.confirmDeleteArticleMessage}
                </p>
                <div className="flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(null)}
                    className="rounded-xl border border-[#fad4db]/60 px-4 py-2 text-sm font-semibold text-[#6b4c4c]"
                  >
                    {t.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(confirmingDelete)}
                    className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
                  >
                    {t.delete}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}

      <style jsx>{`
        .editor-input {
          width: 100%;
          border-radius: 0.75rem;
          border: 1px solid rgba(250, 212, 219, 0.9);
          background: rgba(255, 255, 255, 0.85);
          padding: 0.625rem 0.875rem;
          font-size: 0.875rem;
          color: #2d1a1a;
        }
        .editor-input:focus {
          outline: none;
          border-color: rgba(232, 41, 74, 0.5);
          box-shadow: 0 0 0 2px rgba(232, 41, 74, 0.1);
        }
      `}</style>
    </div>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-sm font-semibold text-[#6b4c4c] mb-1.5">
        {label}
      </span>
      {children}
      {error ? (
        <span className="mt-1 block text-xs text-red-500" role="alert">
          {error}
        </span>
      ) : null}
    </label>
  );
}
