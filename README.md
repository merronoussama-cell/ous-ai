# OUS AI

OUS AI is a multilingual chat assistant with a React/Vite frontend and a Vercel serverless API. The current integration uses NVIDIA's hosted Nemotron API.

## Current integration

- Model: `nvidia/nemotron-3-ultra-550b-a55b`
- API endpoint: `https://integrate.api.nvidia.com/v1/chat/completions`
- The NVIDIA API key is read only on the server from `NVIDIA_API_KEY`.
- Conversation history is sent with each request from the current browser session.
- Reasoning levels: Fast, Thinking, and Deep.
- Text-file analysis: TXT, Markdown, CSV, JSON, HTML, and XML.
- The current model integration accepts text input only. Image and binary document understanding are not enabled.
- Live web search and URL fetching are not connected in this deployment. The assistant must not claim to have opened links or verified live information.

## Deploy on Vercel

1. Import this repository into Vercel.
2. Use the default Vite build settings: build command `npm run build`, output directory `dist`.
3. Add `NVIDIA_API_KEY` in Project Settings → Environment Variables. Keep it server-side; never use a `VITE_` prefix for this secret.
4. Enable the variable for the deployment environments you use (Preview and Production).
5. Redeploy after changing environment variables.

## Run locally

```bash
npm install
npm run dev
```

The frontend expects the serverless endpoint at `/api/chat`. For production-like local API testing, use Vercel's local development tooling and set `NVIDIA_API_KEY` in your local environment. Never commit API keys or `.env` files.

## Privacy and limitations

Prompts and supported text attachments are sent to NVIDIA's hosted model API. Do not submit passwords, payment details, or confidential information. This repository does not currently provide user accounts or persistent server-side chat history.

## Verification status

A GitHub commit or successful Vercel build does not prove the external model API is working. Test a real message on the deployed Preview and confirm a successful response before promoting it to Production.
