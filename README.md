# Agent-to-Agent (A2A) Fundraising Negotiation Engine

A stateful multi-agent system built using **LangGraph**, **FastAPI**, and **Rich**. 

This system models a turn-based negotiation arena where an AI representing a startup (Company Agent) negotiates investment terms (funding, equity dilution, board seats) with an AI representing an investment bank (Bank Agent) defined by a **Bank Agent Card**.

---

## Standard Project Structure

```
aegis-marine-ai/
├── requirements.txt
├── README.md
├── cli.py                  # Root CLI runner
├── server.py               # Root FastAPI server
├── models/
│   ├── __init__.py
│   └── agent_card.py       # Pydantic models for BankAgentCard and CompanyProfile
├── banks/
│   ├── goldman_sachs.json  # Pre-configured Bank Agent Cards
│   ├── jp_morgan.json
│   ├── silicon_valley_bank.json
│   └── deutsche_bank.json
└── engine/
    ├── __init__.py
    ├── state.py            # Shared negotiation state schema
    ├── agents.py           # Agent nodes & decision logics
    └── graph.py            # LangGraph turn-routing state graph
```

---

## What is a Bank Agent Card?

A **Bank Agent Card** represents the criteria, personality, and constraints of a given investment partner. It is stored as a Pydantic model (`models/agent_card.py`) and serialized as JSON (`banks/*.json`).

### Standard Card Schema:
* `name`: Bank's name.
* `description`: Overview of target investment style.
* `personality`: Negotiating style (`Conservative`, `Growth`, `Venture`).
* `risk_appetite`: Tolerances (`Low`, `Medium`, `High`).
* `target_equity`: Minimum desired equity stake (e.g. `15.0` for 15%).
* `board_demand`: Desired board seats count (e.g. `2`).
* `valuation_multiples`: Sector valuation multipliers of funding goal (`{"SaaS": 7.0, "DeepTech": 5.0}`). Max valuation is dynamically calculated: `funding_goal * sector_multiple`.

---

## Setup Instructions

Ensure you have Python 3.10+ and Node.js 18+ installed on your machine.

### 1. Backend Setup (FastAPI & LangGraph)

Create a Python virtual environment and install the required packages:

```bash
# Create a virtual environment
python3 -m venv venv

# Activate the virtual environment
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

*(Optional)* Configure API Keys:
If you want to use the live Gemini LLM for agent reasoning, create a `.env` file in the root directory:
```bash
GEMINI_API_KEY=your_gemini_api_key_here
```
*Note: If no API key is specified, the system automatically falls back to a deterministic strategic model to generate high-fidelity dialogues and negotiations.*

### 2. Frontend Setup (Next.js & Tailwind CSS)

Navigate to the `frontend/` directory and install the packages:

```bash
# Go to the frontend directory
cd frontend

# Install Node modules
npm install
```

---

## Running the Application Locally

To test the entire application, you will run the backend API server and the frontend Next.js development server simultaneously in two separate terminals.

### Step 1: Start the Backend API Server
In your first terminal, run:
```bash
# If using pyenv/shims, call the virtual environment binary directly:
./venv/bin/python -m uvicorn server:app --reload --port 8000
```
Your backend will start running on **[http://127.0.0.1:8000](http://127.0.0.1:8000)**. 
- Swagger documentation is available at: **[http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)**.

### Step 2: Start the Next.js Frontend Dev Server
In your second terminal, run:
```bash
cd frontend
npm run dev
```
The frontend will start running on **[http://localhost:3000](http://localhost:3000)**. 

Open your browser, navigate to the page, select a bank card, fill out your startup profile, and start simulating negotiations!

---

## Running the CLI Simulation

If you prefer to run the simulation directly in the terminal without a web browser:

```bash
# Force the venv Python binary to bypass pyenv shim overrides
./venv/bin/python cli.py
```
You will be prompted to select from the dynamically loaded **Bank Agent Cards** in the `banks/` directory, and enter company specs. On a successful deal, a signed `term_sheet.json` is generated.

---

## REST API Endpoint Usage

### 1. Execute a Full Negotiation
Run a full simulation from start to finish in one request:
```bash
curl -X POST "http://127.0.0.1:8000/negotiate/run" \
     -H "Content-Type: application/json" \
     -d '{
       "company_profile": {
         "name": "Aegis Marine AI",
         "sector": "DeepTech",
         "pitch": "AI-guided autonomous navigation software.",
         "funding_goal": 5.0,
         "min_valuation": 20.0,
         "personality": "Visionary"
       },
       "bank_profile": {
         "name": "Goldman Sachs",
         "description": "Bulge-bracket firm.",
         "personality": "Conservative",
         "risk_appetite": "Low",
         "target_equity": 20.0,
         "board_demand": 2,
         "valuation_multiples": {
           "SaaS": 5.0,
           "DeepTech": 3.5
         }
       }
     }'
```

### 2. Stateful Step-by-Step Negotiation
Step 1: Start a stateful session (returns a `session_id` and the first pitch):
```bash
curl -X POST "http://127.0.0.1:8000/negotiate/start" \
     -H "Content-Type: application/json" \
     -d '{
       "company_profile": {"name": "Alpha Corp", "sector": "SaaS", "pitch": "HR Automation", "funding_goal": 2.0, "min_valuation": 10.0, "personality": "Pragmatic"},
       "bank_profile": {
         "name": "Silicon Valley Bank",
         "description": "Venture lender.",
         "personality": "Venture",
         "risk_appetite": "High",
         "target_equity": 10.0,
         "board_demand": 1,
         "valuation_multiples": {"SaaS": 9.5}
       }
     }'
```

Step 2: Advance the negotiation by one turn (replace `<session_id>` with the returned ID):
```bash
curl -X POST "http://127.0.0.1:8000/negotiate/step/<session_id>"
```
Keep calling the step endpoint to watch the agents alternate turns until `completed: true`.
