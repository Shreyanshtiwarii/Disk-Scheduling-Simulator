# Disk Scheduling Simulator

An interactive web application that simulates and visualizes classic Disk Scheduling Algorithms used in Operating Systems. Built as a fully functional OS Mini Project with a Flask REST API backend and a pure HTML/CSS/JS frontend.

---

## Features

- **6 Scheduling Algorithms**: FCFS, SSTF, SCAN, C-SCAN, LOOK, C-LOOK
- **Step-by-Step Simulation**: Navigate forward/back through every disk head movement
- **Auto Play with Speed Control**: Watch the simulation unfold at adjustable speed
- **Canvas Visualization**: Animated disk track view with seek path drawing
- **Statistics Panel**: Total movement, average seek length, execution time, full sequence
- **Comparison Mode**: Run all algorithms on the same input, ranked by performance
- **Chart.js Charts**: Bar charts, line graph, pie chart — dynamically updated
- **Simulation History**: SQLite-backed history with per-record and bulk delete
- **Input Validation**: Full server-side and client-side validation with clear errors
- **Dark Mode UI**: Glassmorphism dashboard, monospace data aesthetic
- **Random Generator**: Instantly create random request queues for testing

---

## Algorithms

| # | Algorithm | Strategy | Complexity |
|---|-----------|----------|------------|
| 1 | **FCFS** | Service requests in arrival order | O(n) |
| 2 | **SSTF** | Service nearest request first | O(n²) |
| 3 | **SCAN** | Sweep to disk end, then reverse | O(n log n) |
| 4 | **C-SCAN** | Sweep to end, jump to start, repeat | O(n log n) |
| 5 | **LOOK** | Like SCAN but reverses at last request | O(n log n) |
| 6 | **C-LOOK** | Like C-SCAN but jumps to first request | O(n log n) |

---

## Folder Structure

The frontend now lives **inside** the backend, in Flask's default `templates/`
and `static/` folders, so the whole app runs from a single Flask process on
a single port (5000).

```
Disk-Scheduling-Simulator/
└── backend/
    ├── app.py                  # Flask entry point (serves pages + API)
    ├── requirements.txt
    ├── simulation_history.db   # SQLite database (auto-created)
    ├── templates/
    │   ├── index.html          # Landing page
    │   └── simulation.html     # Simulator UI
    ├── static/
    │   ├── css/
    │   │   ├── style.css       # Landing page styles
    │   │   └── simulation.css  # Simulator styles
    │   └── js/
    │       ├── main.js         # Landing page JS
    │       ├── simulation.js   # Core simulation logic
    │       └── charts.js       # Chart.js wrappers
    ├── algorithms/
    │   ├── fcfs.py
    │   ├── sstf.py
    │   ├── scan.py
    │   ├── cscan.py
    │   ├── look.py
    │   └── clook.py
    ├── routes/
    │   └── simulation.py       # All Flask API routes
    ├── models/
    │   ├── database.py         # SQLite connection & init
    │   └── history.py          # CRUD for history
    └── utils/
        └── helpers.py          # Input validation
```

---

## Technologies Used

| Layer | Technology |
|-------|-----------|
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Visualization | Canvas API, Chart.js 4 |
| Backend | Python 3.10+, Flask 3 |
| Database | SQLite (via Python stdlib `sqlite3`) |
| Fonts | Inter, JetBrains Mono (Google Fonts) |

---

## Installation Guide

### Prerequisites

- Python 3.10 or higher
- pip
- A modern web browser (Chrome, Firefox, Edge)
- No Node.js required

### 1. Clone / Download the Project

```bash
git clone <repository-url>
cd Disk-Scheduling-Simulator
```

### 2. Install Backend Dependencies

```bash
cd backend
pip install -r requirements.txt
```

### 3. Start the Flask Backend

```bash
python app.py
```

You should see:
```
=======================================================
  Disk Scheduling Simulator — Backend API
  Running at http://127.0.0.1:5000
=======================================================
```

### 4. Open the App

Everything — frontend and API — is served by the same Flask app on port 5000.
Just open your browser to:

```
http://127.0.0.1:5000/
```

No separate frontend server, no second port, no CORS setup needed.

---

## Running Instructions

1. Start the Flask backend on port 5000 (see above).
2. Open `http://127.0.0.1:5000/` in your browser — this loads the landing page.
3. Click **Launch Simulator** (this takes you to `http://127.0.0.1:5000/simulation`).
4. Enter a request queue (space-separated), head position, and disk size.
5. Select an algorithm and direction.
6. Click **Run Simulation**.
7. Use **Next**, **Back**, **Play**, and **Pause** to step through the animation.
8. Click **Compare All** to benchmark all six algorithms on the same input.
9. Switch to the **History** tab to view past simulations.

---

## API Documentation

Base URL: `http://127.0.0.1:5000`

### POST `/simulate/fcfs`
### POST `/simulate/sstf`
### POST `/simulate/scan`
### POST `/simulate/cscan`
### POST `/simulate/look`
### POST `/simulate/clook`

**Request body:**
```json
{
  "requests":  [98, 183, 37, 122, 14, 124, 65, 67],
  "head":      53,
  "disk_size": 200,
  "direction": "right"
}
```

**Response:**
```json
{
  "algorithm":       "FCFS",
  "initial_head":    53,
  "disk_size":       200,
  "direction":       "right",
  "seek_sequence":   [53, 98, 183, 37, ...],
  "steps": [
    {
      "step": 1,
      "from": 53,
      "to": 98,
      "distance": 45,
      "total_movement": 45,
      "pending": [183, 37, ...],
      "completed": [98],
      "current_request": 98,
      "next_request": 183
    }
  ],
  "total_movement":   640,
  "avg_seek_length":  80.0,
  "execution_time_ms": 0.05,
  "total_requests":   8,
  "history_id":       1
}
```

---

### POST `/compare`

Runs all six algorithms on the same input and returns a ranked comparison.

**Request body:** same as individual simulate endpoints.

**Response:**
```json
{
  "comparison": [
    { "algorithm": "FCFS",   "total_movement": 640, "avg_seek_length": 80.0, ... },
    { "algorithm": "SSTF",   "total_movement": 236, "avg_seek_length": 29.5, ... },
    ...
  ],
  "best_algorithm": "C-LOOK",
  "input": { ... }
}
```

---

### GET `/history`

Returns all saved simulation records, newest first.

### DELETE `/history/<id>`

Deletes a single simulation record by ID.

### DELETE `/history`

Clears all simulation history.

### GET `/health`

Returns `{"status": "ok"}` — useful for checking if the backend is running.

---

## Deploying to Render

Render runs this exactly like a normal server (not a serverless function), so
almost nothing about the project needs to change.

1. Push this project to a GitHub repo.
2. On [render.com](https://render.com), click **New → Web Service** and connect the repo.
3. Configure the service:
   - **Root Directory**: `backend`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `gunicorn app:app`
   - **Health Check Path**: `/health`
4. Click **Create Web Service**. Render builds it and gives you a live
   `https://your-app-name.onrender.com` URL.

That's it — the same Flask app serves both the frontend and the API on that
one URL, just like it does locally on port 5000.

### Things to know about the free tier

- **Cold starts**: free web services spin down after 15 minutes of
  inactivity and take ~30–60 seconds to wake back up on the next request.
- **Simulation history resets**: the SQLite file (`simulation_history.db`)
  lives on the service's local disk, which is **not persistent** on the free
  tier — it's wiped on every redeploy and every restart (including the
  spin-down/wake-up cycle above). History still works fine while the service
  stays running; it just won't survive long-term. A paid plan with an
  attached persistent disk, or an external database like Render Postgres,
  would fix this — not needed for a class project.
- Every subsequent `git push` to your connected branch auto-deploys.

---

## Future Scope

- N-Step SCAN and FSCAN bonus algorithms
- Export simulation as PNG or PDF report
- Side-by-side dual simulation view
- User-defined animation themes
- Import/export request queues as JSON
- Mobile-optimized touch controls
- Real-time multi-user comparison via WebSockets

---

## Screenshots

> _Run the project and capture screenshots of the simulation, comparison table, and charts to add here._

---

## License

MIT License — free for educational and academic use.
