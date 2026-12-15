import Link from 'next/link';
import { buildMetadata, siteConfig } from '@/app/seo';
import { contactLine, LegalList, LegalPage, LegalSection } from '@/components/legal/LegalPage';
import { business } from '@/lib/legal';

export const metadata = buildMetadata({
  title: 'Privacy Policy | Eazitool',
  description:
    'How Eazitool handles your files and data: most tools run on your device, server tools keep nothing, no accounts, no advertising cookies.',
  path: '/privacy',
});

const ON_DEVICE = ['PDF Editor', 'Doc Editor', 'Merge PDF', 'Split PDF', 'Compress PDF', 'Unlock PDF', 'Image Converter', 'Image Resizer', 'Document Scanner'];
const ON_SERVER = ['Document Converter', 'CV Builder (previews and downloads)', 'Roast My CV', 'CV Tailor', 'Cover Letter Generator', 'Audio to Document'];

export default function PrivacyPage() {
  return (
    <LegalPage
      current="/privacy"
      title="Privacy Policy"
      intro={`This policy explains what happens to your files and information when you use Eazitool (${siteConfig.host})${business.operator ? `, which is run by ${business.operator}` : ''}. We follow the Nigeria Data Protection Act 2023.`}
      summary={[
        'You don’t need an account. We don’t ask for your name to use any tool.',
        'Most tools work on your phone or computer, so your file is never uploaded.',
        'Tools that need our server use your file only to do the job and don’t keep it.',
        'Some tools send text or audio to our AI provider, Groq, to produce their result.',
        'No advertising, no tracking cookies, and we never sell your data.',
      ]}
    >
      <LegalSection id="files" title="1. Your files">
        <p>Where your file is processed depends on the tool. Each tool page says which kind it is.</p>
        <p>
          <strong className="text-slate-900">On your device (“Runs on your device · not uploaded”):</strong> {ON_DEVICE.join(', ')}. The file stays
          on your phone or computer. Two small exceptions: the Image Converter makes HEIF files on our server, and very old browsers that
          can’t run the Image Resizer fall back to our server. In both cases only photos under 4 MB are sent, and they are not kept. The
          PDF Editor and Doc Editor may fetch fonts from Google Fonts through our server; only the set of letters needed is sent, never
          your document.
        </p>
        <p>
          <strong className="text-slate-900">On our server:</strong> {ON_SERVER.join(', ')}. Your file or text is sent over an encrypted
          connection, used to make your result, and then discarded. We don’t save it, and its contents are not written to our logs.
        </p>
      </LegalSection>

      <LegalSection id="ai" title="2. AI processing">
        <p>
          Roast My CV, CV Tailor, the Cover Letter Generator and Audio to Document send the text of your CV, the job advert or pieces of
          your recording to Groq, Inc. (United States), which runs the AI that writes or types the result. Groq processes it under its own
          privacy policy. We don’t use your content to train AI models. The CV Builder does not use AI: what you type is what goes on your
          CV.
        </p>
        <p>AI can make mistakes. Read what it produces before you send it to anyone.</p>
      </LegalSection>

      <LegalSection id="stored" title="3. What we keep">
        <LegalList
          items={[
            <>
              <strong className="text-slate-900">Reviews:</strong> the rating, comment and the email address you choose to add. We keep
              the most recent 5,000 reviews.
            </>,
            <>
              <strong className="text-slate-900">Visitor counts:</strong> daily totals of visits, page views and downloads per tool. They
              hold no visitor IDs, IP addresses or file names, and are deleted after 8 days.
            </>,
            <>
              <strong className="text-slate-900">Error reports:</strong> when something breaks, we record the error message, the tool and the
              page address so we can fix it. Email addresses are removed and your files are never included. We keep the latest 300.
            </>,
            <>
              <strong className="text-slate-900">Issue reports:</strong> when you use “Report an issue”, the issue type, your description,
              the page and the email you choose to add are emailed to us through Web3Forms.
            </>,
            <>
              <strong className="text-slate-900">Job posts:</strong> the job details and the contact name, email and phone the employer
              gives. The job details are shown publicly once we approve the job; the contact details are only used to check the job and are
              never shown. Both are deleted about two months after the job closes or is turned down.
            </>,
            <>
              <strong className="text-slate-900">IP addresses:</strong> used to stop abuse (for example, too many requests in a few
              minutes). They sit in short-lived counters that expire within an hour. Our hosting provider also keeps standard server logs.
            </>,
          ]}
        />
      </LegalSection>

      <LegalSection id="storage" title="4. Cookies and browser storage">
        <p>
          We don’t use advertising or tracking cookies. Your browser stores a few small settings in its local storage: whether the
          sidebar is collapsed, whether we’ve already asked you for a review, and the date of your last visit (so you are counted once a
          day). They stay on your device and you can clear them in your browser settings. The only cookie is a sign-in cookie for site
          administrators.
        </p>
      </LegalSection>

      <LegalSection id="services" title="5. Services we use">
        <p>These providers handle data for us, each under its own privacy policy. Some are outside Nigeria.</p>
        <LegalList
          items={[
            'Vercel (United States): hosts the website.',
            'Groq (United States): the AI tools listed above.',
            'Upstash: stores reviews, visitor counts, error reports, job posts and the abuse counters.',
            'Web3Forms: delivers “Report an issue” messages to us by email.',
            'Google Fonts: supplies fonts for documents you edit.',
            'Jobicy: supplies the remote job listings. When you open a job, you go to Jobicy or the employer’s site, under their policies.',
          ]}
        />
        <p>
          Because some providers are abroad, your data may be processed outside Nigeria; each one gets only what it needs to do its job. We use
          your data because you asked for the tool (to provide the service), or, for visitor counts, error reports and abuse prevention,
          because we have a legitimate interest in keeping Eazitool working and safe.
        </p>
      </LegalSection>

      <LegalSection id="payments" title="6. Payments">
        <p>
          Every tool is free today. If we add paid credits, payments will go through Paystack and we will never see your card or bank
          details. We will update this policy before any payment starts. See the{' '}
          <Link href="/refunds" className="font-semibold text-blue-700 underline-offset-2 hover:underline">
            Refund Policy
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection id="rights" title="7. Your rights">
        <p>
          Under the Nigeria Data Protection Act you can ask to see, correct or delete the personal data we hold about you, object to how
          we use it, or withdraw your consent. Because there are no accounts, we usually hold nothing about you; a review you left or a
          job you posted is the exception. To make a request, {contactLine()}, and we will reply within 30 days. You can also complain to
          the Nigeria Data Protection Commission (ndpc.gov.ng).
        </p>
      </LegalSection>

      <LegalSection id="children" title="8. Children">
        <p>
          If you are under 18, use Eazitool with a parent’s or guardian’s permission. We don’t knowingly collect personal data from
          children; if you think a child has given us some, tell us and we will delete it.
        </p>
      </LegalSection>

      <LegalSection id="changes" title="9. Changes to this policy">
        <p>When we change this policy, we update the date at the top. Big changes will also be announced on the homepage.</p>
      </LegalSection>
    </LegalPage>
  );
}
