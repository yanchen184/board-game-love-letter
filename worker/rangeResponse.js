/**
 * 靜態資產的 Range 回應：env.ASSETS.fetch 對 Range 請求回完整 200，
 * Safari／iOS 播放 <video> 需要 206 片段，所以 /media/* 由 Worker 自己切。
 */

const SINGLE_RANGE = /^bytes=(\d*)-(\d*)$/;

/**
 * 解析單段 Range。
 * @param {string} header - Range 標頭
 * @param {number} size - 檔案位元組數
 * @returns {{start:number,end:number}|'unsatisfiable'|null} null 表示忽略（多段或格式不符）
 */
function parseRange(header, size) {
  const match = SINGLE_RANGE.exec(header.trim());
  if (!match || (match[1] === '' && match[2] === '')) return null;
  if (match[1] === '') {
    const length = Number(match[2]);
    if (length === 0) return 'unsatisfiable';
    return { start: Math.max(size - length, 0), end: size - 1 };
  }
  const start = Number(match[1]);
  const end = match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1);
  if (start >= size || start > end) return 'unsatisfiable';
  return { start, end };
}

/**
 * 依請求的 Range 標頭把 200 資產回應轉成 206（或 416）。
 * @param {Request} request
 * @param {Response} response - env.ASSETS.fetch 的回應
 * @returns {Promise<Response>}
 */
export async function withRange(request, response) {
  if (response.status !== 200) return response;
  const headers = new Headers(response.headers);
  headers.set('Accept-Ranges', 'bytes');
  const header = request.headers.get('Range');
  if (!header) return new Response(response.body, { status: 200, headers });

  const buffer = await response.arrayBuffer();
  const size = buffer.byteLength;
  const range = parseRange(header, size);
  if (range === null) return new Response(buffer, { status: 200, headers });
  if (range === 'unsatisfiable') {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }
  headers.set('Content-Range', `bytes ${range.start}-${range.end}/${size}`);
  headers.set('Content-Length', String(range.end - range.start + 1));
  return new Response(buffer.slice(range.start, range.end + 1), { status: 206, headers });
}
