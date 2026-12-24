import type { ReactNode } from "react";

/**
 * Keeps a small group of buttons on the same line (for example Edit and the
 * trash icon), so when a row of buttons wraps on a phone the trash icon never
 * ends up alone on a line of its own.
 */
export function KeepTogether({ children }: { children: ReactNode }) {
  return <span className="inline-flex shrink-0 flex-nowrap items-center gap-2">{children}</span>;
}
