# BriefReady

**Turn a vague client request into a clear, quote-verified project brief.**

BriefReady takes an informal client email or chat message and separates what the client actually said from what is still vague and what nobody has decided yet. It then produces an editable draft brief, a deliverables checklist and a list of questions to send back to the client.

- **Live demo:** https://brief-ready-ruby.vercel.app/
- **Hackathon:** CodeEncoders Hackathon 2026, Round 2 (The Build)
- **Team:** IQ (solo entry)
- **Author:** Khushboo Bardava

> **Privacy note:** Do not paste confidential details. The app sends the pasted text to the Gemini API for analysis. Use made-up or non-sensitive messages.

---

## The problem

Clients write requests like "make it modern and quick, budget around 20k". Builders have to guess the rest, and misunderstandings surface after the quote has been sent. BriefReady makes the gaps visible before the quote.

## How it works

1. Paste a client request (or click **Load sample**).
2. Click **Review request**.
3. BriefReady returns three groups of findings:
   - **Confirmed** - facts the client stated, each with the exact quote from the message.
   - **Unclear** - vague or subjective wording (for example "modern", "soon", "around"), with a quote.
   - **Missing** - essentials that the message does not mention (for example deadline, content owner, hosting, acceptance criteria).
4. Edit the generated **draft brief**, **deliverables checklist** and **questions for the client**.
5. Copy the result as plain text or Markdown.

### Quote verification

A finding is shown as Confirmed or Unclear only if its quote exists exactly in the client's message. This prevents invented requirements from appearing as facts.

## Features

- Paste or load a sample client request
- Quote-verified Confirmed and Unclear findings
- Missing-details detection
- Editable draft brief (project goal, budget, target timeline, confirmed scope, open risks and decisions)
- Deliverables checklist with checkboxes, editable items and an "Add item" button
- Questions for the client: editable, removable, with an "Add question" button
- **Copy as text** and **Copy as Markdown** buttons
- Rule-based fallback: if the Gemini request fails, the app still returns results from built-in rules and tells the user
- Input checks: an empty message is rejected with a clear error
- Responsive layout for desktop and mobile
- No database and no login: nothing is stored by the app

## Tech stack

| Area | Technology |
|---|---|
| Front end | React, TypeScript, Vite |
| Styling | Tailwind CSS |
| Back end | One Vercel serverless function (`api/review.ts`) |
| AI analysis | Google Gemini API (a Flash model), structured JSON output |
| Checks | Rule-based analysis in `src/lib/rules.ts` |
| Hosting | Vercel (deployed from this GitHub repository) |

## Project structure

```
api/
  review.ts            Serverless function: calls Gemini, verifies quotes, falls back to rules
src/
  App.tsx              Main page and interface
  index.css            Styles
  types.ts             Shared TypeScript types
  data/sampleData.ts   Made-up sample client request
  lib/rules.ts         Rule-based vague-word and missing-detail checks
  lib/briefBuilder.ts  Builds the draft brief, checklist and questions
vercel.json            Function configuration (maximum duration)
index.html             App entry page
```

## Run locally

Requirements: Node.js (LTS) and npm.

```bash
npm install
```

Create a file named `.env` in the project root:

```
GEMINI_API_KEY=your_key_here
```

Get a free key from [Google AI Studio](https://aistudio.google.com/apikey). The `.env` file is listed in `.gitignore` and must never be committed.

```bash
npm run dev
```

Open the local address printed in the terminal (usually http://localhost:5173). This address works only on your own computer; to try the app without installing anything, use the live demo above.

## Deploy

The project is deployed on Vercel from this repository. Add `GEMINI_API_KEY` under **Settings > Environment Variables**, then redeploy. The API key is read only on the server and is never sent to the browser.

## Limitations

- Analysis depends on the Gemini API. The free tier has rate limits, and Google may use free-tier content to improve its products, so do not use confidential text.
- The rule-based fallback is simpler than the Gemini analysis.
- Results are not saved. Copy the brief before closing the page.

## Planned for Round 3

1. **Interactive source traceability:** click a cited quote in the results to highlight its exact location in the original client message, with the request and findings shown side by side.
2. **Project-type scope templates:** presets for Website, Web App and Design projects, so missing-detail checks are tailored to the type of work (for example, pages and hosting for a website; screens and integrations for a web app).
3. **Client-reply re-analysis:** paste the client's answer to the generated questions, and BriefReady updates the "To be confirmed" fields in the brief automatically, keeping the quote evidence.

## Disclosure of tools and templates

Required by the hackathon rules:

- **AI tools used during development:** Google Antigravity (AI coding agent) for much of the code, and Claude (Anthropic) for planning, prompts and guidance.
- **AI used by the product:** the Google Gemini API analyses the pasted request.
- **Starter template:** the project was created from the Vite React + TypeScript template. Libraries used: React, Vite, Tailwind CSS.
- All work was done during the event window (Round 2: 10-13 December 2026).

## License

Created for the CodeEncoders Hackathon 2026. All rights reserved by the author unless a license file is added.
