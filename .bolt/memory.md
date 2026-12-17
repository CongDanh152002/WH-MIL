# Project memory

## Product intent & audience

- Milwaukee Warehouse Management System (WMS) — enterprise tool/asset management inspired by Milwaukee Tool; manages tools, prototypes, testing equipment, consumables across multiple projects/warehouses; target scale: thousands of assets.
- Roles: Admin, Engineer, Technician, Manager, Guest — full RBAC matrix (Admin: full CRUD, approvals, scrap, reports; Engineer: borrow/return, transfer requests, view reports; Technician: check-in/out; Manager: dashboard, approvals, reports).
- Core modules: Dashboard KPIs, Inventory, Check In/Out (QR/barcode scan), Transfers (approval flow), Scrap requests, Warehouse Map (Warehouse→Zone→Rack→Shelf→Bin) with admin location CRUD, QR labels, global search, notifications, reports/exports, immutable audit trail.
- Inventory split quantity columns: Available / Assigned / Under Maintenance / Reserved / Scrapped.
- Modules removed per user request: Calibration and Maintenance (pages, nav, KPIs deleted; data retained in DB for potential restore).
- Delivered features: project-code filter on inventory, Excel export (.xlsx) of filtered inventory incl. all quantity columns and asset values, location create/edit/delete on Warehouse Map (occupied locations protected from deletion).
- Still unbuilt: email/in-app notifications, printable QR labels, Excel bulk import, AI assistant, offline support, keyboard shortcuts, digital signatures, image upload, drag & drop.
- Tech stack: Next.js + TypeScript + Tailwind + shadcn/ui; Supabase backend with RLS, demo accounts stored in DB.

## Brand personality & voice

- Premium, industrial enterprise feel inspired by Milwaukee Tool, Tesla Dashboard, Linear, Stripe Dashboard, Apple.
- Fast workflows, bold red branding, minimalistic, professional.

## Visual design & UX direction

- Milwaukee Red `#E31837` for every primary button/brand accent; secondary `#1F1F1F`; background `#F5F5F5`; cards `#FFFFFF`; success `#00C853`; warning `#FF9800`; danger `#F44336`; text `#212121`.
- 12px rounded corners, soft shadows, smooth animations, large KPI cards, dark mode support, fully responsive.
- Dashboard KPIs (post-removal): Total Assets, Available, Assigned, Reserved, Scrapped, Low Stock, Today's Transactions; charts for project allocation, category/status split, trends; recent activities, transfer queue, inventory heatmap, warehouse capacity.
- UI language: user communicates in Vietnamese; UI labels appear localized in Vietnamese in recent work.

## Decisions, constraints & rationale

- Follow global `.bolt/prompt` instructions (client directives, shadcn/ui + Tailwind + Lucide only, no extra packages).
- Tailwind 3.3 couldn't handle some opacity classes — status tokens rewritten as plain CSS.
- Calibration/Maintenance removed from UI but their tables/data kept in DB (safe rollback possible).
- Location deletion blocked when location holds inventory — data-protection rule.
- Excel export respects active filters; available to all roles.
- Audit trail is append-only — enforce immutability.
- Demo login accounts stored in DB (one-click role login); keep auth/credentials only in secure storage/DB, never in memory.

## Open questions & assumptions

- Supabase-only backend vs NestJS/Prisma/PostgreSQL separate backend — undecided.
- Clerk vs Auth.js final auth choice not decided (demo accounts currently in DB).
- Whether Calibration/Maintenance data should eventually be purged or kept indefinitely.
- Remaining features pending: notifications (email + in-app), printable QR labels, bulk Excel import, AI assistant, offline support, keyboard shortcuts, digital signatures, image uploads, drag & drop.
- Power BI export mentioned in original spec; no integration yet.
- Assumption: QR scanning via phone camera on mobile is acceptable.