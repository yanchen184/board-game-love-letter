import { describe, expect, it } from 'vitest';
import { withRange } from '../rangeResponse.js';

const body = new Uint8Array(Array.from({ length: 100 }, (_, i) => i));
const asset = () => new Response(body, { status: 200, headers: { 'Content-Type': 'video/mp4', ETag: '"x"' } });
const get = (range) => new Request('https://love.yanchen.app/media/promo.mp4', { headers: range ? { Range: range } : {} });

describe('withRange', () => {
  it('沒有 Range 時回原本的 200，並宣告支援 bytes', async () => {
    const res = await withRange(get(), asset());
    expect(res.status).toBe(200);
    expect(res.headers.get('Accept-Ranges')).toBe('bytes');
    expect((await res.arrayBuffer()).byteLength).toBe(100);
  });

  it('bytes=a-b 回 206 與對應片段', async () => {
    const res = await withRange(get('bytes=10-19'), asset());
    expect(res.status).toBe(206);
    expect(res.headers.get('Content-Range')).toBe('bytes 10-19/100');
    expect(res.headers.get('Content-Length')).toBe('10');
    expect(res.headers.get('Content-Type')).toBe('video/mp4');
    expect([...new Uint8Array(await res.arrayBuffer())]).toEqual(body.slice(10, 20).reduce((a, v) => [...a, v], []));
  });

  it('開放結尾 bytes=a- 與後綴 bytes=-n', async () => {
    const open = await withRange(get('bytes=95-'), asset());
    expect(open.headers.get('Content-Range')).toBe('bytes 95-99/100');
    const suffix = await withRange(get('bytes=-5'), asset());
    expect(suffix.headers.get('Content-Range')).toBe('bytes 95-99/100');
  });

  it('結尾超出檔案時截到最後一個位元組', async () => {
    const res = await withRange(get('bytes=90-500'), asset());
    expect(res.headers.get('Content-Range')).toBe('bytes 90-99/100');
  });

  it('起點超出檔案回 416', async () => {
    const res = await withRange(get('bytes=200-300'), asset());
    expect(res.status).toBe(416);
    expect(res.headers.get('Content-Range')).toBe('bytes */100');
  });

  it('看不懂的 Range（多段）忽略，回完整 200', async () => {
    const res = await withRange(get('bytes=0-1,5-6'), asset());
    expect(res.status).toBe(200);
  });

  it('非 200 的回應原樣傳回', async () => {
    const res = await withRange(get('bytes=0-1'), new Response('nope', { status: 404 }));
    expect(res.status).toBe(404);
  });
});
