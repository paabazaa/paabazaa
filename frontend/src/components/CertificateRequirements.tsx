/** What a learner must do to earn the certificate, using this course's own pass mark. */
export function CertificateRequirements({
  passMark = 80,
  conditionalPolicy = 'reassessment',
}: {
  passMark?: number;
  conditionalPolicy?: 'reassessment' | 'conditional_pass';
}) {
  const distinction = Math.max(90, passMark);
  const floor = Math.min(70, passMark);
  const hasMiddleBand = passMark > floor;

  return (
    <section aria-labelledby="cert-req" className="not-prose rounded-xl border border-slate-200 p-6 dark:border-slate-700">
      <h3 id="cert-req" className="text-lg font-semibold text-slate-900 dark:text-slate-50">
        What is required to receive a certificate?
      </h3>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-slate-700 dark:text-slate-300">
        <li>Complete all required course materials.</li>
        <li>Pass the required quizzes and graded assignments.</li>
        <li>Complete peer-reviewed assignments where required.</li>
        <li>Meet the course&apos;s overall passing grade ({passMark}%).</li>
        <li>Meet the certificate eligibility requirements.</li>
      </ul>

      <h4 className="mt-5 text-sm font-semibold uppercase tracking-wide text-slate-500">Grading</h4>
      <dl className="mt-2 divide-y divide-slate-100 text-sm dark:divide-slate-800">
        <div className="flex justify-between py-2">
          <dt className="font-medium">{distinction}–100%</dt>
          <dd>Distinction</dd>
        </div>
        <div className="flex justify-between py-2">
          <dt className="font-medium">{passMark}%{distinction > passMark ? ` – ${distinction - 1}%` : ''}</dt>
          <dd>Pass. Certificate issued</dd>
        </div>
        {hasMiddleBand && (
          <div className="flex justify-between py-2">
            <dt className="font-medium">{floor}–{passMark - 1}%</dt>
            <dd>{conditionalPolicy === 'conditional_pass' ? 'Conditional pass. Certificate issued' : 'Reassessment needed'}</dd>
          </div>
        )}
        <div className="flex justify-between py-2">
          <dt className="font-medium">Below {floor}%</dt>
          <dd>Not passed</dd>
        </div>
      </dl>
      <p className="mt-3 text-sm text-slate-500">Your certificate is issued automatically as soon as you meet every requirement.</p>
    </section>
  );
}
