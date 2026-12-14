# Customer Support Chatbot

A support assistant for an AI interview platform, built during the Headstarter AI software engineering fellowship (2024).
Answers stream token by token from the OpenAI chat API; users can rate answers, and the ratings are stored in Firestore.

## Features

- Streaming chat responses through a Next.js API route (`app/api/chat/route.js`) with a fixed system prompt for the support role
- Input validation on the API route (rejects malformed JSON and non-array message lists)
- Thumbs-up/down feedback on answers and a rating dialog that writes to Firestore
- Light and dark theme, built with Material UI

## Run it

```bash
npm ci
cp .env.example .env.local   # then fill in the keys
npm run dev                  # http://localhost:3000
```

Environment variables: `OPENAI_API_KEY`, the `NEXT_PUBLIC_FIREBASE_*` web-app settings and, for the weather button, `NEXT_PUBLIC_OPENWEATHER_API_KEY` (see `.env.example`).

## Stack

Next.js (App Router), React, Material UI, OpenAI API, Firebase Firestore.
