# VdV PoC — Requirements (as given by the product owner, 2026-11-23)

This file is the source requirements for the VdV PoC plans:
`docs/superpowers/plans/2026-11-23-vdv-poc-contract.md` (shared contract + Decisions Log),
`docs/superpowers/plans/2026-11-23-vdv-poc-backend.md` and `docs/superpowers/plans/2026-11-23-vdv-poc-frontend.md`.
Where the Decisions Log refines a point, the Decisions Log wins.

## Context

A **PWA-first web app for managing activists in a door-to-door campaign**. Backend and frontend live in the existing
repo folders `ot-sg-vdv-be/` and `ot-sg-vdv-fe/`.

### Skills that must be used
- **ot-sg-brand**: all frontend visual design (colors, typography, components, layout).
- **ot-sg-deploy**: deployment to a Raspberry Pi.

### Tech stack (fixed)
Backend: Java 21, Spring Boot 4 (see Decisions Log: 4.2.0), PostgreSQL 16, Flyway for all schema changes (no Hibernate
auto-DDL), Testcontainers (PostgreSQL) for integration tests.

Frontend: React 19, TypeScript 7, Vite 8, Tailwind CSS 4, Radix UI, shadcn-style components (`class-variance-authority`,
`clsx`, `tailwind-merge`, `lucide-react`, `sonner`, `vaul`), React Router 8, TanStack Query 5, PWA via `vite-plugin-pwa`,
Vitest + React Testing Library.

### Language rules
- Code, identifiers, DB tables/columns, API, commit messages, plan: **English**.
- All user-facing text: **Serbian, Cyrillic script** — labels, buttons, validation messages, toasts, empty states, PWA
  manifest name/description, date formatting (sr-Cyrl locale). UI strings in one central place.

### Offline / PWA
- Assumes an internet connection. No offline data or offline mutations.
- Installable PWA (manifest, icons, service worker for the app shell); mobile first, then desktop.

## Authentication and authorization
- Login only through Google.
- Anyone with a Google account can sign in. A new user is created **PENDING** and sees a "waiting for approval" screen.
- **Bootstrap admin:** an env var holds an email; when that email logs in for the first time the user is created as an
  **active Administrator**.
- Roles: **Coordinator** (everything except user management); **Administrator** (everything + user management).
- User management (Administrator only): approve pending users (always become Coordinator); promote Coordinator →
  Administrator; suspend **Coordinator** accounts (never Administrators). A suspended user cannot use the app, and their
  existing session must stop working too.
- Authorization enforced on the backend for every endpoint; frontend only hides.
- Simple **Users** page for Administrators: list with status and role, plus actions.

## Domain

### Activist
First name (req), last name (req), email (optional), phone (**required, unique**, normalized on save, invalid rejected,
uniqueness on the normalized value), completed training ("Прошао обуку"), accreditation state (NOT_ORDERED|ORDERED|MADE|GIVEN, D37),
joined WhatsApp community (training and WA are booleans), type STUDENT|CITIZEN, **one column** for faculty/profession (label "Факултет" for
student, "Занимање" for citizen), gender MALE|FEMALE, number of actions (int, default 0).

Create, edit, **soft delete** (disappear from lists and pickers, stay in historical action/team records). List with
**search** (name, surname, phone) and **filters** (type, gender, training, accreditation state, WA community).
**Detail page:** all fields + participation history (every finished action, with name and date).

### Action
Name, date, location. Status **ACTIVE → FINISHED** only; new actions are ACTIVE. **1 or 2 shifts** ("Shift 1",
"Shift 2"), no own times. Actions page lists active and finished actions.

### Sign-ups (per shift)
Each shift has its own sign-up list and its own teams. **No WhatsApp-membership check or warning.** Add by (1) search &
multi-select, (2) **paste a list** from WhatsApp → normalize phones, match, review screen with matched / ambiguous /
not found; user confirms before anything is added. Matching: exact normalized phone first, then name. Same activist may
be in both shifts. Removal allowed while ACTIVE.

### Teams (per shift)
Automatic generation from the shift's sign-ups: target 2 per team; priority 1 mix student+citizen; priority 2 mix
male+female; odd count → one team of 3; randomized pure function (seedable, so unit-testable) with unit tests
(all-student, all-male, odd counts, 1 person, 0 people, unbalanced mixes). Regenerate replaces existing teams after
confirmation and draws again (up to 10 times) if it would repeat the current split, so the pairs visibly change.
Manual reassignment: desktop drag and drop (justify library, React 19), mobile tap-to-move via `vaul` bottom sheet;
create empty team, delete empty team, move back to "unassigned". Per-team checkboxes "Material given", "Building tag given".

### Ending an action
"End action" button + confirmation. One transaction: action → FINISHED; every activist gets **+1 for each shift in
which they are in a team** (a double shift — in a team in both shifts — gives +2; in a team in one shift and
unassigned in the other gives +1); signed-up-but-unassigned get nothing; participation record (activist, action,
shift/team) saved. FINISHED is **read-only** (backend-enforced). Idempotent: ending twice never counts a shift twice.

## Plan must contain
Architecture overview; DB schema split into ordered Flyway migrations; REST API spec; ordered TDD tasks (backend unit +
Testcontainers integration; frontend Vitest+RTL for activist form label, paste-import review, tap-to-move, role-based
UI); UI/UX plan per page following ot-sg-brand; PWA setup; local dev setup with `.env.example`; Raspberry Pi deployment
per ot-sg-deploy; decisions log. No features beyond the above.
