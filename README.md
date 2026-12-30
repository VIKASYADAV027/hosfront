# MedCore HMS — Hospital Management System Frontend

Responsive frontend for the Hospital Management System built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS v4**, **Recharts**, **React Hook Form + Zod**, and **TanStack Query**.

Connects to an existing Express 5 + Neon PostgreSQL REST API (`/api/v1/...`).

## Features

- **Secure JWT Auth (`httpOnly` cookies):** Next.js Route Handlers (`/api/auth/login`, `/api/auth/logout`, `/api/auth/me`) store the backend JWT inside an `httpOnly` cookie. All browser API calls go through `/api/proxy/[...path]`, automatically attaching the `Authorization: Bearer <token>` header without exposing the JWT to client JavaScript.
- **Role-Based Access Control (RBAC):** Edge middleware protects dashboard routes and blocks `Staff` from `/users` (redirecting to `/unauthorized`). A reusable `<RoleGuard>` component gates admin-only controls in the UI.
- **Dashboard (`/dashboard`):** Summary KPI cards, Recharts Donut/Pie chart (status distribution), Bar chart (diagnoses today), Horizontal Bar chart (top 10 prescribed medicines vs. current stock), and Low-Stock alert table.
- **Patients (`/patients`, `/patients/new`, `/patients/[id]`):** Debounced search with server-side pagination, inline relative phone auto-lookup (`GET /api/v1/relatives/by-phone/:phone`), editable profile, linked relatives, and full diagnosis history.
- **Relatives (`/relatives`):** Shared contacts view (`GET /api/v1/relatives/shared`) listing relatives linked to multiple patients, plus quick phone lookup.
- **Diagnoses (`/diagnoses`, `/diagnoses/new`):** Status filtering, quick inline status updates (`PATCH /api/v1/diagnoses/:id/status`), multi-symptom severity picker, and multi-medicine prescribing with inline stock availability validation.
- **Symptoms (`/symptoms`):** Master symptoms catalog with search and add form.
- **Products & Stock (`/products`):** Filter by All / Common (Pre-stored) / Low Stock, category dropdown, search, and Admin-only modal for creating and editing/restocking medicines.
- **Users (`/users` — Admin Only):** View Staff/Admin accounts and provision new users.

## Environment Setup

Copy `.env.example` to `.env.local` and point `NEXT_PUBLIC_API_URL` to your backend API:

```bash
cp .env.example .env.local
```

```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1
```

Optional server-side override (if your Next.js server reaches the backend on a different internal URL):

```env
API_URL=http://localhost:5000/api/v1
```

## Getting Started

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Type check
npm run typecheck

# Production build & start
npm run build
npm run start
```

Open [http://localhost:3000](http://localhost:3000) in your browser. Unauthenticated users are automatically redirected to `/login`.

## Project Structure

```text
src/
  app/
    (auth)/login/page.tsx
    (dashboard)/
      layout.tsx
      dashboard/page.tsx
      patients/
        page.tsx
        new/page.tsx
        [id]/page.tsx
      relatives/page.tsx
      diagnoses/
        page.tsx
        new/page.tsx
      symptoms/page.tsx
      products/page.tsx
      users/page.tsx
    api/
      auth/login/route.ts
      auth/logout/route.ts
      auth/me/route.ts
      proxy/[...path]/route.ts
    unauthorized/page.tsx
  components/
    charts/
    layout/
    ui/
  contexts/
  hooks/
  lib/
    api.ts
    auth.ts
    types.ts
    utils.ts
  middleware.ts
```
