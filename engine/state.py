from typing import TypedDict, List, Dict, Any

class NegotiationState(TypedDict):
    """
    Represents the state of the agent-to-agent negotiation.
    """
    messages: List[Dict[str, str]]    # Dialog history: [{'role': 'company'/'bank', 'content': '...'}]
    current_valuation: float          # In USD Millions
    current_equity: float             # In percent
    board_seats: int                  # Number of board seats proposed
    thought_log: List[str]            # Strategic thoughts logged by agents
    status: str                       # 'ongoing', 'accepted', 'rejected', 'walked_away'
    turns: int                        # Number of negotiation rounds completed
    company_profile: Dict[str, Any]   # Dict conforming to CompanyProfile model
    bank_profile: Dict[str, Any]      # Dict conforming to BankAgentCard model
