'use client';

import { useState } from 'react';
import { ResultCard } from '@/components/tool/ResultCard';
import { ErrorBanner, LoadingBanner } from '@/components/tool/ToolStatus';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextAreaField, TextField } from '@/components/ui/Field';
import { useDownloadResult } from '@/lib/hooks/use-download-result';
import { useReviewPrompt } from '@/lib/hooks/use-review-prompt';

export function CoverLetterGenerator() {
  const [applicantName, setApplicantName] = useState('');
  const [applicantAddress, setApplicantAddress] = useState('');
  const [applicantPhone, setApplicantPhone] = useState('');
  const [applicantEmail, setApplicantEmail] = useState('');
  const [employerName, setEmployerName] = useState('');
  const [employerAddress, setEmployerAddress] = useState('');
  const [role, setRole] = useState('');
  const [background, setBackground] = useState('');
  const [jobPost, setJobPost] = useState('');
  const [body, setBody] = useState('');
  const [bodyGenerated, setBodyGenerated] = useState(false);
  const [tailoring, setTailoring] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const { result, setResultFromBlob, clear: clearResult } = useDownloadResult();
  const { promptReview, reviewModal } = useReviewPrompt();

  const canTailor = Boolean(
    applicantName.trim() &&
      (applicantEmail.trim() || applicantPhone.trim()) &&
      role.trim() &&
      background.trim().length >= 30 &&
      jobPost.trim().length >= 80,
  );

  function clearPdfResult() {
    clearResult();
    setError('');
  }

  /** Changing anything the letter was written from means it must be written again. */
  function changed(set: (value: string) => void) {
    return (event: { target: { value: string } }) => {
      set(event.target.value);
      clearPdfResult();
      if (bodyGenerated) {
        setBody('');
        setBodyGenerated(false);
      }
    };
  }

  /** Address lines only affect the PDF, not the letter text. */
  function layoutChanged(set: (value: string) => void) {
    return (event: { target: { value: string } }) => {
      set(event.target.value);
      clearPdfResult();
    };
  }

  async function generateTailoredLetter() {
    if (!canTailor) {
      setError('Complete your details, role, background and full hiring post before tailoring the letter.');
      return;
    }
    setTailoring(true);
    setError('');
    clearResult();
    try {
      const response = await fetch('/api/career/generate-application-letter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ applicantName, applicantEmail, applicantPhone, employerName, role, background, jobPost }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.ok || typeof payload.letter !== 'string') {
        throw new Error(typeof payload.error === 'string' ? payload.error : 'Could not tailor your letter.');
      }
      setBody(payload.letter);
      setBodyGenerated(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not tailor your letter.');
    } finally {
      setTailoring(false);
    }
  }

  async function exportPdf() {
    if (!applicantName.trim() || !role.trim() || !body.trim()) {
      setError('Generate your tailored letter before downloading the PDF.');
      return;
    }
    setExporting(true);
    setError('');
    clearResult();
    try {
      const { renderLetterPdf } = await import('../logic/render-letter');
      const bytes = await renderLetterPdf({
        applicantName: applicantName.trim(),
        applicantAddressLines: applicantAddress.split('\n').filter(Boolean),
        applicantPhone: applicantPhone || undefined,
        applicantEmail: applicantEmail || undefined,
        date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
        employerName: employerName.trim() || 'The Hiring Manager',
        employerAddressLines: employerAddress.split('\n').filter(Boolean),
        role: role.trim(),
        body: body.trim(),
      });
      setResultFromBlob(new Blob([bytes as BlobPart], { type: 'application/pdf' }), 'application-letter.pdf');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate the letter.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Card title="1. Your details">
          <div className="space-y-3">
            <TextField label="Full name *" name="applicant-name" value={applicantName} onChange={changed(setApplicantName)} />
            <TextAreaField
              label="Your address"
              hint="one line per row"
              name="applicant-address"
              rows={2}
              value={applicantAddress}
              onChange={layoutChanged(setApplicantAddress)}
            />
            <TextField label="Phone *" hint="or email" name="applicant-phone" type="tel" value={applicantPhone} onChange={changed(setApplicantPhone)} />
            <TextField label="Email *" hint="or phone" name="applicant-email" type="email" value={applicantEmail} onChange={changed(setApplicantEmail)} />
            <TextAreaField
              label="Your relevant background *"
              name="applicant-background"
              rows={4}
              placeholder="Your experience, qualifications, skills and achievements"
              value={background}
              onChange={changed(setBackground)}
            />
          </div>
        </Card>

        <Card title="2. Role & employer">
          <div className="space-y-3">
            <TextField label="Position *" name="role" placeholder="e.g. Accountant" value={role} onChange={changed(setRole)} />
            <TextField label="Company / employer name" name="employer-name" value={employerName} onChange={changed(setEmployerName)} />
            <TextAreaField
              label="Employer address"
              hint="one line per row"
              name="employer-address"
              rows={2}
              value={employerAddress}
              onChange={layoutChanged(setEmployerAddress)}
            />
          </div>
        </Card>
      </div>

      <Card>
        <TextAreaField
          id="hiring-post"
          label="3. Paste the hiring post *"
          rows={8}
          value={jobPost}
          onChange={changed(setJobPost)}
          placeholder="Paste the complete job post here, including the responsibilities, requirements and preferred skills..."
        />
        <p className="mt-2 text-xs text-slate-500">
          The AI uses this post to understand what the employer needs. It only uses the experience and facts you provide above.
        </p>
      </Card>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <Button size="lg" block onClick={generateTailoredLetter} disabled={exporting || !canTailor} loading={tailoring} loadingText="Tailoring your letter...">
        Generate tailored application letter
      </Button>

      {tailoring && <LoadingBanner messages={['Reading the hiring post...', 'Matching your experience to the role...', 'Writing your application letter...']} />}

      {bodyGenerated && (
        <Card title="Your tailored letter" aside={<span className="text-xs font-semibold text-slate-500">Edit before downloading</span>}>
          <TextAreaField
            label="Letter text"
            name="letter-body"
            rows={11}
            value={body}
            onChange={(e) => {
              setBody(e.target.value);
              clearPdfResult();
            }}
          />
          <p className="mt-2 text-xs leading-5 text-slate-500">Review every claim and personalise the wording before submitting your application.</p>
        </Card>
      )}

      {exporting && <LoadingBanner messages={['Formatting your letter...']} />}

      {result ? (
        <ResultCard title="Your application letter is ready." download={result} onDownload={() => promptReview('cover-letter-generator')} />
      ) : (
        <Button size="lg" block variant="secondary" onClick={exportPdf} disabled={tailoring || !body.trim()} loading={exporting} loadingText="Preparing PDF...">
          Make the letter PDF
        </Button>
      )}
      {reviewModal}
    </div>
  );
}
