# Problem Statement — QueueLess

## 1. Background & Problem Definition

Small and medium-sized service businesses — including neighborhood clinics, hair and beauty salons, independent tutors, appliance/auto repair centers, and local consultants — commonly rely on fragmented, manual appointment coordination tools such as:

- Incoming phone calls during peak service hours
- Unstructured chat threads (WhatsApp, SMS, social DMs)
- Static spreadsheets or paper registers

This manual workflow causes significant operational failures for both businesses and customers:

1. **Double Bookings & Scheduling Collisions:** Two staff members or manual edits accidentally confirm overlapping appointments for the same time slot.
2. **Missed Appointments & Poor Visibility:** Lack of structured booking status tracking leads to forgotten appointments, no-shows, and unlogged cancellations.
3. **Wasted Slot Capacity:** Cancelled appointments often stay blocked on paper/chat calendars because they are not released back into live availability in real time.
4. **Fragmented Customer Records:** Business owners cannot easily view a customer's appointment history, service preferences, or status changes.
5. **No Platform Oversight:** Without centralized moderation, customers have no reliable way to discover vetted providers or report unreliable/abusive listings.

---

## 2. Project Objectives

The objective of **QueueLess** is to engineer a secure, responsive, production-grade full-stack web application that modernizes appointment booking and business scheduling:

- **Eliminate Double Bookings Permanently:** Enforce concurrency-safe, database-level slot exclusion and transactional booking logic so two customers can never book overlapping slots.
- **Enable Self-Service Discovery & Booking:** Allow customers to search providers by category/city/service, inspect real-time available slots computed from live availability and existing bookings, book in seconds, and reschedule or cancel cleanly.
- **Empower Service Providers:** Give business owners an intuitive dashboard to define services (durations, buffer intervals, pricing), manage recurring weekly working hours and holiday overrides, accept/reject booking requests, and track lifecycle history.
- **Ensure Trust & Governance:** Equip platform administrators with tooling to vet and approve providers before they go public, suspend bad actors, inspect platform appointments, and resolve reported activity.
- **Implement Real-World Security:** Enforce Supabase Auth, server-side JWT verification, Role-Based Access Control (RBAC), and PostgreSQL Row Level Security (RLS) rather than relying on client-side checks.

---

## 3. Target User Personas

| Role | Description | Primary Goals |
|---|---|---|
| **Customer** | End consumer looking to book local services | Find trusted providers, view accurate open slots, book/reschedule/cancel easily, track status |
| **Service Provider** | Small business owner or practitioner (clinic, salon, tutor, repair) | Publish services, define availability windows, prevent overbooking, manage incoming requests |
| **Administrator** | Platform operator & trust/safety moderator | Approve new provider accounts, monitor platform bookings, resolve user reports, suspend accounts |

---

## 4. Project Scope

### In Scope

- **Authentication & Role Management:** Registration, login, logout, session handling via Supabase Auth, profile updates, and strict `customer` / `provider` / `admin` role enforcement.
- **Public Marketplace & Slot Engine:** Searchable directory of approved providers and active services, plus real-time slot generation respecting working days, breaks/exceptions, service duration, buffer time, current bookings, and past-time cutoffs.
- **Transactional Appointment Lifecycle:** Booking creation, acceptance/rejection, in-progress/completion/no-show tracking, rescheduling, cancellation with automatic slot release, and immutable status history logging.
- **Provider Dashboard:** CRUD for services, weekly availability editor, date exception overrides (closed days / custom hours), booking request queue, and appointment history.
- **Admin Dashboard:** Provider approval/suspension workflow, customer directory & status control, global appointment monitor, and activity report moderation queue.
- **Responsive Web UI:** Desktop, tablet, and mobile layouts built with Next.js, Tailwind CSS, and shadcn/ui.
- **Documentation & Testing:** Complete architecture, schema, API, security, and test documentation plus automated unit/integration test suites.

### Out of Scope (Current Release)

- Online payment gateway processing (e.g., Stripe checkout/refunds — service prices are displayed and snapshotted, while payments remain offline/at venue in v1).
- Multi-staff scheduling per single provider account (v1 models one calendar/resource per `service_providers` account; multi-staff sub-calendars are reserved for v2).
- Native iOS/Android mobile apps (responsive web application covers mobile viewports).
- Automated SMS/WhatsApp push notifications (in-app status tracking and audit trail are implemented in v1; webhook/email hooks can be layered cleanly in v2).

---

## 5. Success Criteria

QueueLess is considered successful when:
1. Simultaneous booking attempts for the exact same time slot deterministically succeed for **at most one** customer while the second receives a clear `409 Conflict` response.
2. Customers cannot book past times, unapproved providers, inactive services, or outside provider working hours—even if requests are sent directly to the REST API via `curl`/Postman.
3. Cancelling or rejecting an appointment immediately makes the slot available again in slot lookup queries.
4. No customer can read or mutate another customer's appointments, and providers can only manage their own services, availability, and bookings.
5. All business rules, database constraints, RLS policies, and REST API behaviors are verified through automated tests and documented clearly.
