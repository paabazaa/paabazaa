import Link from 'next/link';
import { PageShell } from '@/components/layout/PageShell';
import { Prose } from '@/components/layout/Prose';
import { site } from '@/lib/site';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata('/privacy');

/** A visible marker for facts only the owner can supply. Search the page for "to confirm" before launch. */
function Confirm({ what }: { what: string }) {
  return <strong className="rounded bg-yellow-100 px-1 text-yellow-900">[{site.name} to confirm: {what}]</strong>;
}

const h3 = 'mt-4 font-semibold text-slate-900 dark:text-slate-50';

export default function Page() {
  const contact = (
    <>
      our <Link href="/contact">contact form</Link>
      {site.email ? <> or <a href={`mailto:${site.email}`}>{site.email}</a></> : <> (<Confirm what="privacy contact email" />)</>}
    </>
  );
  return (
    <PageShell title="Privacy Policy">
      <Prose updated="December 28, 2026">
        <p>
          {site.name} is an online learning platform based in Ghana, serving learners and instructors around the world. This policy explains what
          personal information we collect, why, who sees it, how long we keep it and what rights you have.
        </p>
        <p>
          We aim to follow the Ghana Data Protection Act, 2012 (Act 843) and, for visitors in the United Kingdom and European Union, the UK GDPR and
          EU GDPR. We apply the same protections to everyone.
        </p>

        <h2>Who is responsible for your information</h2>
        <p>
          {site.name} decides how and why your personal information is used (the &quot;controller&quot;). Legal name: <Confirm what="registered business name" />.
          Address: {site.address ? site.address : <Confirm what="registered address" />}.
          Data Protection Commission (Ghana) registration number: <Confirm what="registration number, or remove this line if not registered" />.
          Send privacy requests through {contact}.
        </p>

        <h2>What we collect</h2>
        <h3 className={h3}>When you register</h3>
        <ul>
          <li>Name, email address and password (stored only as a secure hash; we cannot read it).</li>
          <li>Date of birth (we use it only to apply our age rules; we do not verify it).</li>
          <li>A photo of yourself, shown on your student or instructor ID card.</li>
          <li>If you are under 16: a parent or guardian email address and your confirmation that they agree.</li>
          <li>Your role (learner, instructor or administrator) and a student or instructor ID number we generate.</li>
        </ul>
        <h3 className={h3}>Optional profile details</h3>
        <ul>
          <li>Headline, biography, location, time zone, language, skills, interests, learning goals, and website and social links, if you add them.</li>
        </ul>
        <h3 className={h3}>Learning activity</h3>
        <ul>
          <li>Courses you enrol in, lessons you complete, your position in videos and your progress.</li>
          <li>Assessment attempts, answers, scores, grades, instructor feedback and peer reviews.</li>
          <li>Certificates issued to you (your name, course, date, score and grade, and a certificate number).</li>
          <li>Reviews and forum posts you choose to publish, and private notes you write in lessons.</li>
        </ul>
        <h3 className={h3}>Instructors</h3>
        <ul>
          <li>Courses, lessons, resources and assessments you create, and your public instructor profile.</li>
        </ul>
        <h3 className={h3}>Messages and security</h3>
        <ul>
          <li>Contact form: your name, email, subject, message and the IP address it was sent from (to limit spam).</li>
          <li>Sign-in tokens and sessions, and security events: sign-in attempts are rate limited, and changes to important records (for example enrolments, certificates and payments) are written to an audit log with the account that made them. The audit log does not store users&apos; names or email addresses.</li>
          <li>Your IP address and browser details are received by our servers and hosting provider when you use the site.</li>
        </ul>
        <p>
          We do not collect payment card details. All courses are currently free and the payment features in our software are switched off.
          If paid courses are introduced, card payments will go through a payment provider and we will update this policy first.
        </p>

        <h2>Why we use it, and our legal basis</h2>
        <ul>
          <li><strong>To provide your account and courses</strong> (contract): sign-in, email verification, password reset, progress, assessments, certificates and ID cards.</li>
          <li><strong>To let anyone verify a certificate</strong> (legitimate interests): the verification page shows the holder&apos;s name, the course, the instructor and the date, so employers and others can confirm it is genuine.</li>
          <li><strong>Security and abuse prevention</strong> (legitimate interests, legal obligations).</li>
          <li><strong>Answering your messages</strong> (legitimate interests).</li>
          <li><strong>Analytics and AI tools</strong> (consent): see below. You can refuse and still use the platform.</li>
          <li><strong>Legal duties and claims.</strong></li>
        </ul>

        <h2>Who sees your information</h2>
        <ul>
          <li><strong>Instructors</strong> see the progress, attempts and submissions of learners in their own courses.</li>
          <li><strong>Other users and visitors</strong> see what you choose to publish, such as reviews and forum posts with your name, and an instructor&apos;s public profile and photo. A learner&apos;s registration photo is <em>not</em> shown to other visitors. Peer reviewers see the work they are asked to review.</li>
          <li><strong>Anyone with a certificate number or QR code</strong> sees the certificate details above.</li>
          <li><strong>Administrators</strong> can see account and course information to run and protect the platform.</li>
          <li><strong>Service providers (processors)</strong> that act on our instructions: our hosting and database infrastructure and an email delivery service. <Confirm what="names of the hosting, database and email providers" /></li>
          <li><strong>Authorities</strong>, when the law requires it.</li>
        </ul>
        <p>We do not sell personal information, show advertising or use advertising trackers.</p>

        <h2>Photos</h2>
        <p>
          Registration and profile photos are stored in private storage, not at a public web address. Each upload is checked and re-saved as a
          plain JPEG, which removes hidden data such as camera location. Photos are shown only through short-lived secure links, to you, to
          administrators, and (for instructors) on the public instructor profile.
        </p>

        <h2>Third-party services</h2>
        <ul>
          <li><strong>Google Analytics:</strong> the site can use Google Analytics, but only if {site.name} has switched it on <em>and</em> you press Accept in the cookie banner. Before that, and if you decline, no analytics script is loaded and no analytics cookies are set. If it runs, Google receives your visit details, including your IP address, under Google&apos;s own policy. You can withdraw consent at any time on the <Link href="/cookies">Cookie Policy</Link> page, which also deletes the analytics cookies. <Confirm what="whether Google Analytics is currently switched on" /></li>
          <li><strong>AI learning tools</strong> (only when an AI provider key has been set up): what you type is sent to an AI provider, OpenAI first and, if that request fails, Anthropic. Depending on the tool this is: the question, topic, goal or text you enter; up to the last 10 messages of an assistant chat; text from a published lesson you select for practice questions; and, for course recommendations and study plans, your interests, skills and learning goals and the titles of courses you are taking or have completed. We do not send your name, email or photo. Do not enter sensitive personal information. Our servers do not save your requests or the answers in your account, and our error logs record technical error messages, not your text, and are kept about 14 days. Each provider processes the text under its own terms and may keep it for a period we do not control. <Confirm what="the providers and settings you actually use, and their data-retention terms" /></li>
          <li><strong>Embedded video:</strong> a lesson may embed a video from another provider (for example YouTube or Vimeo). That provider may receive your IP address and device details when the video loads.</li>
          <li><strong>Email:</strong> verification, password-reset and account messages are sent through an email delivery service once one is configured. We use email for service messages only.</li>
          <li><strong>Payments:</strong> none are active.</li>
        </ul>

        <h2>International transfers</h2>
        <p>
          Providers may process data in countries other than yours, including outside Ghana, the UK and the EU. Where the law requires it, we rely
          on safeguards such as standard contractual clauses or an adequacy decision. Ask us through {contact} for details.
        </p>

        <h2>How long we keep information, and deleting your account</h2>
        <table className="w-full text-left text-sm">
          <thead><tr><th className="py-1 pr-4">Data</th><th className="py-1">How long</th></tr></thead>
          <tbody className="align-top">
            <tr><td className="py-1 pr-4">Account, profile, learning records, submissions, certificates</td><td>While your account is open. Not deleted automatically.</td></tr>
            <tr><td className="py-1 pr-4">Sign-up never verified by email</td><td>The account is erased automatically after 30 days.</td></tr>
            <tr><td className="py-1 pr-4">Sign-in tokens and sessions</td><td>Expire after 1 day (30 days with &quot;remember me&quot;); expired ones are deleted automatically.</td></tr>
            <tr><td className="py-1 pr-4">Password-reset links</td><td>Deleted after 1 day.</td></tr>
            <tr><td className="py-1 pr-4">Contact messages</td><td>Deleted after 12 months.</td></tr>
            <tr><td className="py-1 pr-4">Audit log</td><td>Deleted after 24 months.</td></tr>
            <tr><td className="py-1 pr-4">Server error logs</td><td>About 14 days.</td></tr>
            <tr><td className="py-1 pr-4">Backups</td><td>About 14 days, so deleted data can remain in a backup for up to that long.</td></tr>
            <tr><td className="py-1 pr-4">AI requests and answers</td><td>Not saved by us (see above); the AI provider&apos;s retention applies.</td></tr>
          </tbody>
        </table>
        <p><strong>Deleting your account.</strong> Sign in and open <Link href="/dashboard/account">Account and privacy</Link>, enter your password and type DELETE. We then:</p>
        <ul>
          <li>remove your name, email address, photo, profile details, guardian details, notes, notifications, saved courses, financial-aid applications, sign-in sessions and contact messages sent from that email;</li>
          <li>keep your account record anonymised as &quot;Deleted user&quot;, so grades, reviews, forum posts and course statistics stay consistent;</li>
          <li><strong>keep issued certificates</strong> with the name, course and date on them, because they must stay verifiable (ask us if you want one revoked);</li>
          <li><strong>keep payment and transaction records</strong>, if any exist, as required by law.</li>
        </ul>
        <p>
          Instructors with published courses must unpublish or hand them over first, and administrator accounts are removed by another administrator.
          If you cannot sign in, ask us through {contact}; we respond within one month and may need to confirm who you are.
        </p>

        <h2>Your rights</h2>
        <p>Depending on where you live you can ask us to:</p>
        <ul>
          <li>give you a copy of your information (access and portability);</li>
          <li>correct anything wrong, which you can also do in your profile;</li>
          <li>delete your information (see above for what must stay);</li>
          <li>restrict or stop some uses, including objecting to processing based on our legitimate interests;</li>
          <li>withdraw consent at any time. For analytics, use the Cookie Policy page. Withdrawing does not affect earlier use.</li>
        </ul>
        <p>
          We do not make decisions about you based only on automated processing. Scores and grades follow published rules and instructors can review them.
          Contact us through {contact}. You may also complain to a regulator: in Ghana the Data Protection Commission; in the UK the Information
          Commissioner&apos;s Office; in the EU your national data protection authority.
        </p>

        <h2>Keeping information safe</h2>
        <ul>
          <li>Passwords are hashed. Sign-in is rate limited and tokens expire.</li>
          <li>Administrators must use two-step verification.</li>
          <li>Access is limited by role. Lesson text is cleaned to block malicious code.</li>
          <li>Important changes are logged, and the database is backed up.</li>
          <li>Connections use HTTPS in production.</li>
        </ul>
        <p>No system is perfectly secure. Please use a strong, unique password. If a breach puts your rights at risk we will tell you and the regulator as the law requires.</p>

        <h2>Cookies and local storage</h2>
        <p>We use essential browser storage to keep you signed in and remember your cookie choice. See the <Link href="/cookies">Cookie Policy</Link>.</p>

        <h2>Children</h2>
        <p>
          You must be at least 13 to create an account. If you are under 16 you must give a parent or guardian email address and confirm that they
          agree; we send them a notice. We ask for a date of birth but we <strong>do not verify</strong> age, identity or a parent&apos;s consent, so
          if you believe a child has registered without permission, contact us and we will delete the account.
        </p>

        <h2>Changes to this policy</h2>
        <p>If we make a significant change, such as turning on a new service that uses your data, we will update this page and its date.</p>

        <h2>Contact</h2>
        <p>For privacy questions or requests, use {contact}.</p>
      </Prose>
    </PageShell>
  );
}
