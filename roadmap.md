# Roadmap

## Current production-readiness milestone
- [x] Restore the Foundry assistant's server build and Gateway fallback using the supported SDK; verify its streaming response and the app build. Verified with typecheck, 7 Foundry tests, 123 total tests, and the Arabic gateway in the browser.

## Professional file gallery (ALAZAB Files)
- [x] Database: projects, members, folders, documents, versions, approvals, share links, audit log + access rules
- [x] Private file storage with per-project access
- [x] Sign-in / sign-up / password reset for staff and clients; first account becomes admin
- [x] Gallery shell: Home, Projects, Gallery, Approvals, Shares, Archive, Users (admin)
- [x] Project explorer: folders tree, grid/list, upload with type check + checksum
- [x] Document page: preview (image/PDF/video/Office/3D), metadata, versions, approvals, share links
- [x] Public share page with expiry/revocation
- [x] Link the gallery from the gateway
- [x] Side-by-side version comparison (basic)
- [x] AI suggestion of category, discipline and issuing party from title + description (staff only)
- [x] Specialised CAD/BIM viewers (DXF + IFC, added from GitHub)

## AZ Docs — branded invoices, quotations and documents (Daftra)
- [x] Brand templates from AzDocs designs: invoice + quotation (one page / multi-page), title document, maintenance receipt
- [x] Print / save as PDF on A4
- [x] Staff-only section in the signed-in area, linked from the gateway and the gallery
- [x] Daftra reader: invoices and quotations list + single document with line items, product codes and photos
- [x] Connect the Daftra account (alazab-co)
- [x] Document numbering: Daftra number as issued (AZ-INV-YYYY-NNNN)

## Integrate files added from GitHub (Nov 20)
- [x] Fix type errors in added backend functions (Daftra assistant legacy tools, UberFix) and harden role/key checks (`uberfix-mcp`, `daftra-mcp`, `magicplan-mcp`)
- [x] Daftra sync function: working webhook + pull, `daftra_invoices` table + `daftra_sync_logs` logging, staff-only access
- [x] Function settings (`verify_jwt = false` in `supabase/config.toml` for the 7 self-authenticating functions)
- [x] Invoices page route thin (`src/routes/_authenticated/azdocs.tsx` → `src/components/pages/documents/AzDocsPage.tsx`)
- [x] WhatsApp: database tables for accounts, contacts, conversations, messages, templates, media (with RLS + Realtime)
- [x] WhatsApp: staff inbox page in the signed-in area (list conversations, read and send messages, template picker)
- [ ] Deploy the 7 Supabase functions and configure live secrets (`DAFTRA_API_KEY`, `DAFTRA_WEBHOOK_SECRET` / `DAFTRA_SYNC_SECRET`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `NEXTCLOUD_URL`, `NEXTCLOUD_USERNAME`, `NEXTCLOUD_PASSWORD`, `NEXTCLOUD_WEBDAV_URL`, `MCP_ACCESS_KEY`, `UBERFIX_API_KEY`)
