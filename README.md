# OUS AI

OUS AI is a multilingual AI assistant built with React, Vite, Netlify Functions, and the Gemini Interactions API.

## Current capabilities

- Multilingual text conversation with conversation continuation during the current browser session.
- Optional Google Search grounding for current information and online research.
- URL Context for inspecting public links supplied in a message.
- Image understanding for PNG, JPEG, WebP, and BMP uploads.
- Document understanding for PDF and supported Microsoft Office / OpenDocument files.
- Text-file reading for TXT, Markdown, CSV, JSON, HTML, and XML.
- Fast, Thinking, and Deep reasoning levels.
- Source links from Gemini's returned URL-citation annotations.
- Responsive interface with dark and light themes.

## Upload and access limits

- One attachment at a time.
- Maximum upload size in the interface: 3 MB per file.
- Supported uploads depend on Gemini's accepted MIME types and the API key's model access.
- Web link reading is limited to public pages that Google URL Context can retrieve. Pages requiring sign-in, paywalls, blocked pages, videos, and other unsupported content may not be readable.
- Web search and Gemini model usage are subject to the Google AI Studio project's quotas, rate limits, and billing terms.
- Gemini requests run as background Interactions. Netlify starts the task and then the browser polls for its result, so the model's research/thinking time does not occupy one synchronous Netlify request. The browser currently polls for up to 15 minutes. Starting a task and each status check still require a working Netlify deployment and Gemini API access.

## Deploy on Netlify

1. Import this GitHub repository into Netlify.
2. Build command: `npm run build`
3. Publish directory: `dist`
4. Functions directory: `netlify/functions`
5. In Netlify environment variables, add `GEMINI_API_KEY` with your Google AI Studio API key. Keep the secret server-side; never add it to a frontend variable such as `VITE_GEMINI_API_KEY`.
6. Optional: set `GEMINI_MODEL` to override the default model `gemini-3.8-flash`.
7. Trigger a production deploy after saving the environment variables.

## Run locally

```bash
npm install
npm run dev
```

For local serverless-function testing, use the Netlify CLI and set the environment variables in your local environment. Do not commit a real API key or a `.env` file.

## Privacy and conversation state

Prompts and uploaded files are sent to Google's Gemini API for processing. The application must not be used to upload passwords, payment details, or confidential documents. The current browser session keeps the latest Gemini interaction ID in React state; starting a new chat clears that local reference. Because stateful Interactions are enabled for background execution and chat continuity, Google stores interaction inputs, steps, and outputs server-side for up to 7 days. This repository does not provide user accounts, its own chat-history database, or a separate application database.

## Verification status

A GitHub commit only saves source code. The new features must be deployed to Netlify and tested with a valid `GEMINI_API_KEY` before they can be considered production-verified.
