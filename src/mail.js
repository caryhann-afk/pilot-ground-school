// Email from the site through Cloudflare (the send_email binding "EMAIL"). On the free plan Cloudflare delivers only
// to addresses verified in Email Routing, so alerts go to staff who turned them on and verified their address.
// With the Workers Paid plan and Cloudflare Email Sending set up, set EMAIL_ANYONE to "true" and the same code can
// also email students and visitors. Emails never include tax, payment-account, or other personal details.
const CF = 'https://api.cloudflare.com/client/v4';
export const mailReady = env => !!(env.EMAIL && env.EMAIL_FROM);
export const anyoneMode = env => env.EMAIL_ANYONE === 'true';
const site = env => (env.SITE_URL || '').replace(/\/$/, '');
const escH = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export async function sendMail(env, to, subject, lines, link) {
  if (!mailReady(env) || !to) return false;
  const url = link ? site(env) + link : site(env);
  const text = [...lines, '', url ? 'Open the course: ' + url : '', '', 'You get this because email alerts are on in your course account. Turn them off under your name > Email alerts.'].join('\n');
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#0B2440;max-width:560px">${lines.map(l => `<p style="margin:0 0 10px">${escH(l)}</p>`).join('')}
    ${url ? `<p style="margin:16px 0"><a href="${escH(url)}" style="background:#0B2440;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;font-weight:bold">Open the course</a></p>` : ''}
    <p style="font-size:12px;color:#526174;margin-top:20px">You get this because email alerts are on in your course account. Turn them off under your name &gt; Email alerts.</p></div>`;
  try { await env.EMAIL.send({ to, from: { email: env.EMAIL_FROM, name: env.EMAIL_FROM_NAME || 'Private Pilot Ground School' }, subject, text, html }); return true; }
  catch (e) { console.error('email not sent', subject, e && e.message); return false; }
}
// Alert one user if they turned alerts on and can receive mail (verified address, or anyone-mode).
export async function alertUser(env, u, subject, lines, link) {
  if (!u || !u.email_alerts || u.practice_owner || u.beta_link_id || u.sandbox) return false;
  if (!anyoneMode(env) && !u.email_verified_at) return false;
  return sendMail(env, u.email, subject, lines, link);
}
// Alert the super instructor (the course owner).
export async function alertOwner(env, subject, lines, link) {
  const u = await env.DB.prepare(`SELECT * FROM users WHERE role='super' AND active=1 AND practice_owner IS NULL ORDER BY id LIMIT 1`).first();
  return alertUser(env, u, subject, lines, link);
}
// Cloudflare Email Routing destination addresses: adding one makes Cloudflare email a verification link.
export const cfApiReady = env => !!(env.CF_ACCOUNT_ID && env.CF_EMAIL_TOKEN);
async function cf(env, method, path, body) {
  const r = await fetch(`${CF}/accounts/${env.CF_ACCOUNT_ID}/email/routing/addresses${path}`, { method, headers: { authorization: 'Bearer ' + env.CF_EMAIL_TOKEN, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.success === false) throw new Error((d.errors && d.errors[0] && d.errors[0].message) || `Cloudflare error ${r.status}`);
  return d;
}
export async function verifiedAt(env, email) {
  const d = await cf(env, 'GET', '?per_page=50');
  const a = (d.result || []).find(x => String(x.email).toLowerCase() === String(email).toLowerCase());
  return a ? { exists: true, verified: a.verified ? Date.parse(a.verified) || Date.now() : null } : { exists: false, verified: null };
}
export async function requestVerification(env, email) {
  const v = await verifiedAt(env, email);
  if (v.exists) return v;
  await cf(env, 'POST', '', { email });
  return { exists: true, verified: null };
}
