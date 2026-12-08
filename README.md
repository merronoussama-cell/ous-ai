# OUS AI

A multilingual, responsive React + Vite starter for an AI assistant platform.

## Current stage

This is **Phase 1: interface foundation**. It includes:
- Responsive chat-style interface
- Arabic, English, Spanish, and French UI labels (language selector includes more languages)
- Light/dark theme
- New-chat interaction and demo-only local conversation
- Mobile sidebar

The assistant replies are demo placeholders. No AI API is connected yet.

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Deploy on Netlify

1. Push this project to a GitHub repository.
2. In Netlify, choose **Add new project → Import an existing project**.
3. Select the `ous-ai` repository.
4. Build command: `npm run build`
5. Publish directory: `dist`
6. Deploy.

## Security

Do not put API keys in frontend files or variables beginning with `VITE_`.
The next phase will add a server-side proxy/worker so credentials remain private.
