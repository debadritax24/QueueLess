import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 space-y-8">
      <div className="space-y-3">
        <p className="type-label">About QueueLess</p>
        <h1 className="type-page-heading">Less waiting. Better scheduling.</h1>
        <p className="text-base leading-relaxed text-[#737D76]">
          QueueLess is built for neighborhood clinics, salons, tutors, and repair studios that
          deserve dependable online booking without spreadsheets or phone tag.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 border-t border-[#E7EAE6] pt-8">
        <div className="space-y-2">
          <h2 className="text-lg font-semibold">For customers</h2>
          <p className="text-sm leading-relaxed text-[#737D76]">
            Discover approved local businesses, compare services and pricing clearly, and pick
            verified open times that respect real working hours.
          </p>
        </div>
        <div className="space-y-2">
          <h2 className="text-lg font-semibold">For small businesses</h2>
          <p className="text-sm leading-relaxed text-[#737D76]">
            Configure services, buffer intervals, weekly shifts, and holiday closures in one place
            with database-level protection against double bookings.
          </p>
        </div>
      </div>

      <div className="flex gap-3">
        <Button asChild>
          <Link href="/explore">Explore services</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/register?role=provider">Join as a provider</Link>
        </Button>
      </div>
    </div>
  );
}
