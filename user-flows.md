# User Flows & Workflows — QueueLess

This document outlines the end-to-end operational workflows for **Customers**, **Service Providers**, and **Administrators**, plus the **Appointment State Lifecycle**.

---

## 1. Customer Workflows

### 1.1 Registration & Discovery to Booking Flow

```mermaid
flowchart TD
    Start["Customer visits QueueLess"] --> Browse["Browse / Search Providers and Services"]
    Browse --> SelectProvider["View Provider Profile and Services"]
    SelectProvider --> AuthCheck{"Logged In?"}
    AuthCheck -- No --> AuthFlow["Sign Up / Sign In via Supabase Auth"]
    AuthFlow --> PickService
    AuthCheck -- Yes --> PickService["Select Service and Date on Calendar"]
    PickService --> FetchSlots["GET /providers/:id/slots"]
    FetchSlots --> SlotsAvail{"Available Slots Found?"}
    SlotsAvail -- No --> PickAnother["Show Empty State and Suggest Next Open Date"]
    PickAnother --> PickService
    SlotsAvail -- Yes --> ChooseSlot["Pick Time Slot and Enter Notes"]
    ChooseSlot --> SubmitBooking["POST /api/v1/appointments"]
    SubmitBooking --> Result{"HTTP Response"}
    Result -- "201 Created" --> ConfirmUI["Show Booking Confirmation and Status Badge"]
    Result -- "409 SLOT_CONFLICT" --> RefreshSlots["Notify User Slot Was Taken and Refresh Slots"]
    RefreshSlots --> PickService
```

### 1.2 Customer Appointment Management (Track, Reschedule, Cancel)
1. Customer opens **My Appointments** (`/dashboard/appointments`) segmented into **Upcoming** and **Past** tabs.
2. Selecting an appointment displays full details and the chronological **Status History Timeline** (`created` -> `confirmed` -> `completed`, etc.).
3. **Reschedule Flow** (available for `pending` or `confirmed` future bookings):
   - Customer clicks **Reschedule**, selects a new future date & available slot, optionally enters a reason, and confirms.
   - Backend calls `reschedule_appointment_atomic`. If the new slot succeeds, the old slot is freed simultaneously; if the new slot conflicts (`409`), the original appointment remains untouched.
4. **Cancel Flow** (available for `pending` or `confirmed` future bookings):
   - Customer clicks **Cancel Appointment**, optionally supplies a reason, and confirms.
   - Status transitions to `cancelled`, audit entry is recorded, and the slot immediately appears open in slot searches for other customers.
5. **Report Issue Flow:** Customer can report misconduct or scheduling abuse from an appointment or provider page (`POST /api/v1/reports`).

---

## 2. Service Provider Workflows

### 2.1 Onboarding & Catalog Configuration

```mermaid
flowchart TD
    Signup["Provider Signs Up (role = provider)"] --> Onboard["Complete Business Onboarding Form"]
    Onboard --> PendingState["Provider Status = pending (Hidden from Public Search)"]
    PendingState --> Config["Configure Services, Weekly Schedule and Date Exceptions"]
    Config --> WaitAdmin["Admin Reviews Provider Application"]
    WaitAdmin -- "Approved" --> Live["Provider Status = approved (Visible in Marketplace)"]
    WaitAdmin -- "Rejected" --> FixResubmit["Review Admin Reason and Update Profile"]
    Live --> ReceiveBookings["Receive Customer Appointments"]
```

### 2.2 Daily Booking & Schedule Management
1. **Service Management:** Provider creates services specifying `name`, `category`, `duration_minutes` (5–480 min), `buffer_minutes` (0–120 min), `price_cents`, and `is_active`. Disabling a service stops new bookings without altering historical bookings.
2. **Availability Management:**
   - **Weekly Template:** Provider defines working shifts per weekday (`day_of_week` 0–6), supporting split shifts (e.g., `09:00–13:00` and `14:30–18:30`).
   - **Exceptions / Overrides:** Provider marks holidays as `is_closed: true` or sets custom hours for special dates.
3. **Incoming Requests & Fulfillment:**
   - In **Provider Dashboard -> Requests**, incoming `pending` bookings appear with customer contact details, service, time, and notes.
   - Provider clicks **Accept** (`pending` -> `confirmed`) or **Reject** (`pending` -> `rejected` with reason, releasing the slot immediately).
   - During service delivery, provider marks `confirmed` -> `in_progress` -> `completed`, or marks `no_show` if customer fails to attend after start time, or `cancelled` with reason if an emergency occurs.

---

## 3. Administrator Workflows

### 3.1 Provider Moderation & Platform Governance

```mermaid
flowchart TD
    AdminLogin["Admin Logs In (/admin)"] --> Overview["Inspect KPI Overview (Pending Providers, Open Reports, Bookings)"]
    Overview --> Task{"Moderation Task"}
    Task -->|"Verify Provider"| ReviewProv["Inspect Pending Provider Profile and Services"]
    ReviewProv --> Decision{"Approve or Reject?"}
    Decision -- Approve --> ApproveAPI["PATCH /admin/providers/:id/approval (approved)"]
    Decision -- Reject --> RejectAPI["PATCH /admin/providers/:id/approval (rejected + reason)"]
    Task -->|"Handle Report"| ReviewReport["Open Activity Report Details"]
    ReviewReport --> Investigate["Inspect Target Appointment / User / Provider"]
    Investigate --> Action{"Take Action?"}
    Action -- "Suspend Provider / User" --> SuspendAPI["Update approval_status=suspended or is_active=false"]
    SuspendAPI --> ResolveReport["PATCH /admin/reports/:id (resolved + admin_notes)"]
    Action -- "No Violation" --> DismissReport["PATCH /admin/reports/:id (dismissed + admin_notes)"]
    Task -->|"Monitor Bookings"| AllAppts["Filter Platform Appointments and Intervene Cancel if Needed"]
```

---

## 4. Appointment Status Lifecycle State Machine

Every status transition is validated server-side against this state machine before updating the database.

```mermaid
stateDiagram-v2
    [*] --> pending : "Book (auto_confirm = false)"
    [*] --> confirmed : "Book (auto_confirm = true)"

    pending --> confirmed : "Provider Accepts"
    pending --> rejected : "Provider Rejects (Releases Slot)"
    pending --> cancelled : "Customer or Admin Cancels (Releases Slot)"

    confirmed --> in_progress : "Provider Starts Service"
    confirmed --> completed : "Provider Completes Service"
    confirmed --> no_show : "Provider Marks No-Show (After start_at)"
    confirmed --> cancelled : "Customer, Provider, or Admin Cancels (Releases Slot)"

    in_progress --> completed : "Provider Completes Service"

    rejected --> [*]
    cancelled --> [*]
    completed --> [*]
    no_show --> [*]
```

### Slot Occupancy Rules by Status

| Status | Holds Provider Time Slot? | Mutable / Reschedulable? |
|---|---|---|
| `pending` | **Yes** (Blocks slot during approval window) | Yes (Customer can cancel/reschedule; Provider can accept/reject) |
| `confirmed` | **Yes** | Yes (Future slot can be rescheduled or cancelled; Provider can start/complete/no_show) |
| `in_progress` | **Yes** | Only transitions to `completed` |
| `completed` | No (Historical) | Terminal |
| `cancelled` | **No (Slot Released)** | Terminal |
| `rejected` | **No (Slot Released)** | Terminal |
| `no_show` | No (Historical) | Terminal |
