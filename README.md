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
│   └── silicon_valley_bank.json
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
* `description`: Overview of target investment thesis.
* `personality`: Negotiating style (`Conservative`, `Growth`, `Venture`).
* `risk_appetite`: Tolerances (`Low`, `Medium`, `High`).
* `target_equity`: Minimum desired equity stake (e.g. `15.0` for 15%).
* `board_demand`: Desired board seats count (e.g. `2`).
* `valuation_multiples`: Sector valuation multipliers of funding goal (`{"SaaS": 7.0, "DeepTech": 5.0}`). Max valuation is dynamically calculated: `funding_goal * sector_multiple`.

---

## Getting Started

### 1. Setup Environment and Dependencies
Create a Python virtual environment and install the required libraries:
```bash
# Create a virtual environment
python3 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

### 2. Configure API Keys (Optional)
If you want to use the live Gemini LLM for agent reasoning, create a `.env` file in the root directory:
```bash
GEMINI_API_KEY=your_gemini_api_key_here
```
*Note: If no API key is specified, the system automatically falls back to a deterministic strategic model to generate high-fidelity dialogues and negotiations.*

---

## Running the CLI Simulation

Run the simulator directly in your terminal:
```bash
python cli.py
```
You will be prompted to select from the dynamically loaded **Bank Agent Cards** in the `banks/` directory, and enter company specs.

On a successful deal, a signed `term_sheet.json` is generated in the workspace root.

---

## Running the API Server

Start the FastAPI server:
```bash
uvicorn server:app --reload
```
Once running, the interactive Swagger documentation will be available at:
👉 **[http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)**

### API Endpoint Usage

#### 1. Execute a Full Negotiation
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

#### 2. Stateful Step-by-Step Negotiation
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

Step 2: Advance the negotiation by one turn:
```bash
curl -X POST "http://127.0.0.1:8000/negotiate/step/<session_id>"
```
Keep calling the step endpoint to watch the agents alternate turns until `completed: true`.
