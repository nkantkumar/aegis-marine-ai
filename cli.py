import os
import sys
import time
import json
import glob
from dotenv import load_dotenv
from rich.console import Console
from rich.panel import Panel
from rich.table import Table
from rich.prompt import Prompt, Confirm
from rich import print as rprint

load_dotenv()

from engine.graph import negotiation_graph

console = Console()

def print_welcome_banner():
    console.print("\n" + "="*80, style="bold blue")
    console.print("   🤖 A2A FUNDRAISING AGENT NEGOTIATION SIMULATOR (powered by LangGraph) 🤖", style="bold cyan")
    console.print("="*80 + "\n", style="bold blue")
    console.print("This platform simulates turn-based agent-to-agent negotiations between a", style="italic")
    console.print("fundraising company's AI representative and a bank's investment committee agent.", style="italic")
    console.print("-" * 80 + "\n")


def load_bank_cards() -> list:
    """
    Dynamically loads all Bank Agent Cards from the banks/ directory.
    """
    bank_cards = []
    bank_files = glob.glob("banks/*.json")
    for file_path in bank_files:
        try:
            with open(file_path, "r") as f:
                card_data = json.load(f)
                # Keep filename baseline reference
                card_data["filename"] = os.path.basename(file_path)
                bank_cards.append(card_data)
        except Exception as e:
            console.print(f"[bold red]Error loading bank card from {file_path}: {str(e)}[/bold red]")
    # Sort by name for consistent menu ordering
    bank_cards.sort(key=lambda x: x.get("name", ""))
    return bank_cards


def configure_simulation() -> dict:
    """
    Guides the user to configure the negotiation profiles.
    """
    console.print("[bold yellow]>>> CONFIGURING COMPANY AGENT PROFILE[/bold yellow]")
    c_name = Prompt.ask("Company Name", default="Aegis Marine AI")
    c_sector = Prompt.ask("Company Sector", choices=["SaaS", "FinTech", "Biotech", "DeepTech"], default="DeepTech")
    c_pitch = Prompt.ask(
        "Company Pitch/Product", 
        default="AI-guided autonomous navigation software for cargo fleets to reduce fuel burn by 25%."
    )
    c_goal = float(Prompt.ask("Funding Goal ($ Millions)", default="5.0"))
    c_min_val = float(Prompt.ask("Minimum Valuation Floor ($ Millions)", default="20.0"))
    c_persona = Prompt.ask("Company Agent Personality", choices=["Visionary", "Pragmatic", "Aggressive"], default="Visionary")
    
    company_profile = {
        "name": c_name,
        "sector": c_sector,
        "pitch": c_pitch,
        "funding_goal": c_goal,
        "min_valuation": c_min_val,
        "personality": c_persona
    }
    
    # Load and display Bank Agent Cards dynamically
    console.print("\n[bold magenta]>>> LOADING AVAILABLE BANK AGENT CARDS[/bold magenta]")
    bank_cards = load_bank_cards()
    
    if not bank_cards:
        console.print("[bold red]No bank agent cards found in banks/! Exiting.[/bold red]")
        sys.exit(1)
        
    # Render bank card options in a beautiful table
    card_table = Table(title="Select Target Bank Agent", show_header=True, header_style="bold magenta")
    card_table.add_column("Option #", style="cyan")
    card_table.add_column("Bank Name", style="bold white")
    card_table.add_column("Risk Appetite", style="yellow")
    card_table.add_column("Target Equity", style="green")
    card_table.add_column("Board Seats", style="magenta")
    card_table.add_column("Sector Multiples", style="dim white")
    
    for idx, card in enumerate(bank_cards, 1):
        multiples_str = ", ".join([f"{k}: {v}x" for k, v in card.get("valuation_multiples", {}).items()])
        card_table.add_row(
            str(idx),
            card.get("name", "Unknown"),
            card.get("risk_appetite", "Medium"),
            f"{card.get('target_equity', 15.0):.1f}%",
            f"{card.get('board_demand', 1)} seats",
            multiples_str
        )
    console.print(card_table)
    
    choice_idx = int(Prompt.ask(
        f"Choose Bank Agent Card (1-{len(bank_cards)})", 
        choices=[str(i) for i in range(1, len(bank_cards) + 1)], 
        default="3"
    ))
    selected_bank_card = bank_cards[choice_idx - 1]
    
    console.print(f"\n[bold green]Selected Bank: {selected_bank_card['name']}[/bold green]")
    console.print(f"[dim]{selected_bank_card.get('description', '')}[/dim]")
    
    return {
        "company_profile": company_profile,
        "bank_profile": selected_bank_card
    }


def run_cli_simulation():
    print_welcome_banner()
    
    if os.getenv("GEMINI_API_KEY"):
        console.print("✨ [bold green]GEMINI_API_KEY found![/bold green] Agents will use live Gemini LLM negotiation reasoning.\n")
    else:
        console.print("⚠️  [bold yellow]GEMINI_API_KEY not found.[/bold yellow] Running with deterministic agent behavior simulation.\n")
        
    config = configure_simulation()
    
    # Initial state
    initial_state = {
        "messages": [],
        "current_valuation": 0.0,
        "current_equity": 0.0,
        "board_seats": 0,
        "thought_log": [],
        "status": "ongoing",
        "turns": 0,
        "company_profile": config["company_profile"],
        "bank_profile": config["bank_profile"]
    }
    
    console.print("\n[bold green]⚡ Initializing Negotiation Graph. Running turns...[/bold green]\n")
    time.sleep(1)
    
    last_thought_idx = 0
    
    for output in negotiation_graph.stream(initial_state):
        node_name = "company" if "company" in output else "bank"
        state = output[node_name]
        
        # Display thought log
        thoughts = state["thought_log"]
        if len(thoughts) > last_thought_idx:
            for t in thoughts[last_thought_idx:]:
                if "company" in node_name:
                    console.print(Panel(t, title=f"💭 {state['company_profile']['name']} Agent Thoughts", border_style="dim cyan"))
                else:
                    console.print(Panel(t, title=f"💭 {state['bank_profile']['name']} Agent Thoughts", border_style="dim magenta"))
                time.sleep(1)
            last_thought_idx = len(thoughts)
            
        # Display dialogue message
        msg = state["messages"][-1]
        if msg["role"] == "company":
            console.print(Panel(
                msg["content"], 
                title=f"🗣️  {state['company_profile']['name']} ({state['company_profile']['personality']})", 
                border_style="cyan",
                subtitle=f"Valuation Proposed: ${state['current_valuation']:.2f}M | Equity: {state['current_equity']:.2f}%"
            ))
        else:
            console.print(Panel(
                msg["content"], 
                title=f"🗣️  {state['bank_profile']['name']} ({state['bank_profile']['personality']})", 
                border_style="magenta",
                subtitle=f"Valuation Proposed: ${state['current_valuation']:.2f}M | Equity: {state['current_equity']:.2f}% | Board Seats: {state['board_seats']}"
            ))
            
        console.print("\n" + "."*40 + "\n")
        time.sleep(1.5)
        
        final_state = state

    status = final_state["status"]
    turns_count = final_state["turns"]
    
    console.print("\n" + "="*80, style="bold blue")
    console.print("   🏁 NEGOTIATION CONCLUDED", style="bold green" if status == "accepted" else "bold red")
    console.print("="*80 + "\n", style="bold blue")
    
    if status == "accepted":
        term_table = Table(title="📝 SIGNED TERM SHEET", show_header=True, header_style="bold green")
        term_table.add_column("Terms Clause", style="cyan")
        term_table.add_column("Agreed Detail", style="bold white")
        
        term_table.add_row("Investee Company", final_state["company_profile"]["name"])
        term_table.add_row("Lead Investor Bank", final_state["bank_profile"]["name"])
        term_table.add_row("Funding Amount", f"${final_state['company_profile']['funding_goal']:.2f}M")
        term_table.add_row("Pre-Money Valuation", f"${final_state['current_valuation']:.2f}M")
        term_table.add_row("Equity Allocation", f"{final_state['current_equity']:.2f}%")
        term_table.add_row("Board Representation", f"{final_state['board_seats']} Seat(s)")
        term_table.add_row("Negotiation Rounds", f"{turns_count} turns")
        
        console.print(term_table)
        console.print("\n🎉 [bold green]Congratulations! The Agents have reached a mutually beneficial agreement.[/bold green]\n")
        
        with open("term_sheet.json", "w") as f:
            json.dump({
                "company": final_state["company_profile"]["name"],
                "bank": final_state["bank_profile"]["name"],
                "funding_amount_millions": final_state["company_profile"]["funding_goal"],
                "valuation_millions": final_state["current_valuation"],
                "equity_percentage": final_state["current_equity"],
                "board_seats": final_state["board_seats"],
                "negotiation_turns": turns_count
            }, f, indent=2)
        console.print("Saved Term Sheet details to [file:///Users/nishi/Documents/GitHub/aegis-marine-ai/term_sheet.json].\n")
        
    else:
        console.print(f"❌ [bold red]Deal failed to close.[/bold red] Reason: Agents reached status '{status.upper()}' after {turns_count} turns.")
        
        fail_table = Table(title="Last Counter-Proposal Terms", show_header=True, header_style="bold red")
        fail_table.add_column("Proposed Valuation", style="cyan")
        fail_table.add_column("Proposed Equity", style="cyan")
        fail_table.add_column("Board Seats", style="cyan")
        fail_table.add_row(
            f"${final_state['current_valuation']:.2f}M", 
            f"{final_state['current_equity']:.2f}%", 
            str(final_state['board_seats'])
        )
        console.print(fail_table)
        console.print("\n")


if __name__ == "__main__":
    try:
        run_cli_simulation()
    except KeyboardInterrupt:
        console.print("\n[bold red]Simulation cancelled by user.[/bold red]\n")
        sys.exit(0)
