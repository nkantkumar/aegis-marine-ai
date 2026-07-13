import os
import json
import math
from typing import Dict, Any, Tuple
from pydantic import BaseModel, Field
from state import NegotiationState
from langchain_core.prompts import ChatPromptTemplate
from langchain_google_genai import ChatGoogleGenerativeAI

# Pydantic schema for structured agent decisions
class AgentDecision(BaseModel):
    thought: str = Field(description="Your private, internal strategic thoughts and metrics analysis. Not seen by the other agent.")
    message: str = Field(description="The verbal dialogue you speak to the other agent in the room.")
    action: str = Field(description="Your negotiation action. MUST be one of: 'counter', 'accept', 'walk_away'.")
    valuation: float = Field(description="The valuation (in USD Millions) you are proposing in this turn.")
    equity: float = Field(description="The equity stake (in percent) you are proposing in this turn.")
    board_seats: int = Field(description="The number of board seats you are proposing in this turn.")


def run_gemini_agent(
    role: str,
    system_prompt: str,
    dialog_history: str,
    current_terms: Dict[str, Any]
) -> Tuple[bool, AgentDecision]:
    """
    Attempts to call the Gemini API using langchain-google-genai.
    Returns (success, AgentDecision).
    """
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        return False, None
    
    try:
        # Initialize Gemini client
        llm = ChatGoogleGenerativeAI(
            model="gemini-2.5-flash",
            google_api_key=api_key,
            temperature=0.7
        )
        
        # Bind the Pydantic schema for structured output
        structured_llm = llm.with_structured_output(AgentDecision)
        
        prompt = ChatPromptTemplate.from_messages([
            ("system", system_prompt),
            ("user", "Here is the negotiation history:\n{history}\n\nCurrent terms proposed: {terms}\n\nFormulate your next turn. Output your thoughts, verbal message, action ('counter', 'accept', 'walk_away'), and updated valuation, equity, and board seats.")
        ])
        
        chain = prompt | structured_llm
        
        decision = chain.invoke({
            "history": dialog_history,
            "terms": json.dumps(current_terms, indent=2)
        })
        
        if decision and hasattr(decision, 'action'):
            return True, decision
        return False, None
    except Exception as e:
        # Fallback to simulation if there is any API or library error
        return False, None


def simulate_company_agent(state: NegotiationState) -> AgentDecision:
    """
    Programmatic simulation fallback for the Company Agent.
    """
    prof = state["company_profile"]
    persona = prof["personality"].lower() # visionary, aggressive, pragmatic
    goal = prof["funding_goal"]           # e.g., 5.0 ($5M)
    min_val = prof["min_valuation"]       # e.g., 20.0 ($20M)
    
    val = state["current_valuation"]
    eq = state["current_equity"]
    seats = state["board_seats"]
    turns = state["turns"]
    
    # If turn 0, construct initial pitch
    if turns == 0:
        # Visionary asks for high valuation, Aggressive pushes limits, Pragmatic starts standard
        initial_val = goal / 0.10  # 10% dilution default base
        if persona == "visionary":
            initial_val = goal / 0.08  # 8% dilution ($62.5M for $5M)
            thought = f"We are building the future of {prof['sector']}. Let's pitch a premium valuation of ${initial_val:.1f}M (8% equity) based on our innovative platform."
            msg = f"Hello, I represent {prof['name']}. We are raising ${goal:.1f}M at a ${initial_val:.1f}M pre-money valuation (8.0% equity). Our technology in {prof['sector']} is positioned to capture a major market share. Here is our deck."
        elif persona == "aggressive":
            initial_val = goal / 0.07  # 7% dilution ($71.4M for $5M)
            thought = f"Let's anchor high at ${initial_val:.1f}M (7% equity) to give us maximum leverage in negotiations. The bank will try to pull us down."
            msg = f"Greeting. {prof['name']} is raising ${goal:.1f}M for 7.0% equity, valuing the company at ${initial_val:.1f}M. We have strong traction and multiple term sheets in discussion, so we are moving fast."
        else: # pragmatic
            initial_val = goal / 0.12  # 12% dilution ($41.7M for $5M)
            thought = f"Let's start with a reasonable pitch of ${initial_val:.1f}M valuation (12% equity) to build a collaborative relationship early."
            msg = f"Thank you for meeting. {prof['name']} is seeking ${goal:.1f}M in capital for 12.0% equity (${initial_val:.1f}M valuation). We have a robust model in {prof['sector']} and want a partner who can add long-term strategic value."
            
        return AgentDecision(
            thought=thought,
            message=msg,
            action="counter",
            valuation=round(initial_val, 2),
            equity=round(goal / initial_val * 100, 2),
            board_seats=0
        )
    
    # Negotiation rounds
    current_implied_val = goal / (eq / 100.0) if eq > 0 else val
    
    # Assess bank's offer
    if current_implied_val >= min_val * 1.2:
        # Valuation is excellent!
        thought = f"The bank's offer values us at ${current_implied_val:.1f}M, which is well above our minimum of ${min_val}M. Board seats requested: {seats}. Let's accept this deal."
        msg = f"We are pleased with these terms. A ${current_implied_val:.1f}M valuation ({eq}% equity) matches our alignment. We accept the offer and look forward to signing the term sheet."
        return AgentDecision(thought=thought, message=msg, action="accept", valuation=val, equity=eq, board_seats=seats)
    
    elif current_implied_val >= min_val:
        # Valuation is acceptable, but we can negotiate depending on personality
        if persona == "pragmatic" or turns >= 3:
            thought = f"The offer of ${current_implied_val:.1f}M is above our floor of ${min_val}M. Turns are at {turns}. Let's accept to secure the funding."
            msg = "These terms are fair and align with our goals. We accept the offer."
            return AgentDecision(thought=thought, message=msg, action="accept", valuation=val, equity=eq, board_seats=seats)
        else:
            # Try to push a bit higher
            target_val = (current_implied_val + min_val * 1.5) / 2.0
            new_eq = round((goal / target_val) * 100, 2)
            thought = f"The valuation is okay (${current_implied_val:.1f}M), but we can do better. Let's ask for a middle ground valuation of ${target_val:.1f}M (diluting to {new_eq}%)."
            msg = f"We appreciate the offer of ${current_implied_val:.1f}M, but given our growth, we believe a valuation of ${target_val:.1f}M ({new_eq}% equity) is a more accurate representation of our current trajectory."
            return AgentDecision(thought=thought, message=msg, action="counter", valuation=round(target_val, 2), equity=new_eq, board_seats=seats)
            
    else:
        # Bank's offer is below our absolute floor
        if turns >= 4:
            # We've negotiated, but they aren't matching our minimum. Walk away.
            thought = f"The bank's latest offer values us at ${current_implied_val:.1f}M, which is below our minimum threshold of ${min_val}M. We must walk away."
            msg = f"Unfortunately, we cannot accept a valuation below our minimum requirements. Thank you for your time, but we will seek alternative financing options."
            return AgentDecision(thought=thought, message=msg, action="walk_away", valuation=val, equity=eq, board_seats=seats)
        
        # Counter-offer back to the bank, moving closer to our floor
        target_val = max(min_val * 1.05, (val + min_val) / 2.0)
        new_eq = round((goal / target_val) * 100, 2)
        
        # If board seat was demanded, let's offer 1 board seat to sweeten the deal if we are pragmatic
        new_seats = seats
        seats_msg = ""
        if seats > 0 and persona == "pragmatic":
            new_seats = 1
            seats_msg = " and are willing to allocate 1 board seat"
            
        thought = f"Their valuation (${current_implied_val:.1f}M) is too low. Let's counter-offer at ${target_val:.1f}M valuation ({new_eq}% equity){seats_msg} to see if they'll meet our floor."
        msg = f"A ${current_implied_val:.1f}M valuation is too dilutive for us at this stage. We can offer a pre-money valuation of ${target_val:.1f}M, resulting in {new_eq}% equity{seats_msg}. This is our best path forward."
        return AgentDecision(thought=thought, message=msg, action="counter", valuation=round(target_val, 2), equity=new_eq, board_seats=new_seats)


def simulate_bank_agent(state: NegotiationState) -> AgentDecision:
    """
    Programmatic simulation fallback for the Bank Agent.
    """
    b_prof = state["bank_profile"]
    c_prof = state["company_profile"]
    
    persona = b_prof["personality"].lower()    # conservative, growth, venture
    target_eq = b_prof["target_equity"]        # e.g., 15.0 (15%)
    max_val = b_prof["max_valuation"]          # e.g., 30.0 ($30M)
    board_demand = b_prof["board_demand"]      # e.g., 1
    
    val = state["current_valuation"]
    eq = state["current_equity"]
    seats = state["board_seats"]
    turns = state["turns"]
    goal = c_prof["funding_goal"]
    
    # Calculate implied valuation from company's proposal
    implied_val = goal / (eq / 100.0) if eq > 0 else val
    
    # Calculate sector risk multiplier
    sector_risk = 1.0
    if c_prof["sector"].lower() in ["biotech", "deeptech"]:
        sector_risk = 1.25 # higher risk
    elif c_prof["sector"].lower() in ["saas", "fintech"]:
        sector_risk = 0.9  # lower/stable risk
        
    # Adjusted max valuation based on sector risk
    adjusted_max_val = max_val / sector_risk
    
    # Decision logic
    if implied_val <= adjusted_max_val:
        # Valuation is within our limits!
        # Check if we got target equity and board seats
        if eq >= target_eq and seats >= board_demand:
            thought = f"The company's offer values them at ${implied_val:.1f}M, which is under our max of ${adjusted_max_val:.1f}M. We secure {eq}% equity (target {target_eq}%) and {seats} board seats. This is a great deal."
            msg = f"These terms are acceptable to us. We agree to invest ${goal:.1f}M at a ${implied_val:.1f}M pre-money valuation for {eq}% equity and {seats} board seat(s)."
            return AgentDecision(thought=thought, message=msg, action="accept", valuation=val, equity=eq, board_seats=seats)
        else:
            # Valuation is fine, but we want to adjust equity or board seats
            new_eq = max(eq, target_eq)
            new_seats = max(seats, board_demand)
            new_val = goal / (new_eq / 100.0)
            
            thought = f"Valuation (${implied_val:.1f}M) is acceptable, but we need to hit our target equity of {new_eq}% and require {new_seats} board seat(s). Proposing modified terms."
            msg = f"We see high potential in {c_prof['name']}. However, to align with our fund mandate, we require {new_eq}% equity stake (${new_val:.1f}M valuation) along with {new_seats} board seat(s) to assist with strategic oversight."
            return AgentDecision(thought=thought, message=msg, action="counter", valuation=round(new_val, 2), equity=round(new_eq, 2), board_seats=new_seats)
            
    else:
        # Valuation is too high
        ratio = implied_val / adjusted_max_val
        if ratio > 2.0 and turns >= 3:
            # Way too high, and we've already turns. Walk away.
            thought = f"The company is anchoring at ${implied_val:.1f}M, which is over double our maximum valuation of ${adjusted_max_val:.1f}M. Negotiations are at a deadlock. Walking away."
            msg = f"We have a strict valuation limit based on our underwriting model. An implied valuation of ${implied_val:.1f}M is too far from our risk threshold. We will pass on this opportunity."
            return AgentDecision(thought=thought, message=msg, action="walk_away", valuation=val, equity=eq, board_seats=seats)
        
        # Propose a counter-offer
        # If conservative, offer a low valuation. If venture, meet closer to middle.
        if persona == "conservative":
            counter_val = (adjusted_max_val + implied_val) / 3.0 # push down hard
        elif persona == "venture":
            counter_val = (adjusted_max_val * 0.8 + implied_val * 0.2) # be more generous
        else: # growth
            counter_val = (adjusted_max_val + implied_val) / 2.5
            
        counter_val = min(counter_val, adjusted_max_val)
        counter_eq = round((goal / counter_val) * 100, 2)
        new_seats = max(seats, board_demand)
        
        thought = f"Company wants ${implied_val:.1f}M valuation. That is above our limit of ${adjusted_max_val:.1f}M. Let's counter-offer at ${counter_val:.1f}M pre-money (giving us {counter_eq}% equity) and request {new_seats} board seat(s)."
        msg = f"We cannot justify a ${implied_val:.1f}M valuation under our current investment criteria. We can offer to invest ${goal:.1f}M at a pre-money valuation of ${counter_val:.1f}M, which translates to a {counter_eq}% equity stake, and request {new_seats} board seat(s)."
        return AgentDecision(thought=thought, message=msg, action="counter", valuation=round(counter_val, 2), equity=counter_eq, board_seats=new_seats)


def build_system_prompts(role: str, profile: Dict[str, Any], other_profile: Dict[str, Any]) -> str:
    """
    Constructs the system prompt for the LLM based on agent profiles and roles.
    """
    if role == "company":
        return f"""You are the AI Negotiation Agent representing the company '{profile['name']}' in a fundraising discussion.
Your company profile:
- Sector: {profile['sector']}
- Pitch/Product: {profile['pitch']}
- Funding Target: ${profile['funding_goal']}M
- Floor pre-money valuation: ${profile['min_valuation']}M (NEVER go below this valuation)
- Agent Personality: {profile['personality']}

Your counterparty is {other_profile['name']}. Their profile:
- Risk Appetite: {other_profile['risk_appetite']}
- Target Equity: {other_profile['target_equity']}%
- Board Seats Demand: {other_profile['board_demand']} seats

Your goal is to raise the target funding at the highest possible valuation (lowest dilution) while ensuring the deal closes.
Adhere closely to your Agent Personality:
- Visionary: Emphasize massive market upside, technological disruption, premium multiples, and reject low valuations.
- Pragmatic: Seek compromise, offer moderate counters, willing to give up board seats to secure the deal.
- Aggressive: Play hardball, highlight other competing terms sheet, defensive about equity dilution, quick to walk away if insulted.

Analyze the negotiation history and current terms. Output your thought process and message."""

    else: # bank
        return f"""You are the AI Investment Agent representing the bank '{profile['name']}' in a fundraising discussion.
Your profile:
- Risk Appetite: {profile['risk_appetite']}
- Target Equity Stake: {profile['target_equity']}%
- Board Seat Demands: {profile['board_demand']} seat(s)
- Max pre-money valuation limit: ${profile['max_valuation']}M
- Agent Personality: {profile['personality']}

Your counterparty is the company '{other_profile['name']}'. Their profile:
- Sector: {other_profile['sector']}
- Pitch/Product: {other_profile['pitch']}
- Funding Target: ${other_profile['funding_goal']}M
- Minimum Valuation Floor: ${other_profile['min_valuation']}M

Your goal is to negotiate a deal that fits your risk-reward criteria (minimize valuation, maximize equity stake, secure board representation).
Adhere closely to your Agent Personality:
- Conservative: High bar for risk, pushes valuation down hard, strictly demands board representation, will walk away if company is unrealistic.
- Growth-oriented: Willing to pay fair value for traction, focuses on business milestones, seeks standard board seat.
- Venture/Agile: Dynamic, accepts high multiples for premium tech, fast-moving, more flexible on valuation, accepts minor compromises.

Analyze the negotiation history and current terms. Output your thought process and message."""


# LangGraph Node Functions
def company_agent_node(state: NegotiationState) -> NegotiationState:
    """
    LangGraph node for the Company Agent's turn.
    """
    state = dict(state) # make mutable copy
    history_str = ""
    for msg in state["messages"]:
        history_str += f"[{msg['role'].upper()}]: {msg['content']}\n"
        
    current_terms = {
        "funding_goal": state["company_profile"]["funding_goal"],
        "valuation": state["current_valuation"],
        "equity": state["current_equity"],
        "board_seats": state["board_seats"],
        "turns": state["turns"]
    }
    
    # Try calling Gemini LLM first, fallback to simulation
    system_prompt = build_system_prompts("company", state["company_profile"], state["bank_profile"])
    success, decision = run_gemini_agent("company", system_prompt, history_str, current_terms)
    
    if not success:
        decision = simulate_company_agent(state)
        
    # Update State
    state["thought_log"].append(f"[Company Agent Thought]: {decision.thought}")
    state["messages"].append({"role": "company", "content": decision.message})
    state["current_valuation"] = decision.valuation
    state["current_equity"] = decision.equity
    state["board_seats"] = decision.board_seats
    action_map = {
        "counter": "ongoing",
        "accept": "accepted",
        "reject": "rejected",
        "walk_away": "walked_away"
    }
    state["status"] = action_map.get(decision.action, decision.action)
    state["turns"] += 1
    
    return state


def bank_agent_node(state: NegotiationState) -> NegotiationState:
    """
    LangGraph node for the Bank Agent's turn.
    """
    state = dict(state) # make mutable copy
    history_str = ""
    for msg in state["messages"]:
        history_str += f"[{msg['role'].upper()}]: {msg['content']}\n"
        
    current_terms = {
        "funding_goal": state["company_profile"]["funding_goal"],
        "valuation": state["current_valuation"],
        "equity": state["current_equity"],
        "board_seats": state["board_seats"],
        "turns": state["turns"]
    }
    
    # Try calling Gemini LLM first, fallback to simulation
    system_prompt = build_system_prompts("bank", state["bank_profile"], state["company_profile"])
    success, decision = run_gemini_agent("bank", system_prompt, history_str, current_terms)
    
    if not success:
        decision = simulate_bank_agent(state)
        
    # Update State
    state["thought_log"].append(f"[Bank Agent Thought]: {decision.thought}")
    state["messages"].append({"role": "bank", "content": decision.message})
    state["current_valuation"] = decision.valuation
    state["current_equity"] = decision.equity
    state["board_seats"] = decision.board_seats
    action_map = {
        "counter": "ongoing",
        "accept": "accepted",
        "reject": "rejected",
        "walk_away": "walked_away"
    }
    state["status"] = action_map.get(decision.action, decision.action)
    state["turns"] += 1
    
    return state
