from typing import Dict
from pydantic import BaseModel, Field

class CompanyProfile(BaseModel):
    """
    Schema for the company seeking fundraising.
    """
    name: str = Field(..., description="Name of the startup company.")
    sector: str = Field(..., description="Industry sector (e.g. SaaS, FinTech, Biotech, DeepTech).")
    pitch: str = Field(..., description="High-level pitch deck or description of the product.")
    funding_goal: float = Field(..., description="Funding target amount in USD Millions.")
    min_valuation: float = Field(..., description="Minimum pre-money valuation floor in USD Millions.")
    personality: str = Field(..., description="Company agent negotiation style (Visionary, Pragmatic, Aggressive).")


class BankAgentCard(BaseModel):
    """
    Schema for the investment bank agent card.
    """
    name: str = Field(..., description="Name of the bank or investment firm.")
    description: str = Field(..., description="Brief description of the bank's investment focus.")
    personality: str = Field(..., description="Bank agent negotiation style (Conservative, Growth, Venture).")
    risk_appetite: str = Field(..., description="Risk tolerance level (Low, Medium, High).")
    target_equity: float = Field(..., description="Ideal target equity stake percentage.")
    board_demand: int = Field(..., description="Minimum number of board seats requested.")
    valuation_multiples: Dict[str, float] = Field(
        ..., 
        description="Sector-specific multiples of funding goal to calculate maximum pre-money valuation."
    )
