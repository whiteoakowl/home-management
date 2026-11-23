import { Fragment } from "react";
import { gameDateParts, gameTimeParts, type GameWhen } from "@/lib/sports";
import { cn } from "@/lib/utils";

/**
 * A game's or event's dates and times on at most a few tidy lines: each
 * piece ("Sat, Nov 30", "– Mon, Dec 2", "Arrive 7:30 AM ·", "8 AM–5 PM")
 * stays whole and lines only break between pieces, never before a "·".
 */
function Pieces({ parts, sep = "" }: { parts: string[]; sep?: string }) {
  return parts.map((p, i) => (
    <Fragment key={i}>
      {i > 0 && " "}
      <span className="whitespace-nowrap">
        {p}
        {i < parts.length - 1 ? sep : ""}
      </span>
    </Fragment>
  ));
}

export function GameWhenLines({ g, className, extra }: { g: GameWhen; className?: string; extra?: string | null }) {
  const times = gameTimeParts(g);
  return (
    <span className={cn("block min-w-0", className)}>
      <span className="block font-medium">
        <Pieces parts={[...gameDateParts(g), ...(extra ? [] : [])]} />
        {extra && (
          <>
            {" "}
            <span className="font-normal whitespace-nowrap text-muted">· {extra}</span>
          </>
        )}
      </span>
      {times.length > 0 && (
        <span className="block text-muted tabular-nums">
          <Pieces parts={times} sep=" ·" />
        </span>
      )}
    </span>
  );
}
