import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DayPicker } from "react-day-picker";
import { format, setMonth, setYear } from "date-fns";

import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export type CalendarProps = React.ComponentProps<typeof DayPicker>;

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function Calendar({ className, classNames, showOutsideDays = true, ...props }: CalendarProps) {
  const [pickerMode, setPickerMode] = React.useState<"none" | "month" | "year">("none");
  const [displayMonth, setDisplayMonth] = React.useState<Date>(
    (props as any).month || (props as any).selected || new Date()
  );
  const overlayRef = React.useRef<HTMLDivElement>(null);

  // Close overlay on outside click
  React.useEffect(() => {
    if (pickerMode === "none") return;
    const handler = (e: MouseEvent) => {
      if (overlayRef.current && !overlayRef.current.contains(e.target as Node)) {
        setPickerMode("none");
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [pickerMode]);

  const currentYear = displayMonth.getFullYear();
  const currentMonth = displayMonth.getMonth();
  const yearRangeStart = Math.floor(currentYear / 10) * 10 - 1;

  const handleMonthSelect = (monthIndex: number) => {
    const newDate = setMonth(displayMonth, monthIndex);
    setDisplayMonth(newDate);
    setPickerMode("none");
  };

  const handleYearSelect = (year: number) => {
    const newDate = setYear(displayMonth, year);
    setDisplayMonth(newDate);
    setPickerMode("none");
  };

  return (
    <div className="relative">
      <DayPicker
        showOutsideDays={showOutsideDays}
        month={displayMonth}
        onMonthChange={setDisplayMonth}
        className={cn("p-3", className)}
        classNames={{
          months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
          month: "space-y-4",
          caption: "flex justify-center pt-1 relative items-center",
          caption_label: "hidden",
          nav: "space-x-1 flex items-center",
          nav_button: cn(
            buttonVariants({ variant: "outline" }),
            "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100",
          ),
          nav_button_previous: "absolute left-1",
          nav_button_next: "absolute right-1",
          table: "w-full border-collapse space-y-1",
          head_row: "flex",
          head_cell: "text-muted-foreground rounded-md w-9 font-normal text-[0.8rem]",
          row: "flex w-full mt-2",
          cell: "h-9 w-9 text-center text-sm p-0 relative [&:has([aria-selected].day-range-end)]:rounded-r-md [&:has([aria-selected].day-outside)]:bg-accent/50 [&:has([aria-selected])]:bg-accent first:[&:has([aria-selected])]:rounded-l-md last:[&:has([aria-selected])]:rounded-r-md focus-within:relative focus-within:z-20",
          day: cn(buttonVariants({ variant: "ghost" }), "h-9 w-9 p-0 font-normal aria-selected:opacity-100"),
          day_range_end: "day-range-end",
          day_selected:
            "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground",
          day_today: "bg-accent text-accent-foreground",
          day_outside:
            "day-outside text-muted-foreground opacity-50 aria-selected:bg-accent/50 aria-selected:text-muted-foreground aria-selected:opacity-30",
          day_disabled: "text-muted-foreground opacity-50",
          day_range_middle: "aria-selected:bg-accent aria-selected:text-accent-foreground",
          day_hidden: "invisible",
          ...classNames,
        }}
        components={{
          IconLeft: ({ ..._props }) => <ChevronLeft className="h-4 w-4" />,
          IconRight: ({ ..._props }) => <ChevronRight className="h-4 w-4" />,
          CaptionLabel: () => (
            <div className="flex items-center gap-1 text-sm font-medium">
              <button
                type="button"
                onClick={() => setPickerMode(pickerMode === "month" ? "none" : "month")}
                className={cn(
                  "hover:bg-accent hover:text-accent-foreground rounded-md px-2 py-0.5 transition-colors",
                  pickerMode === "month" && "bg-accent text-accent-foreground"
                )}
              >
                {format(displayMonth, "MMMM")}
              </button>
              <button
                type="button"
                onClick={() => setPickerMode(pickerMode === "year" ? "none" : "year")}
                className={cn(
                  "hover:bg-accent hover:text-accent-foreground rounded-md px-2 py-0.5 transition-colors",
                  pickerMode === "year" && "bg-accent text-accent-foreground"
                )}
              >
                {format(displayMonth, "yyyy")}
              </button>
            </div>
          ),
        }}
        {...props}
      />

      {/* Month picker overlay */}
      {pickerMode === "month" && (
        <div
          ref={overlayRef}
          className="absolute inset-x-3 top-10 z-30 bg-card border border-border rounded-lg shadow-lg p-3 pointer-events-auto"
        >
          <div className="grid grid-cols-3 gap-2">
            {MONTHS.map((m, i) => (
              <button
                key={m}
                type="button"
                onClick={() => handleMonthSelect(i)}
                className={cn(
                  "rounded-md py-2 text-sm font-medium transition-colors",
                  i === currentMonth
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-accent hover:text-accent-foreground",
                  i === new Date().getMonth() && currentYear === new Date().getFullYear() && i !== currentMonth
                    && "bg-accent/50 text-accent-foreground"
                )}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Year picker overlay */}
      {pickerMode === "year" && (
        <div
          ref={overlayRef}
          className="absolute inset-x-3 top-10 z-30 bg-card border border-border rounded-lg shadow-lg p-3 pointer-events-auto"
        >
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: 12 }, (_, i) => yearRangeStart + i).map((year) => (
              <button
                key={year}
                type="button"
                onClick={() => handleYearSelect(year)}
                className={cn(
                  "rounded-md py-2 text-sm font-medium transition-colors",
                  year === currentYear
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-accent hover:text-accent-foreground",
                  year === new Date().getFullYear() && year !== currentYear
                    && "bg-accent/50 text-accent-foreground"
                )}
              >
                {year}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
Calendar.displayName = "Calendar";

export { Calendar };
