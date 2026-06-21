# DispatchSam — AI Voice Receptionist for Home Services

DispatchSam is an automated, human-like AI voice receptionist ("Sam") tailored specifically for local home service businesses (Plumbing, HVAC, Electrical, etc.) to capture service needs, triage emergencies, and book appointments 24/7 with zero hold times.

This repository serves as the core mono-repository containing the Node/Express backend database logic and the Vite/React/Tailwind CSS interactive web dashboard.

---

## 📂 Project Directory Structure

```
dispatch-sam/
├── README.md               # This initial setup & overview guide
├── backend/                # Node.js + Express backend
│   ├── package.json        # Backend dependencies & script entrypoints
│   ├── data/               # SQLite database output folder
│   └── src/
│       ├── index.js        # Express and WebSocket initialization
│       ├── controllers/    # API business controllers
│       ├── db/
│       │   ├── connection.js # SQLite connection with Promisified helpers
│       │   └── init.js     # Database tables migration & seed script
│       └── routes/         # Express API routes
└── frontend/               # React + Vite + Tailwind CSS frontend
    ├── package.json        # Frontend dev tools & dependencies
    ├── vite.config.js      # Vite configuration supporting Tailwind v4
    └── src/
        ├── index.css       # Tailwind CSS v4 main import
        ├── App.jsx         # Live interactive owner dashboard and test call simulator
        └── main.jsx        # React root mounter
```

---

## 🗄️ SQLite Database Schema

The local SQLite database (`backend/data/dispatch-sam.sqlite`) is designed around 4 primary tables to track and organize the AI receptionist workflow:

### 1. `settings`
Tracks customizable configurations for the AI reception behavior.
* `key` TEXT (PRIMARY KEY)
* `value` TEXT (NOT NULL)
* *Default seeds*: `business_name`, `welcome_greeting`, `fallback_greeting`.

### 2. `technicians`
Holds details of technicians, including their specialty and on-call status. Sam automatically escalates emergency situations to on-call technicians.
* `id` INTEGER (PRIMARY KEY AUTOINCREMENT)
* `name` TEXT (NOT NULL)
* `phone` TEXT (NOT NULL)
* `specialty` TEXT
* `is_on_call` INTEGER (0 or 1)

### 3. `appointments`
Contains routined customer bookings generated automatically by Sam's scheduling decisions.
* `id` INTEGER (PRIMARY KEY AUTOINCREMENT)
* `customer_name` TEXT (NOT NULL)
* `phone_number` TEXT (NOT NULL)
* `address` TEXT
* `slot` TEXT (NOT NULL) — E.g., `"2026-06-22 10:00 - 12:00"`
* `details` TEXT
* `created_at` DATETIME (DEFAULT CURRENT_TIMESTAMP)

### 4. `call_logs`
Stores historical calls, transcript excerpts, summaries, categorization, and the final dispatch/booking status.
* `id` INTEGER (PRIMARY KEY AUTOINCREMENT)
* `timestamp` DATETIME (DEFAULT CURRENT_TIMESTAMP)
* `caller_name` TEXT
* `callback_number` TEXT
* `service_address` TEXT
* `category` TEXT — `"Emergency"`, `"Standard"`, or `"Unknown"`
* `transcript` TEXT — Full conversation log
* `summary` TEXT — Extracted problem description
* `status` TEXT — `"Completed"`, `"Escalated"`, `"Failed"`, or `"In-Progress"`
* `booked_slot` TEXT (nullable) — The corresponding calendar booking slot, if scheduled.

---

## 🚀 Getting Started

Follow these steps to initialize the database and run the backend and frontend dev instances.

### 1. Database Initialization

From the `backend` directory, install packages and execute the seed migration:

```bash
cd backend
npm install
npm run db:init
```

This will automatically create and seed `/backend/data/dispatch-sam.sqlite` with realistic test settings, on-call technicians, demo bookings, and historical call logs.

### 2. Run the Express Backend

Start the Node backend server (runs on port `3001`):

```bash
npm start
```

Or run in the background:
```bash
nohup npm start > /tmp/backend.log 2>&1 &
```

### 3. Run the React Frontend Dashboard

From the `frontend` directory, install packages and start the Vite dev server (runs on port `3000` to bind publicly on port 3000):

```bash
cd ../frontend
npm install
npm run dev
```

The Vite dev server is pre-configured to host on `0.0.0.0:3000`, making it accessible publicly outside the VM workspace environment.

---

## 🎙️ Interactive Voice & Conversational Simulation

The dashboard features a **"Test Call Sam"** widget in the side-panel. This provides an interactive conversational portal that:
1. Implements Sam's triage logic: determining if the problem is standard or an emergency (e.g., flooding or major leaks).
2. Collects customer information (Name, Callback Number, and Address).
3. Offers routine slot selections or routes emergencies to the on-call technician (`Alice Smith` or `Charlie Davis`).
4. Persists the conversation into the SQLite database as a new `call_log` record and schedules `appointments` dynamically.

Click **"Test Call Sam"** on the dashboard side-nav to initiate and walk through the flow!
