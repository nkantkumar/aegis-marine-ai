from langgraph.graph import StateGraph, END
from engine.state import NegotiationState
from engine.agents import company_agent_node, bank_agent_node

def route_negotiation(state: NegotiationState) -> str:
    """
    Decides the next step in the negotiation flow based on the current state status.
    """
    status = state.get("status", "ongoing")
    turns = state.get("turns", 0)
    
    if status in ["accepted", "rejected", "walked_away"]:
        return END
    
    if turns >= 10:
        return END
        
    if turns % 2 == 1:
        return "bank"
    else:
        return "company"


# Create the state graph
builder = StateGraph(NegotiationState)

# Add agent nodes
builder.add_node("company", company_agent_node)
builder.add_node("bank", bank_agent_node)

# Set entry point
builder.set_entry_point("company")

# Add conditional edges
builder.add_conditional_edges(
    "company",
    route_negotiation,
    {
        "bank": "bank",
        END: END
    }
)

builder.add_conditional_edges(
    "bank",
    route_negotiation,
    {
        "company": "company",
        END: END
    }
)

# Compile graph
negotiation_graph = builder.compile()
