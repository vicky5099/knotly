import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { DayPicker } from "react-day-picker";
import { isSameDay } from "date-fns";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

interface Transaction {
  id: string;
  date: Date;
  name: string;
  amount: number;
  expenses: number;
}

type ProfitCalendarProps = React.ComponentProps<typeof DayPicker> & {
  transactions: Transaction[];
};

function ProfitCalendar({ className, classNames, showOutsideDays = true, transactions, ...props }: ProfitCalendarProps) {
  const getDayProfit = (date: Date) => {
    const dayTx = transactions.filter((t) => isSameDay(t.date, date));
    if (dayTx.length === 0) return null;
    return dayTx.reduce((sum, t) => sum + (t.amount - t.expenses), 0);
  };

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      className={cn("p-3 pointer-events-auto", className)}
      classNames={{
        months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
        month: "space-y-4",
        caption: "flex justify-center pt-1 relative items-center",
        caption_label: "text-sm font-medium",
        nav: "space-x-1 flex items-center",
        nav_button: cn(
          buttonVariants({ variant: "outline" }),
          "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100",
        ),
        nav_button_previous: "absolute left-1",
        nav_button_next: "absolute right-1",
        table: "w-full border-collapse space-y-1",
        head_row: "flex",
        head_cell: "text-muted-foreground rounded-md w-14 font-normal text-[0.8rem]",
        row: "flex w-full mt-2",
        cell: "h-14 w-14 text-center text-sm p-0 relative [&:has([aria-selected].day-range-end)]:rounded-r-md [&:has([aria-selected].day-outside)]:bg-accent/50 [&:has([aria-selected])]:bg-accent first:[&:has([aria-selected])]:rounded-l-md last:[&:has([aria-selected])]:rounded-r-md focus-within:relative focus-within:z-20",
        day: cn(buttonVariants({ variant: "ghost" }), "h-14 w-14 p-0 font-normal aria-selected:opacity-100 flex flex-col items-center justify-center gap-0"),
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
        DayContent: ({ date, ...dayProps }) => {
          const profit = getDayProfit(date);
          return (
            <div className="flex flex-col items-center leading-none">
              <span className="text-xs">{date.getDate()}</span>
              {profit !== null && (
                <span
                  className={cn(
                    "text-[9px] font-bold leading-none mt-0.5 transition-colors duration-200",
                    profit > 0 ? "text-profit-positive" : profit < 0 ? "text-profit-negative" : "text-profit-neutral"
                  )}
                >
                  {profit > 0 ? "▲ +" : profit < 0 ? "▼ " : ""}{profit.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                </span>
              )}
            </div>
          );
        },
      }}
      {...props}
    />
  );
}

export { ProfitCalendar };
