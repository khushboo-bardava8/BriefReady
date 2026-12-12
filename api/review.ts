import type { IncomingMessage, ServerResponse } from 'node:http'
import {
  mergeAndVerifyResults,
  runRuleChecks,
  type RawGeminiExtraction,
} from '../src/lib/rules.js'

// Current free-tier Gemini Flash model from official ai.google.dev docs
const GEMINI_MODEL = 'gemini-3-flash-preview'
const GEMINI_TIMEOUT_MS = 25000
const MAX_MESSAGE_LENGTH = 8000

type RequestWithBody = IncomingMessage & { body?: unknown }

function sendJson(res: ServerResponse, statusCode: number, body: unknown) {
  res.statusCode = statusCode
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(body))
}

async function readJsonBody(req: RequestWithBody): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>
  }
  if (typeof req.body === 'string') {
    return JSON.parse(req.body) as Record<string, unknown>
  }

  const chunks: Buffer[] = []
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
  }
  const raw = Buffer.concat(chunks).toString('utf8')
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {}
}

async function callGemini(message: string, apiKey: string): Promise<RawGeminiExtraction> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`
  const startedAt = Date.now()

  console.log(`[api/review] Calling Gemini model="${GEMINI_MODEL}" (timeout=${GEMINI_TIMEOUT_MS}ms)`)

  const prompt = [
    'You are BriefReady, a careful project scoping assistant.',
    'Analyze ONLY the client message below and extract requirements into three lists: confirmed, unclear, and missing.',
    'Strict rules:',
    '1. Never invent features, pages, tools, budgets, or dates not written in the message.',
    '2. Every item in "confirmed" MUST include a "quote" copied verbatim (exact character-for-character substring) from the client message.',
    '3. Every item in "unclear" MUST also include a "quote" copied verbatim from the client message (subjective words, vague deadlines like "soon" or "till next week", or under-specified features).',
    '4. Treat budget ranges like "15-20K" as a range in "confirmed".',
    '5. Put absent project essentials (like page breakdown, budget, deadline, content owner, hosting, acceptance criteria, or integrations) in "missing".',
    '',
    'Client message:',
    message,
  ].join('\n')

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.1,
        thinkingConfig: {
          thinkingLevel: 'minimal',
        },
        responseMimeType: 'application/json',
        responseSchema: {
          type: 'OBJECT',
          properties: {
            confirmed: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  title: { type: 'STRING' },
                  quote: { type: 'STRING' },
                  note: { type: 'STRING' },
                },
                required: ['title', 'quote', 'note'],
              },
            },
            unclear: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  title: { type: 'STRING' },
                  quote: { type: 'STRING' },
                  note: { type: 'STRING' },
                },
                required: ['title', 'quote', 'note'],
              },
            },
            missing: {
              type: 'ARRAY',
              items: {
                type: 'OBJECT',
                properties: {
                  title: { type: 'STRING' },
                  note: { type: 'STRING' },
                },
                required: ['title', 'note'],
              },
            },
          },
          required: ['confirmed', 'unclear', 'missing'],
        },
      },
    }),
  })

  if (!response.ok) {
    const errorBody = await response.text()
    console.error(
      `[api/review] Gemini HTTP error: model="${GEMINI_MODEL}" status=${response.status} body=${errorBody}`,
    )

    if (response.status === 401 || response.status === 403) {
      throw new Error(`API key rejected (HTTP ${response.status}). Check GEMINI_API_KEY.`)
    }
    if (response.status === 429) {
      throw new Error('Gemini free-tier rate limit reached (HTTP 429). Try again shortly.')
    }
    throw new Error(`Gemini API returned HTTP ${response.status}.`)
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> }
    }>
  }

  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text
  if (!rawText) {
    console.error(`[api/review] Gemini returned empty candidates: model="${GEMINI_MODEL}"`)
    throw new Error('Gemini returned an empty response.')
  }

  console.log(
    `[api/review] Gemini succeeded: model="${GEMINI_MODEL}" durationMs=${Date.now() - startedAt}`,
  )
  return JSON.parse(rawText) as RawGeminiExtraction
}

export default async function handler(req: RequestWithBody, res: ServerResponse) {
  try {
    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method not allowed. Use POST.' })
      return
    }

    let message = ''
    try {
      const body = await readJsonBody(req)
      message = typeof body.message === 'string' ? body.message.trim() : ''
    } catch {
      sendJson(res, 400, { error: 'Invalid JSON request body.' })
      return
    }

    if (!message) {
      sendJson(res, 400, { error: 'Please paste a client message before reviewing.' })
      return
    }

    if (message.length > MAX_MESSAGE_LENGTH) {
      sendJson(res, 400, {
        error: `Message is too long (max ${MAX_MESSAGE_LENGTH} characters).`,
      })
      return
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim()
    if (!apiKey || apiKey === 'your_gemini_api_key_here') {
      console.error(
        `[api/review] Missing GEMINI_API_KEY in process.env; model="${GEMINI_MODEL}" could not run.`,
      )
      sendJson(res, 503, {
        error: 'GEMINI_API_KEY is missing on the server.',
      })
      return
    }

    try {
      const geminiExtraction = await callGemini(message, apiKey)
      const verified = mergeAndVerifyResults(message, geminiExtraction)
      sendJson(res, 200, verified)
    } catch (error) {
      const reason =
        error instanceof Error ? `${error.name}: ${error.message}` : 'Unexpected Gemini error.'
      console.error(`[api/review] Gemini failed: model="${GEMINI_MODEL}" error="${reason}"`, error)
      sendJson(
        res,
        200,
        runRuleChecks(
          message,
          `Gemini AI could not complete (${reason}). Showing rule-based results instead.`,
        ),
      )
    }
  } catch (unexpectedError) {
    console.error('[api/review] Unhandled server error:', unexpectedError)
    sendJson(res, 500, {
      error: 'Unexpected server error while reviewing request.',
    })
  }
}
