# Decision log

These decisions were made during design, up to 16 Oct 2026. Each one is already reflected in the specs and screens. Treat them as settled. If the code seems to need something different, raise it rather than working around it.

## Architecture

**D1. Three services, with Core as a modular monolith.**
- **Services:**
  - Core uses Spring Modulith. It covers identity, the marketplace, money, admin, notifications and the health check.
  - Tracking is its own service.
  - AI is its own service.
- **Why:** booking and payment need one transaction boundary. Module boundaries stay enforced, so a module can be split out later. Tracking and AI hold the most sensitive data and fail independently.

**D2. gRPC between services, REST at the edge, Kafka for everything else.**
- gRPC is used only when a user is waiting for the answer. Calls have 2-second deadlines, a circuit breaker and a fallback.
- Events go through the transactional outbox.
- Event payloads never contain personal or free-text data.

**D3. Separate databases.** Each service has its own PostgreSQL 16 database with its own Flyway migrations. No service reads another's tables, and there are no cross-service foreign keys.

**D4. One monorepo** (confirmed by the owner on 16 Oct 2026; layout in D22). It holds the services, contracts, mobile, admin and shared packages, so a contract change and its callers land in one PR.

## Identity

**D5. Keycloak is the single identity provider.**
- **Alternative considered:** sign-in built on Spring Security.
- **Why Keycloak:**
  - The staff rules below are configuration in Keycloak: temporary password, forced change, TOTP, lockout, session limits and a sign-in audit. Building them ourselves would mean writing and maintaining security-critical code.
  - All three services get one token format.
  - Keycloak is patched upstream.
- **Cost:**
  - One more service, with its own database.
  - A custom authenticator extension for phone and email codes.

**D6. Seekers and specialists sign in with one-time codes.**
- They get a code by phone or email and enter it on the app's own screens; there are no passwords.
- Guests have no account. Core issues a booking-scoped token, and the booking is claimed on sign-up.

**D7. Staff accounts are created only by a Super admin.**
- **Temporary password:** unique, handed over in person, works once and expires after 72 hours. The "Staff account created" email never contains a password.
- **First sign-in:** the staff member sets a new password and an authenticator app (TOTP).
- **Session:** idle sign-out after [15] minutes. Sessions end when a role changes.

## Care and safety

**D8. The health check replaces the AI intake chat and AI matching.**
- The AI intake assistant and AI matching are removed. A clinician-built health check takes their place: fixed questions configured in the admin portal, scored by rules.
- **No AI:** no AI reads the answers, and matching is deterministic.
  - **Filters:** specialty, session language, format and price band.
  - **Ranking:** topic overlap, then the soonest slot, then rating.
- **Who can take it:** anyone, before signing up. Guest answers are kept under an anonymous device token and claimed on sign-up. Unclaimed answers are deleted after [30] days.
- **Questions:** the standard screeners PHQ-2/GAD-2, expanding to PHQ-9/GAD-7, plus the clinicians' own questions. The screener wording is official and locked.
- **Scoring:** rules add points to a specialty. A second specialty within [1] point shows as "also a good fit". Ties follow the clinicians' priority order.
- **Lifecycle:** versions go through Draft, In review, Published and Retired, with an author and a different clinical reviewer.
- **Phase:** Phase 2, alongside the module builder.
- **Kept:** the companion and homework AI (Phase 4).

**D9. The health check has a locked safety rule.**
- **Triggers:** any answer other than "No" to the safety question, or PHQ-9 item 9 above 0.
- **Effect:** the check stops and urgent help opens. For a signed-in seeker, Core raises a crisis-queue alert with source `HEALTH_CHECK`. A guest is offered a call back.
- Every version carries this rule, and nobody can edit it.

**D10. Tracking states facts and never interprets them.**
- No scores, predictions or diagnoses.
- Notes are storage only.
- Engineers seed elements by migration. Admins build modules and rules in the portal, and a clinical reviewer approves them.
- The words "triage" and "severity" are banned.

**D11. Crisis escalation.**
- An alert not acknowledged within 5 minutes goes to the backup responder.
- After 5 more minutes (10 in total), it goes to the Super admins.

**D12. AI's place.** The safety monitor is the only AI feature at public launch (Phase 1). Every later AI feature sits behind a feature flag, the safety monitor and a human reviewer.

## Money

**D13. Mobile money first.**
- An aggregator handles MTN MoMo and Orange Money behind a provider port. Cards come later as a second adapter.
- Money is recorded in a double-entry ledger. Funds are held until the session completes.

**D14. Every refund needs two people.**
- Every refund, at any amount, needs a second approver in Finance who did not propose it.
- Both steps are audited.
- There is no threshold setting.
- Payout runs also need a second approver.

## Product rules

**D15. Notifications are neutral, with a discreet mode.**
- Copy is fixed in `notification-copy.md`.
- Guests get SMS. Staff get SMS only for crisis alerts.

**D16. Two languages.**
- The app language (EN/FR) and the session language are separate.
- Session languages are data.
- Only specialists with PROFESSIONAL proficiency or above can be booked in a language.

**D17. No sex at birth.** Solace never collects sex at birth. Seekers choose tracking modules themselves; each module card says who it is for and may ask one enrolment question.

**D18. Calls.**
- LiveKit, with video stepping down to audio.
- 2 minutes to reconnect.
- Join opens 10 minutes before the start.

## Design

**D19. Contrast fixes applied on 16 Oct 2026.**

| Token | New value | Notes |
| --- | --- | --- |
| `ink-faint` | #66726C | |
| `line-control` | #7F8B84 | New token for control borders, radio rings, empty stars and switch-off tracks |
| `rating-star` | #BF8126 | |
| `warning` | #A36710 | |
| `success` | #2A7F50 | |

Every pair now meets WCAG 2.1 AA.

**D20. Icons.**
- Use Lucide at stroke width 1.8. It is the closest match to the hand-drawn icons on the screens, so check each icon against its screen.
- This answers the Tracking spec's "icon set" question, unless the owner says otherwise.

**D21. Light theme only at launch.**

**D22. Repository layout: backend, mobile and admin as separate top-level folders.** Decided 16 Oct 2026 by the owner.
- `backend/` holds the Gradle build (services, libs, build-logic). `mobile/` and `admin/` are top-level apps.
- Only shared things stay at the root: `contracts/`, `packages/` (i18n, tokens, api-clients) and `infra/`.
- **Why:** the backend, the mobile app and the admin portal should be clearly separated, while one repo still lets a contract change and its callers land in one PR (D4 confirmed).
- The specs' `services/...`, `apps/mobile` and `apps/admin` paths map to `backend/services/...`, `mobile/` and `admin/`.

**D23. Two Keycloak realms: `solace-members` and `solace-staff`.** Decided 16 Oct 2026 by the owner.
- `solace-members`: seekers and specialists. One-time code sign-in through the custom authenticator; roles SEEKER and SPECIALIST pick the app shell after sign-in.
- `solace-staff`: admin portal users. Password plus TOTP, 72-hour single-use temporary password, `[15]`-minute idle sign-out, no self-registration. Roles ADMIN, SUPER_ADMIN, SUPPORT, CLINICAL_REVIEWER and the admin portal's other roles.
- **Why:** the System Design's infrastructure table says seekers, specialists and admins sit in separate realms, but the Sign-in screen has one phone/email field with no role choice, and the app "switches shell by role after login". Seekers and specialists therefore share a realm; staff stay fully isolated.
- This replaces "separate realms" in the System Design's infrastructure table.

**D24. Specialists sign in with one-time codes, like seekers.** Decided 17 Oct 2026 by the owner.
- The specialist account screen (SpecSignup) loses its "Create a password" field and its help line. Specialists get a code by phone or email at each sign-in, as D6 says.
- **Why:** D6 and D23 already settle member sign-in as codes only. A password plus a code would need a second Keycloak flow in the members realm for one group of members.

**D25. Staff book the onboarding interview.** Decided 17 Oct 2026 by the owner.
- A reviewer sets the interview time in the admin portal. The specialist gets the "Interview booked" push (notification-copy.md).
- The "Pick an interview time" button on SpecReview ships behind the `specialist-interview-picker` flag, off, until someone specifies where interview times come from.

**D26. Working defaults for specialist onboarding.** Taken 17 Oct 2026, with the owner's go-ahead on recommendations; any of them can be changed.
- **Professions** are catalogue rows, not an enum, seeded with the five on SpecProfessional. Gynaecologist and Endocrinologist are seeded but disabled until the open question on physical-health specialists is answered.
- **Areas you work with** are the help topics seekers choose, so matching can compare the two (System Design, Matching). The chips on SpecProfessional show whatever topics the catalogue holds.
- **Bank transfer** on SpecPayout is behind the `payout-bank-transfer` flag, off: no screen or spec says which bank details to collect. Mobile money (MTN, Orange) works now.
- **Application states** are the six in the System Design (DRAFT, SUBMITTED, UNDER_REVIEW, APPROVED, REJECTED, SUSPENDED). A change request sends the application back to DRAFT with a reason; a Super admin can reinstate a suspended specialist.
- **Guest access** (epic 1's booking-scoped token and claiming) is built with Bookings (epic 5), because the token is scoped to a booking and claiming moves bookings. Core already publishes `ContactVerified` for it.

**D27. Session prices: 5,000 to 20,000 FCFA.** Decided 17 Oct 2026 by the owner.
- SpecServices' "Allowed range: [Min] to [Max] FCFA per session" is 5,000 to 20,000 FCFA. It stays a setting (`solace.specialists.pricing.min-price` and `max-price`) with these defaults, for admin settings to take over.
- Solace's fee ("[n]%") is still open with the commission rate below.

**D28. Solace's fee: 20% for now, as a setting.** Decided 18 Oct 2026 by the owner.
- `solace.specialists.pricing.fee-percent` defaults to 20. It is configuration, for admin settings to take over, and can change without a release.

**D29. Approving a specialist takes two people.** Decided 18 Oct 2026 by the owner.
- Like refunds (D14): the reviewer who verified the six items proposes the approval; a second staff member with change access to Specialists, who did not propose it, confirms it. Either can withdraw the proposal, which sends the application back to review.
- Any change to the verified items after a proposal withdraws it.
- Rejection, change requests and suspension stay with one person: they stop or protect, and should not wait.

**D30. The second-language bio until the AI draft arrives.** Taken 18 Oct 2026 on the owner's request for a recommendation.
- Until Phase 3 drafts it, the reviewer writes the missing language during review. It is marked as a Solace draft.
- The specialist checks the draft before their profile goes live, as SpecProfessional promises ("We'll draft the ... version for you to check before it goes live"). The check is built with the specialist's Profile tab; until it is done, search does not list the profile (epic 3).

**D31. Specialties for the catalogue and search (epic 3).** Working default, 18 Oct 2026; any of it can change.
- Specialties are catalogue rows in EN and FR (System Design, data model `specialty`): clinical psychology, counselling, psychiatry, gynaecology, endocrinology. The last two stay disabled with their professions (D26). Admins will manage the list (Catalogue and policies).
- Each profession belongs to one specialty, and a specialist's sessions carry it. A specialist with several specialties waits for profile editing. (Replaced by D62.)
- Search lists only approved specialists with a verified level of Professional or above in the chosen session language, an enabled session, and a bio in EN and FR whose Solace draft, if any, the specialist has confirmed (D30).
- "Next available" comes from weekly hours, notice and break until Scheduling (epic 4) subtracts bookings and holds. Ratings appear with Ratings and reviews (epic 8).

**D32. The booking lifecycle (epic 5).** Taken 18 Oct 2026 under the owner's standing instruction to choose the best option when the specs are silent. The System Design's diagram ("4 main states, 3 exits") was lost in the export.
- Main states: PENDING_PAYMENT → CONFIRMED → IN_PROGRESS → COMPLETED. Exits: EXPIRED (not paid within the hold window), CANCELLED, NO_SHOW.
- Creating a booking turns the 10-minute hold into a calendar entry at once, so the exclusion constraint guards the time while the seeker pays. EXPIRED and CANCELLED free it.
- Money follows the System Design: captured at CONFIRMED, released at COMPLETED (epic 6).

**D33. Cancellation and reschedule policy, as versioned admin settings.** Taken 18 Oct 2026; the specs give no numbers.
- Defaults: a full refund when cancelled 24 hours or more before the start, half between 24 and 2 hours, none under 2 hours; a seeker no-show gets nothing back, a specialist no-show everything. Up to 2 reschedules, at least 2 hours before the start, to the same specialist at no charge (CancelSession).
- Each booking keeps the policy version in force when it was made (Admin Portal Spec, Refund or no-show dispute). Admins publish new versions in Catalogue and policies.

**D34. Guest access (epic 1's guest part, built with bookings).** Taken 18 Oct 2026.
- A guest proves a phone number with a 6-digit code that Core sends by SMS (kept in Redis, [10] minutes, [3] tries). The code check creates the booking and returns a guest token: random, stored hashed, scoped to that one booking, valid until a day after the session. Guests have no Keycloak account (D6).
- Guest calls go to `/v1/guest/**`, open at the gateway; Core checks the guest token itself.
- When a member's first sign-in proves the same phone or email (`ContactVerified`), their guest bookings move into the account.

**D35. Payments: aggregator, cadence and who approves what (epic 6).** Taken 18 Oct 2026 on the owner's instruction to choose the best option where the specs are open.
- **Aggregator:** Notch Pay is the first adapter behind the provider port. Of the Cameroon-focused aggregators checked, it documents MTN MoMo and Orange Money collection, transfers to both wallets (used for refunds and payouts), signed webhooks (HMAC-SHA256 of the raw body in `X-Notch-Signature`) with retries, and a test mode. Its docs show no refund call, so a refund is a transfer back to the wallet that paid. A `sandbox` adapter serves local development and tests; `solace.payments.provider` picks one. Cards stay a later second adapter, behind the `cardPayments` flag.
- **Payout cadence:** twice a month, the 1st to the 15th and the 16th to the month's end, as the Payout run screen shows. `solace.payments.payout-period` is a setting. Core drafts each run when its period closes; a Finance member submits it and a different Finance member or a Super admin approves and sends it (D14). Pay out now on Earnings stays off (`payoutOnRequest` flag): an off-cycle payout would bypass the two-person run.
- **Refunds proposed by policy:** when a paid booking is cancelled or ends in a no-show, Core proposes the refund the booking's policy gives (D33), as the system. One Finance member then approves or declines it; they are the second person, because nobody on staff proposed it. A refund proposed by a staff member (a dispute) still needs a different Finance member to approve it.
- **Retained money:** what a policy does not refund goes to the specialist like a completed session, less Solace's fee (D28).
- **Fee snapshot:** the fee percent in force when the payment is taken is kept with the payment; a later change to the fee does not change it.

**D36. Sessions: rooms, attendance and no-shows (epic 7).** Taken 18 Oct 2026 on the owner's instruction to choose where the specs are open.
- **Rooms:** Core creates the LiveKit room on the first join-token request, from 10 minutes before the start, not at confirmation: LiveKit closes a room nobody joins, and a session can be days away. The room keeps a dropped participant for 2 minutes (D18) and admits two people.
- **No names to the media server:** participants join as `seeker` or `specialist`; each app already knows who the other person is from the booking.
- **Starting and ending:** the session starts (IN_PROGRESS) when both are in the room, and completes when the room finishes after both attended, or `solace.sessions.complete-after` ([15] minutes) after the scheduled end.
- **No-shows:** `solace.sessions.no-show-after` ([15] minutes) after the start, a booking where only one person ever joined becomes a no-show by the other (D33 refunds). When neither joined, Core does not guess: the booking is flagged for Support to resolve (Refund or no-show dispute), and the money stays held.

**D37. Ratings and reviews (epic 8).** Taken 18 Oct 2026 on the owner's instruction to choose where the specs are open.
- One rating per completed booking, from its seeker or guest, within `solace.reviews.window` ([14] days) of the session.
- Stars count towards the specialist's average at once; they carry no words. The written review waits in the moderation queue (admin screen 13) and appears on the profile only when staff publish it. Seekers stay anonymous everywhere: the specialist sees a date and the session language, staff see a pseudonymous reference.
- Core flags contact details (phone numbers, emails, links) in review text; staff may publish with them masked. The safety monitor's check (epic 10) comes before the queue: a review it flags never reaches the queue or the profile.
- "Tell the Solace team privately" is kept with the rating for staff (Support, booking detail) and never published or shown to the specialist.
- A specialist may reply once to a published review. A reply with contact details is refused rather than moderated, since the specialist can simply write it again.
- Search shows a rating once a specialist has `solace.reviews.min-ratings-shown` ([3]) ratings, so one opinion is not shown as an average; the rating filter uses the same rule.

**D38. Notifications (epic 9).** Taken 18 Oct 2026 on the owner's instruction to choose where the specs are open.
- **Push** goes through Expo's push service (APNs and FCM behind it), behind a sender port; a `logging` sender serves local runs. Devices register their push token and time zone after sign-in and drop it on sign-out; a token Expo reports as unregistered is deleted. Push payloads carry the message and a booking id at most.
- **Time zone:** a member's latest device's, a specialist's weekly-hours zone, otherwise Africa/Douala.
- **Quiet hours:** `solace.notifications.quiet-hours` ([21:00]–[07:00]) in the recipient's zone, per person with that default. Only messages that can wait (day-before reminder, rating ask, new review) wait for the end; session, payment and cancellation messages go at once.
- **Reminders:** the day before at the same time (skipped when the booking is made less than 24 hours ahead), and when joining opens, 10 minutes before (D18). Session reminders can be turned off in Settings; joining-opens messages cannot.
- **Guest links:** `{link}` is `solace.notifications.link-base` (`https://slc.cm/g/`) plus a fresh 14-character booking-scoped guest token, so every SMS stays within 160 GSM-7 characters. French placeholders lose the accents the copy rules forbid (août becomes aout), as the copy already does for "anxiété aigue".
- **In-app:** members also find each message in the Notifications inbox, worded as the push.
- **Staff pushes** (refunds and payout runs waiting, module submitted) arrive with the admin portal's web push (epic 12); crisis SMS with the safety monitor (epic 10).

**D39. The safety monitor and the crisis queue (epic 10).** Taken 18 Oct 2026 on the owner's instruction to choose where the specs are open.
- **Classifier until a model is approved:** the AI service checks text with a bilingual (EN, FR, code-switched) phrase classifier tuned to over-flag, which threat-model-ai accepts. A model adapter (Spring AI, self-hosted so no transfer authorisation is needed) sits behind `solace.safety.model.enabled`, off until the model is chosen and passes the 99% crisis-recall gate on the EN and FR sets; when on, text is flagged if either flags it. Each decision keeps the classifier and policy version (AI-9), never the text.
- **Flow:** Core asks the AI service to moderate each written review (2-second deadline; on failure the review simply waits for a person, AI-4). A flag is answered at once, so the review never reaches the queue or the profile (D37), and published as `ai.risk.flagged` with ids, the category and versions only. Core turns the event into a crisis alert.
- **On call:** a rota kept by Super admins in Core (who is primary, who is backup, their work phones, from when to when) until staffing is decided (Still open). The primary gets an SMS at once, the backup at 5 minutes, Super admins on the rota at 10 (D11, D15). Staff pushes join with the portal's web push (D38).
- **Urgent help:** the app carries Cameroon's emergency numbers, police 117, fire 118 and ambulance (SAMU) 119, so they work offline; the Content module will override them per country (epic 12). The numbers need the owner's confirmation before launch. "Talk to an on-call specialist" stays behind the `onCallSpecialistCall` flag until that service is specified; "Message someone you trust" comes with the safety plan (Phase 4). "Breathe with me" works offline.

**D40. Privacy: export, erasure and retention (epic 11).** Taken 18 Oct 2026 on the owner's instruction to choose where the specs are open.
- **Export:** "Download a copy of my data" prepares one JSON file of everything Core holds about the person (account, preferences, consent history, bookings, payments and refunds, ratings, messages). It is kept in private object storage for [7] days (`solace.privacy.export-lifetime`) and downloaded through Core with the person's token; never a public link. Tracking and the health check add their parts when they ship (Phase 2). The person is told by push and email (notification-copy.md).
- **Erasure, seekers:** self-service from Privacy & data. Refused while a paid session is upcoming or in progress, or a refund is still open, so no money is stranded; the screen says why. The account stays only as an ERASED tombstone with no name, contact or sign-in, so bookings and the ledger keep their accounting record (legal obligation, **Counsel** to confirm the period); payer phone numbers on its payments are removed; ratings lose their words, keep their stars; consent history stays, pseudonymous, as proof of lawful processing. `core.user.erased` tells Tracking and AI to delete theirs. The "Account deleted" email goes before the address is erased.
- **Erasure, specialists:** the button files a data request for Operations (licence documents, payouts and patients' records need checking), answered within `solace.privacy.request-deadline` ([30] days, the legal deadline is still open).
- **Retention:** guest contacts lose their phone `solace.privacy.guest-retention` ([12] months) after their last booking (System Design); delivered messages are deleted after `solace.privacy.message-retention` ([180] days, delivery-record retention is open); expired export files are deleted.

**D41. Admin portal v1: bookings, disputes and exports (epic 12).** Taken 18 Oct 2026 on the owner's instruction to choose where the specs are open.
- **Booking reference:** staff see a booking as `BK-` plus the first eight characters of its id (BK-7F9D1C2E), short enough to read out on the phone. Searches take it, the full id, or a longer prefix.
- **Disputed:** a booking is shown as disputed while Support has an open dispute on it, or while Core has flagged it because neither person joined (D36). Support opens a dispute with a short note of what they were told.
- **Resolving:** Support picks who missed the session. "Specialist was late" or "seeker left early" applies the no-show percent of the booking's own policy (D33). A booking Core has not settled yet becomes a no-show, and the policy refund follows as the system's proposal (D35). A settled booking gets a refund proposed by the staff member, at the policy amount unless they change it with a reason; a different Finance member approves it (D14). "Connection problem" counts as nobody's fault: the full price is proposed back, so the seeker can book the time again at no cost, and the specialist keeps what the new session pays. Every step is audited.
- **Not in v1:** staff do not book or move a session for someone (the seeker reschedules in the app; Support talks them through it), and the crisis queue has no separate Assign (acknowledging takes the alert; the rota decides who is called). Notification copy has no dispute message, so both parties hear through the refund messages and from Support. These wait for copy and a slot picker for staff.
- **Exports:** every CSV export (bookings, payout report, audit log) is made by Core, not the browser, so it is audited like any other admin action. A cell that starts with = + - or @ gets a leading apostrophe so a spreadsheet does not run it.

**D42. Admin portal v1: settings, flags, team and the audit log (epic 12).** Taken 18 Oct 2026 on the owner's instruction to choose where the specs are open.
- **Settings:** the Settings and flags screen lists every bracketed business number Core uses (commission, price range, no-show and completion windows, rating window and minimum, quiet hours, privacy periods, guest code lifetime and tries). A value set there is stored as a new version in `platform_setting` with the staff member's reason and wins over the configured default; Core reads it at the moment of use and reloads every [30] seconds (`solace.admin.settings-refresh`), so a change reaches every instance within a minute, and `core.config.changed` tells Tracking and AI. Fixed decisions (the 10-minute hold, two people for every refund, crisis escalation at 5 and 10 minutes) are shown and cannot be changed. Staff idle sign-out stays a staff-realm setting (`SOLACE_STAFF_IDLE_TIMEOUT_SECONDS`): Core's Keycloak client may manage users, not the realm.
- **Payout cadence** stays twice a month (D35) and is not on the screen until a second cadence is specified.
- **Flags:** stored the same way, versioned with a reason. The apps read them from `GET /v1/config` (no token, cached a minute). The safety monitor is locked on and Pay out now is locked off (D35); later-phase flags can be seen but their screens still ship with their phase.
- **Team:** a Super admin adds staff by name, email and roles; Core creates the Keycloak account with a 16-character temporary password, shown once and never stored, plus a new password and the authenticator as required actions (D7). A new password also resets the authenticator. A role change, a new password or deactivation logs the person out of Keycloak and Core refuses any token issued before it. A Super admin cannot remove their own Super admin role or deactivate themselves.
- **Audit log:** Core keeps a staff directory (names, last active) so entries show staff by name; people appear as pseudonymous references and bookings as BK- references. Filters: contact revealed, crisis alert viewed, refunds, status changes, setting changes, break-glass. Admin actions now record the reason given. Export is capped at 10,000 entries and is itself audited.

**D43. Admin portal v1: catalogue and policies (epic 12).** Taken 18 Oct 2026 on the owner's instruction to choose where the specs are open.
- **Entries:** Operations and Super admins add, rename, reorder and hide specialties, session languages (ISO 639 codes, D16) and help topics. Each needs both EN and FR and a reason; nothing is deleted, because bookings and applications refer to codes. A specialty change sends `core.config.changed`.
- **Session types:** the lengths specialists can offer (30, 50, 80 minutes) stay in configuration until a spec says who may change them; each can be audio or video.
- **Price bands:** the lowest and highest price are platform settings (D42), so changing them is a Super admin's step in Settings and flags; the Catalogue screen shows them.
- **Cancellation policy:** staff edit a draft in the browser and publish it with a reason as the next whole version (v2, v3), in force at once for new bookings; each booking keeps its own version (D33). The late-joiner minutes stay a session setting (D36, D42).

**D44. Content: articles, FAQs, crisis resources and legal text (epic 12).** Taken 18 Oct 2026 on the owner's instruction to choose where the specs are open.
- **Workflow:** a content editor writes EN and FR side by side and marks each language done; editing a language clears its done mark. Publishing needs both done and creates the next version, kept as written; the apps read only published versions (`/v1/content`, no token, cached five minutes).
- **Clinical check:** crisis resources need a clinical reviewer's approval after every edit, from someone who did not make the edit; articles and FAQs do not unless a later spec says so.
- **Crisis numbers:** a crisis resource carries the numbers the app dials, per country. The app ships Cameroon's (D39) and replaces them with the published ones when it can, so Urgent help works offline either way. Seeded as published v1, with its clinical check still to do.
- **Legal texts:** terms, privacy notice, specialist terms and code of conduct start as empty drafts for counsel. Until one is published, the configured v1 is what people accept. Once published, its version is the one sign-up requires; a seeker who accepted an older terms or privacy notice is asked to accept the new one on their next visit (`legalToAccept` on `/v1/me`, then `POST /v1/me/legal-acceptance`). Specialists accept new specialist terms and code of conduct at sign-up; asking approved specialists again waits for a screen.

**D45. Admin portal v1: people and data requests (epic 12).** Taken 18 Oct 2026 on the owner's instruction to choose where the specs are open.
- **Finding someone:** staff search by phone (typed with or without +237), email, or a booking reference; with no search the newest 50 accounts and unclaimed guests are listed. People appear as #5480 or G-2244 (D41), contacts masked as +237 6•• •• •• 34 or a•••••@gmail.com.
- **The record:** account or guest, bookings, current consents, data requests and how many crisis alerts are open. Every view is audited as a read of the person's data; revealing a contact needs a reason and is audited with it. Nothing clinical is shown.
- **Requests for the person:** Operations (and Super admins) can prepare an export, which goes to the person as in D40, never to staff, and erase a seeker's account or a guest's contact under the same rules as the person's own request (nothing upcoming, in session or unpaid). A specialist's erasure stays a data request for Operations to work through (D40).

**D46. Admin portal v1: overview and analytics (epic 12).** Taken 18 Oct 2026 on the owner's instruction to choose where the specs are open.
- **Where the numbers come from:** an Insight module in Core runs read-only aggregate queries over Core's own database and returns counts and shares only, never a person. Tracking and AI numbers join through their own APIs when those phases ship; no service reads another's database.
- **Overview:** today in Douala time; sessions in progress or starting within 30 minutes; what needs attention (applications, refunds to approve, reviews, disputes and flags, data requests due within 7 days). Service health: Core; AI from the gRPC circuit breaker; calls from a once-a-minute check of the media server; mobile money "slow" while a payment has waited more than [5] minutes; SMS "slow" after a failed SMS in the last hour.
- **Analytics:** last 7 days, last 30 days or this quarter. The booking funnel counts searches (a bare daily count, first pages only, nothing about who or what), bookings started, paid and completed: counts, not distinct people, because searches carry no identity. Average rating, the share of seekers who book again within 30 days of a completed session, and sessions by language. Recommendations to booking shows "From Phase 2". Exports are audited.

**D47. Staff notifications (epic 12).** Taken 18 Oct 2026 on the owner's instruction to choose where the specs are open.
- **Browser push:** staff turn on notifications per browser from the bell in the sidebar. Core encrypts each message to the browser (RFC 8291) and signs it with Solace's VAPID key (RFC 8292), using the JDK only; the push service (Google, Mozilla, Apple) sees neither the text nor who it is for. Copy is word for word from notification-copy.md (Staff), in the portal language chosen when subscribing. Without a VAPID key (local runs), pushes are logged.
- **Who gets what:** crisis alerts go to the rota's shifts as push too, alongside the SMS that counts (D39); refunds waiting go to every active Finance member with the number waiting; a submitted payout run goes to Finance and Super admins except the person who submitted it. "Module submitted" arrives with tracking modules (Phase 2).
- **Emails:** "Staff account created" goes when a Super admin adds someone; "Data requests due" goes to Operations every morning at 08:00 Douala time while any request falls due within the week. Staff emails are in English and French together, since a new member has not chosen a portal language.

**D48. Seeker home, intro and Edit profile (Phase 1 gaps).** Taken 18 Oct 2026 on the owner's instruction to choose where the specs are open.
- **Home (Phase 1):** the date, a greeting by time of day, Urgent help, and the next confirmed session with "Join opens" (Join from 10 minutes before) and Reschedule; with nothing booked, the way to find a specialist. The mood check-in, tracking cards and homework join with Phases 2 and 4. Offline, Home shows the last next session it saw with when it was updated, says what needs a connection, and reminds that emergency numbers work offline; the tracking sentence of the offline banner joins with Phase 2.
- **Intro:** the three intro screens follow the language choice once; Skip and Get started go to Welcome.
- **Edit profile:** the name the specialist sees, session languages and specialist preference. The phone (and email) show as verified; changing a contact needs a code sent to the new one, so the Change control waits for that flow.

**D49. Tracking: service, data model and sync (Phase 2, epics 1 and 2).** Taken 18 Oct 2026 on the owner's instruction to choose where the specs are open.
- **Who:** Tracking accepts seekers only (a SEEKER token from the members realm) and keys them by `preferred_username`, which Core makes the account id, so it matches every event's subjectId. It stores no names, phones or emails.
- **Consent:** logging needs the TRACKING consent; Tracking keeps the latest state from `core.consent.changed` and refuses pushes without it (`tracking.consent-needed`). People can always read and delete what they logged.
- **Sync:** the phone pushes entries with a `client_entry_id` made when the entry is made; a replay returns the same observation. A day state keeps one live value per element and local day: the most recently recorded wins, so an older entry from an offline phone arrives already tombstoned. Every insert and tombstone takes the next number of one sequence, which is the pull cursor; pulls return at most 1,000 changes. Days in the future where they were logged are refused.
- **Notes:** a note's text lives only in `entry_note`; deleting or superseding the entry deletes the row for real. Notes reach only their owner's pull, and later the specialist when the grant includes notes.
- **Audit:** every read of tracking entries is audited, the owner's own pulls included.
- **Erasure:** on `core.user.erased`, every Tracking table that holds the person deletes its rows, and Tracking answers `tracking.user.erased`.
- **Element labels** are the designs' wording (Tracking.dc.html, Checkin.dc.html) until the clinicians' wording review; `stress_level` has no design yet, so its labels (Low, Some, High) are placeholders for that review.
- **Not built:** `timeline_view` from the tracking design document has no screen that needs it; recommendation status SEEN covers what has been seen.

**D50. Tracking: the cycle model (Phase 2, epic 3).** Taken 18 Oct 2026 on the owner's instruction to choose where the specs are open.
- A cycle starts on a logged period start, or on the first day of flow above none after at least `solace.tracking.cycle.new-period-gap-days` ([10]) days without any; a logged start beats an inferred one near it, and two starts within the gap are one period. The cycle ends the day before the next one starts; the newest cycle is never complete and never counts.
- The period ends on a logged period end within the cycle, otherwise on the last day of the first run of flow above none; one unlogged day inside the run does not end it, a day logged "none" does. Very heavy days count days logged very heavy in the cycle.
- `CycleReconciler` rebuilds the person's cycles after every push or delete that touches flow or period dates, in the same transaction and before the pattern check. Cycles are derived data: erasure and edits rebuild or remove them. The cycle summary is facts only, never a forecast or a "next period" date.

**D51. Tracking: the module builder and the pattern check (Phase 2, epics 4 and 5).** Taken 18 Oct 2026 on the owner's instruction to choose where the specs are open.
- **Who does what:** Operations or a Super admin drafts (details, elements, rules, image) and submits; a Clinical reviewer who did not draft the version approves or returns it with comments; Operations or a Super admin publishes an approved version, which retires the old one and moves enrolled people to it. Content editors can look. Staff checks use the shared permission matrix (area trackingModules); every step is audited.
- **Numbering:** a new draft copies the published version as the next minor version; changing the set of required elements makes it the next major version (Spec, Versions and lifecycle).
- **Readiness:** a version is submitted only with EN and FR name, description, who it's for and alt text, a card image, at least one element (one of them required) and valid rules. More than 6 elements is a warning, not a stop.
- **Accent colours** are design tokens: brand (green), track-pink (rose), track-gold (amber) and track-blue.
- **Images:** the type is read from the file's first bytes; 3:2 within 2%, at least 1200×800, at most 1 MB. JPG and PNG also get a 600-pixel-wide JPEG rendition for phones; WebP is served as uploaded. Images are not personal data and are served without a token.
- **Rules:** conditions are the spec's fixed form as JSON (signal, operator, comparison, threshold, count, mode, window, minimum data). Cycle signals use `consecutive_cycles`; daily values use the window operators. Messages fill {n}, {threshold}, {window}, {count}, {average} and {logged}. A word list refuses diagnostic wording (diagnosis, "you have", disorder, disease, syndrome, severe, predict, triage, named conditions, in EN and FR); "this is not a diagnosis" is allowed.
- **Test runs** use twelve made-up histories built back from today (regular, long cycles, long cycles on hormonal treatment, long periods, heavy flow, no period, no period while trying to conceive, low mood, good mood, short sleep, enough sleep, sparse logging); real data is never used. With the bracketed launch thresholds, each launch rule fires only on the history it describes.
- **Pattern check:** after every push or delete, inside the push transaction and after the cycle reconciler, for the person's published module versions whose elements changed; nightly at 02:30 Douala time for everyone enrolled. Guards in the spec's order: unless, cooldown, one open recommendation per rule code. A PATTERN that fires again inside its repeat window becomes an INVITE. Edits and deletes withdraw open recommendations that no longer hold (SUPERSEDED: unseen ones disappear, seen ones show that the data changed); the nightly run withdraws nothing. Every held check and every withdrawal is logged in `rule_evaluation`, append-only except for erasure.
- **Events:** `tracking.recommendation.created` (invites only) and `resolved`, and `tracking.module.published`, carry ids and codes only: no evidence, no values, no notes.
- **Snooze** hides a card for `solace.tracking.snooze-days` ([7]); snoozing or dismissing restarts the rule's cooldown.
- **Profile:** pcos status, trying to conceive and treatments are stored for "unless" and can only switch rules off; their screen waits for a design.

**D52. Tracking to care: invites, sharing and nudges (Phase 2, epics 6 to 8).** Taken 18 Oct 2026 on the owner's instruction to choose where the specs are open.
- **Invites in Core:** Core keeps a `tracking_invite` row per `tracking.recommendation.created` (ids and specialty codes only) and closes it on `resolved`. `GET /v1/me/invites/{id}/specialists` lists approved specialists in those specialties, best rated first. A booking may carry `recommendationId` only for an open invite of the same seeker; `core.booking.confirmed` carries it on, and Tracking marks the recommendation BOOKED and publishes `resolved`.
- **Core's gRPC server** (port 9101) answers Tracking with its client-credentials token, each method behind its own scope: CheckLiveBooking, ListSpecialties, GetAge. A booking is live while CONFIRMED or IN_PROGRESS, and for `solace.tracking.sharing-after-session` ([7] days) after it COMPLETED, so a specialist can follow up.
- **Sharing grants** are per specialist and need a live booking to be made. They are forward-only on the entry's recorded time; a new grant replaces the old one and starts from then. Notes come only when the grant includes them, and otherwise the note column is never read. Revoking takes effect on the next read.
- **Specialist reads** ask Core on every read, never cached, with the 2-second deadline; any error or timeout denies. Every read and every refusal writes an audit entry.
- **Nudges:** one tracking push a day at most, never SMS. The reminder goes at the person's earliest active reminder time, within `solace.tracking.nudges.reminder-window` ([2] hours) after it, unless they already logged that day. The time zone is that of their latest entry, Africa/Douala until they log. An invite takes the day's push if it is still free. After 5 nudges with nothing logged since the first of them, nothing more goes until they log again. `ai.risk.flagged` pauses nudges for `solace.tracking.nudges.risk-pause` ([14] days). Tracking publishes `tracking.nudge.requested` with the kind only; Core sends the push in notification-copy.md and holds an invite push for quiet hours.
- **Erasure:** Tracking deletes grants, nudges and pauses with everything else; Core deletes invites, and records Tracking's `tracking.user.erased` confirmation in its audit log.

**D53. Tracking on the phone: the Track tab, logging and offline (Phase 2, epics 6 and 9).** Taken 18 Oct 2026 on the owner's instruction to choose where the specs are open.
- **Offline first:** every log is written to an encrypted op-sqlite database (SQLCipher; a random 256-bit key in the Keychain or Keystore, this device only) and then pushed. Entries Tracking accepts or rejects leave the phone; anything else waits and is sent again when the network returns. The module catalogue and element labels are cached in the same database, because the modules someone tracks are health information. Signing out sends what it can, then clears both.
- **One logging screen** is drawn from the module's elements and their input views, so a module built in the admin builder needs no app release unless it uses a new element. Period start and end share one row, as on the design. The daily check-in keeps its own title and button wording.
- **Consent:** Core offers the TRACKING purpose while the `trackTab` flag is on, and HEALTH_CHECK while `healthCheck` is on, so the switch appears with the feature. The Track tab asks for it before showing anything; sign-up step 4 appears only after a yes.
- **Recommendation wording:** until Phase 3 words recommendations with AI, the screen shows the rule's reviewed message and "Rule reviewed by Solace clinicians" (the design's line about AI wording waits for Phase 3). The invite title names the specialty from Core's taxonomy, "Consider talking to a specialist in gynaecology", because the taxonomy has no word for the person.
- **Copy the designs do not show,** written to match them and to be checked by the content editor: the consent prompt on the Track tab, leaving a module ("Stop tracking …"), "Not now" to dismiss an invitation, trend notes counts for a month and 3 months, and the catalogue's age and app-update lines.
- **Sign-up step 4** lists only modules without an enrolment question; the rest are added from the Track tab, where their question is asked.

**D54. Launch modules seeded as drafts (Phase 2, epic 10).** Taken 18 Oct 2026 on the owner's instruction to choose where the specs are open.
- PCOS & cycle v1.0 and Daily check-in v1.0 arrive by migration as drafts with the spec's bindings, the six launch rules at their bracketed thresholds and EN/FR messages that pass the word list. They still go the usual way: a content editor adds the card image and alt text, a Clinical reviewer sets the thresholds and approves, Operations publishes. Nothing reaches seekers before that.
- Module codes are `pcos` and `daily_checkin`; both suggest a 20:00 reminder (Trends.dc.html). The low-mood pattern invites to clinical psychology or counselling when it fires again within [60] days.
- **The spec disagrees with itself on flow:** `pcos.no_period` counts flow day by day, while the element table gives `flow_intensity` only cycle signals. The rule is the clearer intent, so a cycle element can also be read as a daily value, in the validator and in the builder.

**D55. The health check (Phase 2, epic 11).** Taken 18 Oct 2026 on the owner's instruction to choose where the specs are open.
- **One definition per version:** questions, scoring rules, the specialty order and made-up test sets are stored as JSON on the version. The safety question and the PHQ-9 and GAD-7 items, in their published English and French wording with 0 to 3 answers, live in code; a version that changes, drops or invents a locked question is refused.
- **Who:** a Clinical reviewer or a Super admin writes, submits and publishes; a Clinical reviewer who did not write a version approves it or returns it with comments. Operations and Content editors look. The v1 draft is seeded when no version exists and still needs two clinicians.
- **Numbering:** a new draft copies the published version as its next minor version; saving questions whose set of questions or options differs from that version makes it the next major one.
- **Flow:** step 1 is topics, how long and how much it affects daily life; step 2 the safety question, PHQ-2 and GAD-2, the rest of either screener when its first two items total 3 or more, then the medicine question; step 3 the preferences; step 4 the suggestion. The app sends every answer so far and Core says what to ask next.
- **Safety:** the first time the safety answer is not "No", or PHQ-9 item 9 is above 0, the check stops and urgent help opens. A signed-in seeker's alert is raised at once (source HEALTH_CHECK, category suicidal ideation, or unknown for "I'd rather not say"); a guest's alert is raised when they leave a number, which the responder sees as the contact. The person may then go on with the check (HealthCheckUrgent.dc.html has "Continue the health check").
- **Scoring:** the most points wins, ties follow the specialty order, a second specialty within `[1]` point is "also a good fit". With no points, the first specialty in the order is suggested with a general line instead of reasons. The suggestion names the professional ("Clinical psychologist") from the profession that belongs to the specialty.
- **Storage:** answers, totals and the suggestion are sealed with AES-256-GCM (key from `SOLACE_HEALTH_CHECK_KEY`), until Vault envelope keys exist. The suggested specialty code, preferences and counts stay in the clear for admin screen 28. A guest's response is found by a SHA-256 hash of a random token the phone keeps, and claimed after sign-up with that token.
- **Matching:** specialists of the suggested specialty first, then the "also a good fit" one, in the chosen session language (all session languages for "Either"), format and price band, ranked by overlap between the seeker's topics and their focus areas, then the soonest slot, then rating. Specialists do not record a gender yet, so the gender preference is stored but cannot filter: **open** until onboarding asks for it.
- **Price bands** `[band 1]` and `[band 2]` are settings, 15 000 and 25 000 FCFA by default.
- **Sharing:** a booking made with source HEALTH_CHECK and "Share my answers" ticked records a share for that booking; the booked specialist reads the answers and the screener totals with their bands, and every read is audited. Guests cannot share until they have an account.

**D56. The AI platform and AI assist (Phase 3).** Taken 19 Oct 2026 on the owner's instruction to choose where the specs are open.
- **One gateway:** every model call goes through `ModelGateway` in the AI service. Each feature has an ordered list of routes and falls back down it. Each route has a monthly token budget, `[1 000 000]` tokens by default. Names, phone numbers and emails are redacted before a prompt leaves the service. Spring AI's OpenAI-compatible client covers both hosted vendors and a model run in-house.
- **Health data stays local:** a prompt that carries health data may only use a route marked local, until `solace.ai.transfer-authorised` is set. That setting waits on the open question about acceptable vendors. With no local route, the feature falls back to its rule-built text.
- **Logging:** every call is logged in `ai_call` with its feature, route, prompt version, tokens and outcome. The prompt and output texts are deleted after `[30]` days. Erasure removes a person's calls and AI consent rows.
- **Guardrails** run on every output. They refuse clinical labels and diagnosis wording, any number not found in the evidence, and outputs over the feature's length. A refused output falls back to the rule-built text.
- **Features and promotion:** each feature (tracking insights, translation drafts, review moderation, pre-session brief) has versioned prompts. A version needs a passing evaluation (`[95]`% on its bilingual test set in `/eval/<feature>.json`) and then a Clinical reviewer's sign-off before Super admin can promote it. A feature can be switched on only while its live version has passed. v1.0 drafts are seeded but not switched on.
- **Safety monitor evaluation:** its test set must come from clinicians. Until they supply `/eval/safety-monitor.json`, the monitor shows as "not evaluated" on admin screen 26.
- **Health check answers are never sent to a model (D8):** the brief's health check summary is built by rules in Core from the shared answers. Only the tracking part may be worded by AI, from lines built by rules, and the specialist sees those lines under it.
- **Recommendations:** after a pattern is stored, Tracking asks AI to reword the message from that evidence only, asynchronously and behind a circuit breaker. If the wording passes, the app shows it with "Wording by AI from these cycles only"; otherwise the clinician-approved message stays.
- **Moderation:** for reviews that are not flagged, AI adds a suggestion with reasons. It only advises: a moderator still decides.
- **Translation drafts:** content editors and application reviewers can ask for an AI draft of the missing language. It fills the field for a person to check; nothing is published or saved without that person.
- **Prep notes:** the specialist's private notes on a booking, stored in Core. Only that specialist reads them; no rule and no model reads them.
- **The mobile brief** is behind the `aiAssist` flag (off by default) and opens from Today's next session.
- LangGraph4j is added to the build now for the Phase 4 scribe and companion graphs.

**D57. Session scribe, notes, homework, the companion and the safety plan (Phase 4).** Taken 19 Oct 2026 on the owner's instruction to choose where the specs are open.
- **When audio is recorded:** only when all of these hold: the `sessionScribe` flag is on, the seeker is registered (not a guest), both people have AI_SCRIBE consent, and neither turned the scribe off for this session in the waiting room. Core starts an audio-only LiveKit egress once both people are in the room. If either person turns it off during the session, the egress stops at once.
- **Audio storage:** audio goes to the private `solace-scribe-audio` bucket, which also expires files after 7 days. `core.session.ended` carries the object key. Audio refused during the session is deleted as soon as the AI service hears the session ended.
- **The pipeline** is a LangGraph4j graph: transcribe on a local speech model only, screen for risk signals, draft SOAP, store. A worker picks up audio that has no note yet, so a restart loses nothing. When transcription or drafting fails, or SESSION_SCRIBE is not live, the specialist gets an empty draft to write themselves.
- **Risk signals in a transcript** are shown to the specialist on the note. They do not raise a crisis alert: the specialist was in the session and decides what to do.
- **The assessment is never written by a model.** It always reaches the specialist empty, and a note cannot be signed until every section, the assessment included, is filled.
- **Drafts:** the specialist can redraft in DAP from the transcript while it is kept.
- **Signing** deletes the transcript and the audio. A draft not signed within 7 days is deleted together with both.
- **Storage and reads:** notes, transcripts and homework records are sealed with AES-256-GCM (`SOLACE_AI_NOTES_KEY`) until Vault envelope keys exist. Every note read is audited.
- **Who keeps signed notes is still open** (see Still open). Safest default for now: a signed note stays with its specialist in the AI service, and erasure of either person deletes it.
- **Homework** is set only for a booking whose session ended, and only for a registered seeker. It is due before the next session, or after `[7]` days.
- **The companion** walks the seeker through each exercise using bilingual scripted questions. Every answer goes to the safety monitor first. A flag sends `ai.risk.flagged` with source COMPANION (one alert in the crisis queue), stops the companion and opens urgent help, and the answer is not stored.
- **Reflections:** when COMPANION is live, a model may write a short reflection after each finished record. It works only from that record and passages of the vetted pgvector corpus, through the guardrails.
- **The corpus** is seeded with the exercise descriptions from AssignHomework.dc.html. Clinicians extend it, and it goes live with the COMPANION prompt's sign-off. Published articles join it when Content publishes an event for them.
- **What the specialist sees:** the count of records done, never the seeker's words.
- **The safety plan:** stored in Core, sealed, and readable and editable only by the seeker. It may name a specialist the seeker has booked.
- **The safety plan offline:** the phone keeps a copy so it opens with no connection, from Home and from Urgent help. The professional help step always lists the bundled emergency numbers.
- **Flags:** the companion and the safety plan sit behind `companion`, the scribe behind `sessionScribe`. Both are off by default.

**D58. The admin copilot and anomaly alerts (Phase 4, admin screen 27).** Taken 19 Oct 2026.
- **The metric catalogue:** Core offers a fixed set of seven grouped counts over four periods through `MetricsService`. Rows are always groups (source, module, language, format, status), never a person. A count under `[5]` shows as "<5".
- **Suggested questions** go straight to a metric and need no model.
- **Questions in words** need ADMIN_COPILOT live. The model only picks a metric and a period from the catalogue, then words the answer from the table. Numbers not in the table, apart from column totals, are refused, and the plain sentence is shown instead.
- **Access:** staff with Analytics access (the permission matrix). Each question is audited by metric and period, not by its words.
- **Anomaly alerts:** Core checks every hour.
  - A booking drop is `[50]`% or more below the daily average of the 7 days before. A failed-payment share counts when it reaches `[2]` times its usual level.
  - The check needs at least `[5]` cases, and raises at most one alert per kind per day.
  - Alerts show on the copilot screen.

**D59. Joining by phone (Phase 4, reach and range).** Taken 19 Oct 2026.
- **The PIN:** a seeker or guest gets a six-digit PIN for each booking, plus the number to call. This is behind `phoneDialIn`, and only once a number and LiveKit SIP trunks are configured.
- **When the PIN works:** Core creates a SIP dispatch rule only while joining is open, from 10 minutes before the start to 15 minutes after the end, and removes it afterwards.
- **Attendance:** a caller through SIP counts as the seeker. Calls are audio only.
- **The number and the SIP trunk:** contracting a Cameroonian number and a SIP trunk is outside engineering. Until then the app does not show the option.
- **"More tracking modules"** in this epic are built by staff in the module builder (Phase 2), so they need no code.

**D60. Designed features that were missing, built 21 Oct 2026.** Found when writing the flow guides (docs/guides).
- **Accepting new bookings:** a switch on Today, stored with the weekly hours. Off means no free times are offered or held, so search shows no next slot and nothing new can be booked or rescheduled into. Sessions already booked stay.
- **Raise safety concern:** a specialist raises it from the in-session screen with a category and a short note. Core raises a crisis alert with source SESSION, and the responder reads the note as the alert's text.
- **Pushes now sent:**
  - Seeker waiting: once per booking, when the seeker is in the room before the specialist.
  - Licence renewal: push and email 60 days before the licence date recorded at review, once per date.
  - Task from the specialist: AI publishes `ai.homework.assigned`. The push carries the booking, so a tap opens that session.
- **Share my tracking summary:** on Session details for registered seekers with tracking on. It creates or revokes a sharing grant for that specialist, without notes (notes need their own yes, D52).
- **Home with tracking:** the newest pattern, a one-tap mood check-in when the Daily check-in is tracked, and the tracked modules, all logged offline like the Track tab.
- **App lock:** a device-local setting that uses the phone's own lock (PIN, fingerprint or face). Turning it on or off needs that lock. The lock screen keeps Urgent help one tap away and never covers the crisis screen. Signing out turns it off.
- **Message someone you trust:** Urgent help lists the safety plan's people who have a number. Each button opens a text message with no prefilled words, since the copy has none.

**D61. Payment providers as rows, and how values change without a deploy.** Taken 25 Oct 2026 with the owner, from `docs/proposals/payment-providers.md` and section 7 of `docs/config-inventory.md`. This replaces "`solace.payments.provider` picks one" in D35.
- **Payment providers:**
  - Each account with an aggregator is a `payment_provider` row with an adapter (code), TEST or LIVE, a status (DRAFT, ACTIVE, DRAINING, DISABLED) and a reference to its keys in Vault. Keys are never in the database.
  - `payment_route` says which providers collect, refund and pay out for each method, in order.
  - Every payment, refund and payout item records its provider, and checks, webhooks and reconciliation go back to that provider.
  - `solace.payments.provider` now only sets up the first provider when no route exists.
- **Who:** only a Super admin adds, changes, activates, drains or disables a provider, or changes routes, each time with a reason. No second approver.
  - A LIVE provider becomes ACTIVE only after its keys are found, a connection test passes, and the Super admin confirms four activation checks (records of processing, threat model, contract, test transactions).
  - A provider is DISABLED only when nothing is in flight at it.
- **Refunds:** a refund goes back through the provider that took the payment while that provider is ACTIVE. Otherwise it goes through the first ACTIVE provider on the REFUND route for the method the seeker is repaid in.
  - A refund always goes back to the number and method that paid (owner, 25 Oct 2026). Seekers do not choose another wallet.
- **Fallback:** behind the `paymentRouting` flag, off by default. A provider whose circuit is open is skipped, and a charge that certainly never reached a provider is tried at the next one. A transfer is never retried at another provider.
- **SMS and email senders:** rows in `message_sender`, like payment providers (owner, 25 Oct 2026). No vendor is chosen yet:
  - `HTTP_SMS` speaks to any SMS gateway with an HTTP API, with its address and field names in the row;
  - `SMTP` speaks to any mail server;
  - `LOGGING` is for local runs only.
  A message goes to the active sender of its channel with the lowest priority number, and to the next one when that fails. Only a Super admin changes senders, and a channel never loses its last active sender.
- **AI models:** models, routes and monthly budgets are rows in AI's database, with keys in Vault, and only a Super admin changes them.
  - A changed route waits as pending until the feature's evaluation set passes on it with the live prompt version.
  - The evaluation run on a pending route is kept apart from the prompt version's own evaluations.
  - Core's `aiTransferAuthorised` flag decides whether health data may reach a non-local model.
- **Reviewed lists:** these lists are versioned in their service, with the code's list as version 0:
  - the guardrail's clinical wording;
  - the safety monitor's phrases;
  - every evaluation set, including the safety set;
  - the companion's corpus and wording;
  - Tracking's rule wording.
  A Clinical reviewer or a Super admin drafts a version, and a different Clinical reviewer signs it off. Safety phrases go live only once the safety set reaches 99% in EN and FR on them. The guardrail and rule lists always keep "triage".
- **Settings:** Core owns every platform setting, including those of Tracking and AI, which read them from Core (System Design, Admin & config). Settings stay Super admin only; Clinical reviewers do not change settings.
- **Notification copy:** becomes editable in the portal by Super admins and Content editors (the content area), in EN and FR at once. The database becomes the source; `notification-copy.md` is the first version, shown beside any edit. Each save is checked:
  - the same placeholders as the approved wording;
  - no exclamation mark or emoji;
  - neutral wording, except staff crisis messages;
  - for an SMS: GSM-7, the French accent rule, and no more text outside its placeholders than the approved wording, so it still fits 160 characters once filled.
- **Member sign-in codes:** length, lifetime, tries and resend delay stay in the Keycloak authenticator's configuration.
- **Scheduled jobs:**
  - Every job has a row in its service's trigger table.
  - A job whose row is PAUSED is not registered when the service starts, so it does not run. Pausing or resuming takes effect at the next restart, with no code change.
  - Every job can be paused and rescheduled, crisis escalation included (owner, 25 Oct 2026). A paused crisis escalation means unacknowledged alerts no longer reach the backup at 5 minutes or Super admins at 10; the job's interval also sets how soon after those times they are reached. The portal says so beside those jobs.
  - Each job is a `@Job` in `backend/libs/jobs`, which also serves `/admin/v1/jobs` in Core, Tracking and AI: Super admins change rows, Operations look.

**D62. Several professions per specialist, several specialties per profession.** Decided 30 Oct 2026 by the owner. This replaces "each profession belongs to one specialty" and "a specialist with several specialties waits for profile editing" in D31.
- **The catalogue:**
  - A specialty can sit under one main specialty (`specialty.parent_code`), one level deep: Counselling, then Marriage and couples counselling. Searching a main specialty also finds specialists of the specialties under it.
  - `profession_specialty` says which specialties each profession allows, one row per pair. Operations and Super admins manage professions and these links on the Catalogue screen, in EN and FR with a reason, like the other entries (D43). The `profession.specialty_code` column goes.
  - A changed link applies to new choices only. Specialists already approved for a specialty keep it until staff act on them one by one.
- **A specialist's practice:**
  - `specialist_profession` holds each profession a specialist claims, with its own licence number, licensing body, licence document and licence expiry. The first one is their main profession, shown first. Years in practice stay one number per person.
  - `specialist_specialty` holds the specialties they offer under each profession, at least one per profession, chosen from those the profession allows.
  - Each profession and each specialty has its own status: PENDING, then APPROVED or REJECTED/DECLINED, or WITHDRAWN by the specialist.
  - At most `[3]` professions per specialist (`solace.specialists.max-professions`).
  - Seekers book the specialist, not a profession. Prices stay one per session type, and `service_offering.specialty_code` goes.
  - Search, the health check and tracking invites find a specialist under every approved specialty.
- **At sign-up:** the Practice step takes one or more professions, each with its licence number, licensing body and specialties. The Documents step asks for one licence per profession. The licence covers the profession's specialties, so no other evidence is needed.
- **Review of the application:** the reviewer checks each profession's licence and each specialty, and approves or rejects each one. The application's practice item is verified once every profession left is checked and has at least one checked specialty. The application's two-person approval (D29) then approves them all.
- **After approval:**
  - A specialist adds a profession from the Profile tab, with its licence. It waits as PENDING while they keep working under what is approved. Two people approve it, as with an application (D29): one checks the licence, someone else confirms.
  - A specialist adds a specialty under one of their professions with a short note on their training or experience in it (required) and a certificate (optional). One reviewer approves it, or declines it with a reason. The reviewer can ask for a document by declining with that reason.
  - A specialist can withdraw a profession or a specialty. It leaves search at once and booked sessions are kept. The last approved profession, and the last approved specialty of an approved profession, cannot be withdrawn this way.
- **Requests for a specialty that does not exist yet:**
  - A specialist proposes a name under one of their professions, with the same note and optional certificate. At most `[3]` requests are open at once (`solace.specialists.max-open-specialty-requests`).
  - Operations or Super admins (Catalogue, F) answer it:
    - **Create:** a new specialty under a main specialty, with EN and FR names, linked to that profession. Every specialist with the profession can choose it from then on.
    - **Match:** the request becomes one for a specialty that already exists, linked to the profession if it was not.
    - **Decline,** with a reason the specialist sees.
  - A created or matched specialty is then reviewed for that specialist like any other.
  - A request does not hold up an application.
- **Messages:** every decision on a profession, a specialty or a request sends the neutral "Decision made" push (notification-copy.md, Specialists). No push ever names a profession or a specialty.
- **Contract:** the Practice body, the application review and its LICENCE item change shape. This is a deliberate break, allowed because nothing has launched and the app and portal ship with Core; the findings are listed in `contracts/openapi/breaking-ignore.txt`.

**D63. Default test codes on a test deployment.** Decided 1 Nov 2026 by the owner, for the one-server test deployment, which has no SMS provider. This is a temporary exception to the one-time code (D6) and the authenticator app (D7).

- A deployment may set one default code. `testSignInCode` turns it on for seeker, specialist and guest sign-in, for existing accounts. `testStaffCode` turns it on in place of the staff authenticator, and new staff then skip the authenticator set-up. The staff password is still required.
- Only a Super admin changes the flags, and each change is audited. Both are off by default.
- A deployment that sets no code ignores both flags, and staging and production set none. Keycloak refuses the code if it cannot ask Core.
- It comes out before any real person uses the deployment: turn both flags off and remove `SOLACE_TEST_CODE`.

**D61. Dynamic tracking: definitions as data, primitives in code.** Taken 10 Nov 2026 by the owner (admins define elements); the other parts use the recommended defaults from the analysis and are open to the owner's confirmation.
- **Why:** modules and thresholds were already admin data, but everything under them was code: elements came only by migration and a restart, signals were a fixed list, the cycle model was tied to three element codes, "unless" read fixed PCOS columns no screen could fill, the app checked module and element codes, and test histories were Java fixtures. New tracking needs (Stress, Men's health, headache, energy) would each have needed engineering.
- **Elements (owner's decision):** admins define elements from the input views the app ships, and a Clinical reviewer who did not draft one approves it before any module can bind it. Engineers register views (value types, props, first app version); only a new view needs a release. The launch nine stay seeded by migration as published v1. This replaces the spec's "admins never define elements".
- **Signals** become definitions: a daily signal for every element except notes, and the metrics of episode models. The builder and the validator read one vocabulary endpoint, which removes the cycle special case of D54.
- **Episode models (default):** the cycle model becomes one reviewed definition, `menstrual_cycle` v1, of a general episode algorithm (start, optional end and activity elements, active values, gap days, span, metrics). D50's counting rules are unchanged; `solace.tracking.cycle.new-period-gap-days` moves into the model. `consecutive_cycles` becomes `consecutive_episodes`.
- **Context questions (default):** reviewed questions scoped to the profile or to enrolment replace `tracking_profile` (pcos status, trying to conceive, treatments) and the single enrolment question; a module asks up to 3 on enrolment. "Unless" names question answers and still only switches rules off. The launch rules use `trying_to_conceive` and `hormonal_treatment`; `pcos_status` is dropped because no launch rule reads it.
- **Kept in code on purpose:** input views and icons, operators and comparisons (each a tested class; still no OR and no free-form expressions), the guard order, and the rule that notes have no signals.
- **Also data:** module presentation (logging-screen wording, episode-day header, grouped elements, charted signals), synthetic histories as recipes with a fires and does-not-fire check on submit, the diagnostic word list, and Tracking settings.
- **Order (default):** the no-spec-change steps first (rule vocabulary, presentation, test histories, wording list and settings), then episode models, context questions and admin-defined elements, as Phase 2b in the implementation plan. Screens 32 to 35 in the admin spec need designs.

## Still open

None of these blocks Phase 0 except hosting, which the Phase 0 gate needs.

| Question | Blocks |
| --- | --- |
| Hosting: an in-country data centre, or a regional cloud with transfer authorisation? Needs a Cameroonian data-protection lawyer | Phase 0 gate (clusters) |
| AI vendors that are acceptable under the transfer rules | Phase 3 |
| Do physical-health specialists (gynaecology, endocrinology) join before Phase 2? | Phase 2 PCOS invites |
| Crisis on-call staffing and hours | Public launch |
| A cap on guest sessions before an account is required | Phase 1, as a setting |
| Is Solace the record keeper for signed session notes? | Phase 4 |
| Team size and target launch date | Phase durations |
| Every bracketed threshold in the launch rules, set by clinicians | Phase 2 gate |
| D61 defaults: generalised episode models, context questions in place of the PCOS profile, and the order of work | Phase 2b |
| Designs for the tracking library screens (admin 32 to 35) and "About you for tracking" | Phase 2b, epics 3 and 6 |
