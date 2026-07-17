"use client";

import React, { useState, useEffect, useRef } from "react";
import { 
  Landmark, 
  Play, 
  Pause, 
  ChevronRight, 
  RefreshCw, 
  FileText, 
  CheckCircle, 
  AlertTriangle, 
  XCircle, 
  TrendingUp, 
  ShieldCheck,
  Zap,
  Building,
  Clock,
  Radio,
  Handshake,
  Sliders,
  Settings,
  Link2
} from "lucide-react";

interface BankAgentCard {
  name: string;
  description: string;
  personality: string;
  risk_appetite: string;
  target_equity: number;
  board_demand: number;
  valuation_multiples: Record<string, number>;
}

interface Message {
  role: "company" | "bank";
  content: string;
}

interface StepResponse {
  session_id: string;
  turns: number;
  current_valuation: number;
  current_equity: number;
  board_seats: number;
  status: string;
  last_thought: string;
  last_message: Message;
  messages: Message[];
  completed: boolean;
}

interface CompanyProfile {
  name: string;
  sector: string;
  pitch: string;
  funding_goal: number;
  min_valuation: number;
  personality: string;
}

// Pre-configured list of startup prospects looking for funding
const PRESET_COMPANIES: CompanyProfile[] = [
  {
    name: "Aegis Marine AI",
    sector: "DeepTech",
    pitch: "AI-guided autonomous navigation software for cargo fleets to reduce fuel burn by 25%.",
    funding_goal: 5.0,
    min_valuation: 20.0,
    personality: "Visionary"
  },
  {
    name: "CyberShield Tech",
    sector: "SaaS",
    pitch: "Zero-trust decentralized network security platform for remote enterprise workforces.",
    funding_goal: 3.5,
    min_valuation: 15.0,
    personality: "Pragmatic"
  },
  {
    name: "BioHealth Dynamics",
    sector: "Biotech",
    pitch: "AI-driven protein folding diagnostics for personalized cancer treatment plans.",
    funding_goal: 8.0,
    min_valuation: 35.0,
    personality: "Aggressive"
  },
  {
    name: "FinSphere Solutions",
    sector: "FinTech",
    pitch: "Next-gen decentralized clearing and instant cross-border stablecoin settlement rails.",
    funding_goal: 6.0,
    min_valuation: 25.0,
    personality: "Pragmatic"
  }
];

export default function Home() {
  // Available Bank Profiles
  const [banks, setBanks] = useState<BankAgentCard[]>([]);
  const [selectedBank, setSelectedBank] = useState<BankAgentCard | null>(null);
  const [loadingBanks, setLoadingBanks] = useState(true);

  // Available Companies seeking funding
  const [selectedCompany, setSelectedCompany] = useState<CompanyProfile>(PRESET_COMPANIES[0]);
  const [customizingCompany, setCustomizingCompany] = useState(false);

  // Startup Profile Configuration (copy of the selected company, editable by user)
  const [companyName, setCompanyName] = useState(PRESET_COMPANIES[0].name);
  const [sector, setSector] = useState(PRESET_COMPANIES[0].sector);
  const [pitch, setPitch] = useState(PRESET_COMPANIES[0].pitch);
  const [fundingGoal, setFundingGoal] = useState(PRESET_COMPANIES[0].funding_goal);
  const [minValuation, setMinValuation] = useState(PRESET_COMPANIES[0].min_valuation);
  const [companyPersonality, setCompanyPersonality] = useState(PRESET_COMPANIES[0].personality);

  // Negotiation Simulation State
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [turns, setTurns] = useState(0);
  const [currentValuation, setCurrentValuation] = useState(0.0);
  const [currentEquity, setCurrentEquity] = useState(0.0);
  const [boardSeats, setBoardSeats] = useState(0);
  const [status, setStatus] = useState("idle"); // idle, ongoing, accepted, rejected, walked_away
  const [chatMessages, setChatMessages] = useState<Message[]>([]);
  const [thoughtLogs, setThoughtLogs] = useState<string[]>([]);
  
  // Controls
  const [isAutomatic, setIsAutomatic] = useState(true);
  const [isSimulating, setIsSimulating] = useState(false);
  const [stepDelay, setStepDelay] = useState(2500); // 2.5 seconds
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const autoRunTimer = useRef<NodeJS.Timeout | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Scroll to bottom of chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, thoughtLogs]);

  // Fetch available banks from FastAPI backend on mount
  useEffect(() => {
    const fetchBanks = async () => {
      try {
        setLoadingBanks(true);
        const res = await fetch("/api/negotiate/banks");
        if (!res.ok) throw new Error("Failed to fetch bank profiles");
        const data = await res.json();
        setBanks(data);
        if (data.length > 0) {
          // Default to BNP Paribas or Commerzbank
          const bnp = data.find((b: BankAgentCard) => b.name.includes("BNP Paribas")) || data[0];
          setSelectedBank(bnp);
        }
      } catch (err) {
        console.error("Error fetching banks:", err);
        // Fallback default configurations if backend endpoint is unavailable
        const defaultBanks: BankAgentCard[] = [
          {
            name: "Commerzbank",
            description: "Leading German commercial bank. Extremely rigorous and methodical underwriting, conservative valuation multiples, demands solid equity stakes and strategic board oversight.",
            personality: "Conservative",
            risk_appetite: "Low",
            target_equity: 20.0,
            board_demand: 2,
            valuation_multiples: { SaaS: 5.0, FinTech: 4.5, Biotech: 4.0, DeepTech: 3.5 }
          },
          {
            name: "Banco Santander",
            description: "Global financial services leader based in Spain. Seeks scalable business models and digital platforms with a clear path to profitability. Balanced, growth-focused negotiations.",
            personality: "Growth",
            risk_appetite: "Medium",
            target_equity: 15.0,
            board_demand: 1,
            valuation_multiples: { SaaS: 7.0, FinTech: 6.0, Biotech: 5.5, DeepTech: 5.0 }
          },
          {
            name: "BNP Paribas",
            description: "Leading European banking group. Invests in digital innovation and sustainable tech, offering supportive terms, flexible valuation multiples, and founder-friendly board representation.",
            personality: "Venture",
            risk_appetite: "High",
            target_equity: 10.0,
            board_demand: 1,
            valuation_multiples: { SaaS: 9.5, FinTech: 8.0, Biotech: 7.5, DeepTech: 7.0 }
          }
        ];
        setBanks(defaultBanks);
        setSelectedBank(defaultBanks[2]);
      } finally {
        setLoadingBanks(false);
      }
    };
    fetchBanks();
  }, []);

  // Handle automatic stepping trigger
  useEffect(() => {
    if (isSimulating && isAutomatic && status === "ongoing" && sessionId) {
      autoRunTimer.current = setTimeout(() => {
        advanceTurn();
      }, stepDelay);
    }
    return () => {
      if (autoRunTimer.current) clearTimeout(autoRunTimer.current);
    };
  }, [isSimulating, isAutomatic, sessionId, turns, status, stepDelay]);

  // Handle select preconfigured company
  const handleSelectCompany = (company: CompanyProfile) => {
    setSelectedCompany(company);
    setCompanyName(company.name);
    setSector(company.sector);
    setPitch(company.pitch);
    setFundingGoal(company.funding_goal);
    setMinValuation(company.min_valuation);
    setCompanyPersonality(company.personality);
    resetSimulation();
  };

  // Start the A2A simulation (Bank Agent connects to selected Startup)
  const startSimulation = async () => {
    if (!selectedBank) return;
    setErrorMsg(null);
    setIsSimulating(true);
    setStatus("ongoing");
    setChatMessages([]);
    setThoughtLogs([]);
    setTurns(0);

    const payload = {
      company_profile: {
        name: companyName,
        sector,
        pitch,
        funding_goal: fundingGoal,
        min_valuation: minValuation,
        personality: companyPersonality
      },
      bank_profile: selectedBank
    };

    try {
      const res = await fetch("/api/negotiate/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        throw new Error("Failed to initialize negotiation session");
      }

      const data: StepResponse = await res.json();
      setSessionId(data.session_id);
      setTurns(data.turns);
      setCurrentValuation(data.current_valuation);
      setCurrentEquity(data.current_equity);
      setBoardSeats(data.board_seats);
      setStatus(data.status);
      setChatMessages(data.messages);
      setThoughtLogs([data.last_thought]);

      if (data.completed) {
        setIsSimulating(false);
      }
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      setErrorMsg(msg);
      setIsSimulating(false);
      setStatus("idle");
    }
  };

  // Step through negotiation turn
  const advanceTurn = async () => {
    if (!sessionId) return;
    setErrorMsg(null);

    try {
      const res = await fetch(`/api/negotiate/step/${sessionId}`, {
        method: "POST"
      });

      if (!res.ok) {
        throw new Error("Failed to process negotiation turn");
      }

      const data: StepResponse = await res.json();
      setTurns(data.turns);
      setCurrentValuation(data.current_valuation);
      setCurrentEquity(data.current_equity);
      setBoardSeats(data.board_seats);
      setStatus(data.status);
      setChatMessages(data.messages);
      
      if (data.last_thought) {
        setThoughtLogs(prev => [...prev, data.last_thought]);
      }

      if (data.completed) {
        setIsSimulating(false);
        if (autoRunTimer.current) clearTimeout(autoRunTimer.current);
      }
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error ? err.message : "Failed to advance turn.";
      setErrorMsg(msg);
      setIsSimulating(false);
    }
  };

  const resetSimulation = () => {
    if (autoRunTimer.current) clearTimeout(autoRunTimer.current);
    setSessionId(null);
    setTurns(0);
    setCurrentValuation(0);
    setCurrentEquity(0);
    setBoardSeats(0);
    setStatus("idle");
    setChatMessages([]);
    setThoughtLogs([]);
    setIsSimulating(false);
    setErrorMsg(null);
  };

  // Computed values
  const activeAgent = turns % 2 === 1 ? "company" : "bank";
  const multipleForSector = selectedBank ? selectedBank.valuation_multiples[sector] || 5.0 : 5.0;
  const bankMaxValuation = fundingGoal * multipleForSector;

  return (
    <main className="bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 min-h-screen text-slate-100 font-sans p-4 md:p-8 selection:bg-indigo-500/30 selection:text-indigo-200">
      
      {/* Header Banner */}
      <header className="max-w-7xl mx-auto mb-8 flex flex-col md:flex-row items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
        <div className="flex items-center gap-3.5">
          <div className="bg-gradient-to-tr from-indigo-500 via-indigo-600 to-sky-500 p-3 rounded-2xl text-white shadow-lg shadow-indigo-500/20">
            <Landmark className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-400 via-sky-300 to-indigo-300 bg-clip-text text-transparent tracking-tight">
              Aegis A2A Deal Sourcing Hub
            </h1>
            <p className="text-xs text-slate-400 font-medium mt-0.5">
              Bank Agent Deal Sourcing & AI Negotiation Engine powered by LangGraph
            </p>
          </div>
        </div>

        {/* Global Connection Badge */}
        <div className="flex items-center gap-2 bg-slate-900/80 border border-slate-800/60 py-2 px-4 rounded-full text-xs font-semibold text-sky-400 shadow-inner">
          <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-ping"></span>
          Bank Agent Connected
        </div>
      </header>

      {/* Main Panel Layout Grid */}
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Bank Agent & Connection Status (span-4) */}
        <section className="lg:col-span-4 flex flex-col gap-6">
          
          {/* Active Bank Agent Card (Initiator) */}
          <div className="bg-slate-900/60 backdrop-blur-lg rounded-3xl border border-slate-800/80 p-6 shadow-2xl shadow-indigo-950/10 flex flex-col relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full blur-3xl -z-10 group-hover:bg-indigo-500/10 transition-all duration-700"></div>
            
            <div className="flex items-center gap-2.5 mb-4 border-b border-slate-800/60 pb-3">
              <Landmark className="w-5 h-5 text-indigo-400" />
              <h2 className="font-bold text-slate-200 text-sm tracking-wide uppercase">Active Bank Agent Profile</h2>
            </div>

            {loadingBanks ? (
              <div className="flex flex-col items-center justify-center py-12">
                <RefreshCw className="w-6 h-6 text-indigo-400 animate-spin mb-2" />
                <p className="text-xs text-slate-400">Synchronizing profiles...</p>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {/* Custom dropdown selector styled beautifully */}
                <div className="relative">
                  <label className="block text-[10px] text-slate-500 font-semibold uppercase tracking-wider mb-1">Select Bank Agent Entity</label>
                  <select
                    value={selectedBank?.name || ""}
                    onChange={(e) => {
                      const bank = banks.find(b => b.name === e.target.value);
                      if (bank) setSelectedBank(bank);
                    }}
                    disabled={status === "ongoing"}
                    className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 transition-colors rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    {banks.map(b => (
                      <option key={b.name} value={b.name}>{b.name} Agent</option>
                    ))}
                  </select>
                </div>

                {selectedBank && (
                  <div className="bg-slate-950/40 border border-slate-800/60 rounded-2xl p-4 mt-2 flex flex-col gap-3 transition-all duration-300">
                    <div className="flex items-center justify-between">
                      <span className="font-black text-sm text-slate-200 tracking-wide">{selectedBank.name}</span>
                      <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                        selectedBank.risk_appetite === "Low" 
                          ? "bg-slate-800 text-slate-400 border border-slate-700" 
                          : selectedBank.risk_appetite === "Medium"
                          ? "bg-indigo-950/80 text-indigo-300 border border-indigo-800/50"
                          : "bg-sky-950/80 text-sky-300 border border-sky-800/50"
                      }`}>
                        {selectedBank.risk_appetite} Risk
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-400 leading-relaxed font-medium">
                      {selectedBank.description}
                    </p>

                    <div className="grid grid-cols-3 gap-2 border-t border-slate-800/60 pt-3 text-[10px] font-semibold text-slate-400">
                      <div>
                        <span className="block text-[8px] text-slate-500 uppercase">Target EQ</span>
                        <span className="text-slate-200 font-bold text-xs">{selectedBank.target_equity}%</span>
                      </div>
                      <div>
                        <span className="block text-[8px] text-slate-500 uppercase">Board Seats</span>
                        <span className="text-slate-200 font-bold text-xs">{selectedBank.board_demand} Seats</span>
                      </div>
                      <div>
                        <span className="block text-[8px] text-slate-500 uppercase">Sector Multiple</span>
                        <span className="text-indigo-400 font-bold text-xs">{multipleForSector}x</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Active Connection Pipeline (Visual Diagram showing Bank Connecting to Startup) */}
          <div className="bg-slate-900/60 backdrop-blur-lg rounded-3xl border border-slate-805 p-6 shadow-2xl shadow-indigo-950/10 flex flex-col">
            <div className="flex items-center gap-2 mb-3 border-b border-slate-800/60 pb-3">
              <Link2 className="w-5 h-5 text-indigo-400" />
              <h2 className="font-bold text-slate-200 text-sm tracking-wide uppercase">Connection Pipeline</h2>
            </div>
            
            {/* Visual Line and Pulse Card */}
            <div className="flex items-center justify-between bg-slate-950/50 border border-slate-800 rounded-2xl p-4 my-2 relative overflow-hidden shadow-inner">
              <div className="flex flex-col items-center gap-1 z-10 w-5/12">
                <div className="p-2.5 bg-indigo-600 rounded-xl text-white shadow-lg shadow-indigo-600/30">
                  <Landmark className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-bold text-slate-200 text-center truncate w-full mt-1">{selectedBank?.name || "Select Bank"}</span>
                <span className="text-[8px] text-slate-500 font-bold uppercase tracking-widest">{selectedBank?.personality} Agent</span>
              </div>
              
              {/* Visual Pulsing Connector */}
              <div className="flex-1 flex flex-col items-center justify-center relative min-w-[50px]">
                <div className="h-[2px] w-full bg-gradient-to-r from-indigo-500 via-purple-500 to-sky-400 absolute"></div>
                {status === "ongoing" ? (
                  <div className="flex items-center gap-1 bg-indigo-950 text-indigo-300 border border-indigo-800/50 px-2 py-0.5 rounded-full text-[8.5px] font-bold shadow-sm z-10 animate-pulse">
                    <Radio className="w-2.5 h-2.5 text-indigo-400 animate-ping" />
                    Live A2A
                  </div>
                ) : status === "accepted" ? (
                  <div className="flex items-center gap-1 bg-emerald-500/20 text-emerald-400 border border-emerald-500/50 px-2 py-0.5 rounded-full text-[8.5px] font-bold shadow-sm z-10">
                    <CheckCircle className="w-2.5 h-2.5" />
                    Deal Signed
                  </div>
                ) : status === "rejected" || status === "walked_away" ? (
                  <div className="flex items-center gap-1 bg-red-500/20 text-red-400 border border-red-500/50 px-2 py-0.5 rounded-full text-[8.5px] font-bold shadow-sm z-10">
                    <XCircle className="w-2.5 h-2.5" />
                    Deadlock
                  </div>
                ) : (
                  <div className="flex items-center gap-1 bg-slate-800 text-slate-400 border border-slate-700 px-2 py-0.5 rounded-full text-[8.5px] font-bold z-10">
                    Outreach
                  </div>
                )}
              </div>

              <div className="flex flex-col items-center gap-1 z-10 w-5/12">
                <div className="p-2.5 bg-sky-600 rounded-xl text-white shadow-lg shadow-sky-600/30">
                  <Building className="w-4 h-4" />
                </div>
                <span className="text-[10px] font-bold text-slate-200 text-center truncate w-full mt-1">{companyName}</span>
                <span className="text-[8px] text-slate-500 font-bold uppercase tracking-widest">{companyPersonality} Agent</span>
              </div>
            </div>
            
            <p className="text-[10px] text-slate-400 text-center mt-2 font-medium">
              Negotiation initializes via the <span className="text-indigo-400 font-bold">Bank Agent&apos;s Outreach Protocol</span> to the target startup.
            </p>
          </div>

          {/* Collapsible Custom Startup Config */}
          <div className="bg-slate-900/60 backdrop-blur-lg rounded-3xl border border-slate-800 p-6 shadow-2xl shadow-indigo-950/10">
            <button 
              onClick={() => setCustomizingCompany(!customizingCompany)}
              className="flex items-center justify-between w-full text-left"
            >
              <div className="flex items-center gap-2.5">
                <Settings className="w-4 h-4 text-sky-400" />
                <h3 className="font-bold text-slate-200 text-sm uppercase tracking-wide">Customize Profile Specs</h3>
              </div>
              <Sliders className={`w-4 h-4 text-slate-400 transition-transform ${customizingCompany ? "rotate-90 text-indigo-400" : ""}`} />
            </button>

            {customizingCompany && (
              <div className="flex flex-col gap-4 text-xs mt-4 pt-4 border-t border-slate-800/60">
                <div>
                  <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider text-[9px]">Company Name</label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    disabled={status === "ongoing"}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-indigo-500 text-xs"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider text-[9px]">Sector</label>
                    <select
                      value={sector}
                      onChange={(e) => setSector(e.target.value)}
                      disabled={status === "ongoing"}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-indigo-500 text-xs"
                    >
                      <option value="SaaS">SaaS</option>
                      <option value="FinTech">FinTech</option>
                      <option value="Biotech">Biotech</option>
                      <option value="DeepTech">DeepTech</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider text-[9px]">Agent Strategy</label>
                    <select
                      value={companyPersonality}
                      onChange={(e) => setCompanyPersonality(e.target.value)}
                      disabled={status === "ongoing"}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-indigo-500 text-xs"
                    >
                      <option value="Visionary">Visionary</option>
                      <option value="Pragmatic">Pragmatic</option>
                      <option value="Aggressive">Aggressive</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider text-[9px]">Funding Goal ($M)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={fundingGoal}
                      onChange={(e) => setFundingGoal(parseFloat(e.target.value) || 0)}
                      disabled={status === "ongoing"}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-indigo-500 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider text-[9px]">Floor Valuation ($M)</label>
                    <input
                      type="number"
                      step="1.0"
                      value={minValuation}
                      onChange={(e) => setMinValuation(parseFloat(e.target.value) || 0)}
                      disabled={status === "ongoing"}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 focus:outline-none focus:border-indigo-500 text-xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-500 font-semibold mb-1 uppercase tracking-wider text-[9px]">Pitch Deck Summary</label>
                  <textarea
                    rows={2}
                    value={pitch}
                    onChange={(e) => setPitch(e.target.value)}
                    disabled={status === "ongoing"}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-slate-200 resize-none focus:outline-none focus:border-indigo-500 text-xs leading-normal"
                  />
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Middle Column: Chat Arena / Negotiation Feed (span-5) */}
        <section className="lg:col-span-5 flex flex-col min-h-[500px] lg:min-h-[680px] bg-slate-900/60 backdrop-blur-lg rounded-3xl border border-slate-800/80 p-6 shadow-2xl shadow-indigo-950/10">
          
          <div className="flex items-center justify-between border-b border-slate-800/60 pb-3 mb-4">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-indigo-400" />
              <h2 className="font-bold text-slate-200 text-sm uppercase tracking-wide">Negotiation Arena</h2>
            </div>
            
            {/* Round Turn Badge */}
            {turns > 0 && (
              <div className="bg-indigo-950/80 text-indigo-300 border border-indigo-800/40 text-[10px] px-3 py-1 rounded-full font-bold flex items-center gap-1.5 animate-pulse">
                <Clock className="w-3 h-3" />
                Negotiation Round {turns}
              </div>
            )}
          </div>

          {/* Active Sim Speech Feed */}
          <div className="flex-1 overflow-y-auto pr-1 mb-4 space-y-5 max-h-[500px]">
            {chatMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 py-24 text-slate-500">
                <Handshake className="w-12 h-12 text-slate-700 mb-3 animate-pulse" />
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Awaiting Outreach Initialization</p>
                <p className="text-[11px] text-slate-500 max-w-xs mt-1.5 leading-relaxed font-medium">
                  Choose a bank agent and select a target startup prospect. Click &quot;Establish Connection&quot; below to launch the autonomous negotiation flow.
                </p>
              </div>
            ) : (
              chatMessages.map((msg, idx) => {
                const isCompany = msg.role === "company";
                const thought = thoughtLogs[idx];
                return (
                  <div key={idx} className="space-y-2.5">
                    {/* Render corresponding thought process log */}
                    {thought && (
                      <div className="flex items-start gap-2 px-3 max-w-[90%]">
                        <div className="bg-amber-500/10 border border-amber-500/30 text-amber-400 rounded-lg p-1 text-[9px] font-bold mt-0.5">
                          💡
                        </div>
                        <div className="bg-amber-950/20 border border-amber-900/30 text-[10px] text-amber-300 italic rounded-2xl px-3 py-2 leading-relaxed font-medium">
                          {thought.replace("[Company Agent Thought]: ", "").replace("[Bank Agent Thought]: ", "")}
                        </div>
                      </div>
                    )}

                    {/* Dialogue Speech Bubble */}
                    <div className={`flex ${isCompany ? "justify-start" : "justify-end"} w-full`}>
                      <div className={`max-w-[85%] rounded-2xl p-4 text-[11.5px] leading-relaxed shadow-lg border ${
                        isCompany 
                          ? "bg-slate-950/60 border-slate-800 rounded-tl-none text-slate-200" 
                          : "bg-indigo-950/30 border-indigo-900/40 rounded-tr-none text-right text-slate-200"
                      }`}>
                        <div className={`font-bold text-[9px] uppercase tracking-widest mb-1 ${
                          isCompany ? "text-sky-400" : "text-indigo-400"
                        }`}>
                          {isCompany ? companyName : selectedBank?.name}
                        </div>
                        <p className="font-medium text-slate-350 leading-relaxed">{msg.content}</p>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            
            {/* Active Thinking State */}
            {isSimulating && status === "ongoing" && (
              <div className="flex items-center gap-2 p-3 bg-slate-950/50 border border-slate-800 rounded-xl max-w-[240px] animate-pulse">
                <span className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce"></span>
                <span className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce delay-100"></span>
                <span className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce delay-200"></span>
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider ml-1">
                  {activeAgent === "company" ? companyName : selectedBank?.name} Agent reasoning...
                </span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Action Trigger Buttons */}
          <div className="border-t border-slate-800/80 pt-4 flex flex-col gap-4 mt-auto">
            {errorMsg && (
              <div className="bg-red-950/50 border border-red-800/50 text-red-400 text-xs py-2 px-3 rounded-xl flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-500" />
                {errorMsg}
              </div>
            )}

            {/* Sim Control Speed Slider */}
            {status === "ongoing" && isAutomatic && (
              <div className="flex items-center justify-between text-xs font-semibold text-slate-400 bg-slate-950/40 px-3.5 py-2 rounded-xl border border-slate-800">
                <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500">Autoplay Interval</span>
                <div className="flex items-center gap-2.5">
                  <input
                    type="range"
                    min="1000"
                    max="5000"
                    step="500"
                    value={stepDelay}
                    onChange={(e) => setStepDelay(parseInt(e.target.value))}
                    className="w-24 accent-indigo-500 h-1 bg-slate-800 rounded-full"
                  />
                  <span className="text-slate-300 font-bold">{(stepDelay / 1000).toFixed(1)}s</span>
                </div>
              </div>
            )}

            <div className="flex items-center gap-3">
              {status === "idle" ? (
                <button
                  onClick={startSimulation}
                  disabled={!selectedBank}
                  className="flex-1 bg-gradient-to-r from-indigo-600 via-indigo-700 to-sky-600 hover:from-indigo-500 hover:to-sky-500 text-white font-bold text-xs py-3.5 px-4 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/15 transition-all disabled:opacity-50 tracking-wider uppercase"
                >
                  <Play className="w-4 h-4" />
                  Establish Connection & Negotiate
                </button>
              ) : (
                <>
                  <button
                    onClick={resetSimulation}
                    className="bg-slate-900 border border-slate-800 hover:bg-slate-850 hover:border-slate-700 text-slate-300 font-bold text-xs py-3.5 px-4 rounded-xl flex items-center justify-center gap-1.5 transition-all"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Reset
                  </button>

                  {isAutomatic ? (
                    <button
                      onClick={() => setIsAutomatic(false)}
                      disabled={status !== "ongoing"}
                      className="flex-1 bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs py-3.5 px-4 rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-amber-600/10 transition-all disabled:opacity-50 tracking-wider uppercase"
                    >
                      <Pause className="w-4 h-4" />
                      Pause Autoplay
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={() => setIsAutomatic(true)}
                        disabled={status !== "ongoing"}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs py-3.5 px-4 rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-600/10 transition-all disabled:opacity-50 tracking-wider uppercase"
                      >
                        <Play className="w-4 h-4" />
                        Autoplay
                      </button>

                      <button
                        onClick={advanceTurn}
                        disabled={status !== "ongoing" || isSimulating}
                        className="flex-1 bg-gradient-to-r from-indigo-600 via-indigo-700 to-sky-600 hover:from-indigo-500 hover:to-sky-500 text-white font-bold text-xs py-3.5 px-4 rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-indigo-600/15 transition-all disabled:opacity-50 tracking-wider uppercase"
                      >
                        Advance Step
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </section>

        {/* Right Column: Prospect Directory, Telemetry & Outcome Sheet (span-3) */}
        <section className="lg:col-span-3 flex flex-col gap-6">
          
          {/* Prospect Directory (Startups looking for funding) */}
          <div className="bg-slate-900/60 backdrop-blur-lg rounded-3xl border border-slate-800/80 p-6 shadow-2xl shadow-indigo-950/10">
            <div className="flex items-center gap-2 mb-4 border-b border-slate-800/60 pb-3">
              <Building className="w-5 h-5 text-sky-400" />
              <h2 className="font-bold text-slate-200 text-sm tracking-wide uppercase">Prospect Directory</h2>
            </div>

            <div className="flex flex-col gap-3">
              <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider mb-1">Target Companies Seeking Capital</p>
              
              {PRESET_COMPANIES.map((company) => {
                const active = selectedCompany.name === company.name;
                return (
                  <button
                    key={company.name}
                    onClick={() => handleSelectCompany(company)}
                    disabled={status === "ongoing"}
                    className={`text-left p-3.5 rounded-2xl border transition-all flex flex-col gap-2 ${
                      active
                        ? "bg-gradient-to-tr from-sky-950/80 to-slate-900 border-sky-500/50 shadow-lg shadow-sky-900/15"
                        : "bg-slate-950/40 border-slate-800/40 hover:bg-slate-900 hover:border-slate-800"
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="font-extrabold text-xs text-slate-200">{company.name}</span>
                      <span className="text-[9px] px-2 py-0.5 rounded bg-slate-800/80 border border-slate-700 text-slate-300 font-bold">
                        {company.sector}
                      </span>
                    </div>

                    <p className="text-[10.5px] text-slate-400 leading-normal line-clamp-2 font-medium">
                      {company.pitch}
                    </p>
                    
                    <div className="flex justify-between border-t border-slate-800/60 pt-2 text-[9px] font-bold text-slate-500">
                      <span>Goal: <span className="text-slate-300">${company.funding_goal}M</span></span>
                      <span>Floor: <span className="text-slate-300">${company.min_valuation}M</span></span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Telemetry HUD */}
          <div className="bg-slate-900/60 backdrop-blur-lg rounded-3xl border border-slate-800/80 p-6 shadow-2xl shadow-indigo-950/10">
            <div className="flex items-center gap-2 mb-4 border-b border-slate-800/60 pb-3">
              <TrendingUp className="w-5 h-5 text-emerald-400" />
              <h2 className="font-bold text-slate-200 text-sm tracking-wide uppercase">Deal Telemetry</h2>
            </div>

            <div className="space-y-6 text-xs">
              {/* Valuation Telemetry */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-slate-400 font-semibold">
                  <span>Pre-Money Valuation</span>
                  <span className="text-slate-200 text-sm font-extrabold">
                    {currentValuation > 0 ? `$${currentValuation.toFixed(2)}M` : "—"}
                  </span>
                </div>
                <div className="w-full bg-slate-950 border border-slate-800 h-3 rounded-full overflow-hidden p-0.5">
                  <div 
                    className="bg-gradient-to-r from-indigo-500 to-sky-400 h-full rounded-full transition-all duration-500 shadow-md"
                    style={{ width: `${Math.min(100, (currentValuation / (bankMaxValuation || 35)) * 100)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[9px] text-slate-500 font-bold uppercase tracking-wider">
                  <span>Floor: ${minValuation}M</span>
                  <span>Bank Cap: ${bankMaxValuation.toFixed(1)}M</span>
                </div>
              </div>

              {/* Equity Dilution Telemetry */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-slate-400 font-semibold">
                  <span>Equity Dilution</span>
                  <span className="text-slate-200 text-sm font-extrabold">
                    {currentEquity > 0 ? `${currentEquity.toFixed(2)}%` : "—"}
                  </span>
                </div>
                <div className="w-full bg-slate-950 border border-slate-800 h-3 rounded-full overflow-hidden p-0.5">
                  <div 
                    className="bg-gradient-to-r from-purple-500 to-indigo-500 h-full rounded-full transition-all duration-500 shadow-md"
                    style={{ width: `${Math.min(100, (currentEquity / 35) * 100)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[9px] text-slate-500 font-bold uppercase tracking-wider">
                  <span>0%</span>
                  <span>Bank Target: {selectedBank?.target_equity}%</span>
                </div>
              </div>

              {/* Board Seats & Round Counts */}
              <div className="grid grid-cols-2 gap-3 border-t border-slate-800/60 pt-4 text-center">
                <div className="bg-slate-950/40 border border-slate-800 p-2.5 rounded-2xl flex flex-col items-center justify-center">
                  <span className="text-[8px] text-slate-500 font-bold uppercase tracking-widest mb-1">Board Seats</span>
                  <span className="text-slate-200 font-extrabold text-base flex items-center gap-1">
                    <ShieldCheck className="w-4 h-4 text-indigo-400" />
                    {boardSeats}
                  </span>
                </div>
                <div className="bg-slate-950/40 border border-slate-800 p-2.5 rounded-2xl flex flex-col items-center justify-center">
                  <span className="text-[8px] text-slate-500 font-bold uppercase tracking-widest mb-1">Rounds Run</span>
                  <span className="text-slate-200 font-extrabold text-base flex items-center gap-1">
                    <Clock className="w-4 h-4 text-sky-400" />
                    {turns}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Outcome Status / Term Sheet display */}
          <div className="flex-1 flex flex-col">
            {status === "idle" || status === "ongoing" ? (
              <div className="bg-slate-950/40 border border-slate-800 border-dashed rounded-3xl p-6 text-center text-slate-500 flex-1 flex flex-col items-center justify-center py-16">
                <FileText className="w-9 h-9 text-slate-700 mb-2" />
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Binding Term Sheet</p>
                <p className="text-[10px] text-slate-500 max-w-[200px] mt-1.5 leading-relaxed font-medium">
                  Finalized term sheets will be compiled and displayed here dynamically upon successful A2A deal closure.
                </p>
              </div>
            ) : status === "accepted" ? (
              /* Agreement Signed Term Sheet */
              <div className="bg-gradient-to-br from-emerald-950/30 to-slate-900 border border-emerald-500/50 rounded-3xl p-6 shadow-2xl shadow-emerald-950/20 flex-1 flex flex-col relative overflow-hidden">
                <div className="absolute right-0 top-0 bg-emerald-500 text-slate-950 text-[8px] font-black uppercase tracking-widest px-4 py-1 rotate-45 translate-x-3.5 translate-y-2.5 shadow-sm">
                  Signed
                </div>

                <div className="flex items-center gap-2 mb-4 border-b border-emerald-900/30 pb-3">
                  <CheckCircle className="w-4 h-4 text-emerald-400" />
                  <h2 className="font-extrabold text-emerald-400 text-xs tracking-wider uppercase">Binding Term Sheet</h2>
                </div>

                <div className="space-y-3.5 text-xs text-slate-300 flex-1">
                  <div className="border-b border-slate-800/40 pb-2">
                    <span className="text-[8px] text-slate-500 block uppercase font-bold tracking-widest">Investee Entity</span>
                    <span className="text-slate-200 text-xs font-extrabold">{companyName}</span>
                  </div>

                  <div className="border-b border-slate-800/40 pb-2">
                    <span className="text-[8px] text-slate-500 block uppercase font-bold tracking-widest">Lead Bank Investor</span>
                    <span className="text-slate-200 text-xs font-extrabold">{selectedBank?.name}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-4 border-b border-slate-800/40 pb-2">
                    <div>
                      <span className="text-[8px] text-slate-500 block uppercase font-bold tracking-widest">Capital Raised</span>
                      <span className="text-emerald-400 text-xs font-black">${fundingGoal.toFixed(2)}M</span>
                    </div>
                    <div>
                      <span className="text-[8px] text-slate-500 block uppercase font-bold tracking-widest">Pre-Money Val</span>
                      <span className="text-sky-400 text-xs font-black">${currentValuation.toFixed(2)}M</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 border-b border-slate-800/40 pb-2">
                    <div>
                      <span className="text-[8px] text-slate-500 block uppercase font-bold tracking-widest">Equity Stake</span>
                      <span className="text-slate-200 text-xs font-extrabold">{currentEquity.toFixed(2)}%</span>
                    </div>
                    <div>
                      <span className="text-[8px] text-slate-500 block uppercase font-bold tracking-widest">Board Seats</span>
                      <span className="text-slate-200 text-xs font-extrabold">{boardSeats} Seat(s)</span>
                    </div>
                  </div>

                  <p className="text-[9px] text-slate-500 font-medium italic mt-auto border-t border-slate-800/60 pt-4 leading-normal">
                    This document certifies binding mutual contract terms reached automatically by A2A negotiators on round {turns}.
                  </p>
                </div>
              </div>
            ) : (
              /* Deal Failed (rejected or walked away) */
              <div className="bg-slate-900 border border-red-500/40 rounded-3xl p-6 shadow-2xl shadow-red-950/10 flex-1 flex flex-col">
                <div className="flex items-center gap-2 mb-4 border-b border-slate-800 pb-3">
                  <XCircle className="w-4 h-4 text-red-400" />
                  <h2 className="font-bold text-red-400 text-xs uppercase tracking-wider">Negotiation Deadlock</h2>
                </div>

                <div className="space-y-4 text-xs text-slate-400 flex-1 flex flex-col justify-between">
                  <div className="space-y-2">
                    <p className="text-red-400 font-bold leading-normal">
                      Connection terminated. Negotiation concluded with status <span className="underline uppercase">{status}</span>.
                    </p>
                    <p className="text-[10px] text-slate-500 font-medium leading-relaxed">
                      This happens when valuation discrepancies exceed the Bank Agent&apos;s underwriting cap (${bankMaxValuation.toFixed(1)}M) or when the startup rejects dilution below its minimum threshold.
                    </p>
                  </div>

                  <div className="bg-slate-950 border border-slate-800 p-3.5 rounded-2xl text-center">
                    <span className="text-[8px] text-slate-500 block uppercase font-bold tracking-widest mb-1">Final Proffered Valuation</span>
                    <span className="text-red-400 text-base font-extrabold">${currentValuation.toFixed(2)}M</span>
                    <span className="text-[9px] text-slate-500 block font-semibold mt-1">({currentEquity.toFixed(2)}% Equity stake)</span>
                  </div>

                  <button
                    onClick={resetSimulation}
                    className="w-full bg-red-950/60 border border-red-800/50 hover:bg-red-900/40 text-red-300 font-bold text-xs py-3 px-4 rounded-xl transition-all uppercase tracking-wider"
                  >
                    Configure & Retry
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
        
      </div>
    </main>
  );
}
