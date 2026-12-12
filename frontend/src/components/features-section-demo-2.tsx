import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import {
  IconCalendarTime,
  IconClockCheck,
  IconCut,
  IconLockCheck,
  IconSchool,
  IconShieldCheck,
  IconStethoscope,
  IconTool,
} from "@tabler/icons-react";

export default function FeaturesSectionDemo() {
  const features = [
    {
      title: "Clinics & Healthcare",
      description:
        "Dental, physio, and wellness consultations across Indian cities with zero crowded waiting rooms.",
      icon: <IconStethoscope className="size-5" stroke={1.75} />,
      href: "/explore?category=clinic",
    },
    {
      title: "Salons & Grooming",
      description:
        "Precision haircuts, Ayurvedic scalp care, and studio grooming with built-in turnaround buffers.",
      icon: <IconCut className="size-5" stroke={1.75} />,
      href: "/explore?category=salon",
    },
    {
      title: "Tutors & Coaching",
      description:
        "1-on-1 CBSE, JEE, and interview prep sessions coordinated accurately in IST.",
      icon: <IconSchool className="size-5" stroke={1.75} />,
      href: "/explore?category=tutor",
    },
    {
      title: "Repairs & Mobility",
      description:
        "Verified laptop benches, home appliance checks, and private pilates training slots.",
      icon: <IconTool className="size-5" stroke={1.75} />,
      href: "/explore?category=repair",
    },
    {
      title: "Atomic Slot Locking",
      description:
        "PostgreSQL btree_gist exclusion locks prevent overlapping bookings even under peak traffic.",
      icon: <IconLockCheck className="size-5" stroke={1.75} />,
      href: "/#security",
    },
    {
      title: "IST Buffer & Shift Rules",
      description:
        "Weekly split shifts, cleanup gaps, and festival holiday overrides computed dynamically.",
      icon: <IconCalendarTime className="size-5" stroke={1.75} />,
      href: "/provider/availability",
    },
    {
      title: "Instant Slot Reopening",
      description:
        "Cancelled or rejected appointments release their reserved time window back to customers at once.",
      icon: <IconClockCheck className="size-5" stroke={1.75} />,
      href: "/dashboard/appointments",
    },
    {
      title: "Admin-Verified Trust",
      description:
        "Every public provider undergoes approval review, moderation triage, and transparent ₹ pricing.",
      icon: <IconShieldCheck className="size-5" stroke={1.75} />,
      href: "/about",
    },
  ];

  return (
    <section
      id="capabilities"
      className="bg-background min-h-[100dvh] flex flex-col justify-center pt-20 pb-12 border-t border-border/60 snap-start"
    >
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="mx-auto max-w-2xl text-center space-y-3">
          <p className="type-label">Categories &amp; Capabilities</p>
          <h2 className="type-section-heading">
            Built for every neighborhood workflow
          </h2>
          <p className="text-sm text-muted-foreground">
            Hover across verticals and scheduling guarantees powered by QueueLess.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 relative z-10 max-w-7xl mx-auto">
          {features.map((feature, index) => (
            <Feature key={feature.title} {...feature} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}

const Feature = ({
  title,
  description,
  icon,
  href,
  index,
}: {
  title: string;
  description: string;
  icon: React.ReactNode;
  href: string;
  index: number;
}) => {
  return (
    <Link
      href={href}
      className={cn(
        "flex flex-col py-7 relative group/feature border-border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        index < 7 && "border-b",
        index % 2 === 0 ? "md:border-l md:border-r" : "md:border-r",
        index < 6 ? "md:border-b" : "md:border-b-0",
        index === 0 || index === 4 ? "lg:border-l" : "lg:border-l-0",
        index < 4 ? "lg:border-b" : "lg:border-b-0"
      )}
    >
      {index < 4 && (
        <div className="opacity-0 group-hover/feature:opacity-100 transition duration-200 absolute inset-0 h-full w-full bg-gradient-to-t from-[#FFC4C4]/35 dark:from-[#850E35]/30 to-transparent pointer-events-none" />
      )}
      {index >= 4 && (
        <div className="opacity-0 group-hover/feature:opacity-100 transition duration-200 absolute inset-0 h-full w-full bg-gradient-to-b from-[#FFC4C4]/35 dark:from-[#850E35]/30 to-transparent pointer-events-none" />
      )}
      <div className="mb-4 relative z-10 px-8 text-muted-foreground group-hover/feature:text-[#850E35] dark:group-hover/feature:text-[#EE6983] transition-colors">
        {icon}
      </div>
      <div className="text-base font-semibold mb-2 relative z-10 px-8">
        <div className="absolute left-0 inset-y-0 h-6 group-hover/feature:h-8 w-1 rounded-tr-full rounded-br-full bg-border group-hover/feature:bg-[#850E35] dark:group-hover/feature:bg-[#EE6983] transition-all duration-200 origin-center" />
        <span className="group-hover/feature:translate-x-2 transition duration-200 inline-block text-foreground">
          {title}
        </span>
      </div>
      <p className="text-sm text-muted-foreground max-w-xs relative z-10 px-8 leading-relaxed">
        {description}
      </p>
    </Link>
  );
};
