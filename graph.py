from langgraph.graph import StateGraph, END
from state import NegotiationState
from agents import company_agent_node, bank_agent_node

def route_negotiation(state: NegotiationState) -> str:
    """
    Decides the next step in the negotiation flow based on the current state status.
    """
    status = state.get("status", "ongoing")
    turns = state.get("turns", 0)
    
    # Terminate the graph if a final outcome is reached or the negotiation runs too long
    if status in ["accepted", "rejected", "walked_away"]:
        return END
    
    if turns >= 10:
        return END
        
    # Route to the other agent depending on who just spoke
    # turns % 2 == 1 means company just spoke (turns incremented in the node)
    # turns % 2 == 0 means bank just spoke
    if turns % 2 == 1:
        return "bank"
    else:
        return "company"


# Create the state graph
builder = StateGraph(NegotiationState)

# Add agent nodes
builder.add_node("company", company_agent_node)
builder.add_node("bank", bank_agent_node)

# Set the entry node (Company presents the initial pitch)
builder.set_entry_point("company")

# Add conditional edges to orchestrate turns and exit criteria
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

# Compile the graph
negotiation_graph = builder.compile()
