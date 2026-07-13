from typing import TypedDict, List, Dict, Any

class NegotiationState(TypedDict):
    """
    Represents the state of the agent-to-agent negotiation.
    """
    messages: List[Dict[str, str]]    # Dialog history: [{'role': 'company'/'bank', 'content': '...'}]
    current_valuation: float          # In USD Millions (e.g. 12.5 means $12.5M)
    current_equity: float             # In percent (e.g. 15.0 means 15%)
    board_seats: int                  # Number of board seats currently proposed
    thought_log: List[str]            # Strategic thoughts logged by agents during the turns
    status: str                       # 'ongoing', 'accepted', 'rejected', 'walked_away'
    turns: int                        # Number of negotiation rounds completed
    company_profile: Dict[str, Any]   # Includes: name, sector, funding_goal, pitch, min_valuation, personality
    bank_profile: Dict[str, Any]      # Includes: name, risk_appetite, target_equity, max_valuation, board_demand, personality
