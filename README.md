# CareerLens 🎯

> AI-powered job application tracker — paste a job description, get an instant match score against your resume, and track every application in one place.

<br/>

<p align="center">
  <img src="screenshots/login.png" width="19%" />
  <img src="screenshots/jobs_list.png" width="19%" />
  <img src="screenshots/match_detail.png" width="19%" />
  <img src="screenshots/resume.png" width="19%" />
  <img src="screenshots/chat.png" width="19%" />
</p>

<br/>

## What it does

Upload your resume once. Then for every job you find, paste the description and CareerLens tells you:

- **Match score** — how well your resume fits the role
- **Matched skills** — skills present in both your resume and the JD
- **Skill gaps** — what the job needs that you don't have yet
- **Interview talking points** — grounded in your actual projects
- **Likely interview questions** — based on the specific role
- **Chat with your resume** — ask anything, get answers from your actual resume via RAG

All of this is powered by a real RAG pipeline — not generic AI advice.

<br/>

## Stack

| Layer | Technology |
|---|---|
| Mobile | Flutter (MVVM + setState) |
| Auth & Database | Firebase Auth + Firestore |
| Backend | Node.js + Express |
| AI Pipeline | LangChain text splitting + Groq |
| Vector Store | Qdrant Cloud |
| Embeddings | HuggingFace Transformers (free, local) |
| Chat History | Redis (optional) |

<br/>

## How the RAG pipeline works

```
Resume Upload
    │
    ▼
PDF → in-memory text extraction (PDF.js)
    │
    ▼
RecursiveCharacterTextSplitter (800 chunk, 100 overlap)
    │
    ▼
HuggingFace all-MiniLM-L6-v2 embeddings (free, runs locally)
    │
    ▼
Qdrant Cloud → versioned vectors in resume_{userId}
    │
    ▼
Firestore publishes the active index after the vector write completes

──────────────────────────────────────────────────────

Job Match Request
    │
    ▼
JD embedded → similarity search (top 6 resume chunks)
+ fixed skills query → merged & deduplicated
    │
    ▼
Groq LLM → validated JSON
    │
    ▼
{ matchScore, matchedSkills, skillGaps, talkingPoints, suggestedQuestions }
    │
    ▼
Saved to Firestore → rendered in Flutter
```

<br/>

## Project Structure

```
careerlens/
├── frontend/                          # Flutter app
│   └── lib/
│       ├── core/
│       │   ├── constants/             # API endpoints
│       │   ├── network/               # Dio client + Firebase token interceptor
│       │   ├── theme/                 # Dark theme, amber accent
│       │   └── utils/                 # Shared widgets
│       ├── features/
│       │   ├── auth/                  # Login, Signup
│       │   ├── resume/                # Upload + embed resume
│       │   ├── jobs/                  # Job list, add job
│       │   ├── match/                 # AI match analysis + job detail
│       │   └── chat/                  # Chat with resume (RAG)
│       ├── app_router.dart
│       └── main.dart
│
└── backend/
    └── src/
        ├── middleware/                # Firebase token verification
        ├── services/
        │   ├── embeddings.js          # Shared HuggingFace instance (init once)
        │   ├── qdrant.js              # Qdrant client — upsert + search
        │   ├── embedResume.js         # PDF → chunks → vectors → Qdrant
        │   ├── matchJob.js            # JD → RAG → structured JSON
        │   ├── chatResume.js          # Q&A over resume + Redis history
        │   └── redis.js               # Conversation history
        ├── routes/                    # /resume/embed, /match, /chat
        └── index.js
```

<br/>

## Screens

| Screen | Description |
|---|---|
| Login / Signup | Firebase email auth |
| Jobs List | All tracked jobs with match scores and status badges |
| Add Job | Paste any job description to save and analyze |
| Job Detail | Full match analysis — score, skills, gaps, talking points |
| My Resume | Upload PDF — embedded into Qdrant via AI pipeline |
| Chat with Resume | RAG-powered Q&A over your resume with conversation history |

<br/>

## Local Setup

### Backend

Use Node.js 26.15.0 LTS (`nvm use` from `backend/`). ONNX Runtime includes CPU binaries, so the install command skips optional GPU downloads.

```bash
cd backend
ONNXRUNTIME_NODE_INSTALL=skip npm ci
cp .env.example .env
# Set the Groq and Qdrant credentials. Redis is optional.
# For local development, point FIREBASE_SERVICE_ACCOUNT_PATH at a service account JSON file.
npm start
npm test
```

For a hosted backend with Application Default Credentials, leave `FIREBASE_SERVICE_ACCOUNT_PATH` unset. The first embedding request downloads the MiniLM model if it is missing from the Hugging Face cache.

### Flutter

Use Flutter 3.50.3 stable with Dart 3.14.3. Android uses the Flutter 3.50 toolchain and supports JDK 25 LTS. The Firebase Apple SDK requires iOS 15 and macOS 11 or later and uses Swift Package Manager.

Enable Firebase Email/Password sign-in and create a Firestore database. Configure your Flutter targets with FlutterFire and use the same Firebase project as the backend.

```bash
cd frontend
flutterfire configure
flutter pub get
flutter run -d chrome --dart-define=API_BASE_URL=http://localhost:3000
```

For the Android emulator use `--dart-define=API_BASE_URL=http://10.0.2.2:3000`. For production or a physical device, set `API_BASE_URL` to your reachable HTTPS backend. The checked-in Firestore rules scope each user's account, job, and resume records. Review them alongside your existing project's rules before deploying them. The backend publishes resume metadata and keeps the active index pointer server-side.

The current upload path sends the PDF directly to the API and accepts text-based PDFs up to 5 MiB and 20 pages. If you ran an earlier version, review any PDFs already stored in your Supabase bucket separately.

### Environment Variables

Use a Groq **Free plan** API key. Chat and match default to Qwen 3.8 27B (preview). If the primary model is unavailable or rate-limited, chat can use GPT-OSS 20B and match can use GPT-OSS 120B. Both fallbacks are listed on the [Free plan limits page](https://console.groq.com/docs/rate-limits). Long inputs are shortened to fit the request budget. The local MiniLM embedding model stays the same so existing resume vectors remain searchable.

```env
GROQ_API_KEY=
GROQ_CHAT_MODEL=qwen/qwen3.8-27b
GROQ_MATCH_MODEL=qwen/qwen3.8-27b
QDRANT_ENDPOINT=
QDRANT_API_KEY=
REDIS_URL=
FIREBASE_SERVICE_ACCOUNT_PATH=./serviceAccountKey.json
PORT=3000
# CORS_ORIGINS=https://your-web-app.example
```

<br/>

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/resume/embed` | Upload + embed resume PDF into Qdrant |
| POST | `/api/match` | Match job description against resume via RAG |
| POST | `/api/chat` | Chat with resume using RAG + Redis history |

The AI endpoints require a Firebase Bearer token in the `Authorization` header. GET `/health` checks that the HTTP service is running.

<br/>

## Built by

**Ghusharib Najam** 
[github.com/ghusharibdev](https://github.com/ghusharibdev) · [linkedin.com/in/ghusharib-najam-3a91531a4](https://linkedin.com/in/ghusharib-najam-3a91531a4)
