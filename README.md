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

## Security controls

- Same-origin POST requests only; requests without a matching browser Origin are rejected.
- Persistent rate limiting is enforced through Upstash Redis. The API fails closed (503) if Redis is missing or unavailable, rather than sending unmetered requests to NVIDIA.
- Limits: 8 requests per IP per minute, 80 per IP per UTC day, and 500 requests globally per UTC day.
- Client IPs are SHA-256 hashed before being used in Redis keys.
- Request bodies are limited to 400 KB; text, history, and attachment sizes are bounded.
- NVIDIA error details and internal exception messages are not returned to visitors.
- These controls reduce abuse but do not replace user authentication. IP-based limits can be bypassed by distributed clients, and the global daily cap is a backstop rather than a guaranteed spending limit.

### Required environment variables

Add these server-side variables in Vercel → Project Settings → Environment Variables:

- `NVIDIA_API_KEY`: NVIDIA API key.
- `UPSTASH_REDIS_REST_URL`: HTTPS REST URL from your Upstash Redis database.
- `UPSTASH_REDIS_REST_TOKEN`: REST token from the same Upstash database.

Enable all three for Preview and Production as appropriate, then redeploy. Do not use a `VITE_` prefix and never commit real values. The example names and placeholders are in `.env.example`.

To create a free Redis database, visit https://console.upstash.com/, create a Redis database, and copy its REST URL and REST token into Vercel. Keep both values private.

## Deploy on Vercel

1. Import this repository into Vercel.
2. Use the default Vite build settings: build command `npm run build`, output directory `dist`.
3. Add the required environment variables above.
4. Enable the variables for the deployment environments you use (Preview and Production).
5. Redeploy after changing environment variables.

## Run locally

```bash
npm install
npm run dev
```

The frontend expects the serverless endpoint at `/api/chat`. For production-like local API testing, use Vercel's local development tooling and set all required environment variables in your local environment. Never commit API keys, Redis tokens, or `.env` files.

## Privacy and limitations

Prompts and supported text attachments are sent to NVIDIA's hosted model API. Do not submit passwords, payment details, or confidential information. This repository does not currently provide user accounts or persistent server-side chat history.

## Verification status

A GitHub commit or successful Vercel build does not prove the external model API is working. Test a real message on the deployed Preview and confirm a successful response before promoting it to Production.
