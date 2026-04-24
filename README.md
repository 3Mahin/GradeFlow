# GradeFlow 🎓

> **Local, privacy-first AI grading for O-Level and A-Level exam scripts.**  
> Powered by a locally-hosted multimodal LLM via [LM Studio](https://lmstudio.ai/) — no data ever leaves your machine.

---

## ✨ Features

- **Multi-document upload** — drag & drop Question Papers, Student Scripts, and Marking Schemes (images or PDFs)
- **PDF support** — pages are rendered client-side via PDF.js; no server-side processing required
- **Vision-based grading** — the LLM reads handwriting, printed text, diagrams, and mathematical equations directly from the images
- **Structured feedback** — output is always structured as: Total Marks → Summary Table → Examiner Report → Overall Feedback → Detailed Marking
- **Color-coded marking** — correct answers in green, partial in amber, wrong in red
- **LaTeX math rendering** — mathematical notation is rendered beautifully with KaTeX
- **Fully local & private** — all inference runs on your own GPU via LM Studio

---

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React + Vite |
| Styling | Vanilla CSS (glassmorphism dark theme) |
| PDF Parsing | `pdfjs-dist` (client-side) |
| Markdown + Math | `react-markdown` + `remark-gfm` + `remark-math` + `rehype-katex` |
| Backend | Node.js + Express |
| AI Client | OpenAI SDK (pointed at LM Studio local server) |

---

## 🚀 Getting Started

### Prerequisites

1. **Node.js** v18 or later
2. **[LM Studio](https://lmstudio.ai/)** installed and running
3. A **vision-capable model** loaded in LM Studio (e.g. `google/gemma-4-e4b`, `Qwen2-VL`, or any LLaVA variant)

### LM Studio Setup

1. Open LM Studio and load a **multimodal/vision** model
2. Click the **Local Server** tab (the `<->` icon in the sidebar)
3. Toggle the server **ON** — it should listen on `http://localhost:1234`

### Installation

```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/gradeflow.git
cd gradeflow

# Install root dependencies (concurrently for running both servers)
npm install

# Install backend dependencies
npm install --prefix backend

# Install frontend dependencies
npm install --prefix frontend
```

### Configuration

```bash
# Copy the example env file
cp backend/.env.example backend/.env
```

The default config works out of the box. Edit `backend/.env` if you need to change the port.

### Running

```bash
# Start both frontend and backend with one command
npm run dev
```

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:3001 |

---

## 📁 Project Structure

```
gradeflow/
├── backend/
│   ├── index.js          # Express server, LM Studio API client, grading logic
│   ├── package.json
│   └── .env.example      # Environment variable template
├── frontend/
│   ├── src/
│   │   ├── App.jsx       # Main React application
│   │   └── index.css     # Glassmorphism dark theme
│   ├── index.html
│   └── package.json
├── package.json          # Root scripts (npm run dev)
└── .gitignore
```

---

## 📝 Usage

1. Start the app with `npm run dev`
2. Open **http://localhost:5173** in your browser
3. Upload the **Student Answer Script** (required)
4. Optionally upload the **Question Paper** and/or **Marking Scheme** for more accurate grading
5. Click **Start Grading**
6. The AI will produce a structured examiner-style report with marks, color-coded feedback, and rendered math

> **Tip:** Always provide a Marking Scheme for the most accurate results. The model uses it as the authoritative ground truth for correct answers.

---

## ⚙️ Supported Models

Any **vision/multimodal** model compatible with LM Studio's OpenAI-compatible API will work. Recommended:

- `google/gemma-4-e4b` *(tested)*
- `Qwen2-VL` variants
- `LLaVA` variants
- `moondream2`

---

## 🔒 Privacy

All processing is 100% local. No images, scripts, or student data are ever sent to an external server. LM Studio runs entirely on your hardware.

---

## 📄 License

MIT
