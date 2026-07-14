import os
import uuid
import glob
import json
from typing import Dict, Any, List, Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from dotenv import load_dotenv

load_dotenv()

from engine.state import NegotiationState
from engine.graph import negotiation_graph
from models.agent_card import CompanyProfile, BankAgentCard

app = FastAPI(
    title="A2A Fundraising Negotiation API",
    description="REST API to run and step through AI Agent-to-Agent negotiations using LangGraph and Bank Agent Cards.",
    version="1.1.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory session store for step-by-step negotiations
sessions: Dict[str, Dict[str, Any]] = {}

class StartNegotiationRequest(BaseModel):
    company_profile: CompanyProfile
    bank_profile: BankAgentCard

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


@app.get("/negotiate/banks", response_model=List[BankAgentCard])
def get_banks():
    """
    Returns all registered Bank Agent Cards from the banks/ configuration folder.
    """
    bank_cards = []
    bank_files = glob.glob("banks/*.json")
    for file_path in bank_files:
        try:
            with open(file_path, "r") as f:
                bank_cards.append(json.load(f))
        except Exception:
            pass
    bank_cards.sort(key=lambda x: x.get("name", ""))
    return bank_cards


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
        from engine.agents import company_agent_node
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
        from engine.agents import company_agent_node, bank_agent_node
        
        if state["turns"] % 2 == 1:
            state = bank_agent_node(state)
        else:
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
            completed=state["status"] in ["accepted", "rejected", "walked_away"] or state["turns"] >= 10
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to execute turn: {str(e)}")
