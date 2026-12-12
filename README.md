<div align="center">

# 🎧 Aurolis

### Music that moves with you

*Pick a mood, get an instant mix, and swipe your way through songs you'll love.*

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-SPA-646CFF?logo=vite&logoColor=white)
![Express](https://img.shields.io/badge/Express-API-000000?logo=express)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?logo=mongodb&logoColor=white)
![Tests](https://img.shields.io/badge/tests-235_passing-2ea44f)

### 🔗 [**Visit the live site →**](https://aurolis-flow.vercel.app)

<img src="docs/screenshots/home.webp" alt="Aurolis home screen" width="820" />

</div>

---

## 🌌 What is Aurolis?

Aurolis is a **mood-driven music player**. Tell it how you feel, such as calm, focused or ready to party, and it builds a playlist for that mood straight away.

It plays **real music**: full-length Creative Commons tracks from **Jamendo** and 30-second previews from the **iTunes** catalogue. It learns from what you like and play, and fills a **"Made for You"** shelf with picks, each with a short reason why it was chosen.

Songs respond to **gestures**: swipe right to like, swipe left to skip or remove, swipe up to add to your queue.

## ✨ Features

| | Feature | What it means for you |
|---|---|---|
| ✨ | **Vibe Match (AI)** | Show it a photo or describe the moment; AI reads the light, colours and setting and builds a matching mix, with the reason for every pick |
| 🗺️ | **Mood Map** | Tap a feeling for a mix, or draw a line from how you feel to how you want to feel and get a setlist that follows it |
| 📻 | **Song radio** | Turn any song into a queue of songs that feel the same |
| 📋 | **Queue** | See, reorder, clear and save what plays next |
| ⌨️ | **Search and shortcuts** | Ctrl+K searches songs and actions; press ? for every shortcut |
| 🌙 | **Sleep timer** | Fade out after a set time or after this song |
| 💿 | **Full-screen player** | Scrub by dragging around the artwork |
| 🔁 | **Pick up where you left off** | Your song, position and queue survive a reload |
| 🌈 | **Your Aura** | A shareable picture painted from the moods you listen to |
| 🎭 | **Mood mixes** | Choose a mood and get an instant playlist |
| ▶️ | **Full music player** | Play, pause, seek, volume, shuffle, repeat and lock-screen controls |
| 👆 | **Swipe gestures** | Right to like, left to skip, up to queue |
| ✨ | **Made for You** | Recommendations based on your likes and plays, with reasons |
| 📚 | **Your library** | Liked songs, listening history and your own playlists |
| 🗂️ | **Playlists** | Create, rename, reorder, share publicly or keep private |
| 🔍 | **Search and browse** | Find songs by title, artist, genre or mood |
| 📊 | **Listening stats** | Minutes listened, top genres and top artists |
| 🎨 | **Themes** | Neon Noir, Aurora, Solar, Forest and Mono Pro, saved to your account |
| 👤 | **Accounts** | Sign up, log in, change password, sign out on all devices |
| 🛡️ | **Admin panel** | Manage songs, artists, moods, playlists and users |
| 🚪 | **Guest mode** | Browse and listen without an account |

## 🧩 How it works

```mermaid
flowchart LR
    A[🧑 Listener] --> B[🎨 React app]
    B -- requests --> C[⚙️ Express API]
    C <--> D[(🍃 MongoDB)]
    E[🎵 Jamendo] -- daily import --> C
    F[🍎 iTunes Search] -- daily import --> C
```

1. The **app** (React) shows the player, mood picker, library and themes.
2. It asks the **API** (Express) for songs, playlists, recommendations and your account data.
3. Everything is stored in a **MongoDB** database.
4. Every day, the API imports fresh tracks from **Jamendo** and **iTunes** and sorts them into moods. If a search finds too few songs, it asks the music providers live and saves the results.

## 🛠️ Built with

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Framer Motion, TanStack Query, shadcn/ui
- **Backend:** Node.js, Express, MongoDB with Mongoose, Zod validation
- **AI:** Google Gemini (multimodal: reads photos and text into Aurolis moods, energy, genres and colours) plus a deterministic ranker
- **Music sources:** Jamendo API (full tracks) and iTunes Search API (previews)
- **Security:** bcrypt passwords, JWT logins with token revocation, Helmet, rate limiting
- **Quality:** 235 automated tests with Vitest and Supertest
- **Hosting:** Vercel, with a daily scheduled music sync

## 📁 Project structure

```
auralis-flow/
├── frontend/      # React app: pages, player, gestures, themes, API hooks
├── backend/       # Express API: routes, services, models, music import
├── api/           # Vercel serverless entry point
├── docs/          # Technical documentation and screenshots
└── vercel.json    # Build, rewrites and daily cron
```

## 🚀 Run it yourself

1. Clone the repository:

```bash
git clone https://github.com/ekansh2010/auralis-flow.git
cd auralis-flow
```

2. Install and configure:

```bash
npm install
cp .env.example .env     # add your MongoDB connection string
```

3. Start it:

```bash
npm run dev              # app on :8080, API on :5000
npm test                 # run the test suite
```

Open **http://localhost:8080**. Demo login: `demo@aurolis.app` / `listen1234`

## 📚 More details

For the full API reference, environment variables, music sources, licensing notes and deployment steps, see [`docs/TECHNICAL.md`](docs/TECHNICAL.md).

## 💡 Inspiration

Modern streaming apps, reimagined around how you feel:

* Mood first, not genre first
* Gestures that feel natural on a phone
* A UI you can make your own with themes

---

## 👤 Author

**Ekansh Singh**

* GitHub: [@ekansh2010](https://github.com/ekansh2010)
* LinkedIn: [ekansh-singh](https://www.linkedin.com/in/ekansh-singh-005887289/)

<div align="center">

*Music from Jamendo (Creative Commons) and the iTunes Search API. Previews link to Apple Music.*

</div>
