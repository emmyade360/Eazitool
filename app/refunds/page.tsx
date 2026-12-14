import { buildMetadata } from '@/app/seo';
import { contactLine, LegalList, LegalPage, LegalSection } from '@/components/legal/LegalPage';

export const metadata = buildMetadata({
  title: 'Refund Policy | Eazitool',
  description: 'Eazitool is free today. This policy explains refunds for paid credits if we introduce them: failed jobs, double charges and unused credits.',
  path: '/refunds',
});

export default function RefundsPage() {
  return (
    <LegalPage
      current="/refunds"
      title="Refund Policy"
      intro="Every Eazitool tool is free today, so there is nothing to refund. This page sets out how refunds will work if we introduce paid credits, so you know the rules before you ever pay."
      summary={[
        'Eazitool is free today. We never charge without you choosing to pay first.',
        'If a paid job fails because of us, your credits come back automatically.',
        'Charged twice, or paid and got no PIN? You get your money back or your PIN.',
        'Unused credits can be refunded within 7 days of buying them.',
      ]}
    >
      <LegalSection id="today" title="1. Eazitool is free today">
        <p>
          You don’t pay anything to use Eazitool. If anyone asks you to pay for Eazitool, or for access to a job listed on it, it isn’t us:
          please report it.
        </p>
      </LegalSection>

      <LegalSection id="credits" title="2. How paid credits would work">
        <p>
          If we add paid extras, you will buy credits through Paystack (card, bank transfer or USSD) and get an Eazitool PIN that holds
          them. The price and the number of credits each job uses will be shown before you pay. Credits don’t expire.
        </p>
      </LegalSection>

      <LegalSection id="refunds" title="3. When you get a refund">
        <LegalList
          items={[
            <>
              <strong className="text-slate-900">A paid job fails because of us:</strong> the credits it used are returned to your PIN
              automatically. If that doesn’t happen, contact us and we will return them.
            </>,
            <>
              <strong className="text-slate-900">Charged twice, or paid and got no PIN:</strong> we refund the extra payment in full, or
              give you the PIN you paid for, whichever you prefer.
            </>,
            <>
              <strong className="text-slate-900">Unused credits:</strong> if you haven’t used any credits from a purchase, you can ask for
              a full refund within 7 days of buying them.
            </>,
            <>
              <strong className="text-slate-900">A result that’s clearly broken:</strong> if a paid job gives a result that doesn’t work
              (for example, a file that won’t open) and we can’t fix it, we return the credits.
            </>,
          ]}
        />
      </LegalSection>

      <LegalSection id="no-refund" title="4. When we can’t refund">
        <LegalList
          items={[
            'Credits already used on jobs that worked, including when you changed your mind about the result.',
            'Purchases more than 7 days old where some credits have been used. Their remaining credits stay on your PIN.',
            'Credits taken away because the Terms of Use were broken.',
          ]}
        />
      </LegalSection>

      <LegalSection id="lost-pin" title="5. A lost PIN">
        <p>
          We store PINs in a form that even we can’t read, so we can’t show you an old one. If you lose it, send us the Paystack payment
          reference (in your payment receipt) and we will move the remaining credits to a new PIN.
        </p>
      </LegalSection>

      <LegalSection id="how" title="6. How to ask for a refund">
        <p>
          To ask for a refund, {contactLine()} within 30 days of the payment. Include the Paystack payment reference, the date, the amount
          and what went wrong. We reply within 2 working days and settle approved refunds within 5 working days, back to the way you paid.
          Your bank may take a few more days to show the money.
        </p>
        <p>
          Please contact us before asking your bank to reverse a payment; we can usually fix it faster. If a payment is reversed through
          your bank, the credits from it are removed from your PIN.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
