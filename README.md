# Private Pilot Ground School (working name)

Online ground school for the FAA **Private Pilot Airplane (PAR)** knowledge test, built on the same platform as ClearedFor107 but as a completely separate site: its own GitHub repo, Cloudflare Worker, D1 database, accounts, and Stripe setup. Nothing is shared with ClearedFor107.

The brand name is not chosen yet. Until it is, the site shows **Private Pilot Ground School** (the `SCHOOL_NAME` variable in `wrangler.jsonc` and `BRAND` in `src/worker.js` and `src/content/pages.js`) with placeholder logos in `public/brand/`.

## Course content

- **Standard:** FAA-S-ACS-6C, Private Pilot for Airplane Category ACS (effective May 31, 2024). `src/content/acs.js` holds every airplane single-engine land task with its knowledge (K) and risk management (R) elements, generated from the FAA PDF.
- **Ground school plan** (`src/content/plan.js`): 15 ground lessons (G1–G15) in the order a student meets them in flight training, in two stages (Stage 1: basics through first solo; Stage 2: solo, navigation, cross-country, night). Each lesson lists the ACS elements it covers and its planned hours. **Every ACS element must belong to exactly one lesson**; the site refuses to start otherwise, so the course always fulfills the whole ACS.
- **ACS codes** use the `PA` prefix (`PA.I.C.K2a`). Questions are coded to ACS elements; `lessonOfCode()` (lessons.js) finds the lesson that teaches a code, so review plans from FAA test reports still work. Practice exams are weighted by ACS area, like the FAA test.
- **Lessons** (`src/content/lessons.js`, keyed G1…): a lesson appears once it has a body. Section headings tag ACS elements as `<span class="code">I.A.K1</span>`. Written so far: G1 How an Airplane Flies, G4 Pilot Qualifications and Collision Avoidance, G8 Regulations, Publications, and Airworthiness (I.B so far), G11 Airspace and ATC Services (I.E so far).
- **Stage knowledge reviews:** the quiz at the end of each stage on the Study page draws from that stage's open lessons.
- **Add-ons** per lesson: `extras.js`, `flashcards.js`, `deep.js`, keyed by lesson id.
- **Diagrams** are drawn in SVG inside the lesson text (`<figure class="ldia">`, styles in app.css).
- **Questions:** `questions.js` and `figure-questions.js`. `a[0]` is always correct; `n` is permanent.
- **Exam rules** (`src/config.js`): 60 questions in 150 minutes; 20-question short exam.

## Knowledge test endorsements

Students get one signed page per endorsement (`src/endorse.js`, migration 0032), wording from AC 61-65K:

- **Knowledge test** (A.86, review of a home-study curriculum, 14 CFR 61.35(a)(1)): after every course requirement is met and the FAA test guide is acknowledged.
- **Retest** (A.77, 14 CFR 61.49): after the student reports a failed test, enters the ACS codes from the test report, passes each lesson in that review plan again at 100% on its section quiz, and scores the course score on a full practice exam, all after the failed result. One per failed result.

The student confirms their legal name, and the page shows the date, the instructor's signature, certificate number, and RE end date (or expiration date, or nothing for a ground instructor). Each has a number and a check page at `/verify/PE-…`. **Manage > Endorsements** (super instructor) holds the certificate details, the signature pad, samples, the 61.189(d) record of every endorsement with the result the student reported, and Revoke.

The signature is encrypted with AES-GCM using the `SIGNATURE_KEY` Worker secret (32 random bytes, base64) before it goes in D1, is never sent to a browser, and is decrypted only to draw it on an endorsement PDF. Saving or deleting it needs the password. Endorsements stay off for students until the certificate number, date, signature, and key are all in place and they are turned on. Practice students get SAMPLE pages with a made-up instructor.

## Training records (14 CFR 141.101 style)

Every student has a permanent training record (`src/record.js`, migration 0033), kept the way a part 141 school must: the enrollment date; a dated, chronological log of study sessions (time per subject per day), lessons completed, and every quiz and practice exam with its grade; the completion certificate (graduation), endorsements, and the FAA result the student reported; and the status (enrolled, graduated, terminated, transferred) certified by the chief instructor. Records are never deleted.

- **Study time:** counted in 30-second steps while a lesson, quiz, exam, or flashcard screen is open, visible, and used in the last 2 minutes (`study_time`, capped at 16 hours a day per subject).
- **Staff:** Manage > Students > a student > **Training record**: summary, PDF, and (super instructor) status, note, and certification.
- **All records:** Manage > Students > **Export all training records (CSV)**, one row per log entry.
- **Students:** Account > **Your training record** (141.101(e): a copy on request).

## Roadmap

1. Finish Area I (C Weather, D Cross-Country, F Performance, G Systems, H Human Factors), then Areas II–XII.
2. Pick the brand, buy the domain, replace the logos, set `SCHOOL_NAME`, `SITE_URL`, `CONTACT_EMAIL`, `EMAIL_FROM`.
3. Fill the sample test and two fixed practice tests.
4. Stripe: new product and price, then `PAYMENTS_MODE` to `live`.
5. Later: Instrument Rating (FAA-S-ACS-8C) and Commercial Pilot (FAA-S-ACS-7B) courses.

## Platform

Everything else works as in ClearedFor107: super instructor and instructors, invite codes, beta links and test mode, step-through lessons, section quizzes, practice exams, weak spots, flashcards, student questions, visitor questions, review plans from test report codes, certificates with `/verify/<number>`, group pricing and group leader links, Stripe Managed Payments, instructor commissions with Avalara W-9/1099, and Cloudflare Email Routing alerts. The ClearedFor107 README describes those features in detail.

## Deploying (all in the browser)

1. **Database:** Cloudflare dashboard > Storage & Databases > D1 SQL Database > Create, named `pilot-ground-school`. Put its Database ID in `wrangler.jsonc` (`database_id`).
2. **Connect the repo:** Workers & Pages > Create > Import a repository, choose this repo, Deploy command `npm run deploy`.
3. **Setup secret:** the Worker > Settings > Variables and Secrets > add Secret `SETUP_TOKEN`.
4. **First run:** open the `workers.dev` address, enter the setup token, and create the super instructor.

## Running locally

```
echo "SETUP_TOKEN=local-test-token" > .dev.vars
npm run db:local
npm run dev
```
