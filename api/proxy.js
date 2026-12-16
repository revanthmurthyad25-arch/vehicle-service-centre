const skippedRequestHeaders = new Set(['host', 'content-length', 'connection']);
const skippedResponseHeaders = new Set(['content-length', 'content-encoding', 'transfer-encoding', 'connection']);

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  return chunks.length ? Buffer.concat(chunks) : undefined;
}

module.exports = async function handler(req, res) {
  try {
    const backend = (process.env.BACKEND_URL || (process.env.VERCEL ? '' : 'http://localhost:8080')).replace(/\/+$/, '');
    if (!backend) return res.status(503).json({ message: 'The cloud API has not been configured yet.' });
    const base = backend.endsWith('/api') ? backend : `${backend}/api`;
    const requestUrl = new URL(req.url || '/', 'http://localhost');
    const route = req.query?.route ?? requestUrl.searchParams.get('route');
    const originalPath = requestUrl.pathname.replace(/^\/api\/?/, '');
    const path = (Array.isArray(route) ? route.join('/') : route || originalPath).replace(/^\/+/, '');
    requestUrl.searchParams.delete('route');
    if (!/^(?:health|dashboard|reports|customers|vehicles|technicians|service-bookings|job-cards)(?:\/|$)/.test(path)) return res.status(404).json({ message: 'Unknown API path' });
    const target = `${base}/${path}${requestUrl.search}`;

    const headers = {};
    for (const [name, value] of Object.entries(req.headers || {})) {
      if (!skippedRequestHeaders.has(name.toLowerCase())) {
        headers[name] = value;
      }
    }

    let body;
    if (['GET', 'HEAD'].includes(req.method)) {
      body = undefined;
    } else if (req.body !== undefined && req.body !== null) {
      body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    } else if (!['GET', 'HEAD'].includes(req.method)) {
      body = await readBody(req);
    }

    const response = await fetch(target, {
      method: req.method,
      headers,
      body,
      signal: AbortSignal.timeout(55000)
    });

    for (const [name, value] of response.headers) {
      if (!skippedResponseHeaders.has(name.toLowerCase())) {
        res.setHeader(name, value);
      }
    }

    if (response.status === 204) return res.status(204).end();
    res.status(response.status).send(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    res.status(502).json({ message: 'API proxy failed', detail: 'The backend may be waking up. Please try again shortly.' });
  }
};
