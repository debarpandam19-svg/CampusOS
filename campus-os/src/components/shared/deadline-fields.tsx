"use client";

import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface DeadlineFieldsProps {
  idPrefix: string;
  label: string;
  date: string;
  time: string;
  onDateChange: (nextDate: string) => void;
  onTimeChange: (nextTime: string) => void;
}

/**
 * Reusable Date + Time input pair for task and project deadlines.
 */
export function DeadlineFields({
  idPrefix,
  label,
  date,
  time,
  onDateChange,
  onTimeChange,
}: DeadlineFieldsProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={`${idPrefix}-date`}>{label}</Label>
        {date && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="h-5 gap-1 px-1.5 text-[11px] text-muted-foreground hover:text-foreground"
            onClick={() => {
              onDateChange("");
              onTimeChange("");
            }}
          >
            <X className="size-3" />
            Clear
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Input
          id={`${idPrefix}-date`}
          type="date"
          value={date}
          onChange={(e) => {
            const next = e.target.value;
            onDateChange(next);
            if (next && !time) {
              onTimeChange("23:59");
            } else if (!next) {
              onTimeChange("");
            }
          }}
          aria-label={`${label} date`}
        />
        <Input
          id={`${idPrefix}-time`}
          type="time"
          value={date ? time || "23:59" : ""}
          onChange={(e) => onTimeChange(e.target.value)}
          disabled={!date}
          aria-label={`${label} time`}
          title={date ? "Deadline time" : "Pick a date first to set time"}
        />
      </div>
    </div>
  );
}
