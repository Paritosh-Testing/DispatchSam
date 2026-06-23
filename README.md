# DispatchSam — AI Voice Receptionist

DispatchSam is a production-ready AI voice receptionist designed for local home service businesses (Plumbing, HVAC, Electrical). It ensures 24/7 coverage by capturing service needs, triaging emergencies, and booking appointments automatically with zero hold times.

## 🚀 Quick Start

### 1. Start the Backend
The backend serves the API, handles the AI state machine logic, and manages the SQLite database.
```bash
cd backend
npm install
node src/index.js
```
*   **Port:** 3001
*   **Database:** Local SQLite (`backend/data/dispatch-sam.sqlite`) auto-initializes on first run.

### 2. Start the Frontend
The dashboard provides a live view of call logs, bookings, and settings.
```bash
cd frontend
npm install
npm run dev
```
*   **Port:** 3000
*   **URL:** [http://localhost:3000](http://localhost:3000)

---

## 🏗 Architecture

-   **Frontend:** React + Vite + Tailwind CSS. Fully responsive with Dark/Light mode support.
-   **Backend:** Node.js + Express. Modular MVC structure.
-   **Real-time:** WebSockets for instant dashboard updates when a call is logged or an appointment is booked.
-   **Database:** SQLite for lightweight, file-based persistence of logs, settings, and schedules.
-   **AI Engine:** A stateful "Sam" receptionist service with entity extraction (Name, Phone, Address) and keyword-based triage.

---

## 🧠 How "Sam" Works (State Machine)

The virtual receptionist follows a deterministic state machine to ensure reliable data capture:

1.  **GREETING**: Sam delivers the configured welcome message and asks for the nature of the call.
2.  **TRIAGE**: Analyzes the caller's response for emergency keywords (e.g., "flooding", "burst", "gas").
3.  **COLLECT_CONTACT_INFO**: Prompts the user for their Full Name, Callback Number, and Service Address. Sam uses regex-based extraction to identify these fields mid-sentence.
4.  **OFFER_SLOTS (Standard)**: If it's a routine call, Sam offers the next two available 2-hour windows from the database.
5.  **ESCALATE (Emergency)**: If an emergency is detected, Sam immediately "pages" the on-call technician and provides the caller with a callback ETA.
6.  **CLOSE**: Finalizes the call, saves the full transcript to the database, and creates any necessary calendar bookings.

---

## 🧪 Testing the Simulation

You can test the full conversational flow without a phone line using the **"Test Call Sam"** widget on the dashboard:

-   **Emergency Flow:** Say *"Help, my basement is gushing water!"*
-   **Booking Flow:** Say *"I'd like to schedule a routine drain cleaning."*
-   **Interruption:** You can provide all info at once: *"I'm John Doe at 123 Main St, 555-0199, and I have a leak."* Sam will intelligently skip the questions for info already provided.

---

## 📡 API Reference

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/health` | `GET` | System health and DB status. |
| `/api/settings` | `GET/POST` | Read/Update business name and welcome prompts. |
| `/api/technicians` | `GET` | List of technicians and their on-call status. |
| `/api/appointments` | `GET` | List of all booked service windows. |
| `/api/calls` | `GET` | Retrieve historical call logs and transcripts. |
| `/api/calls/converse`| `POST` | The "Brain" endpoint for the Sam conversation. |

---

## 🛠 Production Considerations

-   **Voice Integration:** To move from web simulation to real phone lines, integrate with **Twilio Dev-Phone** or **Vapi**. Replace the `converse` logic with a TwiML/Media stream handler.
-   **Environment Variables:** Use a `.env` file to configure `PORT`, `DB_PATH`, and future API keys for LLM integration (OpenAI/Whisper).
-   **Persistence:** For multi-instance deployments, migrate the local SQLite file to a managed service like **Turso** or **PostgreSQL**.
-   **Security:** Implement JWT-based authentication for the dashboard to protect customer data.
