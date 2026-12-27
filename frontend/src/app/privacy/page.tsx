import Link from 'next/link';
import { PageShell } from '@/components/layout/PageShell';
import { Prose } from '@/components/layout/Prose';
import { site } from '@/lib/site';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata('/privacy');

export default function Page() {
  const contact = (
    <>
      our <Link href="/contact">contact form</Link>
      {site.email ? <> or <a href={`mailto:${site.email}`}>{site.email}</a></> : null}
    </>
  );
  return (
    <PageShell title="Privacy Policy">
      <Prose updated="December 27, 2026">
        <p>
          {site.name} is an online learning platform run from Ghana for learners and instructors around the world. This policy explains what
          personal information we collect, why, who sees it, how long we keep it and what rights you have. It applies to this website and
          its learner, instructor and administrator accounts.
        </p>
        <p>
          We handle personal information in line with the Ghana Data Protection Act, 2012 (Act 843) and, for visitors in the United Kingdom
          and European Union, the UK GDPR and EU GDPR. We apply the same protections to everyone, wherever you live.
        </p>

        <h2>Who is responsible for your information</h2>
        <p>
          {site.name} decides how and why your personal information is used, so we are the &quot;controller&quot;.
          {site.address ? <> Our address is {site.address}.</> : null} You can reach us through {contact}. Send privacy requests there.
        </p>

        <h2>What we collect</h2>
        <h3 className="mt-4 font-semibold text-slate-900 dark:text-slate-50">Account and profile</h3>
        <ul>
          <li>Your name, email address and password. The password is stored only as a secure hash; we cannot read it.</li>
          <li>The photo you upload when you register. It is printed on your student or instructor ID card.</li>
          <li>Your student or instructor ID number, and your role (learner, instructor or administrator).</li>
          <li>Optional profile details if you add them: headline, biography, location, time zone, language, date of birth, skills, interests, learning goals, website and social links, and notification and privacy settings.</li>
          <li>For administrators, the settings for two-step sign-in (an encrypted secret and hashed recovery codes).</li>
        </ul>
        <h3 className="mt-4 font-semibold text-slate-900 dark:text-slate-50">Learning activity</h3>
        <ul>
          <li>Courses you enrol in, lessons you open or complete, your position in videos, and your progress.</li>
          <li>Assessment attempts, your answers, scores, grades, instructor feedback and peer reviews you give or receive.</li>
          <li>Certificates issued to you, with your name, the course, the date, your score and grade and a certificate number.</li>
          <li>Reviews, forum posts and other messages you choose to publish.</li>
        </ul>
        <h3 className="mt-4 font-semibold text-slate-900 dark:text-slate-50">Instructors</h3>
        <ul>
          <li>Course descriptions, lesson text, videos, resources, assessments and questions that you create, and your public instructor profile.</li>
        </ul>
        <h3 className="mt-4 font-semibold text-slate-900 dark:text-slate-50">Messages to us</h3>
        <ul>
          <li>Your name, email, subject and message from the contact form, and the IP address it was sent from (used to limit spam).</li>
        </ul>
        <h3 className="mt-4 font-semibold text-slate-900 dark:text-slate-50">Technical and security information</h3>
        <ul>
          <li>Your IP address, browser and device details, and sign-in sessions and tokens.</li>
          <li>Security records: failed and successful sign-ins are rate limited, and changes to important records are written to an audit log with the account that made them.</li>
        </ul>
        <p>
          We do not collect payment card details. All courses are currently free, and the payment features in the software are switched off.
          If paid courses are introduced, card payments will be handled by a payment provider and this policy will be updated first.
        </p>

        <h2>Why we use it, and our legal basis</h2>
        <ul>
          <li><strong>To provide your account and courses</strong> (contract): sign-in, email verification, password reset, progress, assessments, certificates and ID cards.</li>
          <li><strong>To let anyone verify a certificate</strong> (legitimate interests): the verification page shows the holder&apos;s name, the course and the date so employers and others can confirm it is genuine.</li>
          <li><strong>To keep the platform secure and prevent abuse</strong> (legitimate interests and legal obligations): rate limiting, audit logs, spam control.</li>
          <li><strong>To answer your messages</strong> (legitimate interests).</li>
          <li><strong>Analytics</strong> and <strong>optional AI tools</strong> (consent): see below. You can say no and still use the platform.</li>
          <li><strong>To meet legal duties</strong> and handle legal claims.</li>
        </ul>

        <h2>Who sees your information</h2>
        <ul>
          <li><strong>Instructors</strong> see the progress, attempts and submissions of learners in their own courses so they can teach and grade.</li>
          <li><strong>Other learners and visitors</strong> see what you choose to publish, such as reviews and forum posts (with your name), and your public instructor profile if you are an instructor. Peer reviewers see the work they are asked to review.</li>
          <li><strong>Anyone with a certificate number or QR code</strong> can see the certificate details described above.</li>
          <li><strong>Administrators</strong> can see account and course information to run and protect the platform.</li>
          <li><strong>Service providers</strong> (processors) that run the platform for us and may only act on our instructions: our hosting and database infrastructure, and an email service that delivers verification and password-reset messages.</li>
          <li><strong>Authorities</strong>, when the law requires it.</li>
        </ul>
        <p>We do not sell your personal information and we do not show advertising or use advertising trackers.</p>

        <h2>Third-party services: what is switched on</h2>
        <ul>
          <li><strong>Hosting, database and email:</strong> required for the platform to work. Email is used only for service messages (verification, password reset, notifications), not marketing.</li>
          <li><strong>Analytics:</strong> the site can load Google Analytics (with IP anonymisation), but only if analytics is configured and only after you press Accept in the cookie banner. If you decline, it never loads. Change your choice any time on the <Link href="/cookies">Cookie Policy</Link> page.</li>
          <li><strong>AI learning tools:</strong> when the AI features are enabled, the text you type (for example a question, a topic, a study-plan goal or text to summarise) is sent to an AI provider (OpenAI or Anthropic, depending on how the service is configured) to produce the answer. For course recommendations we may also send your interests, learning goals and the titles of courses you have taken. We do not store these requests in your account. Do not enter sensitive personal information, and do not paste other people&apos;s personal data into these tools.</li>
          <li><strong>Embedded video:</strong> an instructor may embed a video from another provider (such as YouTube or Vimeo). If so, that provider may receive your IP address and device details when the video loads and handles them under its own policy.</li>
          <li><strong>Payments:</strong> none are active.</li>
        </ul>

        <h2>International transfers</h2>
        <p>
          Our providers may process data in countries other than yours, including outside Ghana, the UK and the EU. Where the law requires it,
          we rely on safeguards such as standard contractual clauses or an adequacy decision. Ask us through {contact} for details.
        </p>

        <h2>How long we keep it</h2>
        <ul>
          <li>Account, learning and certificate records are kept while your account is open, because certificates must stay verifiable.</li>
          <li>When you ask us to delete your account we act without undue delay and within one month. Records are first marked deleted and then removed; we may keep limited information we are legally required to keep, or certificate verification records where a certificate has been issued, and we will tell you which.</li>
          <li>Contact messages are kept only as long as needed to answer and follow up.</li>
          <li>Sign-in sessions and tokens expire automatically (within days, or up to 30 days if you choose &quot;remember me&quot;).</li>
          <li>Backups are overwritten on a rolling basis, so deleted data may remain in a backup for a limited time before it is gone.</li>
        </ul>

        <h2>Your rights</h2>
        <p>Depending on where you live you can ask us to:</p>
        <ul>
          <li>give you a copy of your information (access and portability);</li>
          <li>correct anything that is wrong, or let you edit it in your profile;</li>
          <li>delete your information;</li>
          <li>restrict or stop certain uses, including objecting to processing based on our legitimate interests;</li>
          <li>withdraw consent at any time (for analytics, use the cookie choice; withdrawing does not affect earlier use);</li>
          <li>not be subject to a decision based only on automated processing that significantly affects you. We do not make such decisions; scores and grades follow published rules and instructors can review them.</li>
        </ul>
        <p>
          Contact us through {contact}. We may need to confirm who you are first. You also have the right to complain to a regulator: in
          Ghana, the Data Protection Commission; in the UK, the Information Commissioner&apos;s Office; in the EU, your national data protection authority.
        </p>

        <h2>Keeping information safe</h2>
        <ul>
          <li>Passwords are hashed. Sign-in is rate limited, and tokens expire.</li>
          <li>Administrators must use two-step verification.</li>
          <li>Access to data is restricted by role, and lesson content is cleaned to block malicious code.</li>
          <li>Changes to important records are logged, and the database is backed up.</li>
          <li>Connections use HTTPS in production.</li>
        </ul>
        <p>No system is perfectly secure. Please use a strong, unique password. If we learn of a breach that puts your rights at risk, we will notify you and the regulator as the law requires.</p>

        <h2>Photos and uploads</h2>
        <p>
          Your registration photo and profile image are stored on our servers and are used on your ID card and profile. Instructors are
          responsible for the files they upload to courses and must not upload other people&apos;s personal information without permission.
        </p>

        <h2>Cookies and local storage</h2>
        <p>We use essential browser storage to keep you signed in and remember your choices. See the <Link href="/cookies">Cookie Policy</Link>.</p>

        <h2>Children</h2>
        <p>
          {site.name} is not directed at children under 13. If you are under 16, or under the age set by the law where you live, a parent
          or guardian should agree to your use of the platform. If you believe a child has registered without permission, contact us and
          we will delete the account.
        </p>

        <h2>Changes to this policy</h2>
        <p>If we make a significant change, such as turning on a new service that uses your data, we will update this page and the date above, and tell registered users by email where the change affects them.</p>

        <h2>Contact</h2>
        <p>For privacy questions or requests, use {contact}.</p>
      </Prose>
    </PageShell>
  );
}
