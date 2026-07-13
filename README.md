# Agent-to-Agent (A2A) Fundraising Negotiation Engine

A stateful multi-agent system built using **LangGraph**, **FastAPI**, and **Rich**. 

This system models a turn-based negotiation arena where an AI representing a startup (Company Agent) negotiates investment terms (funding, equity dilution, board seats) with an AI representing an investment bank (Bank Agent).

## Architecture Overview

```mermaid
graph TD
    Start([Start]) --> Company[Company Agent Node]
    Company --> Router1{Router Decision}
    Router1 -- Counter-Offer --> Bank[Bank Agent Node]
    Router1 -- Accept / Walk Away / Max Turns --> End([End & Finalize Term Sheet])
    Bank --> Router2{Router Decision}
    Router2 -- Counter-Offer --> Company
    Router2 -- Accept / Walk Away / Max Turns --> End
```

1. **State Management (`state.py`)**: Stores dialogue messages, valuation, equity, board seats, agent profiles, and current status.
2. **Agent Nodes (`agents.py`)**: Defines prompts and behaviors for the Company (Visionary, Pragmatic, Aggressive) and Bank (Conservative, Growth, Venture) agent personas. Runs LLM reasoning (via Gemini) with a built-in deterministic simulation model fallback.
3. **Graph Workflow (`graph.py`)**: Orchestrates the agents using a Compiled LangGraph with conditional turn-routing.
4. **CLI Simulator (`cli.py`)**: Interactive terminal console with speech bubbles and formatted cards.
5. **REST API Server (`server.py`)**: Web server providing synchronous runs and stateful turn-by-turn API sessions.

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
You will be prompted to configure the company pitch, funding targets, and agent personalities. Press **Enter** to accept the default settings and watch the agents negotiate.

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
         "name": "Silicon Valley Bank",
         "personality": "Venture",
         "risk_appetite": "High",
         "target_equity": 10.0,
         "max_valuation": 35.0,
         "board_demand": 1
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
       "bank_profile": {"name": "Goldman Sachs", "personality": "Conservative", "risk_appetite": "Low", "target_equity": 20.0, "max_valuation": 12.0, "board_demand": 1}
     }'
```

Step 2: Advance the negotiation by one turn (replace `<session_id>` with the returned ID):
```bash
curl -X POST "http://127.0.0.1:8000/negotiate/step/<session_id>"
```
Keep calling the step endpoint to watch the agents alternate turns until `completed: true`.
