import { reviewSummaries } from './review-summaries.mjs';
import { migratedReviews, migratedPreviewReview } from './migrated-reviews.mjs';

const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra },
});
const clean = value => typeof value === 'string' ? value.trim().replace(/[\u0000-\u001f\u007f]/g, '') : '';
function validateReview(body) {
  if (!body || typeof body !== 'object' || body.website) throw new Error('Please check your review.');
  const author = clean(body.author), text = clean(body.text), rating = Number(body.rating);
  if (author.length < 2 || author.length > 60 || text.length < 15 || text.length > 1200 || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error('Enter a name, a rating from 1 to 5, and a review of 15 to 1,200 characters.');
  }
  return { author, text, rating };
}

let schemaReady;
async function init(db) {
  if (!schemaReady) schemaReady = (async () => {
    await db.exec('CREATE TABLE IF NOT EXISTS reviews (id TEXT PRIMARY KEY, author TEXT NOT NULL, text TEXT NOT NULL, rating INTEGER NOT NULL, created_at TEXT NOT NULL); CREATE TABLE IF NOT EXISTS review_limits (id TEXT PRIMARY KEY, expires_at INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS preview_archive (id TEXT PRIMARY KEY, author TEXT NOT NULL, text TEXT NOT NULL, rating INTEGER NOT NULL, created_at TEXT NOT NULL);');
    for (const review of migratedReviews) await db.prepare('INSERT OR IGNORE INTO reviews (id, author, text, rating, created_at) VALUES (?, ?, ?, ?, ?)').bind(review.id, review.author, review.text, review.rating, review.createdAt).run();
    const review = migratedPreviewReview;
    await db.prepare('INSERT OR IGNORE INTO preview_archive (id, author, text, rating, created_at) VALUES (?, ?, ?, ?, ?)').bind(review.id, review.author, review.text, review.rating, review.createdAt).run();
  })().catch(error => { schemaReady = undefined; throw error; });
  await schemaReady;
}

async function handleReviews(request, env) {
  if (!['GET', 'POST'].includes(request.method)) return json({ error: 'Method not allowed.' }, 405, { Allow: 'GET, POST' });
  try {
    const db = env.REVIEWS_DB;
    if (!db) throw new Error('Missing reviews database binding');
    await init(db);
    if (request.method === 'GET') {
      const { results = [] } = await db.prepare('SELECT id, author, text, rating, created_at AS createdAt FROM reviews ORDER BY created_at DESC LIMIT 50').all();
      const stats = await db.prepare('SELECT COUNT(*) AS count, COALESCE(SUM(rating), 0) AS total FROM reviews').first();
      const summaryRatings = reviewSummaries.filter(item => Number.isInteger(item.rating)).map(item => item.rating);
      const count = Number(stats?.count || 0) + summaryRatings.length;
      const total = Number(stats?.total || 0) + summaryRatings.reduce((sum, rating) => sum + rating, 0);
      return json({ reviews: [...results, ...reviewSummaries], average: count ? total / count : null, hasOlder: Number(stats?.count || 0) > 50, limitedSummary: Number(stats?.count || 0) >= 10000 });
    }
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');
    if (![url.origin, 'https://www.dubaicarrecoverynearme.com', 'https://dubaicarrecoverynearme.com'].includes(origin)) return json({ error: 'Submit your review from our website.' }, 403);
    if (!request.headers.get('Content-Type')?.includes('application/json')) return json({ error: 'Send JSON.' }, 415);
    if (Number(request.headers.get('Content-Length') || 0) > 8000) return json({ error: 'Your review is too long.' }, 413);
    let body;
    try { body = await request.text(); if (body.length > 8000) return json({ error: 'Your review is too long.' }, 413); body = JSON.parse(body); }
    catch { return json({ error: 'Please check your review.' }, 400); }
    let valid;
    try { valid = validateReview(body); } catch (error) { return json({ error: error.message }, 400); }
    const address = request.headers.get('CF-Connecting-IP') || 'unknown';
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(address));
    const fingerprint = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
    const now = Date.now(), guard = `${fingerprint}-${Math.floor(now / 1800000)}`;
    await db.prepare('DELETE FROM review_limits WHERE expires_at < ?').bind(now).run();
    const result = await db.prepare('INSERT OR IGNORE INTO review_limits (id, expires_at) VALUES (?, ?)').bind(guard, now + 86400000).run();
    if (!result.meta?.changes) return json({ error: 'Please wait 30 minutes before submitting another review.' }, 429);
    const review = { ...valid, id: crypto.randomUUID(), createdAt: new Date(now).toISOString() };
    try { await db.prepare('INSERT INTO reviews (id, author, text, rating, created_at) VALUES (?, ?, ?, ?, ?)').bind(review.id, review.author, review.text, review.rating, review.createdAt).run(); }
    catch (error) { await db.prepare('DELETE FROM review_limits WHERE id = ?').bind(guard).run().catch(() => {}); throw error; }
    return json({ review }, 201);
  } catch (error) {
    console.error('Review storage unavailable', error?.name || 'Error');
    return json({ error: 'Reviews are temporarily unavailable. Please try again shortly.' }, 503);
  }
}

const redirect = path => {
  if (path === '/blogs/dubai-to-other-emirates-car-transport/') return '/areas/';
  if (path.startsWith('/services/vehicle-recovery/')) return '/services/car-towing/';
  if (path.startsWith('/services/car-recovery/') || path === '/services/breakdown-recovery' || path.startsWith('/services/breakdown-recovery/')) return '/services/emergency-recovery/';
};
const retired = path => path.startsWith('/blogs/hotel-visitor-car-recovery-dubai/') || ['fuel-delivery', 'tyre-assistance', 'battery-assistance', 'truck-recovery', 'passing-assistance'].some(name => path.startsWith(`/services/${name}/`));
const retiredHtml = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>Service no longer listed</title><h1>This service is no longer listed</h1><p><a href="/services/">View current recovery services</a></p></html>';
const assetCacheControl = path => {
  if (/^\/assets\/[^/]+\.[0-9a-f]{12}\.(?:css|js)$/.test(path)) return 'public, max-age=31536000, immutable';
  if (/^\/assets\/service-art\/[^/]+\.webp$/.test(path) || path === '/assets/site-background-dubai-road.mp4') return 'public, max-age=86400';
  if (/^\/assets\/[^/]+\.(?:woff2|webp|svg)$/.test(path) || path === '/flatbed.webp') return 'public, max-age=3600';
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url), path = url.pathname;
    if (url.hostname === 'dubaicarrecoverynearme.com') {
      url.hostname = 'www.dubaicarrecoverynearme.com';
      return Response.redirect(url, 301);
    }
    if (path === '/api/reviews') return handleReviews(request, env);
    const destination = redirect(path);
    if (destination) return Response.redirect(new URL(destination, url), 301);
    if (retired(path)) return new Response(retiredHtml, { status: 410, headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'public, max-age=0, must-revalidate' } });
    const response = await env.ASSETS.fetch(request);
    const cacheControl = response.ok && assetCacheControl(path);
    if (!cacheControl) return response;
    const headers = new Headers(response.headers);
    headers.set('Cache-Control', cacheControl);
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  },
};
