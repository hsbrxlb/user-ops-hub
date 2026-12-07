// The few GitLab API calls publishing needs. The access token stays in this browser and is only sent to that GitLab.
export class RepoError extends Error {}

const OFFLINE = '连不上公司 GitLab。请确认在公司网络里或已开 VPN；浏览器问能不能访问本地网络时点“允许”。';
const REASONS = { 401: '访问令牌不对或已过期', 403: '这个访问令牌没有写入权限', 404: '仓库、分支或文件找不到，请把这句话发给网站同事' };

export function repoClient({ url, project, token }) {
  const api = `${url.replace(/\/$/, '')}/api/v4/projects/${encodeURIComponent(project)}/repository`;
  async function call(path, options = {}) {
    let res;
    try { res = await fetch(`${api}${path}`, { ...options, cache: 'no-store', headers: { 'PRIVATE-TOKEN': token, ...(options.body ? { 'Content-Type': 'application/json' } : {}) } }); }
    catch { throw new RepoError(OFFLINE); }
    if (res.ok) return res;
    let detail = '';
    try { const body = await res.json(); detail = String(body.message || body.error || ''); } catch {}
    throw new RepoError(REASONS[res.status] || `GitLab 没有接受（${res.status}）${detail ? `：${detail}` : ''}`);
  }
  const raw = (path, ref) => call(`/files/${encodeURIComponent(path)}/raw?ref=${encodeURIComponent(ref)}`);
  return {
    head: async branch => (await (await call(`/branches/${encodeURIComponent(branch)}`)).json()).commit.id,
    json: async (path, ref) => (await raw(path, ref)).json(),
    bytes: async (path, ref) => new Uint8Array(await (await raw(path, ref)).arrayBuffer()),
    /** Every file on the ref as path -> git blob id. */
    async tree(ref) {
      const files = new Map();
      for (let page = '1'; page;) {
        const res = await call(`/tree?ref=${encodeURIComponent(ref)}&recursive=true&per_page=100&page=${page}`);
        for (const item of await res.json()) if (item.type === 'blob') files.set(item.path, item.id);
        page = res.headers.get('x-next-page');
      }
      return files;
    },
    commit: async (branch, message, actions) => (await call('/commits', { method: 'POST', body: JSON.stringify({ branch, commit_message: message, actions }) })).json()
  };
}

export async function blobId(bytes) {
  const head = new TextEncoder().encode(`blob ${bytes.length}\0`);
  const all = new Uint8Array(head.length + bytes.length);
  all.set(head); all.set(bytes, head.length);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-1', all))].map(x => x.toString(16).padStart(2, '0')).join('');
}

export function base64(bytes) {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

/** Repository paths of the data the editor works from. */
export const DATA_FILES = {
  catalog: 'content/articles.json', faqs: 'content/faqs.json', editorial: 'content/editorial.json', store: 'content/store.json',
  products: 'content/products.json', provenance: 'internal/asset-provenance.json', designAssets: 'internal/design-assets.json'
};
export const RENDERER_FILES = ['templates.mjs', 'editorial.mjs', 'validate.mjs', 'site-render.mjs'];
