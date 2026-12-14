import { describe, expect, it } from 'vitest';
import {
  addDays,
  applyHref,
  descriptionBlocks,
  descriptionHtml,
  excerptOf,
  idFromListingSlug,
  isExpired,
  isRealDate,
  lagosDate,
  normalizeUrl,
  placeLabel,
  postedJobPath,
  postedSalary,
  searchPostedJobs,
  toPublic,
  validateSubmission,
  type PostedJob,
} from './posted';

const NOW = Date.parse('2026-12-14T10:00:00Z');

const DESCRIPTION =
  'We are hiring a sales executive for our Ikeja showroom.\n\nYou will:\n- Meet walk-in customers\n- Follow up leads by phone\n\nWe offer a monthly salary, HMO and transport allowance.';

const valid = (extra: Record<string, unknown> = {}) => ({
  title: '  Sales   Executive ',
  company: 'Ade Motors Ltd',
  companyWebsite: 'ademotors.ng',
  workplace: 'on-site',
  location: 'Ikeja, Lagos',
  type: 'full-time',
  salaryMin: '150,000',
  salaryMax: '250000',
  salaryCurrency: 'NGN',
  salaryPeriod: 'month',
  description: DESCRIPTION,
  applyTo: 'Jobs@AdeMotors.ng',
  closesOn: '2027-01-10',
  contactName: 'Tola Ade',
  contactEmail: 'tola@ademotors.ng',
  contactPhone: '0803 123 4567',
  confirm: true,
  ...extra,
});

describe('validateSubmission', () => {
  it('accepts and tidies a complete job', () => {
    const result = validateSubmission(valid(), NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({
      title: 'Sales Executive',
      companyWebsite: 'https://ademotors.ng/',
      salaryMin: 150000,
      salaryMax: 250000,
      applyTo: 'jobs@ademotors.ng',
      contactPhone: '0803 123 4567',
    });
  });

  it('names each field that is wrong', () => {
    const result = validateSubmission(
      valid({ title: '', workplace: 'moon', type: 'gig', description: 'too short', applyTo: 'call me', contactEmail: 'nope', confirm: false }),
      NOW,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.errors).sort()).toEqual(['applyTo', 'confirm', 'contactEmail', 'description', 'title', 'type', 'workplace']);
  });

  it('needs a location for on-site jobs but not remote ones', () => {
    const onsite = validateSubmission(valid({ location: '' }), NOW);
    expect(onsite.ok || onsite.errors.location).toBeTruthy();
    expect(onsite.ok).toBe(false);
    const remote = validateSubmission(valid({ workplace: 'remote', location: '' }), NOW);
    expect(remote.ok && remote.value.location).toBe('Nigeria');
  });

  it('checks the salary range', () => {
    const backwards = validateSubmission(valid({ salaryMin: '300000', salaryMax: '100000' }), NOW);
    expect(!backwards.ok && backwards.errors.salaryMin).toMatch(/below/);
    const words = validateSubmission(valid({ salaryMin: 'negotiable' }), NOW);
    expect(!words.ok && words.errors.salaryMin).toBeTruthy();
    const none = validateSubmission(valid({ salaryMin: '', salaryMax: '' }), NOW);
    expect(none.ok && none.value.salaryMin).toBeNull();
  });

  it('keeps the closing date between today and 90 days ahead', () => {
    expect(validateSubmission(valid({ closesOn: '2026-12-13' }), NOW).ok).toBe(false);
    expect(validateSubmission(valid({ closesOn: '2026-12-14' }), NOW).ok).toBe(true);
    expect(validateSubmission(valid({ closesOn: '2027-06-01' }), NOW).ok).toBe(false);
    expect(validateSubmission(valid({ closesOn: '2027-02-31' }), NOW).ok).toBe(false);
    const defaulted = validateSubmission(valid({ closesOn: '' }), NOW);
    expect(defaulted.ok && defaulted.value.closesOn).toBe('2027-01-13');
  });

  it('accepts web addresses for applying and rejects other schemes', () => {
    const url = validateSubmission(valid({ applyTo: 'https://ademotors.ng/careers' }), NOW);
    expect(url.ok && url.value.applyTo).toBe('https://ademotors.ng/careers');
    expect(validateSubmission(valid({ applyTo: 'javascript:alert(1)' }), NOW).ok).toBe(false);
    expect(validateSubmission(valid({ companyWebsite: 'ftp://ademotors.ng' }), NOW).ok).toBe(false);
  });

  it('survives junk input', () => {
    expect(validateSubmission(null, NOW).ok).toBe(false);
    expect(validateSubmission('job', NOW).ok).toBe(false);
    expect(validateSubmission({ title: { evil: true } }, NOW).ok).toBe(false);
  });
});

describe('dates', () => {
  it('uses Lagos time', () => {
    expect(lagosDate(Date.parse('2026-12-14T23:30:00Z'))).toBe('2026-12-15');
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(isRealDate('2026-02-29')).toBe(false);
    expect(isRealDate('2028-02-29')).toBe(true);
  });

  it('keeps a job open until the end of its closing day in Lagos', () => {
    expect(isExpired({ closesOn: '2026-12-14' }, Date.parse('2026-12-14T22:59:00Z'))).toBe(false);
    expect(isExpired({ closesOn: '2026-12-14' }, Date.parse('2026-12-14T23:00:01Z'))).toBe(true);
  });
});

describe('addresses', () => {
  it('builds a readable listing address that leads back to the ID', () => {
    const path = postedJobPath({ id: 'abcdefgh23', title: 'Sales Executive (Ikeja)', location: 'Lagos', workplace: 'on-site' });
    expect(path).toBe('/jobs/listing/sales-executive-ikeja-lagos-abcdefgh23');
    expect(idFromListingSlug(path.split('/').pop()!)).toBe('abcdefgh23');
    expect(postedJobPath({ id: 'abcdefgh23', title: 'Writer', location: 'Nigeria', workplace: 'remote' })).toBe('/jobs/listing/writer-abcdefgh23');
    expect(idFromListingSlug('168785-occupational-therapist')).toBeNull();
    expect(idFromListingSlug('x-ABCDEFGH23')).toBeNull();
  });

  it('normalises web addresses', () => {
    expect(normalizeUrl('example.com/jobs')).toBe('https://example.com/jobs');
    expect(normalizeUrl('http://localhost:3000')).toBeNull();
    expect(normalizeUrl('https://user:pw@example.com')).toBeNull();
    expect(normalizeUrl('not a url')).toBeNull();
  });

  it('makes an email apply link with a subject', () => {
    expect(applyHref('jobs@ade.ng', 'Driver')).toBe('mailto:jobs@ade.ng?subject=Application%3A%20Driver');
    expect(applyHref('https://ade.ng/apply', 'Driver')).toBe('https://ade.ng/apply');
  });
});

describe('display', () => {
  it('formats Naira salaries', () => {
    expect(postedSalary({ salaryMin: 150000, salaryMax: 250000, salaryCurrency: 'NGN', salaryPeriod: 'month' })).toBe('₦150k–₦250k / month');
    expect(postedSalary({ salaryMin: null, salaryMax: null, salaryCurrency: 'NGN', salaryPeriod: 'month' })).toBeNull();
  });

  it('labels the place', () => {
    expect(placeLabel({ workplace: 'on-site', location: 'Ikeja, Lagos' })).toBe('Ikeja, Lagos');
    expect(placeLabel({ workplace: 'hybrid', location: 'Abuja' })).toBe('Hybrid · Abuja');
  });

  it('splits descriptions into paragraphs and lists', () => {
    expect(descriptionBlocks(DESCRIPTION)).toEqual([
      { kind: 'p', text: 'We are hiring a sales executive for our Ikeja showroom.' },
      { kind: 'p', text: 'You will:' },
      { kind: 'ul', items: ['Meet walk-in customers', 'Follow up leads by phone'] },
      { kind: 'p', text: 'We offer a monthly salary, HMO and transport allowance.' },
    ]);
  });

  it('escapes HTML in structured-data descriptions', () => {
    expect(descriptionHtml('Use <b>bold</b> & more\n- one')).toBe('<p>Use &lt;b&gt;bold&lt;/b&gt; &amp; more</p><ul><li>one</li></ul>');
  });

  it('makes short excerpts', () => {
    expect(excerptOf('Line one\n- item a\n- item b')).toBe('Line one; item a; item b');
    expect(excerptOf('word '.repeat(100), 30).length).toBeLessThanOrEqual(30);
  });
});

describe('privacy', () => {
  it('never exposes contact details publicly', () => {
    const result = validateSubmission(valid(), NOW);
    if (!result.ok) throw new Error('invalid');
    const job: PostedJob = { ...result.value, id: 'abcdefgh23', status: 'approved', createdAt: '', reviewedAt: null, reviewNote: 'x', keyHash: 'h' };
    const shown = toPublic(job);
    expect(Object.keys(shown)).not.toEqual(expect.arrayContaining(['contactEmail']));
    expect(JSON.stringify(shown)).not.toMatch(/tola@|0803|keyHash/);
  });

  it('searches the public fields', () => {
    const result = validateSubmission(valid(), NOW);
    if (!result.ok) throw new Error('invalid');
    const job = toPublic({ ...result.value, id: 'abcdefgh23', status: 'approved', createdAt: '', reviewedAt: null, reviewNote: null, keyHash: 'h' });
    expect(searchPostedJobs([job], 'sales ikeja')).toHaveLength(1);
    expect(searchPostedJobs([job], 'nurse')).toHaveLength(0);
  });
});
