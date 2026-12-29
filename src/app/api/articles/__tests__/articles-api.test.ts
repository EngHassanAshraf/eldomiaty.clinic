import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const {
  mockCount,
  mockFindMany,
  mockFindUnique,
  mockFindFirst,
  mockCreate,
  mockUpdate,
  mockDelete,
  mockUpdateMany,
  mockCheckRateLimit,
  mockRequireAuth,
} = vi.hoisted(() => ({
  mockCount: vi.fn(),
  mockFindMany: vi.fn(),
  mockFindUnique: vi.fn(),
  mockFindFirst: vi.fn(),
  mockCreate: vi.fn(),
  mockUpdate: vi.fn(),
  mockDelete: vi.fn(),
  mockUpdateMany: vi.fn(),
  mockCheckRateLimit: vi.fn(),
  mockRequireAuth: vi.fn(),
}));

vi.mock('@/lib/prisma/client', () => ({
  prisma: {
    article: {
      count: mockCount,
      findMany: mockFindMany,
      findUnique: mockFindUnique,
      findFirst: mockFindFirst,
      create: mockCreate,
      update: mockUpdate,
      delete: mockDelete,
      updateMany: mockUpdateMany,
    },
  },
}));

vi.mock('@/lib/auth/request', async (importActual) => {
  const actual = await importActual<typeof import('@/lib/auth/request')>();
  return { ...actual, requireAuth: mockRequireAuth };
});

vi.mock('@/lib/auth/rate-limit', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/auth/rate-limit')>();
  return { ...actual, checkRateLimit: mockCheckRateLimit };
});

import { GET as listGET, POST as createPOST } from '../route';
import { GET as detailGET, PATCH as patchArticle, DELETE as deleteArticle } from '../[id]/route';
import { POST as viewPOST } from '../[id]/view/route';

const ADMIN = { userId: 'admin-1', role: 'ADMIN' } as never;
const MEMBER = { userId: 'user-1', role: 'USER' } as never;

function req(url: string, init: ConstructorParameters<typeof NextRequest>[1] = {}): NextRequest {
  return new NextRequest(url, init);
}

function jsonReq(url: string, body: unknown): NextRequest {
  return new NextRequest(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function patchReq(id: string, body: unknown): NextRequest {
  return new NextRequest(`http://localhost/api/articles/${id}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const SUMMARY_ROW = {
  id: 'a1',
  slug: 'ivf-basics',
  titleAr: 'أساسيات الحقن المجهري',
  titleEn: 'IVF Basics',
  excerptAr: null,
  excerptEn: 'An English summary',
  coverImageUrl: null,
  isPublished: false,
  publishedAt: null,
  viewCount: 0,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-02T00:00:00Z'),
  authorId: 'admin-1',
  author: { name: 'Dr. Mohamed' },
};

beforeEach(() => {
  for (const m of [mockCount, mockFindMany, mockFindUnique, mockFindFirst, mockCreate, mockUpdate, mockDelete, mockUpdateMany, mockCheckRateLimit, mockRequireAuth]) {
    m.mockReset();
  }
  mockCheckRateLimit.mockResolvedValue({ allowed: true, remaining: 59, retryAfterSeconds: 0 });
  mockRequireAuth.mockResolvedValue(ADMIN);
});

describe('GET /api/articles — listing', () => {
  it('admins see drafts by default', async () => {
    mockCount.mockResolvedValue(1);
    mockFindMany.mockResolvedValue([SUMMARY_ROW]);

    const res = await listGET(req('http://localhost/api/articles'));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(mockFindMany.mock.calls[0][0].where).toEqual({});
    expect(body.articles[0].authorName).toBe('Dr. Mohamed');
  });

  it('members only see published articles', async () => {
    mockRequireAuth.mockResolvedValue(MEMBER);
    mockCount.mockResolvedValue(0);
    mockFindMany.mockResolvedValue([]);

    await listGET(req('http://localhost/api/articles'));

    expect(mockFindMany.mock.calls[0][0].where).toEqual({ isPublished: true });
  });

  it('rejects unauthenticated requests', async () => {
    mockRequireAuth.mockRejectedValue(new Error('Unauthorized'));
    const res = await listGET(req('http://localhost/api/articles'));
    expect(res.status).toBe(401);
    expect(mockFindMany).not.toHaveBeenCalled();
  });
});

describe('POST /api/articles — creation', () => {
  const valid = {
    titleAr: 'أساسيات الحقن المجهري',
    titleEn: 'IVF Basics',
    excerptEn: 'An English summary',
    bodyAr: 'محتوى المقال',
    bodyEn: 'English article body',
    isPublished: false,
  };

  it('forbids non-admins', async () => {
    mockRequireAuth.mockResolvedValue(MEMBER);
    const res = await createPOST(jsonReq('http://localhost/api/articles', valid));
    expect(res.status).toBe(403);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('rejects invalid input with field errors', async () => {
    const res = await createPOST(jsonReq('http://localhost/api/articles', { titleEn: 'Only' }));
    const body = await res.json();
    expect(res.status).toBe(400);
    expect(body.fields.titleAr).toBeTruthy();
  });

  it('409s on a duplicate manual slug', async () => {
    mockFindUnique.mockResolvedValue({ id: 'other' });
    const res = await createPOST(
      jsonReq('http://localhost/api/articles', { ...valid, slug: 'taken-slug' }),
    );
    expect(res.status).toBe(409);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('creates with author, derived slug and null publishedAt for drafts', async () => {
    mockFindUnique.mockResolvedValue(null);
    mockFindFirst.mockResolvedValue(null);
    mockCreate.mockResolvedValue(SUMMARY_ROW);

    const res = await createPOST(jsonReq('http://localhost/api/articles', valid));

    expect(res.status).toBe(201);
    const data = mockCreate.mock.calls[0][0].data;
    expect(data.slug).toBe('ivf-basics');
    expect(data.authorId).toBe('admin-1');
    expect(data.publishedAt).toBeNull();
  });

  it('stamps publishedAt when created already published', async () => {
    mockFindUnique.mockResolvedValue(null);
    mockCreate.mockResolvedValue({ ...SUMMARY_ROW, isPublished: true, publishedAt: new Date() });

    await createPOST(jsonReq('http://localhost/api/articles', { ...valid, isPublished: true }));

    expect(mockCreate.mock.calls[0][0].data.publishedAt).toBeInstanceOf(Date);
  });
});

describe('GET /api/articles/:id — detail', () => {
  it('404s drafts for non-admins', async () => {
    mockRequireAuth.mockResolvedValue(MEMBER);
    mockFindUnique.mockResolvedValue({ ...SUMMARY_ROW, bodyAr: 'x', bodyEn: null });

    const res = await detailGET(req('http://localhost/api/articles/a1'), {
      params: Promise.resolve({ id: 'a1' }),
    });

    expect(res.status).toBe(404);
  });

  it('serves drafts to admins', async () => {
    mockFindUnique.mockResolvedValue({ ...SUMMARY_ROW, bodyAr: 'x', bodyEn: null });

    const res = await detailGET(req('http://localhost/api/articles/a1'), {
      params: Promise.resolve({ id: 'a1' }),
    });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.bodyAr).toBe('x');
  });
});

describe('PATCH /api/articles/:id — slug and publish rules', () => {
  const draftAuto = {
    id: 'a1',
    slug: 'ivf-basics',
    isPublished: false,
    publishedAt: null,
    titleEn: 'IVF Basics',
    excerptEn: 'An English summary',
    bodyEn: 'English article body',
    coverImageUrl: null,
  };

  beforeEach(() => {
    mockFindUnique.mockResolvedValue(draftAuto);
    mockFindFirst.mockResolvedValue(null);
    mockUpdate.mockImplementation(async (args: { select?: unknown }) => ({
      ...SUMMARY_ROW,
      ...(args.select ? {} : {}),
    }));
  });

  it('regenerates an auto slug when the English title changes on a never-published draft', async () => {
    mockUpdate.mockResolvedValue(SUMMARY_ROW);

    await patchArticle(patchReq('a1', { titleEn: 'Advanced IVF Guide' }), {
      params: Promise.resolve({ id: 'a1' }),
    });

    expect(mockUpdate.mock.calls[0][0].data.slug).toBe('advanced-ivf-guide');
  });

  it('never touches a manual slug when the title changes', async () => {
    mockFindUnique.mockResolvedValue({ ...draftAuto, slug: 'my-custom-url' });
    mockUpdate.mockResolvedValue(SUMMARY_ROW);

    await patchArticle(patchReq('a1', { titleEn: 'Advanced IVF Guide' }), {
      params: Promise.resolve({ id: 'a1' }),
    });

    expect(mockUpdate.mock.calls[0][0].data.slug).toBeUndefined();
  });

  it('stamps publishedAt only on first publication and keeps it on unpublish', async () => {
    mockUpdate.mockResolvedValue({ ...SUMMARY_ROW, isPublished: true });

    await patchArticle(patchReq('a1', { isPublished: true }), {
      params: Promise.resolve({ id: 'a1' }),
    });
    expect(mockUpdate.mock.calls[0][0].data.publishedAt).toBeInstanceOf(Date);

    mockFindUnique.mockResolvedValue({ ...draftAuto, isPublished: true, publishedAt: new Date() });
    mockUpdate.mockClear();
    await patchArticle(patchReq('a1', { isPublished: false }), {
      params: Promise.resolve({ id: 'a1' }),
    });
    expect(mockUpdate.mock.calls[0][0].data.publishedAt).toBeUndefined();
  });

  it('refuses to publish while an English field is blank', async () => {
    mockFindUnique.mockResolvedValue({ ...draftAuto, excerptEn: '', bodyEn: '' });

    const res = await patchArticle(patchReq('a1', { isPublished: true }), {
      params: Promise.resolve({ id: 'a1' }),
    });
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.fields.excerptEn).toBeTruthy();
    expect(body.fields.bodyEn).toBeTruthy();
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('publishes when the same request completes the English fields', async () => {
    mockFindUnique.mockResolvedValue({ ...draftAuto, excerptEn: '', bodyEn: '' });
    mockUpdate.mockResolvedValue({ ...SUMMARY_ROW, isPublished: true });

    const res = await patchArticle(
      patchReq('a1', { isPublished: true, excerptEn: 'Now complete', bodyEn: 'Full body' }),
      { params: Promise.resolve({ id: 'a1' }) },
    );

    expect(res.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledTimes(1);
  });

  it('forbids non-admins from patching', async () => {
    mockRequireAuth.mockResolvedValue(MEMBER);
    const res = await patchArticle(patchReq('a1', { titleEn: 'X' }), {
      params: Promise.resolve({ id: 'a1' }),
    });
    expect(res.status).toBe(403);
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});

describe('DELETE /api/articles/:id', () => {
  it('deletes for admins and returns 204', async () => {
    mockFindUnique.mockResolvedValue({ id: 'a1' });
    mockDelete.mockResolvedValue({});

    const res = await deleteArticle(req('http://localhost/api/articles/a1', { method: 'DELETE' }), {
      params: Promise.resolve({ id: 'a1' }),
    });

    expect(res.status).toBe(204);
    expect(mockDelete).toHaveBeenCalledTimes(1);
  });

  it('forbids non-admins', async () => {
    mockRequireAuth.mockResolvedValue(MEMBER);
    const res = await deleteArticle(req('http://localhost/api/articles/a1', { method: 'DELETE' }), {
      params: Promise.resolve({ id: 'a1' }),
    });
    expect(res.status).toBe(403);
  });
});

describe('POST /api/articles/:id/view — counter beacon', () => {
  function viewReq(id: string, userAgent = 'Mozilla/5.0') {
    return new NextRequest(`http://localhost/api/articles/${id}/view`, {
      method: 'POST',
      headers: { 'user-agent': userAgent, 'x-forwarded-for': '203.0.113.7' },
    });
  }

  it('increments a published article exactly once', async () => {
    mockUpdateMany.mockResolvedValue({ count: 1 });

    const res = await viewPOST(viewReq('a1'), { params: Promise.resolve({ id: 'a1' }) });

    expect(res.status).toBe(200);
    expect(mockUpdateMany).toHaveBeenCalledWith({
      where: { id: 'a1', isPublished: true },
      data: { viewCount: { increment: 1 } },
    });
  });

  it('does not count bot user agents', async () => {
    const res = await viewPOST(viewReq('a1', 'Googlebot/2.1'), {
      params: Promise.resolve({ id: 'a1' }),
    });

    expect(res.status).toBe(200);
    expect(mockUpdateMany).not.toHaveBeenCalled();
  });

  it('404s drafts and unknown ids (no increment)', async () => {
    mockUpdateMany.mockResolvedValue({ count: 0 });

    const res = await viewPOST(viewReq('missing'), { params: Promise.resolve({ id: 'missing' }) });

    expect(res.status).toBe(404);
  });

  it('drops silently when throttled', async () => {
    mockCheckRateLimit.mockResolvedValue({ allowed: false, remaining: 0, retryAfterSeconds: 30 });

    const res = await viewPOST(viewReq('a1'), { params: Promise.resolve({ id: 'a1' }) });

    expect(res.status).toBe(200);
    expect(mockUpdateMany).not.toHaveBeenCalled();
  });
});
