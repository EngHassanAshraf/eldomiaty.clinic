import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { mockRequireAuth, mockUpload, mockDelete } = vi.hoisted(() => ({
  mockRequireAuth: vi.fn(),
  mockUpload: vi.fn(),
  mockDelete: vi.fn(),
}));

vi.mock('@/lib/auth/request', async (importActual) => {
  const actual = await importActual<typeof import('@/lib/auth/request')>();
  return { ...actual, requireAuth: mockRequireAuth };
});

vi.mock('@/lib/storage/article-covers', async (importActual) => {
  const actual =
    await importActual<typeof import('@/lib/storage/article-covers')>();
  return {
    ...actual,
    uploadArticleCover: mockUpload,
    deleteArticleCover: mockDelete,
  };
});

import { POST, DELETE } from '../cover/route';

const ADMIN = { userId: 'admin-1', role: 'ADMIN' } as never;
const MEMBER = { userId: 'user-1', role: 'USER' } as never;

function uploadReq(file: File): NextRequest {
  const form = new FormData();
  form.set('file', file);
  return new NextRequest('http://localhost/api/articles/cover', {
    method: 'POST',
    body: form,
  });
}

beforeEach(() => {
  mockRequireAuth.mockReset();
  mockUpload.mockReset();
  mockDelete.mockReset();
  mockRequireAuth.mockResolvedValue(ADMIN);
  mockUpload.mockResolvedValue('covers/fixed-uuid.webp');
  mockDelete.mockResolvedValue(undefined);
});

describe('POST /api/articles/cover', () => {
  it('uploads a valid image for admins and returns path + url', async () => {
    const file = new File(['pixels'], 'cover.webp', { type: 'image/webp' });
    process.env.SUPABASE_URL = 'https://proj.supabase.co';
    delete process.env.SUPABASE_ARTICLE_COVER_IMAGE_BUCKET;

    const res = await POST(uploadReq(file));
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.path).toBe('covers/fixed-uuid.webp');
    expect(body.url).toBe(
      'https://proj.supabase.co/storage/v1/object/public/article_cover_image/covers/fixed-uuid.webp',
    );
    expect(mockUpload).toHaveBeenCalledTimes(1);
  });

  it('rejects unsupported types before uploading', async () => {
    const file = new File(['x'], 'anim.gif', { type: 'image/gif' });

    const res = await POST(uploadReq(file));
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.fields.coverImageUrl).toBeTruthy();
    expect(mockUpload).not.toHaveBeenCalled();
  });

  it('rejects files over the 5MB limit', async () => {
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.jpg', {
      type: 'image/jpeg',
    });

    const res = await POST(uploadReq(big));

    expect(res.status).toBe(400);
    expect(mockUpload).not.toHaveBeenCalled();
  });

  it('forbids non-admins', async () => {
    mockRequireAuth.mockResolvedValue(MEMBER);
    const file = new File(['pixels'], 'cover.png', { type: 'image/png' });

    const res = await POST(uploadReq(file));

    expect(res.status).toBe(403);
    expect(mockUpload).not.toHaveBeenCalled();
  });
});

describe('DELETE /api/articles/cover', () => {
  it('deletes our own storage paths', async () => {
    const res = await DELETE(
      new NextRequest(
        'http://localhost/api/articles/cover?path=covers/fixed-uuid.webp',
        { method: 'DELETE' },
      ),
    );

    expect(res.status).toBe(204);
    expect(mockDelete).toHaveBeenCalledWith('covers/fixed-uuid.webp');
  });

  it('refuses paths outside covers/', async () => {
    const res = await DELETE(
      new NextRequest(
        'http://localhost/api/articles/cover?path=medical/secret.pdf',
        { method: 'DELETE' },
      ),
    );

    expect(res.status).toBe(400);
    expect(mockDelete).not.toHaveBeenCalled();
  });
});
