export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 space-y-6">
      <div className="space-y-2">
        <p className="type-label">Legal</p>
        <h1 className="type-page-heading">Terms of Service</h1>
        <p className="type-small">Last updated: December 2026</p>
      </div>

      <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
        <p>
          By using QueueLess, customers agree to book appointment slots in good faith and cancel or
          reschedule promptly when plans change so open capacity can be released.
        </p>
        <p>
          Service providers are responsible for maintaining accurate working hours, service durations,
          and pricing. Platform administrators reserve the right to suspend listings that violate
          platform standards.
        </p>
      </div>
    </div>
  );
}
