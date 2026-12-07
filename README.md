# Campus Care AI — Intelligent AI-Powered Lost and Found Management System

Campus Care AI is a full-stack, three-tier intelligent lost-and-found platform built for colleges and universities.

## Architecture

1. **Frontend (`frontend/`)**: React.js + Vite + Tailwind CSS + React Router DOM + Axios + Lucide React (`http://localhost:5173`)
2. **Backend (`backend/`)**: Node.js + Express.js + Mongoose + JWT + bcrypt + Multer + Express Validator + Helmet + Express Rate Limit + Cloudinary + Nodemailer (`http://localhost:5000`)
3. **AI Microservice (`ai-service/`)**: Independent Python FastAPI service using OpenCV, PyTorch, Ultralytics YOLO, CLIP (`openai/clip-vit-base-patch32`), Sentence-Transformers (`all-MiniLM-L6-v2`), Scikit-learn, NumPy, and Pillow (`http://127.0.0.1:8000`)

---

## Key Workflows Implemented

### Found Item Workflow
1. User logs in and opens **Report Found Item**.
2. Uploads a photograph + item metadata (category, color, brand, distinctive features, location).
3. Express backend validates file type/magic bytes via Multer and calls the Python AI service (`/api/ai/validate-image`):
   - **OpenCV + Pillow**: Checks resolution, sharpness (Laplacian variance), brightness, contrast, and edge density.
   - **YOLO**: Detects physical objects and flags irrelevant fixtures/scenes.
   - **CLIP**: Evaluates image-to-description consistency and filters screenshots/memes/blank frames.
4. Accepted photos upload to **Cloudinary** (or local `/uploads` fallback when Cloudinary env keys are omitted).
5. Item metadata and embeddings are stored in **MongoDB** and immediately matched against active lost-item reports.

### Lost Item & Recovery Workflow
1. Owner submits a **Lost Item** report (with optional example image and hidden private verification notes).
2. AI matching engine (`/api/ai/match`) ranks existing found items using Scikit-learn cosine similarity over CLIP visual vectors, Sentence-Transformer semantic embeddings, and structured metadata.
3. High-scoring candidates are queued for **Administrator** review (`/admin/matches`).
4. Admin approves a match -> Owner receives an in-app notification & **Nodemailer** email.
5. Owner submits an ownership claim with proof -> Admin verifies against private proof notes and issues a 6-character **Handover Code**.
6. Campus **Staff / Security** or **Admin** enters the handover code at pickup to mark the item **Recovered**.

---

## Setup & Running Locally

### 1. AI Microservice (Python 3.12)
```powershell
cd "ai-service"
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### 2. Backend (Node.js)
```powershell
cd "backend"
copy .env.example .env
# Optional: Add MONGO_URI (MongoDB Atlas), CLOUDINARY_*, and SMTP_* credentials in .env
npm install
npm run dev
```
> When `MONGO_URI` is left blank in development (`ALLOW_MEMORY_DB_FALLBACK=true`), the backend automatically runs `mongodb-memory-server` and seeds demo accounts/items.

### 3. Frontend (React + Vite)
```powershell
cd "frontend"
npm install
npm run dev
```

---

## Demo Accounts (Password: `Campus@2026`)
- **Student**: `student@campuscare.edu`
- **Faculty**: `faculty@campuscare.edu`
- **Staff / Security**: `security@campuscare.edu`
- **Administrator**: `admin@campuscare.edu`

---

## Deployment

### Option 1: Docker Compose (Recommended)

1. Copy environment examples and fill in production values:

```powershell
copy backend\.env.example backend\.env
copy ai-service\.env.example ai-service\.env
```

2. Edit `backend/.env` and `ai-service/.env`:
   - Set `MONGO_URI` to your MongoDB Atlas connection string (required in production).
   - Set `JWT_SECRET` to a long random string.
   - Set `FRONTEND_URL` to your deployed frontend origin.
   - Set `ALLOW_MEMORY_DB_FALLBACK=false` and `SEED_DEMO_DATA=false`.

3. Build and start all services:

```powershell
docker-compose up --build -d
```

Services will be available at:
- Frontend: `http://localhost:5173` (nginx port 80 mapped to 5173)
- Backend API: `http://localhost:5000`
- AI Microservice: `http://localhost:8000`

4. Stop services:

```powershell
docker-compose down
```

### Option 2: Manual Deployment

#### 1. AI Microservice (Python 3.12)
```powershell
cd "ai-service"
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
# Edit .env: set AI_LIGHTWEIGHT_MODE=false for full models, or true for lightweight
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

#### 2. Backend (Node.js)
```powershell
cd "backend"
copy .env.example .env
# Edit .env: set MONGO_URI, JWT_SECRET, NODE_ENV=production, ALLOW_MEMORY_DB_FALLBACK=false
npm install
npm start
```

#### 3. Frontend (React + Vite)
```powershell
cd "frontend"
copy .env.example .env  # create if needed; set VITE_API_URL to your backend origin
npm install
npm run build
# Serve the `dist/` folder with any static file host (nginx, Vercel, Netlify, etc.)
```

### Production Checklist

- [ ] `MONGO_URI` set to MongoDB Atlas (memory DB fallback disabled in production)
- [ ] `JWT_SECRET` changed to a long random value
- [ ] `NODE_ENV=production` (disables memory DB fallback and demo seeding)
- [ ] `SEED_DEMO_DATA=false`
- [ ] `FRONTEND_URL` set to your frontend origin (CORS)
- [ ] `ALLOWED_ORIGINS` set in AI service to your backend origin(s)
- [ ] Cloudinary credentials set (or images fall back to local `/uploads`)
- [ ] SMTP credentials set for email notifications (or emails are logged only)
- [ ] `.env` files are NOT committed to version control (see `.gitignore`)

