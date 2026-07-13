import os
import uuid
from typing import Dict, Any, List, Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from dotenv import load_dotenv

load_dotenv()

from state import NegotiationState
from graph import negotiation_graph

app = FastAPI(
    title="A2A Fundraising Negotiation API",
    description="REST API to run and step through AI Agent-to-Agent negotiations using LangGraph.",
    version="1.0.0"
)

# Enable CORS for standard integrations
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory session store for step-by-step negotiations
sessions: Dict[str, Dict[str, Any]] = {}

# Pydantic models for request/response validation
class CompanyProfileSchema(BaseModel):
    name: str = Field(default="Aegis Marine AI")
    sector: str = Field(default="DeepTech", description="SaaS, FinTech, Biotech, or DeepTech")
    pitch: str = Field(default="AI-guided autonomous navigation software for cargo fleets.")
    funding_goal: float = Field(default=5.0, description="Funding goal in millions USD")
    min_valuation: float = Field(default=20.0, description="Minimum valuation floor in millions USD")
    personality: str = Field(default="Visionary", description="Visionary, Pragmatic, or Aggressive")

class BankProfileSchema(BaseModel):
    name: str = Field(default="Silicon Valley Bank")
    personality: str = Field(default="Venture", description="Conservative, Growth, or Venture")
    risk_appetite: str = Field(default="High", description="Low, Medium, or High")
    target_equity: float = Field(default=10.0, description="Target equity percentage")
    max_valuation: float = Field(default=35.0, description="Max pre-money valuation limit in millions USD")
    board_demand: int = Field(default=1, description="Target board seats count")

class StartNegotiationRequest(BaseModel):
    company_profile: CompanyProfileSchema
    bank_profile: BankProfileSchema

class StepResponse(BaseModel):
    session_id: str
    turns: int
    current_valuation: float
    current_equity: float
    board_seats: int
    status: str
    last_thought: str
    last_message: Dict[str, str]
    messages: List[Dict[str, str]]
    completed: bool


@app.get("/")
def read_root():
    return {
        "status": "online",
        "description": "Welcome to the A2A Negotiation Engine. Use the endpoints to negotiate.",
        "docs_url": "/docs"
    }


@app.post("/negotiate/run", response_model=Dict[str, Any])
def run_full_negotiation(req: StartNegotiationRequest):
    """
    Executes the entire LangGraph simulation synchronously and returns the complete log.
    """
    initial_state: NegotiationState = {
        "messages": [],
        "current_valuation": 0.0,
        "current_equity": 0.0,
        "board_seats": 0,
        "thought_log": [],
        "status": "ongoing",
        "turns": 0,
        "company_profile": req.company_profile.model_dump(),
        "bank_profile": req.bank_profile.model_dump()
    }
    
    try:
        # Run graph until completion
        final_state = negotiation_graph.invoke(initial_state)
        
        return {
            "status": final_state["status"],
            "turns": final_state["turns"],
            "current_valuation": final_state["current_valuation"],
            "current_equity": final_state["current_equity"],
            "board_seats": final_state["board_seats"],
            "messages": final_state["messages"],
            "thought_log": final_state["thought_log"]
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Negotiation run failed: {str(e)}")


@app.post("/negotiate/start", response_model=StepResponse)
def start_stepwise_negotiation(req: StartNegotiationRequest):
    """
    Initializes a stateful turn-by-turn negotiation session.
    Automatically runs the first step (Company's initial pitch).
    """
    session_id = str(uuid.uuid4())
    
    state: NegotiationState = {
        "messages": [],
        "current_valuation": 0.0,
        "current_equity": 0.0,
        "board_seats": 0,
        "thought_log": [],
        "status": "ongoing",
        "turns": 0,
        "company_profile": req.company_profile.model_dump(),
        "bank_profile": req.bank_profile.model_dump()
    }
    
    try:
        # Execute first step (Company agent)
        from agents import company_agent_node
        state = company_agent_node(state)
        sessions[session_id] = state
        
        last_thought = state["thought_log"][-1] if state["thought_log"] else ""
        last_msg = state["messages"][-1] if state["messages"] else {"role": "", "content": ""}
        
        return StepResponse(
            session_id=session_id,
            turns=state["turns"],
            current_valuation=state["current_valuation"],
            current_equity=state["current_equity"],
            board_seats=state["board_seats"],
            status=state["status"],
            last_thought=last_thought,
            last_message=last_msg,
            messages=state["messages"],
            completed=state["status"] in ["accepted", "rejected", "walked_away"]
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to start negotiation: {str(e)}")


@app.post("/negotiate/step/{session_id}", response_model=StepResponse)
def step_negotiation(session_id: str):
    """
    Advances a stateful negotiation session by exactly one turn.
    """
    if session_id not in sessions:
        raise HTTPException(status_code=404, detail="Negotiation session not found")
        
    state = sessions[session_id]
    
    if state["status"] in ["accepted", "rejected", "walked_away"] or state["turns"] >= 10:
        last_thought = state["thought_log"][-1] if state["thought_log"] else ""
        last_msg = state["messages"][-1] if state["messages"] else {"role": "", "content": ""}
        return StepResponse(
            session_id=session_id,
            turns=state["turns"],
            current_valuation=state["current_valuation"],
            current_equity=state["current_equity"],
            board_seats=state["board_seats"],
            status=state["status"],
            last_thought=last_thought,
            last_message=last_msg,
            messages=state["messages"],
            completed=True
        )
        
    try:
        # Determine who should go next:
        # If turns is odd (e.g. 1), company just pitched, so bank should go.
        # If turns is even (e.g. 2), bank just responded, company should go.
        # We can run the graph with a limit of 1 node step to execute just one node.
        # In LangGraph, running for exactly 1 step or updating the active node:
        # We can call the compiled graph's invoke on the current state. Since the graph is compiled with conditional routing,
        # it will select the correct next node, run it, and check the conditional routing.
        # To run exactly ONE turn, we run state = node(state) directly using the turns logic!
        # This is extremely clean and reliable for step-by-step execution.
        from agents import company_agent_node, bank_agent_node
        
        if state["turns"] % 2 == 1:
            # Bank's turn
            state = bank_agent_node(state)
        else:
            # Company's turn
            state = company_agent_node(state)
            
        # Check router condition manually for status updates
        from graph import route_negotiation, END
        next_node = route_negotiation(state)
        if next_node == END:
            # The router decided to end the graph (e.g. accepted/rejected/max turns reached)
            # The status will be set to accepted/rejected/walked_away
            pass
            
        sessions[session_id] = state
        
        last_thought = state["thought_log"][-1] if state["thought_log"] else ""
        last_msg = state["messages"][-1] if state["messages"] else {"role": "", "content": ""}
        
        return StepResponse(
            session_id=session_id,
            turns=state["turns"],
            current_valuation=state["current_valuation"],
            current_equity=state["current_equity"],
            board_seats=state["board_seats"],
            status=state["status"],
            last_thought=last_thought,
            last_message=last_msg,
            messages=state["messages"],
            completed=state["status"] in ["accepted", "rejected", "walked_away"] or state["turns"] >= 10
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to execute turn: {str(e)}")
