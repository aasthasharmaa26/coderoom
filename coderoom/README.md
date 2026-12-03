

https://github.com/user-attachments/assets/1580f473-094f-4caf-a846-aa8cb5f7a383

# CodeRoom

Real-time collaborative code editor. Create a room, share the link, and code together with live cursors.

**Stack:** MongoDB, Express, React (Vite), Node.js, Socket.IO, Redis, JWT, TailwindCSS, Monaco Editor

## Features
- JWT authentication (register / login), socket connections are authenticated too
- Room-based sessions, anyone logged in with the room link can join
- Live document sync between all users in a room
- Live cursors, selections and a "who is here" presence list
- Redis holds live room state (document and presence); falls back to memory if `REDIS_URL` is empty
- MongoDB stores rooms and code snapshots (auto-saved 5s after typing stops, last 20 kept, restorable)

## Run locally
Needs Node 18+, MongoDB running locally (or Atlas URI), Redis optional.

```bash
# terminal 1
cd server
cp .env.example .env      # set JWT_SECRET
npm install
npm run dev

# terminal 2
cd client
cp .env.example .env
npm install
npm run dev               # http://localhost:5173
```
Open the app in two different browsers (or one normal + one incognito window), register two users, create a room in one, open the invite link in the other.

## How sync works (be ready to explain this in interviews)
1. Client joins a room through `room:join`; the server returns the current document from Redis (or Mongo if Redis is empty).
2. On every edit the client sends the full text with `doc:change` (debounced 120 ms). The server stores it in Redis with a bumped version and broadcasts `doc:update` to everyone else in the room.
3. Remote updates are applied with `editor.executeEdits` and your own selection is restored, with a flag so the update is not echoed back.
4. Cursors are sent with `cursor:move` as volatile events (dropping one is fine) and drawn as Monaco decorations.

**Known limitation:** this is last-write-wins. If two people type in the same ~100 ms window, one edit can overwrite the other. For true conflict-free merging, replace steps 2-3 with a CRDT such as Yjs (`yjs`, `y-monaco`, a Socket.IO provider). That is a good "future improvements" talking point.

## Ideas to extend
- Run code in a sandbox (Piston API) and show output in the room
- Room permissions (owner-only invite list) and read-only mode
- Deploy: client on Vercel/Netlify, server on Render/Railway, MongoDB Atlas, Upstash Redis

- coderoom-grvcj5e58-aasthasharmaa26s-projects.vercel.app
