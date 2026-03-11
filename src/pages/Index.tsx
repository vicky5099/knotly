import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { format, isSameDay, isSameMonth, isSameYear, startOfMonth, addMonths, subMonths } from "date-fns";
import { CalendarIcon, Plus, Trash2, TrendingUp, TrendingDown, Tag, MoreVertical, Pencil, RefreshCw, XCircle, CheckCircle2, ChevronDown, ArrowUp, Grid3X3, X, Check, GripVertical } from "lucide-react";
import HamburgerMenu from "@/components/HamburgerMenu";
import { loadTransactions, saveTransactions, exportJSON, exportCSV, importJSON, type TransactionRecord } from "@/lib/ledgerStorage";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { ProfitCalendar } from "@/components/ProfitCalendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, LineChart, Line, CartesianGrid, PieChart, Pie, AreaChart, Area, Legend, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis } from "recharts";

const CATEGORY_COLORS: Record<string, string> = {
  sales: "#10b981",
  purchase: "#3b82f6",
  food: "#f97316",
  transport: "#8b5cf6",
  utilities: "#eab308",
  rent: "#f43f5e",
  other: "#6b7280",
};

type FilterMode = "all" | "daily" | "monthly" | "yearly";

const CATEGORIES = [
  { value: "sales", label: "Sales", color: "bg-emerald-500/15 text-emerald-700 border-emerald-500/30" },
  { value: "purchase", label: "Purchase", color: "bg-blue-500/15 text-blue-700 border-blue-500/30" },
  { value: "food", label: "Food", color: "bg-orange-500/15 text-orange-700 border-orange-500/30" },
  { value: "transport", label: "Transport", color: "bg-violet-500/15 text-violet-700 border-violet-500/30" },
  { value: "utilities", label: "Utilities", color: "bg-yellow-500/15 text-yellow-700 border-yellow-500/30" },
  { value: "rent", label: "Rent", color: "bg-rose-500/15 text-rose-700 border-rose-500/30" },
  { value: "other", label: "Other", color: "bg-muted text-muted-foreground border-border" },
] as const;

type Category = typeof CATEGORIES[number]["value"];

interface Transaction {
  id: string;
  date: Date;
  name: string;
  amount: number;
  expenses: number;
  category: Category;
}

const LiveClock = () => {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <p className="text-[9px] text-muted-foreground/50 mt-0.5 tabular-nums">
      {format(now, "h:mm:ss a")}
    </p>
  );
};

const Index = () => {
  const { toast } = useToast();
  const [clearAllOpen, setClearAllOpen] = useState(false);
  const [justCleared, setJustCleared] = useState(false);
  const [justSynced, setJustSynced] = useState(false);

  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    const records = loadTransactions();
    return records.map((t) => ({ ...t, date: new Date(t.date), category: t.category as Category }));
  });

  const [lastSaved, setLastSaved] = useState<Date | null>(null);

  // Auto-save on every change
  useEffect(() => {
    const records: TransactionRecord[] = transactions.map((t) => ({
      ...t,
      date: t.date.toISOString(),
    }));
    saveTransactions(records);
    setLastSaved(new Date());
  }, [transactions]);
  const [date, setDate] = useState<Date>();
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [expenses, setExpenses] = useState("");
  const [category, setCategory] = useState<Category>("sales");
  const [categoryFilter, setCategoryFilter] = useState<Category | "all">("all");
  const [profitFilterDate, setProfitFilterDate] = useState<Date>();
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [monthlyYear, setMonthlyYear] = useState(new Date().getFullYear());
  
  const [searchQuery, setSearchQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(new Set());
  const [chartCategoryFilter, setChartCategoryFilter] = useState<Category | "all">("all");

  type ChartType = "bar" | "donut" | "stacked" | "line" | "area" | "radar" | "grouped";
  const [activeChart, setActiveChart] = useState<ChartType>("bar");
  const [chartsExpanded, setChartsExpanded] = useState(true);
  const [transactionsExpanded, setTransactionsExpanded] = useState(true);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [editingCell, setEditingCell] = useState<{ id: string; field: string } | null>(null);
  const [editCellValue, setEditCellValue] = useState("");
  const [columnWidths, setColumnWidths] = useState({
    date: 80, spacer: 8, name: 1, category: 70, amount: 70, expenses: 70, profit: 80, actions: 28,
  });
  const [rowHeights, setRowHeights] = useState<Record<string, number>>({});
  const resizingCol = useRef<{ col: string; startX: number; startWidth: number } | null>(null);
  const resizingRow = useRef<{ id: string; startY: number; startHeight: number } | null>(null);

  // Scroll-to-top detection
  useEffect(() => {
    const handleScroll = () => setShowScrollTop(window.scrollY > 300);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  // Inline cell edit helpers
  const startCellEdit = (id: string, field: string, value: string) => {
    setEditingCell({ id, field });
    setEditCellValue(value);
  };

  const saveCellEdit = () => {
    if (!editingCell) return;
    const { id, field } = editingCell;
    setTransactions((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        switch (field) {
          case "name": return { ...t, name: editCellValue };
          case "amount": return { ...t, amount: parseFloat(editCellValue) || 0 };
          case "expenses": return { ...t, expenses: parseFloat(editCellValue) || 0 };
          case "category": return { ...t, category: editCellValue as Category };
          case "date": {
            const d = new Date(editCellValue);
            return isNaN(d.getTime()) ? t : { ...t, date: d };
          }
          default: return t;
        }
      })
    );
    setEditingCell(null);
  };

  const cancelCellEdit = () => setEditingCell(null);

  // Column resize handlers
  const onResizeStart = useCallback((col: string, e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = col === "name" ? 150 : (columnWidths as any)[col] || 70;
    resizingCol.current = { col, startX, startWidth };

    const onMouseMove = (ev: MouseEvent) => {
      if (!resizingCol.current) return;
      const diff = ev.clientX - resizingCol.current.startX;
      const newWidth = Math.max(40, resizingCol.current.startWidth + diff);
      setColumnWidths((prev) => ({ ...prev, [resizingCol.current!.col]: newWidth }));
    };

    const onMouseUp = () => {
      resizingCol.current = null;
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  }, [columnWidths]);

  // Row resize handlers
  const onRowResizeStart = useCallback((id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const startY = e.clientY;
    const startHeight = rowHeights[id] || 48;
    resizingRow.current = { id, startY, startHeight };

    const onMouseMove = (ev: MouseEvent) => {
      if (!resizingRow.current) return;
      const diff = ev.clientY - resizingRow.current.startY;
      const newHeight = Math.max(32, resizingRow.current.startHeight + diff);
      setRowHeights((prev) => ({ ...prev, [resizingRow.current!.id]: newHeight }));
    };

    const onMouseUp = () => {
      resizingRow.current = null;
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  }, [rowHeights]);


  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExportJSON = () => {
    const records: TransactionRecord[] = transactions.map((t) => ({ ...t, date: t.date.toISOString() }));
    exportJSON(records);
    toast({ title: "Exported", description: "Ledger saved as JSON." });
  };

  const handleExportCSV = () => {
    const records: TransactionRecord[] = transactions.map((t) => ({ ...t, date: t.date.toISOString() }));
    exportCSV(records);
    toast({ title: "Exported", description: "Ledger saved as CSV." });
  };

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const records = await importJSON(file);
    if (records) {
      setTransactions(records.map((t) => ({ ...t, date: new Date(t.date), category: t.category as Category })));
      toast({ title: "Imported", description: `${records.length} transactions loaded.` });
    } else {
      toast({ title: "Import failed", description: "The file could not be read.", variant: "destructive" });
    }
    e.target.value = "";
  };

  const addTransaction = () => {
    if (!date || !name || !amount) return;
    if (editingId) {
      setTransactions((prev) =>
        prev.map((t) =>
          t.id === editingId
            ? { ...t, date, name, amount: parseFloat(amount), expenses: parseFloat(expenses || "0"), category }
            : t
        )
      );
      setEditingId(null);
    } else {
      setTransactions((prev) => [
        ...prev,
        { id: crypto.randomUUID(), date, name, amount: parseFloat(amount), expenses: parseFloat(expenses || "0"), category },
      ]);
    }
    setName("");
    setAmount("");
    setExpenses("");
    setDate(undefined);
    setCategory("sales");
  };

  const startEdit = (t: Transaction) => {
    setEditingId(t.id);
    setDate(t.date);
    setName(t.name);
    setAmount(String(t.amount));
    setExpenses(String(t.expenses));
    setCategory(t.category);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const confirmDelete = (id: string) => {
    setDeletingIds((prev) => new Set(prev).add(id));
    setTimeout(() => {
      setTransactions((prev) => prev.filter((t) => t.id !== id));
      setDeletingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      setDeleteConfirmId(null);
    }, 300);
  };

  const removeTransaction = (id: string) => {
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  };

  const filteredTransactions = transactions
    .filter((t) => categoryFilter === "all" || t.category === categoryFilter)
    .filter((t) => {
      if (!profitFilterDate) return true;
      if (filterMode === "daily") return isSameDay(t.date, profitFilterDate);
      if (filterMode === "monthly") return isSameMonth(t.date, profitFilterDate);
      if (filterMode === "yearly") return isSameYear(t.date, profitFilterDate);
      return true;
    })
    .filter((t) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return t.name.toLowerCase().includes(q) || t.category.toLowerCase().includes(q);
    });
  const totalProfit = filteredTransactions.reduce((sum, t) => sum + (t.amount - t.expenses), 0);
  const isPositive = totalProfit >= 0;

  const categoryChartData = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const catTx = filteredTransactions.filter((t) => t.category === cat.value);
      const profit = catTx.reduce((s, t) => s + (t.amount - t.expenses), 0);
      return { name: cat.label, value: profit, category: cat.value };
    }).filter((d) => d.value !== 0);
  }, [filteredTransactions]);

  // Pie chart data (absolute values for sizing, with original for tooltip)
  const pieChartData = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const catTx = filteredTransactions.filter((t) => t.category === cat.value);
      const profit = catTx.reduce((s, t) => s + (t.amount - t.expenses), 0);
      return { name: cat.label, value: Math.abs(profit), rawValue: profit, category: cat.value };
    }).filter((d) => d.value !== 0);
  }, [filteredTransactions]);

  // Monthly data broken down by category (for stacked bar, line per category, and area charts)
  const monthlyCategoryData = useMemo(() => {
    if (transactions.length === 0) return [];
    const sorted = [...transactions].sort((a, b) => a.date.getTime() - b.date.getTime());
    const firstMonth = startOfMonth(sorted[0].date);
    const lastMonth = startOfMonth(sorted[sorted.length - 1].date);
    const months: Record<string, any>[] = [];
    let current = firstMonth;
    while (current <= lastMonth) {
      const row: Record<string, any> = { month: format(current, "MMM yy") };
      CATEGORIES.forEach((cat) => {
        const profit = transactions
          .filter((t) => isSameMonth(t.date, current) && t.category === cat.value)
          .reduce((s, t) => s + (t.amount - t.expenses), 0);
        row[cat.label] = profit;
      });
      months.push(row);
      current = addMonths(current, 1);
    }
    return months;
  }, [transactions]);

  const monthlyTrendData = useMemo(() => {
    if (transactions.length === 0) return [];
    const sorted = [...transactions].sort((a, b) => a.date.getTime() - b.date.getTime());
    const firstMonth = startOfMonth(sorted[0].date);
    const lastMonth = startOfMonth(sorted[sorted.length - 1].date);
    const months: { month: string; profit: number; cumulative: number }[] = [];
    let current = firstMonth;
    let cumulative = 0;
    while (current <= lastMonth) {
      const profit = transactions
        .filter((t) => isSameMonth(t.date, current))
        .reduce((s, t) => s + (t.amount - t.expenses), 0);
      cumulative += profit;
      months.push({ month: format(current, "MMM yyyy"), profit, cumulative });
      current = addMonths(current, 1);
    }
    return months;
  }, [transactions]);

  const chartFilteredTransactions = useMemo(() => {
    if (chartCategoryFilter === "all") return filteredTransactions;
    return filteredTransactions.filter((t) => t.category === chartCategoryFilter);
  }, [filteredTransactions, chartCategoryFilter]);

  const filteredCategoryChartData = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const catTx = chartFilteredTransactions.filter((t) => t.category === cat.value);
      const profit = catTx.reduce((s, t) => s + (t.amount - t.expenses), 0);
      return { name: cat.label, value: profit, category: cat.value };
    }).filter((d) => d.value !== 0);
  }, [chartFilteredTransactions]);

  const filteredPieData = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const catTx = chartFilteredTransactions.filter((t) => t.category === cat.value);
      const profit = catTx.reduce((s, t) => s + (t.amount - t.expenses), 0);
      return { name: cat.label, value: Math.abs(profit), rawValue: profit, category: cat.value };
    }).filter((d) => d.value !== 0);
  }, [chartFilteredTransactions]);

  const radarData = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const catTx = chartFilteredTransactions.filter((t) => t.category === cat.value);
      const revenue = catTx.reduce((s, t) => s + t.amount, 0);
      const expenses = catTx.reduce((s, t) => s + t.expenses, 0);
      return { category: cat.label, Revenue: revenue, Expenses: expenses };
    }).filter((d) => d.Revenue > 0 || d.Expenses > 0);
  }, [chartFilteredTransactions]);

  const groupedBarData = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const catTx = chartFilteredTransactions.filter((t) => t.category === cat.value);
      const revenue = catTx.reduce((s, t) => s + t.amount, 0);
      const expenses = catTx.reduce((s, t) => s + t.expenses, 0);
      return { name: cat.label, Revenue: revenue, Expenses: expenses, category: cat.value };
    }).filter((d) => d.Revenue > 0 || d.Expenses > 0);
  }, [chartFilteredTransactions]);


  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="mx-auto px-4 py-6 flex items-center justify-between" style={{ maxWidth: "var(--container-width)" }}>
          <div>
            <h1
              className="text-2xl font-bold tracking-tight flex items-center gap-2"
              style={{ fontFamily: "var(--font-display)" }}
            >
              <span>🏪</span> Knotly
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Untangle Your Daily Books.
            </p>
            <p className="text-[10px] text-muted-foreground/60 mt-0.5">
              {format(new Date(), "EEEE, MMMM d, yyyy")}
            </p>
            <LiveClock />
          </div>
          <HamburgerMenu
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onExportJSON={handleExportJSON}
            onExportCSV={handleExportCSV}
            onImport={() => fileInputRef.current?.click()}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={handleImportJSON}
          />
        </div>
      </header>

      <main className="mx-auto px-4 py-8 pb-16 space-y-8" style={{ maxWidth: "var(--container-width)" }}>
        {/* Add Transaction Form */}
        <div className="bg-card rounded-lg border border-border space-y-4" style={{ padding: "var(--card-padding)" }}>
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
            New Transaction
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Date */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Date</label>
              <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !date && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {date ? format(date, "MMM d, yyyy") : "Pick date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={date}
                    onSelect={(d) => { setDate(d); setDatePickerOpen(false); }}
                    initialFocus
                    className="p-3 pointer-events-auto"
                  />
                </PopoverContent>
              </Popover>
            </div>

            {/* Category */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">Category</label>
              <Select value={category} onValueChange={(val: Category) => setCategory(val)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((cat) => (
                    <SelectItem key={cat.value} value={cat.value}>
                      <span className="flex items-center gap-2">
                        <Tag className="h-3 w-3" />
                        {cat.label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Name */}
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-medium text-muted-foreground">
                Transaction Name
              </label>
              <Input
                placeholder="e.g. Sold 5 bags of rice"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            {/* Amount */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Total Amount
              </label>
              <Input
                type="number"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>

            {/* Expenses */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Expenses
              </label>
              <Input
                type="number"
                placeholder="0.00"
                value={expenses}
                onChange={(e) => setExpenses(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addTransaction()}
              />
            </div>

            {/* Daily Profit (computed) */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Daily/Extra Profit
              </label>
              {(() => {
                const dailyProfit = amount ? parseFloat(amount) - parseFloat(expenses || "0") : 0;
                const hasInput = !!amount;
                const prefix = !hasInput ? "" : dailyProfit > 0 ? "▲ +" : dailyProfit < 0 ? "▼ " : "";
                const colorClass = !hasInput || dailyProfit === 0
                  ? "text-profit-neutral"
                  : dailyProfit > 0
                    ? "text-profit-positive"
                    : "text-profit-negative";
                return (
                  <Input
                    type="text"
                    readOnly
                    value={
                      hasInput
                        ? prefix + dailyProfit.toLocaleString("en-US", { minimumFractionDigits: 2 })
                        : "0.00"
                    }
                    className={cn("bg-muted/50 cursor-default transition-colors duration-200", colorClass)}
                  />
                );
              })()}
            </div>

            <div className="space-y-1.5 flex items-end">
              <Button onClick={addTransaction} className="w-full bg-primary text-primary-foreground hover:bg-primary/90">
                {editingId ? (
                  <><Pencil className="h-4 w-4 mr-1" /> Update</>
                ) : (
                  <><Plus className="h-4 w-4 mr-1" /> Add</>
                )}
              </Button>
            </div>
          </div>
        </div>

        {/* Profit Summary */}
        <div
          className={cn(
            "rounded-lg border flex items-center justify-between transition-colors duration-300",
            totalProfit === 0
              ? "border-profit-neutral/30 bg-profit-neutral/5"
              : isPositive
                ? "border-profit-positive/30 bg-profit-positive/5"
                : "border-profit-negative/30 bg-profit-negative/5"
          )}
          style={{ padding: "var(--card-padding)" }}
        >
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {filterMode === "all" && "Total Profit"}
                {filterMode === "daily" && profitFilterDate && `Profit for ${format(profitFilterDate, "MMM d, yyyy")}`}
                {filterMode === "monthly" && profitFilterDate && `Profit for ${format(profitFilterDate, "MMMM yyyy")}`}
                {filterMode === "yearly" && profitFilterDate && `Profit for ${format(profitFilterDate, "yyyy")}`}
                {filterMode !== "all" && !profitFilterDate && "Total Profit"}
              </p>
              <Select
                value={filterMode}
                onValueChange={(val: FilterMode) => {
                  setFilterMode(val);
                  if (val === "all") setProfitFilterDate(undefined);
                }}
              >
                <SelectTrigger className="h-7 w-[110px] text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All time</SelectItem>
                  <SelectItem value="daily">Daily</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="yearly">Yearly</SelectItem>
                </SelectContent>
              </Select>
              {filterMode === "daily" && (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className="h-7 text-xs gap-1.5">
                      <CalendarIcon className="h-3.5 w-3.5" />
                      {profitFilterDate ? format(profitFilterDate, "MMM d, yyyy") : "Pick date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <ProfitCalendar
                      mode="single"
                      selected={profitFilterDate}
                      onSelect={setProfitFilterDate}
                      transactions={transactions}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              )}
              {filterMode === "monthly" && (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className="h-7 text-xs gap-1.5">
                      <CalendarIcon className="h-3.5 w-3.5" />
                      {profitFilterDate ? format(profitFilterDate, "MMMM yyyy") : "Pick month"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-2" align="start">
                    <div className="pointer-events-auto space-y-2">
                      <div className="flex items-center justify-between px-1">
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => setMonthlyYear((y) => y - 1)}>
                          <CalendarIcon className="h-3.5 w-3.5" />
                          <span className="sr-only">Previous year</span>
                          ‹
                        </Button>
                        <span className="text-sm font-medium">{monthlyYear}</span>
                        <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => setMonthlyYear((y) => y + 1)}>
                          ›
                        </Button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {Array.from({ length: 12 }, (_, i) => {
                          const monthDate = new Date(monthlyYear, i, 1);
                          const monthProfit = transactions
                            .filter((t) => isSameMonth(t.date, monthDate))
                            .reduce((s, t) => s + (t.amount - t.expenses), 0);
                          const hasTx = transactions.some((t) => isSameMonth(t.date, monthDate));
                          const isSelected = profitFilterDate && profitFilterDate.getMonth() === i && profitFilterDate.getFullYear() === monthlyYear;
                          return (
                            <Button
                              key={i}
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className="flex flex-col h-auto py-2 text-xs"
                              onClick={() => setProfitFilterDate(monthDate)}
                            >
                              <span>{format(monthDate, "MMM")}</span>
                              {hasTx && (
                                <span className={cn(
                                  "text-[9px] font-bold",
                                  isSelected
                                    ? "text-primary-foreground"
                                    : monthProfit >= 0 ? "text-primary" : "text-destructive"
                                )}>
                                  {monthProfit >= 0 ? "+" : ""}{monthProfit.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                                </span>
                              )}
                            </Button>
                          );
                        })}
                      </div>
                    </div>
                  </PopoverContent>
                </Popover>
              )}
              {filterMode === "yearly" && (
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className="h-7 text-xs gap-1.5">
                      <CalendarIcon className="h-3.5 w-3.5" />
                      {profitFilterDate ? format(profitFilterDate, "yyyy") : "Pick year"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-2" align="start">
                    <div className="grid grid-cols-3 gap-2 pointer-events-auto">
                      {Array.from({ length: 10 }, (_, i) => {
                        const year = new Date().getFullYear() - 5 + i;
                        const yearDate = new Date(year, 0, 1);
                        const yearProfit = transactions
                          .filter((t) => isSameYear(t.date, yearDate))
                          .reduce((s, t) => s + (t.amount - t.expenses), 0);
                        const hasTx = transactions.some((t) => isSameYear(t.date, yearDate));
                        const isSelected = profitFilterDate && profitFilterDate.getFullYear() === year;
                        return (
                          <Button
                            key={year}
                            variant={isSelected ? "default" : "outline"}
                            size="sm"
                            className="flex flex-col h-auto py-2 text-xs"
                            onClick={() => setProfitFilterDate(yearDate)}
                          >
                            <span>{year}</span>
                            {hasTx && (
                              <span className={cn(
                                "text-[9px] font-bold",
                                isSelected
                                  ? "text-primary-foreground"
                                  : yearProfit >= 0 ? "text-primary" : "text-destructive"
                              )}>
                                {yearProfit >= 0 ? "+" : ""}{yearProfit.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                              </span>
                            )}
                          </Button>
                        );
                      })}
                    </div>
                  </PopoverContent>
                </Popover>
              )}
            </div>
            <p
              className={cn(
                "text-3xl font-bold mt-1 transition-colors duration-200",
                totalProfit === 0
                  ? "text-profit-neutral"
                  : isPositive
                    ? "text-profit-positive"
                    : "text-profit-negative"
              )}
              style={{ fontFamily: "var(--font-display)" }}
            >
              {totalProfit === 0 ? "" : isPositive ? "▲ +" : "▼ "}
              {totalProfit.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>
          </div>
          {totalProfit === 0 ? (
            <TrendingUp className="h-8 w-8 text-profit-neutral opacity-40" />
          ) : isPositive ? (
            <TrendingUp className="h-8 w-8 text-profit-positive opacity-60" />
          ) : (
            <TrendingDown className="h-8 w-8 text-profit-negative opacity-60" />
          )}
        </div>

        {/* Charts Section */}
        {filteredTransactions.length > 0 && (
          <div className="space-y-4">
            <button
              onClick={() => setChartsExpanded(!chartsExpanded)}
              className="flex items-center justify-between w-full group"
            >
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                Charts
              </h2>
              <div className="flex items-center gap-1 text-muted-foreground group-hover:text-foreground transition-colors">
                <span className="text-xs">{chartsExpanded ? "Collapse" : "Expand"}</span>
                <ChevronDown className={cn("h-4 w-4 transition-transform duration-300", chartsExpanded && "rotate-180")} />
              </div>
            </button>


            <div 
              className={cn(
                "grid transition-all duration-300 ease-in-out",
                chartsExpanded 
                  ? "grid-rows-[1fr] opacity-100" 
                  : "grid-rows-[0fr] opacity-0"
              )}
            >
              <div className="overflow-hidden space-y-4 pt-0.5">
            {/* Category Filter Tabs */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <Badge
                variant={chartCategoryFilter === "all" ? "default" : "outline"}
                className="cursor-pointer text-xs"
                onClick={() => setChartCategoryFilter("all")}
              >
                All
              </Badge>
              {CATEGORIES.map((cat) => (
                <Badge
                  key={cat.value}
                  variant="outline"
                  className={cn(
                    "cursor-pointer text-xs border",
                    chartCategoryFilter === cat.value ? cat.color + " font-semibold" : "opacity-60 hover:opacity-100"
                  )}
                  onClick={() => setChartCategoryFilter(cat.value)}
                >
                  {cat.label}
                </Badge>
              ))}
            </div>

            {/* Chart Type Selector */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {([
                { key: "bar" as ChartType, label: "📊 Bar" },
                { key: "donut" as ChartType, label: "🍩 Donut" },
                { key: "grouped" as ChartType, label: "📶 Grouped" },
                { key: "stacked" as ChartType, label: "📚 Stacked" },
                { key: "line" as ChartType, label: "📈 Line" },
                { key: "area" as ChartType, label: "🏔️ Area" },
                { key: "radar" as ChartType, label: "🕸️ Radar" },
              ]).map((chart) => (
                <button
                  key={chart.key}
                  onClick={() => setActiveChart(chart.key)}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-xs font-medium transition-all border",
                    activeChart === chart.key
                      ? "bg-primary text-primary-foreground border-primary shadow-sm"
                      : "bg-card text-muted-foreground border-border hover:bg-muted hover:text-foreground"
                  )}
                >
                  {chart.label}
                </button>
              ))}
            </div>

            {/* Active Chart */}
            <div className="bg-card rounded-lg border border-border space-y-3" style={{ padding: "var(--card-padding)" }}>
              {activeChart === "bar" && (
                <>
                  <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                    Profit by Category
                  </h2>
                  {filteredCategoryChartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={250}>
                      <BarChart data={filteredCategoryChartData} layout="vertical" margin={{ left: 20, right: 20, top: 5, bottom: 5 }}>
                        <XAxis type="number" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => v.toLocaleString()} />
                        <YAxis type="category" dataKey="name" tick={{ fontSize: 12, fill: "hsl(var(--foreground))" }} width={80} />
                        <Tooltip
                          formatter={(value: number) => [(value >= 0 ? "+" : "") + value.toLocaleString("en-US", { minimumFractionDigits: 2 }), "Profit"]}
                          contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                        />
                        <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                          {filteredCategoryChartData.map((entry) => (
                            <Cell key={entry.category} fill={CATEGORY_COLORS[entry.category] || "#6b7280"} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-8">No data for selected filter.</p>
                  )}
                </>
              )}

              {activeChart === "donut" && (
                <>
                  <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                    Category Distribution
                  </h2>
                  {filteredPieData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <PieChart>
                        <Pie
                          data={filteredPieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={100}
                          paddingAngle={3}
                          dataKey="value"
                          nameKey="name"
                          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                          labelLine={{ stroke: "hsl(var(--muted-foreground))" }}
                        >
                          {filteredPieData.map((entry) => (
                            <Cell key={entry.category} fill={CATEGORY_COLORS[entry.category] || "#6b7280"} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(_v: number, _n: string, props: any) => [
                            (props.payload.rawValue >= 0 ? "+" : "") + props.payload.rawValue.toLocaleString("en-US", { minimumFractionDigits: 2 }),
                            "Profit",
                          ]}
                          contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-8">No data for selected filter.</p>
                  )}
                </>
              )}

              {activeChart === "grouped" && (
                <>
                  <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                    Revenue vs Expenses
                  </h2>
                  {groupedBarData.length > 0 ? (
                    <>
                      <ResponsiveContainer width="100%" height={280}>
                        <BarChart data={groupedBarData} margin={{ left: 10, right: 20, top: 10, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis dataKey="name" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                          <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => v.toLocaleString()} />
                          <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                          <Bar dataKey="Revenue" fill="#10b981" radius={[4, 4, 0, 0]} />
                          <Bar dataKey="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                      <div className="flex items-center justify-center gap-6 text-xs text-muted-foreground">
                        <div className="flex items-center gap-1.5">
                          <div className="w-3 h-3 rounded-sm" style={{ background: "#10b981" }} />
                          <span>Revenue</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className="w-3 h-3 rounded-sm" style={{ background: "#f43f5e" }} />
                          <span>Expenses</span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-8">No data for selected filter.</p>
                  )}
                </>
              )}

              {activeChart === "stacked" && (
                <>
                  <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                    Monthly Profit by Category (Stacked)
                  </h2>
                  {monthlyCategoryData.length > 0 ? (
                    <>
                      <ResponsiveContainer width="100%" height={280}>
                        <BarChart data={monthlyCategoryData} margin={{ left: 10, right: 20, top: 10, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis dataKey="month" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                          <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => v.toLocaleString()} />
                          <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                          {CATEGORIES.map((cat) => (
                            <Bar key={cat.value} dataKey={cat.label} stackId="a" fill={CATEGORY_COLORS[cat.value]} />
                          ))}
                        </BarChart>
                      </ResponsiveContainer>
                      <div className="flex items-center justify-center gap-4 flex-wrap text-xs text-muted-foreground">
                        {CATEGORIES.map((cat) => (
                          <div key={cat.value} className="flex items-center gap-1.5">
                            <div className="w-3 h-3 rounded-sm" style={{ background: CATEGORY_COLORS[cat.value] }} />
                            <span>{cat.label}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-8">No data for selected filter.</p>
                  )}
                </>
              )}

              {activeChart === "line" && (
                <>
                  <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                    Category Trends (Line)
                  </h2>
                  {monthlyCategoryData.length > 0 ? (
                    <>
                      <ResponsiveContainer width="100%" height={280}>
                        <LineChart data={monthlyCategoryData} margin={{ left: 10, right: 20, top: 10, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis dataKey="month" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                          <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => v.toLocaleString()} />
                          <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                          {CATEGORIES.map((cat) => (
                            <Line key={cat.value} type="monotone" dataKey={cat.label} stroke={CATEGORY_COLORS[cat.value]} strokeWidth={2} dot={{ r: 3 }} />
                          ))}
                        </LineChart>
                      </ResponsiveContainer>
                      <div className="flex items-center justify-center gap-4 flex-wrap text-xs text-muted-foreground">
                        {CATEGORIES.map((cat) => (
                          <div key={cat.value} className="flex items-center gap-1.5">
                            <div className="w-4 h-0.5 rounded" style={{ background: CATEGORY_COLORS[cat.value] }} />
                            <span>{cat.label}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-8">No data for selected filter.</p>
                  )}
                </>
              )}

              {activeChart === "area" && (
                <>
                  <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                    Category Trends (Area)
                  </h2>
                  {monthlyCategoryData.length > 0 ? (
                    <>
                      <ResponsiveContainer width="100%" height={280}>
                        <AreaChart data={monthlyCategoryData} margin={{ left: 10, right: 20, top: 10, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis dataKey="month" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                          <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => v.toLocaleString()} />
                          <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                          {CATEGORIES.map((cat) => (
                            <Area key={cat.value} type="monotone" dataKey={cat.label} stroke={CATEGORY_COLORS[cat.value]} fill={CATEGORY_COLORS[cat.value]} fillOpacity={0.15} strokeWidth={2} />
                          ))}
                        </AreaChart>
                      </ResponsiveContainer>
                      <div className="flex items-center justify-center gap-4 flex-wrap text-xs text-muted-foreground">
                        {CATEGORIES.map((cat) => (
                          <div key={cat.value} className="flex items-center gap-1.5">
                            <div className="w-3 h-3 rounded-sm opacity-60" style={{ background: CATEGORY_COLORS[cat.value] }} />
                            <span>{cat.label}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-8">No data for selected filter.</p>
                  )}
                </>
              )}

              {activeChart === "radar" && (
                <>
                  <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                    Revenue vs Expenses (Radar)
                  </h2>
                  {radarData.length > 0 ? (
                    <>
                      <ResponsiveContainer width="100%" height={300}>
                        <RadarChart data={radarData} cx="50%" cy="50%" outerRadius="70%">
                          <PolarGrid stroke="hsl(var(--border))" />
                          <PolarAngleAxis dataKey="category" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                          <PolarRadiusAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} />
                          <Radar name="Revenue" dataKey="Revenue" stroke="#10b981" fill="#10b981" fillOpacity={0.25} strokeWidth={2} />
                          <Radar name="Expenses" dataKey="Expenses" stroke="#f43f5e" fill="#f43f5e" fillOpacity={0.2} strokeWidth={2} />
                          <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                        </RadarChart>
                      </ResponsiveContainer>
                      <div className="flex items-center justify-center gap-6 text-xs text-muted-foreground">
                        <div className="flex items-center gap-1.5">
                          <div className="w-3 h-3 rounded-sm" style={{ background: "#10b981" }} />
                          <span>Revenue</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className="w-3 h-3 rounded-sm" style={{ background: "#f43f5e" }} />
                          <span>Expenses</span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-8">No data for selected filter.</p>
                  )}
                </>
              )}
            </div>
              </div>
            </div>

            {/* Monthly Trend (always visible) */}
            {monthlyTrendData.length > 1 && (
              <div className="bg-card rounded-lg border border-border space-y-3" style={{ padding: "var(--card-padding)" }}>
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                  Monthly Profit Trend
                </h2>
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={monthlyTrendData} margin={{ left: 10, right: 20, top: 10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => v.toLocaleString()} />
                    <Tooltip
                      contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                      formatter={(value: number, name: string) => [
                        (value >= 0 ? "+" : "") + value.toLocaleString("en-US", { minimumFractionDigits: 2 }),
                        name === "profit" ? "Monthly Profit" : "Cumulative",
                      ]}
                    />
                    <Line type="monotone" dataKey="profit" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 4, fill: "hsl(var(--primary))" }} />
                    <Line type="monotone" dataKey="cumulative" stroke="#8b5cf6" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 3, fill: "#8b5cf6" }} />
                  </LineChart>
                </ResponsiveContainer>
                <div className="flex items-center justify-center gap-6 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1.5">
                    <div className="w-4 h-0.5 bg-primary rounded" />
                    <span>Monthly Profit</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-4 h-0.5 rounded" style={{ background: "#8b5cf6", borderTop: "1px dashed #8b5cf6" }} />
                    <span>Cumulative</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <button
              onClick={() => setTransactionsExpanded(!transactionsExpanded)}
              className="flex items-center gap-2 group"
            >
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                Transactions ({filteredTransactions.length})
              </h2>
              <ChevronDown className={cn("h-4 w-4 text-muted-foreground group-hover:text-foreground transition-all duration-300", transactionsExpanded && "rotate-180")} />
            </button>
            <div className="flex items-center gap-1.5">
              {transactionsExpanded && transactions.length > 0 && (
                <button
                  onClick={() => setEditMode(!editMode)}
                  className={cn(
                    "flex items-center gap-1 px-2 py-1 rounded-md text-xs transition-all",
                    editMode
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:text-foreground hover:bg-accent"
                  )}
                >
                  {editMode ? <X className="h-3 w-3" /> : <Grid3X3 className="h-3 w-3" />}
                  {editMode ? "Exit Edit" : "Edit Table"}
                </button>
              )}
            </div>
          </div>

          {transactionsExpanded && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <Badge
                variant={categoryFilter === "all" ? "default" : "outline"}
                className="cursor-pointer text-xs"
                onClick={() => setCategoryFilter("all")}
              >
                All
              </Badge>
              {CATEGORIES.map((cat) => (
                <Badge
                  key={cat.value}
                  variant="outline"
                  className={cn(
                    "cursor-pointer text-xs border",
                    categoryFilter === cat.value ? cat.color + " font-semibold" : "opacity-60 hover:opacity-100"
                  )}
                  onClick={() => setCategoryFilter(cat.value)}
                >
                  {cat.label}
                </Badge>
              ))}
            </div>
          )}

          <div
            className={cn(
              "grid transition-all duration-300 ease-in-out",
              transactionsExpanded
                ? "grid-rows-[1fr] opacity-100"
                : "grid-rows-[0fr] opacity-0"
            )}
          >
            <div className="overflow-hidden">
          {transactions.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-10 text-center text-muted-foreground text-sm">
              No transactions yet. Add one above to get started.
            </div>
          ) : (
            <div className={cn("rounded-lg border overflow-x-auto", editMode ? "border-primary/50" : "border-border")}>
              {/* Column Headers */}
              <div
                className="min-w-[540px] flex items-center pl-0 pr-4 py-2 bg-muted/50 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground border-b border-border"
              >
                <span className="sticky left-0 z-10 bg-muted/50 px-4 py-2 -my-2 shadow-[2px_0_4px_-2px_hsl(var(--border))]" style={{ width: columnWidths.date, minWidth: columnWidths.date }}>
                  Date
                  {editMode && (
                    <div className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-primary/50" onMouseDown={(e) => onResizeStart("date", e)} />
                  )}
                </span>
                <span style={{ width: columnWidths.spacer, minWidth: columnWidths.spacer }}></span>
                <span className="flex-1 relative" style={{ minWidth: 80 }}>
                  Name
                  {editMode && (
                    <div className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-primary/50" onMouseDown={(e) => onResizeStart("name", e)} />
                  )}
                </span>
                <span className="text-center relative" style={{ width: columnWidths.category, minWidth: columnWidths.category }}>
                  Category
                  {editMode && (
                    <div className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-primary/50" onMouseDown={(e) => onResizeStart("category", e)} />
                  )}
                </span>
                <span className="text-right relative" style={{ width: columnWidths.amount, minWidth: columnWidths.amount }}>
                  Amount
                  {editMode && (
                    <div className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-primary/50" onMouseDown={(e) => onResizeStart("amount", e)} />
                  )}
                </span>
                <span className="text-right relative" style={{ width: columnWidths.expenses, minWidth: columnWidths.expenses }}>
                  Expenses
                  {editMode && (
                    <div className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-primary/50" onMouseDown={(e) => onResizeStart("expenses", e)} />
                  )}
                </span>
                <span className="text-right relative" style={{ width: columnWidths.profit, minWidth: columnWidths.profit }}>
                  Profit
                </span>
                <span style={{ width: columnWidths.actions, minWidth: columnWidths.actions }}></span>
              </div>
              <div className="divide-y divide-border">
              {filteredTransactions.map((t) => {
                const catInfo = CATEGORIES.find((c) => c.value === t.category) || CATEGORIES[CATEGORIES.length - 1];
                const isDeleting = deletingIds.has(t.id);
                const profit = t.amount - t.expenses;
                const isEditingThis = (field: string) => editingCell?.id === t.id && editingCell?.field === field;
                return (
                <div
                  key={t.id}
                  className={cn(
                    "min-w-[540px] flex items-center pl-0 pr-4 bg-card hover:bg-muted/50 transition-all duration-300 border-l-4 relative",
                    profit > 0
                      ? "border-l-profit-positive"
                      : profit < 0
                        ? "border-l-profit-negative"
                        : "border-l-profit-neutral",
                    isDeleting && "opacity-0 -translate-x-8 max-h-0 py-0 overflow-hidden",
                    editMode && "cursor-pointer"
                  )}
                  style={{ minHeight: rowHeights[t.id] || 48, paddingTop: 12, paddingBottom: 12 }}
                >
                  {/* Row resize handle at bottom */}
                  {editMode && (
                    <div
                      className="absolute bottom-0 left-0 right-0 h-1 cursor-row-resize hover:bg-primary/50 z-20"
                      onMouseDown={(e) => onRowResizeStart(t.id, e)}
                    />
                  )}
                  {/* Date */}
                  <div
                    className="sticky left-0 z-10 bg-card px-4 shrink-0 shadow-[2px_0_4px_-2px_hsl(var(--border))]"
                    style={{ width: columnWidths.date, minWidth: columnWidths.date }}
                    onClick={() => editMode && !isEditingThis("date") && startCellEdit(t.id, "date", format(t.date, "yyyy-MM-dd"))}
                  >
                    {isEditingThis("date") ? (
                      <input
                        type="date"
                        value={editCellValue}
                        onChange={(e) => setEditCellValue(e.target.value)}
                        onBlur={saveCellEdit}
                        onKeyDown={(e) => { if (e.key === "Enter") saveCellEdit(); if (e.key === "Escape") cancelCellEdit(); }}
                        className="w-full text-xs bg-background border border-primary rounded px-1 py-0.5 focus:outline-none"
                        autoFocus
                      />
                    ) : (
                      <>
                        <span className="text-xs text-muted-foreground" style={{ fontFamily: "var(--font-display)" }}>
                          {format(t.date, "MMM d")}
                        </span>
                        <span
                          className={cn(
                            "text-[9px] font-semibold block transition-colors duration-200",
                            (() => {
                              const dayProfit = transactions
                                .filter((tr) => isSameDay(tr.date, t.date))
                                .reduce((s, tr) => s + (tr.amount - tr.expenses), 0);
                              return dayProfit > 0 ? "text-profit-positive" : dayProfit < 0 ? "text-profit-negative" : "text-profit-neutral";
                            })()
                          )}
                          style={{ fontFamily: "var(--font-display)" }}
                        >
                          {(() => {
                            const dayProfit = transactions
                              .filter((tr) => isSameDay(tr.date, t.date))
                              .reduce((s, tr) => s + (tr.amount - tr.expenses), 0);
                            const prefix = dayProfit > 0 ? "+" : "";
                            return prefix + dayProfit.toLocaleString("en-US", { maximumFractionDigits: 0 });
                          })()}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Spacer */}
                  <div style={{ width: columnWidths.spacer, minWidth: columnWidths.spacer }}></div>

                  {/* Name */}
                  <div
                    className="flex-1 min-w-0 pr-2"
                    style={{ minWidth: 80 }}
                    onClick={() => editMode && !isEditingThis("name") && startCellEdit(t.id, "name", t.name)}
                  >
                    {isEditingThis("name") ? (
                      <input
                        value={editCellValue}
                        onChange={(e) => setEditCellValue(e.target.value)}
                        onBlur={saveCellEdit}
                        onKeyDown={(e) => { if (e.key === "Enter") saveCellEdit(); if (e.key === "Escape") cancelCellEdit(); }}
                        className="w-full text-sm bg-background border border-primary rounded px-1 py-0.5 focus:outline-none"
                        autoFocus
                      />
                    ) : (
                      <span className={cn("text-sm font-medium truncate block", editMode && "hover:bg-accent/50 rounded px-1 -mx-1")}>{t.name}</span>
                    )}
                  </div>

                  {/* Category */}
                  <div
                    className="text-center"
                    style={{ width: columnWidths.category, minWidth: columnWidths.category }}
                    onClick={() => editMode && !isEditingThis("category") && startCellEdit(t.id, "category", t.category)}
                  >
                    {isEditingThis("category") ? (
                      <select
                        value={editCellValue}
                        onChange={(e) => { setEditCellValue(e.target.value); }}
                        onBlur={saveCellEdit}
                        className="w-full text-[9px] bg-background border border-primary rounded px-0.5 py-0.5 focus:outline-none"
                        autoFocus
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c.value} value={c.value}>{c.label}</option>
                        ))}
                      </select>
                    ) : (
                      <Badge variant="outline" className={cn("text-[9px] border px-1.5 py-0", catInfo.color, editMode && "hover:ring-1 hover:ring-primary/30")}>
                        {catInfo.label}
                      </Badge>
                    )}
                  </div>

                  {/* Amount */}
                  <div
                    className="text-right"
                    style={{ width: columnWidths.amount, minWidth: columnWidths.amount }}
                    onClick={() => editMode && !isEditingThis("amount") && startCellEdit(t.id, "amount", String(t.amount))}
                  >
                    {isEditingThis("amount") ? (
                      <input
                        type="number"
                        value={editCellValue}
                        onChange={(e) => setEditCellValue(e.target.value)}
                        onBlur={saveCellEdit}
                        onKeyDown={(e) => { if (e.key === "Enter") saveCellEdit(); if (e.key === "Escape") cancelCellEdit(); }}
                        className="w-full text-xs bg-background border border-primary rounded px-1 py-0.5 text-right focus:outline-none"
                        autoFocus
                      />
                    ) : (
                      <span className={cn("text-xs font-bold", editMode && "hover:bg-accent/50 rounded px-1")} style={{ fontFamily: "var(--font-display)" }}>
                        {t.amount.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </span>
                    )}
                  </div>

                  {/* Expenses */}
                  <div
                    className="text-right"
                    style={{ width: columnWidths.expenses, minWidth: columnWidths.expenses }}
                    onClick={() => editMode && !isEditingThis("expenses") && startCellEdit(t.id, "expenses", String(t.expenses))}
                  >
                    {isEditingThis("expenses") ? (
                      <input
                        type="number"
                        value={editCellValue}
                        onChange={(e) => setEditCellValue(e.target.value)}
                        onBlur={saveCellEdit}
                        onKeyDown={(e) => { if (e.key === "Enter") saveCellEdit(); if (e.key === "Escape") cancelCellEdit(); }}
                        className="w-full text-xs bg-background border border-primary rounded px-1 py-0.5 text-right focus:outline-none"
                        autoFocus
                      />
                    ) : (
                      <span className={cn("text-xs font-bold text-destructive", editMode && "hover:bg-accent/50 rounded px-1")} style={{ fontFamily: "var(--font-display)" }}>
                        -{t.expenses.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                      </span>
                    )}
                  </div>

                  {/* Profit */}
                  <div style={{ width: columnWidths.profit, minWidth: columnWidths.profit }}>
                    <span
                      className={cn(
                        "text-xs font-bold text-right block transition-colors duration-200",
                        profit > 0 ? "text-profit-positive" : profit < 0 ? "text-profit-negative" : "text-profit-neutral"
                      )}
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {profit > 0 ? "▲ +" : profit < 0 ? "▼ " : ""}
                      {profit.toLocaleString("en-US", { minimumFractionDigits: 2 })}
                    </span>
                  </div>

                  {/* Actions */}
                  <div style={{ width: columnWidths.actions, minWidth: columnWidths.actions }}>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className="text-muted-foreground hover:text-foreground transition-colors p-1 rounded-md hover:bg-muted">
                        <MoreVertical className="h-4 w-4" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-36">
                      <DropdownMenuItem onClick={() => startEdit(t)} className="gap-2 text-sm">
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setDeleteConfirmId(t.id)} className="gap-2 text-sm text-destructive focus:text-destructive">
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  </div>
                </div>
                );
              })}
              </div>
            </div>
          )}
            </div>
          </div>
        </div>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={!!deleteConfirmId} onOpenChange={(open) => !open && setDeleteConfirmId(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this transaction?</AlertDialogTitle>
              <AlertDialogDescription>
                This action cannot be undone. The transaction will be permanently removed.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => deleteConfirmId && confirmDelete(deleteConfirmId)}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </main>
      {/* Save indicator */}
      {lastSaved && (
        <div className="fixed bottom-3 left-3 z-40 flex items-center gap-1.5 px-2 py-1 rounded-md bg-card/80 backdrop-blur-sm border border-border shadow-sm">
          <span className="inline-block w-1 h-1 rounded-full bg-emerald-500/70 animate-pulse" />
          <span className="text-[9px] text-muted-foreground/50 tabular-nums">
            Saved {format(lastSaved, "h:mm:ss a")}
          </span>
          {justSynced ? (
            <span className="ml-1 p-0.5 flex items-center gap-1 animate-scale-in">
              <CheckCircle2 className="h-2.5 w-2.5 text-emerald-500" />
              <span className="text-[8px] text-emerald-500 whitespace-nowrap">Synced!</span>
            </span>
          ) : (
            <button
              onClick={() => {
                const records: TransactionRecord[] = transactions.map((t) => ({ ...t, date: t.date.toISOString() }));
                saveTransactions(records);
                setLastSaved(new Date());
                setJustSynced(true);
                setTimeout(() => setJustSynced(false), 2000);
                toast({ title: "Synced", description: "Data saved successfully." });
              }}
              className="group ml-1 p-0.5 rounded hover:bg-accent transition-all flex items-center gap-1"
              aria-label="Sync now"
            >
              <RefreshCw className="h-2.5 w-2.5 text-muted-foreground/50 group-hover:text-foreground transition-colors" />
              <span className="text-[8px] text-foreground max-w-0 overflow-hidden group-hover:max-w-[40px] transition-all duration-300 whitespace-nowrap">
                Sync
              </span>
            </button>
          )}
          {justCleared ? (
            <span className="ml-0.5 p-0.5 flex items-center gap-1 animate-scale-in">
              <CheckCircle2 className="h-2.5 w-2.5 text-emerald-500" />
              <span className="text-[8px] text-emerald-500 whitespace-nowrap">Cleared!</span>
            </span>
          ) : (
            <button
              onClick={() => setClearAllOpen(true)}
              className="group ml-0.5 p-0.5 rounded hover:bg-destructive/10 transition-all flex items-center gap-1"
              aria-label="Clear all data"
            >
              <XCircle className="h-2.5 w-2.5 text-muted-foreground/50 group-hover:text-destructive transition-colors" />
              <span className="text-[8px] text-destructive max-w-0 overflow-hidden group-hover:max-w-[80px] transition-all duration-300 whitespace-nowrap">
                Clear All Data
              </span>
            </button>
          )}
        </div>
      )}
      {/* Clear All Confirmation */}
      <AlertDialog open={clearAllOpen} onOpenChange={setClearAllOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear All Data</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete all your transactions. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setTransactions([]);
                saveTransactions([]);
                setLastSaved(new Date());
                setJustCleared(true);
                setTimeout(() => setJustCleared(false), 2000);
                toast({ title: "Cleared", description: "All data has been removed." });
              }}
              className="bg-emerald-600 text-white hover:bg-emerald-700"
            >
              Clear All Data
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Scroll to Top Button */}
      <button
        onClick={scrollToTop}
        className={cn(
          "fixed bottom-3 right-3 z-50 p-2.5 rounded-full bg-primary text-primary-foreground shadow-lg transition-all duration-300",
          showScrollTop ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-4 scale-75 pointer-events-none"
        )}
        aria-label="Scroll to top"
      >
        <ArrowUp className="h-4 w-4" />
      </button>
    </div>
  );
};

export default Index;
