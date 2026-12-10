// Avalara 1099 & W-9 (API v2). Avalara collects each instructor's W-9 on its own secure site, checks the TIN with
// the IRS, and files Forms 1099-NEC. This site sends the W-9 request, reads whether it was signed, and at year end
// creates the 1099-NEC drafts. A W-9's TIN and address pass through only while a 1099 is being created; they are
// never stored, logged, or shown here.
// API reference: github.com/avadev/Avalara-SDK-Typescript (docs/A1099/V2), October 2026.
const BASES = { production: 'https://api.avalara.com/avalara1099', sandbox: 'https://api.sbx.avalara.com/avalara1099' };
export const avalaraReady = env => !!(env.AVALARA_1099_TOKEN && env.AVALARA_COMPANY_ID);
export const avalaraEnv = env => env.AVALARA_ENV === 'production' ? 'production' : 'sandbox';
const base = env => env.AVALARA_BASE_URL || BASES[avalaraEnv(env)];

export async function ava(env, method, path, body) {
  const headers = { authorization: 'Bearer ' + env.AVALARA_1099_TOKEN, 'avalara-version': '2.0', accept: 'application/json',
    'x-correlation-id': crypto.randomUUID(), 'x-avalara-client': 'PilotGroundSchool;1.0;CloudflareWorkers;1.0' };
  if (body) headers['content-type'] = 'application/json';
  let r; try { r = await fetch(base(env) + path, { method, headers, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw new Error('Avalara could not be reached. Try again in a minute.'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    // Report Avalara's message, never the request body (it may hold personal information).
    const msg = d.message || d.title || (Array.isArray(d.errors) && d.errors.map(e => e.message || e.title || e).join('; ')) || `HTTP ${r.status}`;
    console.error('avalara', method, path.replace(/\/[A-Za-z0-9_-]{16,}/g, '/…'), r.status);
    const e = new Error(r.status === 401 || r.status === 403 ? 'Avalara refused the API token. Check AVALARA_1099_TOKEN.' : 'Avalara: ' + String(msg).slice(0, 300)); e.status = r.status; throw e;
  }
  return d;
}
// Email the instructor a W-9 request from Avalara. Returns Avalara's form id.
export async function requestW9(env, u) {
  const d = await ava(env, 'POST', '/w9/forms/$create-and-send-email', {
    type: 'W9', companyId: env.AVALARA_COMPANY_ID, email: u.email, name: u.name, referenceId: 'pgs-instructor-' + u.id });
  if (!d.id) throw new Error('Avalara did not return a form id.');
  return d.id;
}
export const resendW9 = (env, id) => ava(env, 'POST', `/w9/forms/${encodeURIComponent(id)}/$send-email`);
// Whether the W-9 has been signed, and the IRS TIN-match status. Only these two facts leave this function.
export async function w9Status(env, id) {
  const d = await ava(env, 'GET', `/w9/forms/${encodeURIComponent(id)}`);
  return { signedAt: d.signedDate ? Date.parse(d.signedDate) || Date.now() : null, tinStatus: (d.tinMatchStatus && d.tinMatchStatus.status) || null,
    entryStatus: (d.entryStatus && d.entryStatus.status) || null };
}
// Create a Form 1099-NEC draft from the signed W-9. Not scheduled for filing: the owner reviews it in Avalara first.
export async function create1099Nec(env, { w9Id, instructorId, year, amountCents }) {
  const w = await ava(env, 'GET', `/w9/forms/${encodeURIComponent(w9Id)}`);
  if (!w.signedDate) throw new Error('The W-9 has not been completed in Avalara yet.');
  const business = ['BUSINESS', 'EIN'].includes(String(w.tinType || '').toUpperCase());
  const name = String(w.name || '').trim(), parts = name.split(/\s+/);
  const form = {
    type: '1099-NEC', issuerId: env.AVALARA_ISSUER_ID, taxYear: year, referenceId: `pgs-${instructorId}-${year}`,
    nonemployeeCompensation: Math.round(amountCents) / 100,
    tin: w.tin, tinType: w.tinType, email: w.email,
    address: w.mailingAddress || w.address, city: w.mailingCity || w.city, state: w.mailingState || w.state, zip: w.mailingZip || w.zip, countryCode: 'US',
    ...(business ? { businessName: name } : { firstName: parts[0] || name, lastName: parts.slice(1).join(' ') || parts[0] || name }),
  };
  const d = await ava(env, 'POST', '/1099/forms', form);
  return d.id || null;
}
