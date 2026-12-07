# MedBot — Healthcare Chatbot & Heart Risk Analyzer (MERN Stack)

Full-stack **MERN (MongoDB, Express, React, Node.js)** healthcare assistant featuring an NLP symptom guidance chatbot, heart disease risk analyzer, and customizable intents knowledge base.

## Architecture

- **`server/`** — Node.js + Express + Mongoose REST API
  - Pure-JS **NLP Intent Classifier** (`server/services/nlpEngine.js`): TF-IDF + Softmax Multinomial Classifier with contraction expansion, stemming, synonym normalization, confidence thresholding, fallback handling, and emergency crisis detection.
  - **Heart Disease Risk Analyzer** (`server/services/heartRiskService.js`): Standardized Logistic Regression trained on the 303-record clinical dataset (`server/data/heart-disease.csv`) with 80/20 holdout evaluation and dataset EDA statistics.
  - **MongoDB Models**: `User`, `Intent`, `Conversation`, `HeartAssessment`.
- **`client/`** — React 18 + Vite web application
  - **MedBot Chat**: Multi-session conversation sidebar, structured medical cards (medications, preventions, foods, disclaimers), emergency alerts, quick symptom chips, `.txt` chat export, theme switcher (5 themes), and font selector.
  - **Heart Risk Tab**: 13-feature clinical risk form, presets, risk breakdown, saved assessment history, and dataset insights.
  - **Intents Knowledge Base Tab**: Search, create, and delete intents in MongoDB and retrain the NLP model live.

## Features & Safety

- **Structured Care Guidance**: Separates over-the-counter (OTC) options, doctor-prescribed guidance, prevention steps, nutrition tips, and medical disclaimers.
- **Crisis & Emergency Detection**: Prioritizes immediate crisis-support notices (`988` / emergency services) when high-risk phrases are detected.
- **Authentication & Guest Mode**: Works immediately in Guest Mode (`x-guest-id`) or with JWT-authenticated user accounts to persist chat history, preferences, and heart assessments.

## Setup & Running Locally

### 1. Install dependencies
```bash
npm run install:all
```

### 2. Configure environment
Copy `server/.env.example` to `server/.env` and set your `MONGO_URI` (local MongoDB or MongoDB Atlas):
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/medbot
JWT_SECRET=your-secret-key
CLIENT_ORIGIN=http://localhost:5173
```
*(If you don't have local `mongod` installed, you can set `USE_MEMORY_DB=true` in `server/.env` for ephemeral testing.)*

### 3. Seed default intents (optional — server also auto-seeds on first boot)
```bash
npm run seed --prefix server
```

### 4. Run development servers
```bash
npm run dev:server
npm run dev:client
```
Open `http://localhost:5173` in your browser.

### 5. Production build & test
```bash
npm test
npm run build
npm start
```
