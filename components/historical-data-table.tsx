"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Plus, Trash2, CalendarIcon } from "lucide-react";
import { format } from "date-fns";

interface Entry {
  date: string;
  day: string;
  live: string;
  backtest: string;
  lotSize: string;
  deployedCapital: string;
  note: string;
}

interface HistoricalData {
  title: string;
  entries: Entry[];
  total: {
    live: number;
    backtest: number;
    lotSize: number;
  };
}

interface HistoricalDataTableProps {
  data?: any;
  onDataChange?: (data: HistoricalData) => void;
  strategyName?: string;
}

const emptyEntry: Entry = {
  date: "", day: "", live: "", backtest: "", lotSize: "", deployedCapital: "", note: "",
};

function dateFields(date: Date) {
  return { date: format(date, "yyyy-MM-dd"), day: format(date, "EEE").toUpperCase() };
}

function totals(entries: Entry[]) {
  const sum = (field: "live" | "backtest" | "lotSize") =>
    entries.reduce((total, entry) => total + (parseFloat(entry[field]) || 0), 0);
  return { live: sum("live"), backtest: sum("backtest"), lotSize: sum("lotSize") };
}

export function HistoricalDataTable({
  data: initialData,
  onDataChange,
  strategyName,
}: HistoricalDataTableProps) {
  const savedCount = initialData?.entries?.length ?? 0;
  const [showHistory, setShowHistory] = useState(false);
  const [openDatePicker, setOpenDatePicker] = useState<number | null>(null);
  const [title, setTitle] = useState(initialData?.title ?? strategyName ?? "");
  const [entries, setEntries] = useState<Entry[]>(() => [
    ...(initialData?.entries ?? []).map((e: any) => ({
      ...e,
      date: e.date ?? "",
      day: e.day ?? "",
      live: String(e.live ?? ""),
      backtest: String(e.backtest ?? ""),
      lotSize: String(e.lotSize ?? ""),
      deployedCapital: String(e.deployedCapital ?? e.deployedDate ?? ""),
      note: e.note ?? "",
    })),
    { ...emptyEntry },
  ]);
  const [historySize, setHistorySize] = useState(savedCount);
  const start = showHistory ? 0 : historySize;
  const visible = entries.slice(start);
  const total = totals(visible);

  useEffect(() => {
    const filled = entries.filter((entry, index) =>
      index < historySize || Object.values(entry).some(value => String(value).trim()),
    );
    onDataChange?.({ ...initialData, title, entries: filled, total: totals(filled) });
  }, [entries, historySize, initialData, onDataChange, title]);

  const deleteRow = (index: number) => {
    if (index < historySize) setHistorySize(historySize - 1);
    setEntries(entries.filter((_, i) => i !== index));
  };

  const updateEntry = (index: number, field: keyof Entry, value: string) => {
    setEntries(entries.map((entry, i) => i === index ? { ...entry, [field]: value } : entry));
  };

  const handleDateSelect = (date: Date | undefined, index: number) => {
    if (!date) return;
    setEntries(entries.map((entry, i) => i === index ? { ...entry, ...dateFields(date) } : entry));
    setOpenDatePicker(null);
  };

  return (
    <div className="space-y-4">
      {historySize > 0 && (
        <Button variant="outline" aria-expanded={showHistory} onClick={() => setShowHistory(!showHistory)}>
          {showHistory ? "Hide" : "Show"} history ({historySize})
        </Button>
      )}
      {(showHistory || !historySize) && (
        <label className="block text-sm font-medium">
          Title
          <Input value={title} onChange={e => setTitle(e.target.value)} className="bg-background border-input" />
        </label>
      )}
      <div className="border border-border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="border-b-2">
              <TableHead className="bg-muted w-12 text-center font-bold">
                #
              </TableHead>
              <TableHead className="bg-muted font-bold">Date</TableHead>
              <TableHead className="bg-muted font-bold">Day</TableHead>
              <TableHead className="bg-muted text-right font-bold">
                Live P&L
              </TableHead>
              <TableHead className="bg-muted text-right font-bold">
                Backtest P&L
              </TableHead>
              <TableHead className="bg-muted text-right font-bold">
                Lot Size
              </TableHead>
              <TableHead className="bg-muted text-right font-bold">
                Deployed Capital
              </TableHead>
              <TableHead className="bg-muted font-bold">Note</TableHead>
              <TableHead className="bg-muted w-20 text-center font-bold">
                Action
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={9}
                  className="text-center text-muted-foreground py-8"
                >
                  No data yet. Click "Add Row" to start adding data.
                </TableCell>
              </TableRow>
            ) : (
              visible.map((entry, row) => {
                const idx = row + start;
                const liveNum = parseFloat(entry.live) || 0;
                const backtestNum = parseFloat(entry.backtest) || 0;

                const isLiveProfit = liveNum >= 0;
                const isBacktestProfit = backtestNum >= 0;

                return (
                  <TableRow
                    key={idx}
                    className="hover:bg-muted/50 transition-colors"
                  >
                    <TableCell className="text-center font-medium">
                      {row + 1}
                    </TableCell>
                    <TableCell className="p-1">
                      <div className="flex items-center gap-1">
                        <Input
                          value={entry.date}
                          onChange={(e) =>
                            updateEntry(idx, "date", e.target.value)
                          }
                          className="h-8 border-input bg-background focus-visible:ring-1 focus-visible:ring-ring flex-1"
                          placeholder="Date"
                        />
                        <Popover
                          open={openDatePicker === idx}
                          onOpenChange={(open) =>
                            setOpenDatePicker(open ? idx : null)
                          }
                        >
                          <PopoverTrigger asChild>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 w-8 p-0"
                            >
                              <CalendarIcon className="h-4 w-4" />
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={
                                entry.date ? new Date(entry.date) : undefined
                              }
                              onSelect={(date) => handleDateSelect(date, idx)}
                              initialFocus
                            />
                          </PopoverContent>
                        </Popover>
                      </div>
                    </TableCell>
                    <TableCell className="p-1">
                      <Input
                        value={entry.day}
                        onChange={(e) =>
                          updateEntry(idx, "day", e.target.value)
                        }
                        className="h-8 border-input bg-background focus-visible:ring-1 focus-visible:ring-ring w-20 font-medium"
                        placeholder="Day"
                      />
                    </TableCell>
                    <TableCell className="p-1 text-right">
                      <Input
                        value={entry.live}
                        onChange={(e) =>
                          updateEntry(idx, "live", e.target.value)
                        }
                        className={`h-8 border-input bg-background focus-visible:ring-1 focus-visible:ring-ring text-right font-semibold ${
                          liveNum < 0
                            ? "text-red-600 dark:text-red-400"
                            : liveNum > 0
                              ? "text-green-600 dark:text-green-400"
                              : "text-foreground"
                        }`}
                        type="number"
                      />
                    </TableCell>
                    <TableCell className="p-1 text-right">
                      <Input
                        value={entry.backtest}
                        onChange={(e) =>
                          updateEntry(idx, "backtest", e.target.value)
                        }
                        className={`h-8 border-input bg-background focus-visible:ring-1 focus-visible:ring-ring text-right font-semibold ${
                          backtestNum < 0
                            ? "text-red-600 dark:text-red-400"
                            : backtestNum > 0
                              ? "text-green-600 dark:text-green-400"
                              : "text-foreground"
                        }`}
                        type="number"
                      />
                    </TableCell>
                    <TableCell className="p-1 text-right">
                      <Input
                        value={entry.lotSize}
                        onChange={(e) =>
                          updateEntry(idx, "lotSize", e.target.value)
                        }
                        className="h-8 border-input bg-background focus-visible:ring-1 focus-visible:ring-ring text-right"
                        type="number"
                      />
                    </TableCell>
                    <TableCell className="p-1 text-right">
                      <Input
                        value={entry.deployedCapital}
                        onChange={(e) =>
                          updateEntry(idx, "deployedCapital", e.target.value)
                        }
                        className="h-8 border-input bg-background focus-visible:ring-1 focus-visible:ring-ring text-right"
                        type="number"
                        step="0.01"
                      />
                    </TableCell>
                    <TableCell className="p-1">
                      <Input
                        value={entry.note}
                        onChange={(e) =>
                          updateEntry(idx, "note", e.target.value)
                        }
                        className="h-8 border-input bg-background focus-visible:ring-1 focus-visible:ring-ring"
                        placeholder="Note"
                      />
                    </TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => deleteRow(idx)}
                        className="h-8 w-8 p-0 text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}

            {/* Total Row */}
            <TableRow className="font-bold border-t-2 bg-muted/30">
              <TableCell colSpan={3} className="text-lg font-bold">
                {start ? "New rows" : "Total"}
              </TableCell>
              <TableCell
                className={`text-right text-lg font-bold ${
                  total.live < 0
                    ? "text-red-600 dark:text-red-400"
                    : total.live > 0
                      ? "text-green-600 dark:text-green-400"
                      : "text-foreground"
                }`}
              >
                {total.live >= 0 ? "+" : ""}
                {total.live.toLocaleString()}
              </TableCell>
              <TableCell
                className={`text-right text-lg font-bold ${
                  total.backtest < 0
                    ? "text-red-600 dark:text-red-400"
                    : total.backtest > 0
                      ? "text-green-600 dark:text-green-400"
                      : "text-foreground"
                }`}
              >
                {total.backtest >= 0 ? "+" : ""}
                {total.backtest.toLocaleString()}
              </TableCell>
              <TableCell className="text-right text-lg font-bold"></TableCell>
              <TableCell></TableCell>
              <TableCell colSpan={2}></TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>

      <div className="flex justify-end gap-2">
        <Button
          variant="outline"
          onClick={() => setEntries([...entries, { ...emptyEntry, ...dateFields(new Date()) }])}
        >
          <Plus className="w-4 h-4 mr-2" />
          Add Today's Row
        </Button>
        <Button onClick={() => setEntries([...entries, { ...emptyEntry }])} className="bg-primary hover:bg-primary/90">
          <Plus className="w-4 h-4 mr-2" />
          Add Row
        </Button>
      </div>
    </div>
  );
}
