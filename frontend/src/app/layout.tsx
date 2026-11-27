import type { Metadata } from 'next';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/components/auth-provider';
import { Navbar } from '@/components/navbar';
import './globals.css';

export const metadata: Metadata = {
  title: 'QueueLess — Smart Appointment Booking Platform',
  description:
    'Discover local clinics, salons, tutors, and repair centers, check live slot availability, and book appointments without double-booking conflicts.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-background font-sans text-foreground">
        <AuthProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <footer className="border-t bg-card py-6 text-center text-xs text-muted-foreground">
            <div className="mx-auto max-w-7xl px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
              <span>QueueLess — Conflict-Free Smart Scheduling</span>
              <span>Built with Next.js, Express.js &amp; Supabase PostgreSQL</span>
            </div>
          </footer>
          <Toaster richColors position="top-right" />
        </AuthProvider>
      </body>
    </html>
  );
}
