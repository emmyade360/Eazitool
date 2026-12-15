import Link from 'next/link';
import { buildMetadata, siteConfig } from '@/app/seo';
import { contactLine, LegalList, LegalPage, LegalSection } from '@/components/legal/LegalPage';
import { business } from '@/lib/legal';

export const metadata = buildMetadata({
  title: 'Terms of Use | Eazitool',
  description: 'The rules for using Eazitool’s free PDF, document, image and CV tools and its job listings.',
  path: '/terms',
});

const link = 'font-semibold text-blue-700 underline-offset-2 hover:underline';

export default function TermsPage() {
  return (
    <LegalPage
      current="/terms"
      title="Terms of Use"
      intro={`These terms are the agreement between you and ${business.operator ? `${business.operator}, which runs Eazitool` : 'Eazitool'} (${siteConfig.host}). By using the site you accept them. If you don’t agree, please don’t use Eazitool.`}
      summary={[
        'Eazitool is free to use today, with no account.',
        'Your files stay yours. Only upload files you have the right to use.',
        'Don’t use Eazitool to fake documents, break the law or attack the site.',
        'Check AI results and CVs before you send them: you are responsible for what they say.',
        'Never pay anyone to apply for a job you found here.',
      ]}
    >
      <LegalSection id="service" title="1. The service">
        <p>
          Eazitool offers tools for PDFs, documents, images and CVs, and job listings. Every tool is free today and needs no account. We
          may add, change or remove tools, set fair daily limits, or offer paid extras later. Paid extras will be clearly priced before you
          pay and covered by our{' '}
          <Link href="/refunds" className={link}>
            Refund Policy
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection id="your-files" title="2. Your files and content">
        <p>
          You keep every right to the files and text you use with Eazitool. You let us process them only to give you the result you asked
          for, as our{' '}
          <Link href="/privacy" className={link}>
            Privacy Policy
          </Link>{' '}
          describes. You promise that you own the files or have permission to use them, including the right to unlock, edit or convert
          them.
        </p>
        <p>Keep your own copy of important files. We don’t store your files, so we can’t recover them for you.</p>
      </LegalSection>

      <LegalSection id="rules" title="3. What you must not do">
        <LegalList
          items={[
            'Create or alter documents to deceive anyone: fake certificates, results, IDs, bank statements, receipts, letters or signatures.',
            'Remove a password from a PDF you are not allowed to open.',
            'Upload anything illegal, or material that infringes someone else’s copyright or privacy.',
            'Upload viruses or harmful code, or try to break, overload or get around the site’s limits and security.',
            'Copy the site’s content in bulk or use automated tools to make heavy use of it.',
            'Post fake, misleading or fee-charging jobs.',
          ]}
        />
        <p>We may block access, remove content or report illegal activity to the authorities if these rules are broken.</p>
      </LegalSection>

      <LegalSection id="ai" title="4. AI results and CVs">
        <p>
          Some tools use AI to write or type results. AI can be wrong or leave things out. Read everything before you use it. You are
          responsible for the documents you send: a CV or cover letter must describe your real experience and skills. CV Tailor and the
          keyword match are guides, not a promise that you will be shortlisted or hired.
        </p>
      </LegalSection>

      <LegalSection id="jobs" title="5. Job listings">
        <LegalList
          items={[
            'Remote jobs come from Jobicy and the employers they list. Jobs posted on Eazitool come from employers and are checked by us before they go live.',
            'Checking a job lowers the risk of scams but doesn’t remove it. We don’t employ, recruit for or guarantee any employer, and we aren’t part of any hiring decision.',
            'A real employer never asks you to pay to apply, for training, or for a “processing fee”. If one does, stop and report the job to us.',
            'Employers who post must describe a real job accurately, must not charge applicants anything, and must follow Nigerian employment law. We may refuse or remove any job.',
          ]}
        />
      </LegalSection>

      <LegalSection id="ours" title="6. Our name and site">
        <p>
          The Eazitool name, logo, design and software belong to {business.name}. You may link to Eazitool and share files you made with
          it, but don’t copy the site or use our name or logo in a way that suggests we endorse you.
        </p>
      </LegalSection>

      <LegalSection id="warranty" title="7. No guarantee">
        <p>
          We work hard to keep Eazitool accurate and available, but the tools are provided “as is”. We don’t promise that every result
          will be perfect, that the site will never be down, or that a converted file will look exactly like the original. Check results
          before you rely on them.
        </p>
      </LegalSection>

      <LegalSection id="liability" title="8. Limits on our liability">
        <p>
          As far as the law allows, we are not liable for lost files, lost income, missed deadlines or other indirect loss from using
          Eazitool, the job listings or AI results. If we are found liable, our total liability is limited to the amount you paid us in the
          12 months before the claim, or ₦10,000 if you paid nothing. Nothing in these terms limits a right you have under Nigerian law
          that cannot be limited.
        </p>
      </LegalSection>

      <LegalSection id="law" title="9. Governing law">
        <p>
          These terms are governed by the laws of the Federal Republic of Nigeria. If there is a dispute, please talk to us first; if we
          can’t settle it, the courts of Nigeria will decide it.
        </p>
      </LegalSection>

      <LegalSection id="changes" title="10. Changes to these terms">
        <p>
          When we change these terms, we update the date at the top. Using Eazitool after a change means you accept the new terms. For
          questions, {contactLine()}.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
