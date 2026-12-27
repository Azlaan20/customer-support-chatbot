# Chat with Support

A simulated interview help desk from a 2024 Headstarter AI fellowship project. This independent portfolio demo has no access to company records, official policies or live agents. Try “My mic is silent”, then “Still not working”. Press Enter to send, Shift+Enter for a line break or Stop to cancel. Retry replaces the failed turn. Reset clears the conversation and local ratings.

![Chat window with a question about preparation and the reply of the guide](docs/chat.webp)

*The public demo.*

## How it works

The Next.js App Router serves a React chat and a same-origin POST /api/chat route. The client keeps up to 20 turns in memory and sends up to four user questions. Each request is JSON such as `{"messages":[{"role":"user","content":"camera"}]}`. The server streams newline-delimited JSON text frames followed by a single `{"done":true}` frame. A missing terminator, invalid UTF-8 or malformed frame makes the reply incomplete. The client preserves the question for retry. The server times out after eight seconds and the client after twelve.

The manually authored guide in lib/support.mjs covers generic practice, camera, audio and connection checks. Demo privacy answers describe the code itself. No external documents or platform procedures are assumed. Replies show their topic and distinguish general guidance from demo instructions. Multiple matches prompt clarification. Unknown or sensitive requests go to the organizer. Keyword matching can miss paraphrases or misunderstand context. A fixed guide keeps the examples inspectable without retrieval infrastructure, LLM costs or untrusted model output. The optional AI coach uses the browser Prompt API for English practice on supported desktops. It streams up to 1,400 characters, using up to three coach questions and excerpts of earlier replies. Model download requires user action and may use several GB. The browser manages the model. Output can be inaccurate. Use the guide for curated answers.

## Privacy and limits

Do not submit private data. Guide questions travel to the hosting server, which does not store or log chat bodies. The host can process ordinary connection metadata. Ratings are a local interaction demo. Up to 20 random turn IDs and binary votes are written to sessionStorage in this tab. The app confirms only successful writes. No message text is stored with votes. Reload discards chat history and closing the tab normally clears ratings. There is no feedback service, geolocation, Firebase connection or third-party model request.

## Development and release

Use Node 24 and npm. No environment variables or credentials are required. Run npm ci and npm run dev. For a production check run npm audit, npm run lint, npm test, npm run build, npx playwright install chromium and npm run e2e. Playwright starts a built server on 127.0.0.1 port 3167. Use npm start to serve manually. The Node suite includes handler integration tests, simulated provider errors, answer classification and local timing. Browser tests use real demo replies and inject specific transport failures. No database emulator is required.

GitHub Actions runs checks for pull requests and main pushes. CodeQL uses security and quality queries. Dependabot checks packages and workflows weekly. Review the Vercel preview before merging to main. Use the Next.js preset on Node 24 without paid integrations. Verify send, stop, retry and local ratings. To roll back, promote a verified safe deployment or revert the change through a tested PR. If none exists, pause the demo. Avoid restoring the old unbounded AI route.

A 403 indicates an origin mismatch. Check the browser origin and reverse proxy host. For 429 wait a minute. For interrupted replies retry after reconnecting. If local ratings fail, check tab storage permissions. See SECURITY.md for scope.

## Licence

No licence has been chosen. Please ask before reusing the code.
