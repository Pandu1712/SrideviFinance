import { toast as sonnerToast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useLine } from "@/contexts/LineContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  Users, IndianRupee, FileText, TrendingUp, Search, MapPin, ArrowRight, AlertCircle, Calendar,
  ArrowRightLeft, Banknote, Calculator, Scale, Info, Map as MapIcon, Database
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { db } from "@/lib/firebase";
import { collection, getDocs, getDocsFromServer, query, where, onSnapshot } from "firebase/firestore";
import { formatCurrency, formatDate } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CustomDatePicker } from "@/components/ui/CustomDatePicker";
import DailyReconciliation from "@/components/DailyReconciliation";
import {
  DashboardHistory, isCollection, isHistoryFresh, loadHistory, newCutoff, postingTotal, saveHistory, sixMonthsAgo, sumByDay
} from "@/lib/dashboardHistory";

const StatCard = ({ title, value, icon, color, trend, index }: { title: string; value: string | number; icon: React.ReactNode; color: string; trend?: string; index: number }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay: index * 0.1, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
  >
    <Card className="bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl border border-white/40 dark:border-slate-800/40 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.05)] dark:shadow-[0_10px_40px_-15px_rgba(0,0,0,0.4)] hover:shadow-[0_20px_60px_-10px_rgba(0,0,0,0.1)] dark:hover:shadow-[0_20px_60px_-10px_rgba(0,0,0,0.5)] hover:-translate-y-1.5 transition-all duration-500 group overflow-hidden relative">
      <div className={`absolute -right-4 -top-4 w-24 h-24 blur-3xl rounded-full opacity-0 group-hover:opacity-20 transition-opacity duration-700 ${color.includes('bg-') ? color : 'bg-primary'}`} />
      
      <CardContent className="flex items-center gap-5 p-7 relative z-10">
        <div className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl shadow-xl shadow-slate-200 dark:shadow-none transition-all duration-500 group-hover:scale-110 group-hover:shadow-2xl ${color} border border-white/20`}>
          {icon}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400 group-hover:text-slate-500 transition-colors">{title}</p>
          <div className="flex items-baseline gap-2 mt-1">
            <h3 className="text-xl font-black tracking-tight text-slate-900 dark:text-white leading-none">{value}</h3>
          </div>
        </div>
      </CardContent>
    </Card>
  </motion.div>
);

const Dashboard = () => {
  const { language } = useLanguage();
  const localTranslations = {
    en: {
      portfolioRegistry: "Portfolio Registry",
      recoveryToday: "Recovery Today",
      deficitCount: "Deficit Count",
      recoveryAnalytics: "Dynamic Recovery Analytics",
      recoveredAmount: "Recovered Amount",
      switchLine: "Switch Logistics Line",
      neuralPulse: "Neural Pulse Active",
      fullTimeline: "Full Timeline",
      monthlyAudit: "Monthly Audit",
      annualView: "Annual View",
      timeline: "Timeline",
      activeAccounts: "Active Accounts",
      combinedView: "Combined View",
      viewReconciliationFor: "Viewing reconciliation for:",
      personnelForce: "Personnel Force",
      activePortfolio: "Active Portfolio",
      globalRecovery: "Global Recovery",
      historyLoading: "Loading older totals...",
      historyFailed: "Older totals could not be updated. The total may be incomplete.",
      historyAsOf: "Older days updated:",
      refresh: "Refresh"
    },
    te: {
      portfolioRegistry: "ఖాతాల సంఖ్య",
      recoveryToday: "నేటి వసూలు",
      deficitCount: "మిగిలిన వసూళ్లు (Deficit)",
      recoveryAnalytics: "రికవరీ విశ్లేషణ",
      recoveredAmount: "వసూలైన మొత్తం",
      switchLine: "లైన్ మార్చండి",
      neuralPulse: "యాక్టివ్‌గా ఉంది",
      fullTimeline: "పూర్తి టైమ్‌లైన్",
      monthlyAudit: "నెలవారీ ఆడిట్",
      annualView: "సంవత్సర వీక్షణ",
      timeline: "టైమ్‌లైన్",
      activeAccounts: "యాక్టివ్ ఖాతాలు",
      combinedView: "సమ్మేళన వీక్షణ (Combined)",
      viewReconciliationFor: "రికాన్సిలియేషన్ వీక్షణ:",
      personnelForce: "సిబ్బంది సంఖ్య (Staff)",
      activePortfolio: "యాక్టివ్ పోర్ట్‌ఫోలియో",
      globalRecovery: "మొత్తం వసూలు (Global)",
      historyLoading: "పాత మొత్తాలు లోడ్ అవుతున్నాయి...",
      historyFailed: "పాత మొత్తాలు అప్‌డేట్ కాలేదు. మొత్తం పూర్తిగా ఉండకపోవచ్చు.",
      historyAsOf: "పాత రోజుల అప్‌డేట్:",
      refresh: "రిఫ్రెష్"
    }
  };
  const tLocal = (key) => {
    const lang = language === "te" ? "te" : "en";
    return localTranslations[lang][key] || localTranslations.en[key];
  };

  const { userData } = useAuth();
  const { selectedLineId, setSelectedLineId, lines } = useLine();
  const [todayCollectionsByLine, setTodayCollectionsByLine] = useState<Record<string, number>>({});
  const [accountCountsByLine, setAccountCountsByLine] = useState<Record<string, number>>({});
  const [activeTabLineId, setActiveTabLineId] = useState<string | null>(null);
  const [stats, setStats] = useState({
    totalAdmins: 0,
    totalAgents: 0,
    totalAccounts: 0,
    totalCollection: 0,
    totalSpent: 0,
    projectedProfit: 0,
    totalBalance: 0,
    dailyCollection: 0,
    pendingAmount: 0,
    assignedAccounts: 0,
    todayCollection: 0,
    pendingAccounts: 0,
  });

  const [timeFilter, setTimeFilter] = useState("all");
  const [chartData, setChartData] = useState<any[]>([]);
  const [recentPostings, setRecentPostings] = useState<any[]>([]);
  const [currentDate, setCurrentDate] = useState(new Date().toISOString().split("T")[0]);
  const [streamDate, setStreamDate] = useState(new Date().toISOString().split("T")[0]);

  useEffect(() => {
    if (!userData) return;

    let unsubscribeAccounts: (() => void) | null = null;
    let unsubscribeAgents: (() => void) | null = null;
    let unsubscribeAdmins: (() => void) | null = null;

    const dateObj = new Date(currentDate);
    const startOfMonth = new Date(dateObj.getFullYear(), dateObj.getMonth(), 1).toISOString().split("T")[0];
    const startOfYear = new Date(dateObj.getFullYear(), 0, 1).toISOString().split("T")[0];

    const setupListeners = () => {
      const activeLineId = selectedLineId;

      // 2. ROLE-SPECIFIC LISTENERS
      if (userData.role === "super_admin") {
        let accountsRef: any = collection(db, "accounts");
        if (activeLineId) accountsRef = query(accountsRef, where("lineId", "==", activeLineId));

        unsubscribeAccounts = onSnapshot(accountsRef, (snapshot) => {
          let spent = 0; let balance = 0; let expected = 0; let totalAcc = 0;
          const countByLine: Record<string, number> = {};
          snapshot.forEach(d => {
            const acc = d.data();
            const isDeleted = acc.status === "deleted";
            if (!isDeleted) {
              totalAcc++;
              if (acc.lineId) {
                countByLine[acc.lineId] = (countByLine[acc.lineId] || 0) + 1;
              }
            }
            const isMatch = timeFilter === "all" || (timeFilter === "month" && acc.startDate >= startOfMonth) || (timeFilter === "year" && acc.startDate >= startOfYear);
            if (isMatch) { 
              spent += (acc.loanAmount || 0); 
              balance += (acc.balance || 0); 
              expected += (acc.totalAmount || 0); 
            }
          });
          setAccountCountsByLine(countByLine);
          setStats(prev => ({ ...prev, totalAccounts: totalAcc, totalSpent: spent, totalBalance: balance, projectedProfit: expected - spent }));
        });

        // Fetch total agents and admins for super_admin
        unsubscribeAgents = onSnapshot(query(collection(db, "users"), where("role", "==", "agent")), (s) => setStats(prev => ({ ...prev, totalAgents: s.size })));
        unsubscribeAdmins = onSnapshot(query(collection(db, "users"), where("role", "==", "admin")), (s) => setStats(prev => ({ ...prev, totalAdmins: s.size })));
      } else if (userData.role === "admin" || userData.role === "partner") {
        let accountsRef: any = collection(db, "accounts");
        accountsRef = query(accountsRef, where("adminId", "==", userData.uid));
        if (activeLineId) accountsRef = query(accountsRef, where("lineId", "==", activeLineId));

        const agentsQ = query(collection(db, "users"), where("role", "==", "agent"), where("adminId", "==", userData.uid));
        unsubscribeAgents = onSnapshot(agentsQ, (s) => setStats(prev => ({ ...prev, totalAgents: s.size })));

        unsubscribeAccounts = onSnapshot(accountsRef, (snapshot) => {
          let pending = 0;
          let activeCount = 0;
          const countByLine: Record<string, number> = {};
          snapshot.forEach(d => {
            const acc = d.data();
            if (acc.status !== "deleted") {
              activeCount++;
              pending += acc.balance || 0;
              if (acc.lineId) {
                countByLine[acc.lineId] = (countByLine[acc.lineId] || 0) + 1;
              }
            }
          });
          setAccountCountsByLine(countByLine);
          setStats(prev => ({ ...prev, totalAccounts: activeCount, pendingAmount: pending }));
        });
      } else if (userData.role === "agent") {
        let assignedLineIds = userData.lineIds || (userData.lineId ? [userData.lineId] : []);
        let accQuery = selectedLineId ? query(collection(db, "accounts"), where("lineId", "==", selectedLineId)) : query(collection(db, "accounts"), where("lineId", "in", assignedLineIds));
        
        unsubscribeAccounts = onSnapshot(accQuery, (snapshot) => {
           let pendingCount = 0;
           let assignedCount = 0;
           const countByLine: Record<string, number> = {};
           snapshot.forEach(d => {
             const acc = d.data();
             if (acc.status !== "deleted") {
               assignedCount++;
               if (acc.balance > 0) pendingCount++;
               if (acc.lineId) {
                 countByLine[acc.lineId] = (countByLine[acc.lineId] || 0) + 1;
               }
             }
           });
           setAccountCountsByLine(countByLine);
           setStats(prev => ({ ...prev, assignedAccounts: assignedCount, pendingAccounts: pendingCount }));
        });
      }
    };

    setupListeners();
    return () => {
      if (unsubscribeAccounts) unsubscribeAccounts();
      if (unsubscribeAgents) unsubscribeAgents();
      if (unsubscribeAdmins) unsubscribeAdmins();
    };
  }, [userData, timeFilter, selectedLineId, currentDate]);

  // Six-month totals are only shown to office roles with a line open. Every other
  // view needs just the selected day.
  const needsHistory = !!userData && userData.role !== "agent" && !!selectedLineId;

  const [history, setHistory] = useState<DashboardHistory | null>(null);
  const [historyRefresh, setHistoryRefresh] = useState(0);
  const handledRefresh = useRef(0);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState(false);
  const [livePostings, setLivePostings] = useState<{ key: string; list: any[] }>({ key: "", list: [] });
  const [streamPostings, setStreamPostings] = useState<{ key: string; list: any[] }>({ key: "", list: [] });
  const [adminIds, setAdminIds] = useState<Set<string>>(new Set());

  // Older days: read once a week per line (or on Refresh), then kept as day totals.
  useEffect(() => {
    setHistoryError(false);
    setHistoryLoading(false);
    if (!needsHistory || !userData || !selectedLineId) {
      setHistory(null);
      return;
    }
    const saved = loadHistory(userData.uid, selectedLineId);
    // Until older days are loaded, start with an empty history so recent days still show.
    setHistory(saved || { cutoff: newCutoff(), savedAt: 0, days: {} });
    const refreshAsked = historyRefresh !== handledRefresh.current;
    handledRefresh.current = historyRefresh;
    if (saved && isHistoryFresh(saved) && !refreshAsked) return;

    let cancelled = false;
    const cutoff = newCutoff();
    setHistoryLoading(true);
    getDocsFromServer(query(
      collection(db, "postings"),
      where("lineId", "==", selectedLineId),
      where("date", ">=", sixMonthsAgo()),
      where("date", "<", cutoff)
    )).then(snap => {
      const next = { cutoff, savedAt: Date.now(), days: sumByDay(snap.docs.map(d => d.data())) };
      saveHistory(userData.uid, selectedLineId, next);
      if (!cancelled) setHistory(next);
    }).catch(err => {
      console.error("Dashboard history fail:", err);
      if (!cancelled) setHistoryError(true);
    }).finally(() => {
      if (!cancelled) setHistoryLoading(false);
    });
    return () => { cancelled = true; };
  }, [needsHistory, userData, selectedLineId, historyRefresh]);

  // Recent days, live.
  const historyCutoff = needsHistory ? history?.cutoff : undefined;
  const liveKey = `${selectedLineId || "all"}|${needsHistory ? `from:${historyCutoff}` : currentDate}`;
  useEffect(() => {
    if (!userData || (needsHistory && !historyCutoff)) return;
    const filters = [
      ...(selectedLineId ? [where("lineId", "==", selectedLineId)] : []),
      needsHistory ? where("date", ">=", historyCutoff) : where("date", "==", currentDate),
    ];
    return onSnapshot(query(collection(db, "postings"), ...filters), snap => {
      setLivePostings({ key: liveKey, list: snap.docs.map(d => ({ id: d.id, ...d.data() as any })) });
    }, err => console.error("Dashboard postings fail:", err));
  }, [userData, selectedLineId, needsHistory, historyCutoff, needsHistory ? "" : currentDate]);

  // The stream needs its own query only for a day the live query does not cover.
  const streamIsLive = needsHistory ? !!historyCutoff && streamDate >= historyCutoff : streamDate === currentDate;
  const streamKey = `${selectedLineId}|${streamDate}`;
  useEffect(() => {
    if (!userData || !selectedLineId || streamIsLive) return;
    return onSnapshot(query(
      collection(db, "postings"),
      where("lineId", "==", selectedLineId),
      where("date", "==", streamDate)
    ), snap => {
      setStreamPostings({ key: streamKey, list: snap.docs.map(d => ({ id: d.id, ...d.data() as any })) });
    }, err => console.error("Dashboard stream fail:", err));
  }, [userData, selectedLineId, streamDate, streamIsLive]);

  // Only agents' figures depend on who is an admin (old postings lack a role).
  useEffect(() => {
    if (userData?.role !== "agent") return;
    getDocs(query(collection(db, "users"), where("role", "in", ["admin", "super_admin"])))
      .then(snap => setAdminIds(new Set(snap.docs.map(d => d.id))))
      .catch(err => console.error("Dashboard admins fail:", err));
  }, [userData]);

  // Work out the figures from the day totals and the live postings.
  useEffect(() => {
    if (!userData) return;
    // Ignore postings that belong to the previously selected line or date.
    const live = livePostings.key === liveKey ? livePostings.list : [];

    const todayColByLine: Record<string, number> = {};
    let agentToday = 0;
    live.forEach(p => {
      if (p.date !== currentDate || !isCollection(p)) return;
      const total = postingTotal(p);
      if (p.lineId) todayColByLine[p.lineId] = (todayColByLine[p.lineId] || 0) + total;
      const byAdmin = p.collectedByRole === "super_admin" || p.collectedByRole === "admin" ||
        (p.collectedByRole !== "agent" && adminIds.has(p.collectedById));
      if (!byAdmin) agentToday += total;
    });
    setTodayCollectionsByLine(todayColByLine);

    const stream = streamIsLive ? live : (streamPostings.key === streamKey ? streamPostings.list : []);
    setRecentPostings(stream
      .filter(p => p.date === streamDate)
      .sort((a, b) => (b.createdAt || b.date || "").localeCompare(a.createdAt || a.date || "")));

    if (userData.role === "agent") {
      setStats(prev => ({ ...prev, todayCollection: agentToday }));
      return;
    }
    if (!needsHistory) return;

    const dateObj = new Date(currentDate);
    const startOfMonth = new Date(dateObj.getFullYear(), dateObj.getMonth(), 1).toISOString().split("T")[0];
    const startOfYear = new Date(dateObj.getFullYear(), 0, 1).toISOString().split("T")[0];
    const from = sixMonthsAgo();
    const days = { ...(history?.days || {}), ...sumByDay(live) };
    let totalCol = 0;
    const byMonth: Record<string, number> = {};
    Object.entries(days).forEach(([date, [total]]) => {
      if (date < from) return;
      if (timeFilter === "all" || (timeFilter === "month" && date >= startOfMonth) || (timeFilter === "year" && date >= startOfYear)) {
        totalCol += total;
      }
      const month = date.substring(0, 7);
      byMonth[month] = (byMonth[month] || 0) + total;
    });
    if (userData.role === "super_admin") {
      setChartData(Object.keys(byMonth).sort().slice(-12).map(k => ({ date: k, collected: byMonth[k] })));
      setStats(prev => ({ ...prev, totalCollection: totalCol }));
    } else {
      setStats(prev => ({ ...prev, dailyCollection: totalCol }));
    }
  }, [userData, livePostings, streamPostings, history, adminIds, needsHistory, liveKey, streamKey, streamIsLive, currentDate, streamDate, timeFilter]);

  const activeLine = lines.find(l => l.id === selectedLineId);
  const activeLineName = activeLine?.name || "Sridevi Finance";
  const activeLineNumber = activeLine?.number;

  return (
    <div className="max-w-7xl mx-auto space-y-10 animate-slide-up pb-10">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between px-2">
        <div className="relative">
          <div className="absolute -left-4 top-0 bottom-0 w-1 bg-amber-500 rounded-full opacity-50" />
          <h1 className="text-4xl md:text-5xl font-black tracking-tighter text-slate-900 dark:text-white uppercase italic leading-none">
            {activeLineName}
          </h1>
          <div className="flex items-center gap-3 mt-3">
            <div className="flex items-center gap-1.5 px-3 py-1 bg-slate-900 text-white rounded-lg text-[10px] font-black uppercase tracking-widest shadow-lg shadow-slate-200">
               <MapPin size={12} className="text-amber-500" />
               {activeLineNumber || "MASTER"}
            </div>
            <p className="text-slate-400 font-black uppercase tracking-[0.3em] text-[10px]">
              {activeLineNumber ? "Operative Intelligence" : "Enterprise Matrix"}
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          {(userData?.role === "super_admin" || userData?.role === "admin" || userData?.role === "partner") && (
            <Button 
              variant="outline" 
              onClick={() => {
                setSelectedLineId(null);
                localStorage.removeItem("lineSelectedOnce");
                window.location.reload();
              }}
              className="h-10 rounded-xl bg-white border-slate-200 text-slate-600 font-bold text-[10px] uppercase tracking-widest px-4 shadow-sm hover:bg-slate-50"
            >
              <ArrowRightLeft className="h-4 w-4 mr-2" /> {tLocal("switchLine")}
            </Button>
          )}
          <div className="flex items-center gap-2 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-100 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest shadow-sm">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            {tLocal("neuralPulse")}
          </div>
          
          <CustomDatePicker value={currentDate} onChange={setCurrentDate} />
        </div>
      </div>

      <div className="space-y-10">
        {userData && (
          <div className="space-y-6">
            {selectedLineId !== null && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {userData.role === 'agent' ? (
                    <>
                      <StatCard index={0} title={tLocal("portfolioRegistry")} value={stats.assignedAccounts} icon={<FileText className="h-7 w-7 text-white" />} color="bg-slate-900" />
                      <StatCard index={1} title={tLocal("recoveryToday")} value={formatCurrency(stats.todayCollection)} icon={<IndianRupee className="h-7 w-7 text-white" />} color="premium-gradient" />
                      <StatCard index={2} title={tLocal("deficitCount")} value={stats.pendingAccounts} icon={<AlertCircle size={24} className="text-white" />} color="bg-rose-600" />
                    </>
                  ) : (
                    <>
                      <StatCard index={0} title={tLocal("personnelForce")} value={stats.totalAgents + stats.totalAdmins} icon={<Users className="h-7 w-7 text-white" />} color="bg-slate-900" />
                      <StatCard index={1} title={tLocal("activePortfolio")} value={stats.totalAccounts} icon={<FileText className="h-7 w-7 text-white" />} color="premium-gradient" />
                      <StatCard index={2} title={tLocal("globalRecovery")} value={formatCurrency(userData.role === 'super_admin' ? stats.totalCollection : stats.dailyCollection)} icon={<IndianRupee className="h-7 w-7 text-white" />} color="bg-[#5f259f]" />
                    </>
                  )}
                </div>

                <div className="grid gap-6 lg:grid-cols-3">
                  <Card className="lg:col-span-2 glass-card border-none shadow-2xl relative overflow-hidden">
                    <div className="absolute top-6 right-8 p-0 z-20">
                       <Select value={timeFilter} onValueChange={setTimeFilter}>
                          <SelectTrigger className="w-[140px] bg-slate-100/50 backdrop-blur-sm border-none font-black text-[9px] uppercase tracking-widest h-8 rounded-lg">
                             <SelectValue placeholder={tLocal("timeline")} />
                          </SelectTrigger>
                          <SelectContent className="rounded-xl border-none shadow-2xl">
                             <SelectItem value="all">{tLocal("fullTimeline")}</SelectItem>
                             <SelectItem value="month">{tLocal("monthlyAudit")}</SelectItem>
                             <SelectItem value="year">{tLocal("annualView")}</SelectItem>
                          </SelectContent>
                       </Select>
                    </div>
                    <CardHeader className="pb-8">
                      <CardTitle className="text-2xl font-black flex items-center gap-2 uppercase tracking-tighter italic">
                        <TrendingUp className="h-6 w-6 text-accent" />
                        {tLocal("recoveryAnalytics")}
                      </CardTitle>
                      {needsHistory && (
                        <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400">
                          <span className={historyError ? "text-rose-600" : ""}>
                            {historyLoading
                              ? tLocal("historyLoading")
                              : historyError
                                ? tLocal("historyFailed")
                                : history?.savedAt
                                  ? `${tLocal("historyAsOf")} ${new Date(history.savedAt).toLocaleString("en-IN")}`
                                  : ""}
                          </span>
                          <button
                            type="button"
                            disabled={historyLoading}
                            onClick={() => setHistoryRefresh(n => n + 1)}
                            className="underline text-slate-600 disabled:opacity-50"
                          >
                            {tLocal("refresh")}
                          </button>
                        </div>
                      )}
                    </CardHeader>
                    <CardContent>
                      <div className="h-[350px] w-full">
                        {chartData.length > 0 ? (
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                              <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 900, fill: '#94a3b8' }} />
                              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} tickFormatter={(v) => `₹${v/1000}k`} />
                              <Tooltip 
                                contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 40px rgba(0,0,0,0.1)', padding: '16px' }}
                                itemStyle={{ fontWeight: 900, fontSize: '12px', textTransform: 'uppercase' }}
                              />
                              <Bar dataKey="collected" name={tLocal("recoveredAmount")} fill="#0f172a" radius={[6, 6, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        ) : (
                          <div className="flex h-full items-center justify-center text-slate-400 font-bold uppercase tracking-widest text-[10px]">
                            Initializing Telemetry Data...
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="glass-card border-none shadow-2xl overflow-hidden flex flex-col">
                    <CardHeader className="border-b border-slate-100 bg-slate-50/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <CardTitle className="text-sm font-black flex items-center gap-2 uppercase tracking-widest italic whitespace-nowrap">
                        <Database size={16} className="text-accent" />
                        Recovery Stream
                      </CardTitle>
                      <CustomDatePicker value={streamDate} onChange={setStreamDate} />
                    </CardHeader>
                    <CardContent className="p-0 flex-1 overflow-y-auto">
                       <div className="divide-y divide-slate-100 dark:divide-slate-800">
                          {recentPostings.filter(p => p.date === streamDate).length === 0 ? (
                            <div className="p-10 text-center text-slate-400 font-bold uppercase text-[10px] tracking-widest">
                              No transactions for this date
                            </div>
                          ) : recentPostings
                              .filter(p => p.date === streamDate)
                              .map((p: any) => (
                            <div key={p.id} className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors flex justify-between items-center group">
                               <div>
                                  <p className="text-[10px] font-black text-slate-900 dark:text-white uppercase">{p.memberName}</p>
                                  <p className="text-[8px] font-bold text-slate-400 uppercase tracking-tighter">#{p.accountNo} • {formatDate(p.date)}</p>
                               </div>
                               <div className="text-right">
                                  <p className="text-xs font-black text-emerald-600">+{formatCurrency(p.amount)}</p>
                                  <Badge className="text-[7px] h-4 bg-slate-100 text-slate-500 border-none font-black uppercase">
                                    {(p.collectedByRole || 'Agent').replace('_', ' ')} {p.status || 'Collection'}
                                  </Badge>
                               </div>
                            </div>
                          ))}
                       </div>
                    </CardContent>
                  </Card>
                </div>
              </>
            )}

            {selectedLineId === null && (
              <div className="space-y-6 pt-6 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-black uppercase tracking-widest italic text-slate-900 dark:text-white flex items-center gap-2">
                    <Database className="h-5 w-5 text-amber-500" />
                    Operative Channels
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {/* Master / Combined Card */}
                  <motion.div
                    whileHover={{ y: -4 }}
                    onClick={() => setActiveTabLineId(null)}
                    className={`cursor-pointer p-6 rounded-2xl border transition-all duration-300 ${
                      activeTabLineId === null
                        ? "border-amber-500 bg-amber-500/[0.08] shadow-[0_0_20px_rgba(245,158,11,0.15)] dark:bg-amber-500/[0.04]"
                        : "border-slate-250 dark:border-slate-800 bg-white/50 dark:bg-slate-900/40 hover:border-slate-350 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-[10px] font-black uppercase tracking-widest text-amber-600 dark:text-amber-500">MASTER</span>
                      <Badge className="bg-amber-500 text-white border-none text-[8px] font-bold">ALL</Badge>
                    </div>
                    <h3 className="text-lg font-black uppercase italic tracking-tighter text-slate-900 dark:text-white">{tLocal("combinedView")}</h3>
                    <div className="mt-4 space-y-2">
                      <div className="flex justify-between text-[10px] font-bold text-slate-550 uppercase tracking-tighter">
                        <span>{tLocal("recoveryToday")}</span>
                        <span className="text-emerald-600 font-black">+{formatCurrency(Object.values(todayCollectionsByLine).reduce((a, b) => a + b, 0))}</span>
                      </div>
                      <div className="flex justify-between text-[10px] font-bold text-slate-550 uppercase tracking-tighter">
                        <span>{tLocal("activeAccounts")}</span>
                        <span className="text-slate-900 dark:text-white font-black">{stats.totalAccounts}</span>
                      </div>
                    </div>
                  </motion.div>

                  {/* Individual Lines */}
                  {lines.map((line) => {
                    const lineTodayCol = todayCollectionsByLine[line.id] || 0;
                    const lineAccCount = accountCountsByLine[line.id] || 0;
                    const isActive = activeTabLineId === line.id;
                    return (
                      <motion.div
                        key={line.id}
                        whileHover={{ y: -4 }}
                        onClick={() => setActiveTabLineId(line.id)}
                        className={`cursor-pointer p-6 rounded-2xl border transition-all duration-300 ${
                          isActive
                            ? "border-amber-500 bg-amber-500/[0.08] shadow-[0_0_20px_rgba(245,158,11,0.15)] dark:bg-amber-500/[0.04]"
                            : "border-slate-250 dark:border-slate-800 bg-white/50 dark:bg-slate-900/40 hover:border-slate-350 dark:hover:border-slate-700"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-4">
                          <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">{line.number || "LINE"}</span>
                          <Badge className="bg-slate-100 dark:bg-slate-800 text-slate-500 border-none text-[8px] font-bold">CH</Badge>
                        </div>
                        <h3 className="text-lg font-black uppercase italic tracking-tighter text-slate-900 dark:text-white truncate">{line.name}</h3>
                        <div className="mt-4 space-y-2">
                          <div className="flex justify-between text-[10px] font-bold text-slate-550 uppercase tracking-tighter">
                            <span>{tLocal("recoveryToday")}</span>
                            <span className="text-emerald-600 font-black">+{formatCurrency(lineTodayCol)}</span>
                          </div>
                          <div className="flex justify-between text-[10px] font-bold text-slate-555 uppercase tracking-tighter">
                            <span>{tLocal("activeAccounts")}</span>
                            <span className="text-slate-900 dark:text-white font-black">{lineAccCount}</span>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>

                {/* Daily Shift Reconciliation widget for selected line */}
                <div className="pt-8 border-t border-slate-200 dark:border-slate-800 mt-8">
                  <div className="p-4 bg-amber-500/5 border border-amber-500/10 rounded-2xl mb-6 text-[10px] font-black uppercase tracking-widest text-amber-600 dark:text-amber-500">
                    {tLocal("viewReconciliationFor")} {activeTabLineId ? lines.find(l => l.id === activeTabLineId)?.name : "Combined Portfolio"}
                  </div>
                  <DailyReconciliation lineId={activeTabLineId} targetDate={currentDate} />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
