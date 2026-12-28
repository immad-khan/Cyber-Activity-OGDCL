# Answer Key — Generative AI Week (Activity 1)

**Supervisor copy — not shown to users.** The user-facing questions live in
`mcq-questions.json` → `activity_1` (mirrored in `site-settings-fallback.json`
and `DEFAULT_MODULE_MCQS` in `api/admin-settings.js`). The `explanation` field
cached in those files already includes the “why the wrong options tempt”
notes; this key expands them for review. `correct` below is the JSON index
(`0` = option A, `1` = B, `2` = C, `3` = D).

**Answer sequence (Q1–Q10): C B A D C A B D C A**

---

## Part 1 — Original question set

### Q1 — Correct: C) Only Statement II is true (`correct: 2`)
- **Why correct:** Popularity does not make a tool approved (I false). Approval
  covers the specific service, the work account, and authorized data/tasks (II true).
- **Why A tempts:** II is correct, so people assume I is too.
- **Why B tempts:** “Widely used” feels like “approved.”
- **Why D tempts:** Distrust of all AI use rejects even approved Copilot use.

### Q2 — Correct: B) 1 and 3 (`correct: 1`)
- **Why correct:** Prompts/uploads/screenshots can disclose (1); generic examples
  are safer (3). Translation/rewrite still discloses the submitted text (2 false).
- **Why A tempts:** Statement 1 is obviously true, so people stop there.
- **Why C tempts:** Translation feels harmless because it creates no new content.
- **Why D tempts:** Statement 2 sounds plausible if you only consider creation risk, not disclosure.

### Q3 — Correct: A) Both A and R are true, and R explains A (`correct: 0`)
- **Why correct:** Generic outline first, authorized details later in the Company
  workspace; the generic prompt sends no Company information — which is exactly
  why it is safe.
- **Why B tempts:** Both true, but people miss that R is the reason A is safe.
- **Why C tempts:** Doubt that R is true because the prompt still goes to a tool.
- **Why D tempts:** Assumption that any AI use for a briefing is wrong.

### Q4 — Correct: D) Both statements are true (`correct: 3`)
- **Why correct:** Shadow AI = unapproved tools/integrations for work (I); an
  extension that can read prompts needs its own approval even if the main
  service is approved (II).
- **Why A tempts:** The familiar definition hides the extension nuance.
- **Why B tempts:** The extension point stands out; the definition is overlooked.
- **Why C tempts:** Approved main service assumed to approve everything attached.

### Q5 — Correct: C) I and II (`correct: 2`)
- **Why correct:** Prompt injection = hidden instructions misdirecting a tool (I);
  withhold internal figures and check the summary (II). Rounded figures still
  disclose internal information (III false).
- **Why A tempts:** Injection concept is the headline; the response step is missed.
- **Why B tempts:** Rounded figures feel anonymized/safe.
- **Why D tempts:** “Withhold exact, round instead” feels like a prudent middle ground.

### Q6 — Correct: A) Only Statement I is true (`correct: 0`)
- **Why correct:** “One in five” describes breached organizations in the global
  study; it is not the Company’s breach probability.
- **Why B tempts:** Statistics are misread as personal/company risk.
- **Why C tempts:** The study finding is true, so it is assumed to apply to us.
- **Why D tempts:** Distrust of the study rejects even its accurate scope.

### Q7 — Correct: B) I and II (`correct: 1`)
- **Why correct:** PKCERT guidance = qualified human review (I); Company policy
  notice = violations *may* result in disciplinary action (II). PKCERT does not
  decide discipline (III false).
- **Why A tempts:** PKCERT point is memorable; the policy notice is overlooked.
- **Why C tempts:** The guidance issuer is assumed to enforce penalties.
- **Why D tempts:** Discipline is assumed to come from PKCERT, not Company policy.

### Q8 — Correct: D) A is false, but R is true (`correct: 3`)
- **Why correct:** A block covers only set-up devices/networks (R true), but that
  gap does not make personal-phone work use acceptable (A false).
- **Why A tempts:** The real limit of the block is rationalized as a loophole.
- **Why B tempts:** Sensing A is wrong while staying in the “both true” family.
- **Why C tempts:** Bypassing a technical block is equated with acceptable use.

### Q9 — Correct: C) I and III (`correct: 2`)
- **Why correct:** Report on suspicion (I); report tool/account/time/data type
  without resending material (III). Deleting a chat does not confirm removal (II false).
- **Why A tempts:** “Report on suspicion” is the headline; reporting details missed.
- **Why B tempts:** Deleting the chat feels like cleanup/remediation.
- **Why D tempts:** Tidy report + deletion feels complete.

### Q10 — Correct: A) I and II (`correct: 0`)
- **Why correct:** Safeguards are recommendations, not deployed controls (I);
  a dummy-data pilot should show what works, is blocked, and can be investigated
  (II). One blocked file proves only one safeguard (III false).
- **Why B tempts:** A successful block feels like proof of readiness.
- **Why C tempts:** The caveat is remembered, but the single test is overgeneralized.
- **Why D tempts:** Each statement has a plausible element; “all correct” bias.

---

## Part 2 — Harder version (workplace scenarios)

Full questions/options are in **`genai-harder-scenario-questions.json`**
(`activity_1`, 10 questions). It is **not** in the live pool until imported:
`import-questions.bat genai-harder-scenario-questions.json` would replace
Activity 1 with this harder set.

**Answer sequence (H1–H10): B D A C B D C A B C**

| # | Scenario (short) | Correct | Trap that tempts |
|---|---|---|---|
| H1 | Public chatbot for routine internal email, “no secrets” | **B** — unapproved tool for work = shadow AI regardless of content | “No secrets / delete later / routine” rationalizations |
| H2 | Approved Copilot used to paste full tender-pricing spreadsheet | **D** — approval covers only authorized data/tasks | “Approved tool = anything goes”; delete-afterwards; share-only-summary |
| H3 | Screenshot of internal org chart uploaded to public AI | **A** — screenshots can expose sensitive info without typed text | “Images/text-free/partial upload = safe” |
| H4 | AI summarizer asks for internal bid figures to “benchmark” | **C** — withhold (incl. rounded), check summary, suspect prompt injection | Helpfulness/accuracy; rounded = anonymized feeling |
| H5 | AI browser extension that can read prompts; main service approved | **B** — separate integration needs its own approval | Approved-name transfer; free/popular; “not blocked = allowed” |
| H6 | Slide claims Company has 20% shadow-AI breach chance from study headline | **D** — study scope ≠ Company probability | True statistic misapplied to the Company |
| H7 | Customer list pasted into public AI yesterday; unsure if breach occurred | **C** — report on suspicion: tool/account/time/data type, don’t resend, don’t rely on deletion | Wait for certainty; delete-and-resolve; informal warning |
| H8 | Blocked tool used from personal phone for internal document | **A** — incomplete block ≠ permission; use approved route/escalate | Loophole rationalization; “no secrets”; personal = outside policy |
| H9 | “PKCERT is only guidance, so no consequences for me” | **B** — Company policy governs discipline (“may”); PKCERT ≠ disciplinarian | External guidance confused with Company policy; automatic-dismissal overread |
| H10 | One dummy test file blocked; manager declares safeguards rollout-ready | **C** — proves one safeguard only; readiness needs approved-use + investigation checks | Single success overgeneralized; pilot = certificate |

---

## Appendix — Answer sequences for the other new sets (as supplied)

Options were kept in the supplied order (not shuffled), so correct-letter
patterns reflect the source documents. Reorder options in `mcq-questions.json`
(and keep `correct` pointing at the same answer text) if a flatter pattern is
preferred before importing.

| Module | Questions | Answer sequence (Q1–Q10) |
|---|---|---|
| `index` (unchanged) | 5 | C B C C B |
| `activity_2` Passwords & MFA | 10 | B C C B C B C B C B |
| `activity_3` Email Security | 10 | B B B B B A B C B B |
| `activity_4` QR Code Security | 10 | A B B C B B B B B B |

*Note the heavy “B” concentration in QR/Email as supplied — see note above.*
