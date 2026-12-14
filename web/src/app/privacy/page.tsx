import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { CONTACT_EMAIL } from '@/lib/contact';

export const metadata: Metadata = {
  title: 'Privacy policy',
  description: 'What House of AB knows about you, why, and how to have it deleted.',
};

const LINK = 'font-semibold text-forest-800 underline underline-offset-4';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="font-display text-3xl leading-tight text-forest-900">{title}</h2>
      <div className="mt-4 space-y-4 leading-relaxed text-ink/85 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}

/** Keep this true: update it, and its date, when the site starts saving or sharing anything new. */
export default function PrivacyPage() {
  return (
    <article className="container-x py-16 sm:py-24">
      <div className="mx-auto max-w-2xl">
        <p className="eyebrow">Updated 15 December 2026</p>
        <h1 className="mt-4 font-display text-5xl leading-tight text-forest-900 sm:text-6xl">
          Privacy policy
        </h1>
        <p className="mt-6 text-lg leading-relaxed text-muted">
          House of AB (Anbudan Bhuvi) runs anbudanbhuvi.com. You can look around without telling us
          who you are. This page says what we save when you log in, and what you can do about it.
        </p>

        <Section title="When you log in with Google">
          <p>Google asks for your permission, then gives us:</p>
          <ul>
            <li>your name</li>
            <li>your email address, and whether Google has confirmed it</li>
            <li>an ID for your Google account, so we recognise you next time</li>
          </ul>
          <p>
            We use these only to log you in and to show you your account. We never see your Google
            password, and we can’t read your email, contacts or files.
          </p>
        </Section>

        <Section title="Where it is kept">
          <p>
            Your account is kept with Amazon Web Services in Mumbai, India. Our website is hosted by
            Vercel. Like most websites, it keeps short technical records of visits, such as the IP
            address and the page that was opened, to keep the site working and safe.
          </p>
          <p>
            These companies handle your details for us. We don’t sell your details, share them with
            advertisers or use them for advertising.
          </p>
        </Section>

        <Section title="In your browser">
          <ul>
            <li>
              Login cookies keep you logged in for up to 14 days. Logging out removes them. Another
              one lasts up to 10 minutes while you log in. Amazon’s login page also sets its own.
            </li>
            <li>Your bag and wishlist are saved in your browser, not with us.</li>
          </ul>
          <p>We don’t use advertising or tracking cookies.</p>
        </Section>

        <Section title="Your choices">
          <p>
            We keep your account until you ask us to delete it. To see, correct or delete your
            details, write to{' '}
            <a href={`mailto:${CONTACT_EMAIL}`} className={LINK}>
              {CONTACT_EMAIL}
            </a>{' '}
            from the email address you log in with.
          </p>
          <p>
            You can also remove our access in your{' '}
            <a href="https://myaccount.google.com/connections" className={LINK}>
              Google account
            </a>
            . That stops new logins but doesn’t delete the account you have with us.
          </p>
        </Section>

        <Section title="Changes">
          <p>
            We’ll update this page and its date before we start saving anything new, such as a
            delivery address.
          </p>
        </Section>
      </div>
    </article>
  );
}
