"use client";

import React, { useState, useEffect, useRef } from "react";
import { 
  Sparkles, 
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
  User,
  Clock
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

export default function Home() {
  // Available Bank Profiles
  const [banks, setBanks] = useState<BankAgentCard[]>([]);
  const [selectedBank, setSelectedBank] = useState<BankAgentCard | null>(null);
  const [loadingBanks, setLoadingBanks] = useState(true);

  // Startup Profile Configuration
  const [companyName, setCompanyName] = useState("Aegis Marine AI");
  const [sector, setSector] = useState("DeepTech");
  const [pitch, setPitch] = useState("AI-guided autonomous navigation software for cargo fleets to reduce fuel burn by 25%.");
  const [fundingGoal, setFundingGoal] = useState(5.0);
  const [minValuation, setMinValuation] = useState(20.0);
  const [companyPersonality, setCompanyPersonality] = useState("Visionary");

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
  const [stepDelay, setStepDelay] = useState(2000); // 2 seconds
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
          // Default to Silicon Valley Bank (usually index 2 or last depending on sort)
          const svb = data.find((b: BankAgentCard) => b.name.includes("Silicon Valley")) || data[0];
          setSelectedBank(svb);
        }
      } catch (err) {
        console.error("Error fetching banks:", err);
        // Fallback default configurations if backend endpoint is unavailable
        const defaultBanks: BankAgentCard[] = [
          {
            name: "Goldman Sachs",
            description: "Prestige bulge-bracket investment bank. Extremely rigorous, conservative underwriting, demands high equity ownership and substantial board control.",
            personality: "Conservative",
            risk_appetite: "Low",
            target_equity: 20.0,
            board_demand: 2,
            valuation_multiples: { SaaS: 5.0, FinTech: 4.5, Biotech: 4.0, DeepTech: 3.5 }
          },
          {
            name: "JP Morgan",
            description: "Global financial services leader. Seeks scalable business models with clear path to profitability. Balanced and milestone-driven negotiations.",
            personality: "Growth",
            risk_appetite: "Medium",
            target_equity: 15.0,
            board_demand: 1,
            valuation_multiples: { SaaS: 7.0, FinTech: 6.0, Biotech: 5.5, DeepTech: 5.0 }
          },
          {
            name: "Silicon Valley Bank",
            description: "Venture capital and innovation bank. Highly supportive of early-stage tech disruptions, accepts higher valuation multiples, faster execution, more founder-friendly board terms.",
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

  // Start the A2A simulation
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
  const activeAgent = turns % 2 === 1 ? "bank" : "company";
  const multipleForSector = selectedBank ? selectedBank.valuation_multiples[sector] || 5.0 : 5.0;
  const bankMaxValuation = fundingGoal * multipleForSector;

  return (
    <main className="bg-gradient-to-tr from-slate-50 via-sky-50 to-blue-50 min-h-screen text-slate-800 font-sans p-4 md:p-8">
      {/* Header Banner */}
      <header className="max-w-7xl mx-auto mb-8 flex flex-col md:flex-row items-center justify-between gap-4 border-b border-sky-100/80 pb-6">
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-r from-sky-500 to-blue-600 p-2.5 rounded-2xl text-white shadow-lg shadow-sky-500/30">
            <Sparkles className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h1 className="text-2xl font-bold bg-gradient-to-r from-sky-600 to-blue-800 bg-clip-text text-transparent">
              A2A Fundraising Negotiation Arena
            </h1>
            <p className="text-xs text-slate-500 font-medium">
              Autonomous Agent-to-Agent stateful contract negotiations powered by LangGraph & FastAPI
            </p>
          </div>
        </div>

        {/* Global Connection Badge */}
        <div className="flex items-center gap-2 bg-white/70 backdrop-blur border border-sky-200/50 py-1.5 px-3 rounded-full text-xs font-semibold text-sky-700">
          <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-ping"></span>
          Connected to API Server
        </div>
      </header>

      {/* Main Panel Layout Grid */}
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Config Panel (span-4) */}
        <section className="lg:col-span-4 flex flex-col gap-8">
          
          {/* Setup Config Card */}
          <div className="bg-white/80 backdrop-blur-md rounded-3xl border border-sky-100/80 p-6 shadow-xl shadow-sky-100/30">
            <div className="flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
              <Building className="w-5 h-5 text-sky-500" />
              <h2 className="font-bold text-slate-800">Startup Profile</h2>
            </div>
            
            <div className="flex flex-col gap-4 text-xs">
              <div>
                <label className="block text-slate-500 font-semibold mb-1">Company Name</label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  disabled={status === "ongoing"}
                  className="w-full bg-slate-50/50 border border-sky-100 rounded-xl px-3 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-500 font-semibold mb-1">Sector</label>
                  <select
                    value={sector}
                    onChange={(e) => setSector(e.target.value)}
                    disabled={status === "ongoing"}
                    className="w-full bg-slate-50/50 border border-sky-100 rounded-xl px-3 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                  >
                    <option value="SaaS">SaaS</option>
                    <option value="FinTech">FinTech</option>
                    <option value="Biotech">Biotech</option>
                    <option value="DeepTech">DeepTech</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-500 font-semibold mb-1">Agent Strategy</label>
                  <select
                    value={companyPersonality}
                    onChange={(e) => setCompanyPersonality(e.target.value)}
                    disabled={status === "ongoing"}
                    className="w-full bg-slate-50/50 border border-sky-100 rounded-xl px-3 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                  >
                    <option value="Visionary">Visionary</option>
                    <option value="Pragmatic">Pragmatic</option>
                    <option value="Aggressive">Aggressive</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-500 font-semibold mb-1">Funding Goal ($M)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={fundingGoal}
                    onChange={(e) => setFundingGoal(parseFloat(e.target.value) || 0)}
                    disabled={status === "ongoing"}
                    className="w-full bg-slate-50/50 border border-sky-100 rounded-xl px-3 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 font-semibold mb-1">Floor Valuation ($M)</label>
                  <input
                    type="number"
                    step="1.0"
                    value={minValuation}
                    onChange={(e) => setMinValuation(parseFloat(e.target.value) || 0)}
                    disabled={status === "ongoing"}
                    className="w-full bg-slate-50/50 border border-sky-100 rounded-xl px-3 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-500 font-semibold mb-1">Pitch Deck Summary</label>
                <textarea
                  rows={2}
                  value={pitch}
                  onChange={(e) => setPitch(e.target.value)}
                  disabled={status === "ongoing"}
                  className="w-full bg-slate-50/50 border border-sky-100 rounded-xl px-3 py-2 text-slate-700 resize-none focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                />
              </div>
            </div>
          </div>

          {/* Bank Selection Panel */}
          <div className="bg-white/80 backdrop-blur-md rounded-3xl border border-sky-100/80 p-6 shadow-xl shadow-sky-100/30 flex-1 flex flex-col">
            <div className="flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
              <Landmark className="w-5 h-5 text-indigo-500" />
              <h2 className="font-bold text-slate-800">Target Bank Card</h2>
            </div>

            {loadingBanks ? (
              <div className="flex-1 flex flex-col items-center justify-center py-8">
                <RefreshCw className="w-6 h-6 text-sky-500 animate-spin mb-2" />
                <p className="text-xs text-slate-400">Loading Agent Cards...</p>
              </div>
            ) : (
              <div className="flex flex-col gap-4 flex-1">
                {banks.map((bank) => {
                  const active = selectedBank?.name === bank.name;
                  const mult = bank.valuation_multiples[sector] || 5.0;
                  return (
                    <button
                      key={bank.name}
                      onClick={() => {
                        if (status !== "ongoing") setSelectedBank(bank);
                      }}
                      disabled={status === "ongoing"}
                      className={`text-left p-4 rounded-2xl border transition-all flex flex-col gap-2 ${
                        active
                          ? "bg-gradient-to-tr from-sky-50/60 to-blue-50 border-sky-300 shadow-md shadow-sky-100"
                          : "bg-slate-50/50 border-sky-100/40 hover:bg-slate-50 hover:border-sky-200"
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="font-bold text-sm text-slate-800">{bank.name}</span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                          bank.risk_appetite === "Low" 
                            ? "bg-slate-100 text-slate-600" 
                            : bank.risk_appetite === "Medium"
                            ? "bg-blue-50 text-blue-600"
                            : "bg-sky-100 text-sky-700"
                        }`}>
                          {bank.risk_appetite} Risk
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 leading-relaxed font-medium line-clamp-2">
                        {bank.description}
                      </p>
                      
                      <div className="grid grid-cols-3 gap-2 border-t border-sky-100/60 pt-2 text-[10px] font-semibold text-slate-400">
                        <div>Target EQ: <span className="text-slate-700">{bank.target_equity}%</span></div>
                        <div>Board: <span className="text-slate-700">{bank.board_demand} Seats</span></div>
                        <div>Multiple: <span className="text-indigo-600">{mult}x</span></div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Middle Column: Chat Arena (span-5) */}
        <section className="lg:col-span-5 flex flex-col min-h-[500px] lg:min-h-[650px] bg-white/80 backdrop-blur-md rounded-3xl border border-sky-100/80 p-6 shadow-xl shadow-sky-100/30">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
            <div className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-amber-500" />
              <h2 className="font-bold text-slate-800">Negotiation Arena</h2>
            </div>
            
            {/* Round Turn Badge */}
            {turns > 0 && (
              <div className="bg-sky-50 text-sky-700 border border-sky-200 text-xs px-2.5 py-1 rounded-full font-bold flex items-center gap-1.5 animate-pulse">
                <Clock className="w-3.5 h-3.5" />
                Round {turns}
              </div>
            )}
          </div>

          {/* Active Sim Speech Feed */}
          <div className="flex-1 overflow-y-auto pr-2 mb-4 space-y-6 max-h-[480px]">
            {chatMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 py-20 text-slate-400">
                <User className="w-10 h-10 text-sky-200 mb-2" />
                <p className="text-xs font-semibold text-slate-400">No simulation active.</p>
                <p className="text-[11px] text-slate-350 max-w-xs mt-1">
                  Pick a startup profile and bank, then click &quot;Start Negotiation&quot; to launch the turn-based AI simulation.
                </p>
              </div>
            ) : (
              chatMessages.map((msg, idx) => {
                const isCompany = msg.role === "company";
                const thought = thoughtLogs[idx];
                return (
                  <div key={idx} className="space-y-2">
                    {/* Render corresponding thought process log */}
                    {thought && (
                      <div className="flex items-start gap-1.5 px-3 max-w-[90%]">
                        <div className="bg-amber-100 text-amber-600 rounded-full p-1 text-[8px] font-bold mt-0.5">
                          💡
                        </div>
                        <div className="bg-amber-50/50 border border-amber-100 text-[10px] text-amber-700 italic rounded-xl px-3 py-2 leading-relaxed">
                          {thought.replace("[Company Agent Thought]: ", "").replace("[Bank Agent Thought]: ", "")}
                        </div>
                      </div>
                    )}

                    {/* Dialogue Speech Bubble */}
                    <div className={`flex ${isCompany ? "justify-start" : "justify-end"} w-full`}>
                      <div className={`max-w-[85%] rounded-2xl p-4 text-xs leading-relaxed shadow-sm border ${
                        isCompany 
                          ? "bg-sky-50/60 border-sky-100 rounded-tl-none" 
                          : "bg-indigo-50/50 border-indigo-100 rounded-tr-none text-right"
                      }`}>
                        <div className="font-bold text-[10px] uppercase tracking-wider mb-1 text-slate-400">
                          {isCompany ? companyName : selectedBank?.name}
                        </div>
                        <p className="text-slate-700 font-medium">{msg.content}</p>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            
            {/* Active Thinking State */}
            {isSimulating && status === "ongoing" && (
              <div className="flex items-center gap-2 p-3 bg-slate-50 border border-slate-100 rounded-xl max-w-[200px] animate-pulse">
                <span className="w-2 h-2 bg-sky-500 rounded-full animate-bounce"></span>
                <span className="w-2 h-2 bg-sky-500 rounded-full animate-bounce delay-100"></span>
                <span className="w-2 h-2 bg-sky-500 rounded-full animate-bounce delay-200"></span>
                <span className="text-[10px] text-slate-400 font-semibold">
                  {activeAgent === "company" ? companyName : selectedBank?.name} Agent reasoning...
                </span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Action Trigger Buttons */}
          <div className="border-t border-slate-100 pt-4 flex flex-col gap-4 mt-auto">
            {errorMsg && (
              <div className="bg-red-50 border border-red-200 text-red-600 text-xs py-2 px-3 rounded-xl flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                {errorMsg}
              </div>
            )}

            {/* Sim Control Speed Slider */}
            {status === "ongoing" && isAutomatic && (
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-100">
                <span className="text-[10px]">Autoplay turn delay:</span>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="1000"
                    max="5000"
                    step="500"
                    value={stepDelay}
                    onChange={(e) => setStepDelay(parseInt(e.target.value))}
                    className="w-24 accent-sky-500 h-1 bg-slate-200 rounded-full"
                  />
                  <span>{(stepDelay / 1000).toFixed(1)}s</span>
                </div>
              </div>
            )}

            <div className="flex items-center gap-3">
              {status === "idle" ? (
                <button
                  onClick={startSimulation}
                  disabled={!selectedBank}
                  className="flex-1 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white font-bold text-xs py-3 px-4 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-sky-500/25 transition-all disabled:opacity-50"
                >
                  <Play className="w-4 h-4" />
                  Start Negotiation Simulation
                </button>
              ) : (
                <>
                  <button
                    onClick={resetSimulation}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs py-3 px-4 rounded-xl flex items-center justify-center gap-1.5 transition-all"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Reset
                  </button>

                  {isAutomatic ? (
                    <button
                      onClick={() => setIsAutomatic(false)}
                      disabled={status !== "ongoing"}
                      className="flex-1 bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs py-3 px-4 rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-amber-500/20 transition-all disabled:opacity-50"
                    >
                      <Pause className="w-4 h-4" />
                      Pause Autoplay
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={() => setIsAutomatic(true)}
                        disabled={status !== "ongoing"}
                        className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs py-3 px-4 rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-500/20 transition-all disabled:opacity-50"
                      >
                        <Play className="w-4 h-4" />
                        Autoplay
                      </button>

                      <button
                        onClick={advanceTurn}
                        disabled={status !== "ongoing" || isSimulating}
                        className="flex-1 bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700 text-white font-bold text-xs py-3 px-4 rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-sky-500/25 transition-all disabled:opacity-50"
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

        {/* Right Column: Telemetry & Outcome Sheet (span-3) */}
        <section className="lg:col-span-3 flex flex-col gap-8">
          
          {/* Telemetry HUD */}
          <div className="bg-white/80 backdrop-blur-md rounded-3xl border border-sky-100/80 p-6 shadow-xl shadow-sky-100/30">
            <div className="flex items-center gap-2 mb-4 border-b border-slate-100 pb-3">
              <TrendingUp className="w-5 h-5 text-emerald-500" />
              <h2 className="font-bold text-slate-800">Negotiation Stats</h2>
            </div>

            <div className="space-y-6 text-xs">
              {/* Valuation Telemetry */}
              <div className="space-y-1">
                <div className="flex justify-between items-center text-slate-500 font-semibold">
                  <span>Pre-Money Valuation</span>
                  <span className="text-slate-800 text-sm font-bold">
                    {currentValuation > 0 ? `$${currentValuation.toFixed(2)}M` : "—"}
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div 
                    className="bg-gradient-to-r from-sky-400 to-blue-500 h-full transition-all duration-500"
                    style={{ width: `${Math.min(100, (currentValuation / (bankMaxValuation || 35)) * 100)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-slate-400 font-semibold">
                  <span>Min Floor: ${minValuation}M</span>
                  <span>Bank Limit: ${bankMaxValuation.toFixed(1)}M</span>
                </div>
              </div>

              {/* Equity Telemetry */}
              <div className="space-y-1">
                <div className="flex justify-between items-center text-slate-500 font-semibold">
                  <span>Equity Dilution</span>
                  <span className="text-slate-800 text-sm font-bold">
                    {currentEquity > 0 ? `${currentEquity.toFixed(2)}%` : "—"}
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div 
                    className="bg-indigo-500 h-full transition-all duration-500"
                    style={{ width: `${Math.min(100, (currentEquity / 35) * 100)}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-slate-400 font-semibold">
                  <span>0%</span>
                  <span>Target: {selectedBank?.target_equity}%</span>
                </div>
              </div>

              {/* Board Seats & Round Counts */}
              <div className="grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 text-center">
                <div className="bg-slate-50 border border-sky-100/50 p-3 rounded-2xl flex flex-col items-center justify-center">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Board Seats</span>
                  <span className="text-slate-800 font-extrabold text-lg flex items-center gap-1.5">
                    <ShieldCheck className="w-5 h-5 text-indigo-500" />
                    {boardSeats}
                  </span>
                </div>
                <div className="bg-slate-50 border border-sky-100/50 p-3 rounded-2xl flex flex-col items-center justify-center">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Total Turns</span>
                  <span className="text-slate-800 font-extrabold text-lg flex items-center gap-1.5">
                    <Clock className="w-5 h-5 text-sky-500" />
                    {turns}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Outcome Status / Term Sheet display */}
          <div className="flex-1 flex flex-col">
            {status === "idle" || status === "ongoing" ? (
              <div className="bg-slate-100/60 border border-slate-200 border-dashed rounded-3xl p-6 text-center text-slate-400 flex-1 flex flex-col items-center justify-center py-20">
                <FileText className="w-10 h-10 text-slate-300 mb-2" />
                <p className="text-xs font-bold uppercase tracking-wider">Awaiting Final Outcome</p>
                <p className="text-[11px] text-slate-350 max-w-xs mt-1 leading-relaxed">
                  Term Sheet will be generated here dynamically once both agents reach a binding agreement.
                </p>
              </div>
            ) : status === "accepted" ? (
              /* Agreement Signed Term Sheet */
              <div className="bg-gradient-to-tr from-sky-50 to-emerald-50/50 border-2 border-emerald-300 rounded-3xl p-6 shadow-xl shadow-emerald-100/50 flex-1 flex flex-col relative overflow-hidden">
                <div className="absolute right-0 top-0 bg-emerald-500 text-white text-[9px] font-black uppercase tracking-widest px-4 py-1.5 rotate-45 translate-x-3 translate-y-2 shadow-sm">
                  Signed
                </div>

                <div className="flex items-center gap-2 mb-4 border-b border-emerald-200/60 pb-3">
                  <CheckCircle className="w-5 h-5 text-emerald-500" />
                  <h2 className="font-black text-emerald-800 text-sm tracking-wide uppercase">Binding Term Sheet</h2>
                </div>

                <div className="space-y-4 text-xs font-semibold text-emerald-900 flex-1">
                  <div className="border-b border-emerald-100/60 pb-2">
                    <span className="text-[10px] text-emerald-600 block uppercase font-bold tracking-wider">Investee Entity</span>
                    <span className="text-slate-800 text-sm font-extrabold">{companyName}</span>
                  </div>

                  <div className="border-b border-emerald-100/60 pb-2">
                    <span className="text-[10px] text-emerald-600 block uppercase font-bold tracking-wider">Lead Investor</span>
                    <span className="text-slate-800 text-sm font-extrabold">{selectedBank?.name}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-4 border-b border-emerald-100/60 pb-2">
                    <div>
                      <span className="text-[10px] text-emerald-600 block uppercase font-bold tracking-wider">Capital Raised</span>
                      <span className="text-slate-800 text-sm font-black">${fundingGoal.toFixed(2)}M</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-emerald-600 block uppercase font-bold tracking-wider">Pre-Money Valuation</span>
                      <span className="text-indigo-600 text-sm font-black">${currentValuation.toFixed(2)}M</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 border-b border-emerald-100/60 pb-2">
                    <div>
                      <span className="text-[10px] text-emerald-600 block uppercase font-bold tracking-wider">Equity Allocation</span>
                      <span className="text-slate-800 text-sm font-extrabold">{currentEquity.toFixed(2)}%</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-emerald-600 block uppercase font-bold tracking-wider">Board Representation</span>
                      <span className="text-slate-800 text-sm font-extrabold">{boardSeats} Seat(s)</span>
                    </div>
                  </div>

                  <p className="text-[10px] text-emerald-600/70 font-medium italic mt-auto border-t border-emerald-100/60 pt-4 leading-relaxed">
                    This document certifies mutual contract acceptance reached automatically by A2A agents on turn {turns}.
                  </p>
                </div>
              </div>
            ) : (
              /* Deal Failed (rejected or walked away) */
              <div className="bg-red-50 border border-red-200 rounded-3xl p-6 shadow-xl shadow-red-100/50 flex-1 flex flex-col">
                <div className="flex items-center gap-2 mb-4 border-b border-red-200 pb-3">
                  <XCircle className="w-5 h-5 text-red-500" />
                  <h2 className="font-bold text-red-800">Negotiation Deadlock</h2>
                </div>

                <div className="space-y-4 text-xs font-semibold text-slate-700 flex-1 flex flex-col justify-between">
                  <div className="space-y-2">
                    <p className="text-red-700 font-bold leading-relaxed">
                      Deal failed to close. The agents concluded the negotiation with status <span className="underline uppercase">{status}</span>.
                    </p>
                    <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                      This happens when the valuation gaps remain outside the bank&apos;s maximum multiple threshold (${bankMaxValuation.toFixed(1)}M) or when the startup refuses to dilute past its floor terms.
                    </p>
                  </div>

                  <div className="bg-white border border-red-100 p-4 rounded-2xl shadow-sm text-center">
                    <span className="text-[9px] text-slate-400 block uppercase font-bold tracking-wider mb-1">Last Proposed Valuation</span>
                    <span className="text-red-600 text-lg font-extrabold">${currentValuation.toFixed(2)}M</span>
                    <span className="text-[10px] text-slate-400 block font-semibold mt-1">({currentEquity.toFixed(2)}% Equity dilution)</span>
                  </div>

                  <button
                    onClick={resetSimulation}
                    className="w-full bg-red-100 hover:bg-red-200 text-red-700 font-bold text-xs py-2.5 px-4 rounded-xl transition-all"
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
