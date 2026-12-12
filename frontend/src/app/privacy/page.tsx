export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 space-y-6">
      <div className="space-y-2">
        <p className="type-label">Legal</p>
        <h1 className="type-page-heading">Privacy Policy</h1>
        <p className="type-small">Last updated: December 2026</p>
      </div>

      <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
        <p>
          QueueLess collects only the account, profile, and appointment details necessary to
          coordinate bookings between customers and verified service providers.
        </p>
        <p>
          Authentication and row-level authorization are enforced server-side. Service provider
          schedules and customer bookings are isolated so unauthorized users cannot view or modify
          another party&apos;s appointments.
        </p>
      </div>
    </div>
  );
}
