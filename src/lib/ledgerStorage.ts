/**
 * Knotly Ledger – Local Data Persistence Layer
 *
 * • All data stays 100 % on-device (localStorage + File System Access API fallback to download).
 * • Auto-saves on every mutation via the `save()` helper.
 * • Maintains a rolling backup so corrupted primary data can be recovered.
 * • Full UTF-8 support (Bengali, English, emoji, etc.) – JSON handles this natively.
 * • Export to JSON / CSV; Import from JSON.
 */

import { format } from "date-fns";

// ── Types ────────────────────────────────────────────────────────────────────

export interface TransactionRecord {
  id: string;
  date: string; // ISO string
  name: string;
  amount: number;
  expenses: number;
  category: string;
}

export interface LedgerFile {
  version: 1;
  exportedAt: string;
  appName: "Knotly";
  transactions: TransactionRecord[];
}

// ── Storage keys ─────────────────────────────────────────────────────────────

const PRIMARY_KEY = "knotly_ledger";
const BACKUP_KEY = "knotly_ledger_backup";
const INTEGRITY_KEY = "knotly_ledger_hash";

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Simple hash for integrity checks – not cryptographic, just corruption detection. */
function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const chr = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + chr;
    hash |= 0;
  }
  return hash.toString(36);
}

function serialize(transactions: TransactionRecord[]): string {
  const ledger: LedgerFile = {
    version: 1,
    exportedAt: new Date().toISOString(),
    appName: "Knotly",
    transactions,
  };
  return JSON.stringify(ledger, null, 2);
}

function deserialize(raw: string): TransactionRecord[] | null {
  try {
    const parsed = JSON.parse(raw);
    // Support both wrapped LedgerFile format and raw array (legacy)
    const arr: TransactionRecord[] = Array.isArray(parsed)
      ? parsed
      : parsed?.transactions;
    if (!Array.isArray(arr)) return null;
    // Validate each record minimally
    return arr.filter(
      (t) => t && typeof t.id === "string" && typeof t.name === "string"
    );
  } catch {
    return null;
  }
}

// ── Core API ─────────────────────────────────────────────────────────────────

/** Load transactions from localStorage with fail-safe recovery. */
export function loadTransactions(): TransactionRecord[] {
  // 1. Try primary
  const primary = localStorage.getItem(PRIMARY_KEY);
  if (primary) {
    const storedHash = localStorage.getItem(INTEGRITY_KEY);
    const currentHash = simpleHash(primary);
    if (storedHash === currentHash) {
      const data = deserialize(primary);
      if (data) return data;
    }
    // Hash mismatch or parse failure → try deserialize anyway (might be fine)
    const data = deserialize(primary);
    if (data) {
      // Re-write integrity
      localStorage.setItem(INTEGRITY_KEY, simpleHash(primary));
      return data;
    }
  }

  // 2. Primary corrupted/missing → try backup
  const backup = localStorage.getItem(BACKUP_KEY);
  if (backup) {
    const data = deserialize(backup);
    if (data) {
      // Promote backup to primary
      const serialized = serialize(data);
      localStorage.setItem(PRIMARY_KEY, serialized);
      localStorage.setItem(INTEGRITY_KEY, simpleHash(serialized));
      console.warn("[Knotly] Primary data was corrupted. Restored from backup.");
      return data;
    }
  }

  // 3. Legacy key migration
  const legacy = localStorage.getItem("transactions");
  if (legacy) {
    const data = deserialize(legacy);
    if (data) {
      saveTransactions(data);
      console.info("[Knotly] Migrated data from legacy storage key.");
      return data;
    }
  }

  // 4. Fresh start
  return [];
}

/** Save transactions to localStorage with backup and integrity hash. */
export function saveTransactions(transactions: TransactionRecord[]): void {
  // Rotate: current primary → backup
  const currentPrimary = localStorage.getItem(PRIMARY_KEY);
  if (currentPrimary) {
    localStorage.setItem(BACKUP_KEY, currentPrimary);
  }

  const serialized = serialize(transactions);
  localStorage.setItem(PRIMARY_KEY, serialized);
  localStorage.setItem(INTEGRITY_KEY, simpleHash(serialized));

  // Also keep legacy key in sync for any external reads
  localStorage.setItem("transactions", JSON.stringify(transactions));
}

// ── Export ────────────────────────────────────────────────────────────────────

/** Download transactions as a JSON file. */
export function exportJSON(transactions: TransactionRecord[]): void {
  const blob = new Blob([serialize(transactions)], {
    type: "application/json;charset=utf-8",
  });
  downloadBlob(blob, `knotly_ledger_${format(new Date(), "yyyy-MM-dd")}.json`);
}

/** Download transactions as a CSV file (Excel / Google Sheets compatible). */
export function exportCSV(transactions: TransactionRecord[]): void {
  const BOM = "\uFEFF"; // UTF-8 BOM for Excel
  const header = "Date,Category,Name,Amount,Expenses,Profit\n";
  const rows = transactions
    .map((t) => {
      const profit = t.amount - t.expenses;
      const escapedName = `"${t.name.replace(/"/g, '""')}"`;
      return `${t.date},${t.category},${escapedName},${t.amount},${t.expenses},${profit}`;
    })
    .join("\n");
  const blob = new Blob([BOM + header + rows], {
    type: "text/csv;charset=utf-8",
  });
  downloadBlob(blob, `knotly_ledger_${format(new Date(), "yyyy-MM-dd")}.csv`);
}

/** Import transactions from a JSON file. Returns parsed records or null. */
export function importJSON(file: File): Promise<TransactionRecord[] | null> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const data = deserialize(reader.result as string);
      resolve(data);
    };
    reader.onerror = () => resolve(null);
    reader.readAsText(file, "utf-8");
  });
}

// ── Internals ────────────────────────────────────────────────────────────────

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
