import type { Metadata } from "next";
import { TOOL_BUTTON, TOOL_ICON } from "@/components/ui/tool-button";
import { notFound } from "next/navigation";
import { and, count, eq, sql } from "drizzle-orm";
import { PackageCheck, TriangleAlert } from "lucide-react";
import { db } from "@/db";
import { listItems } from "@/db/schema";
import { putAwayChecked, restockLowItems } from "@/app/actions/kitchen";
import { ActionButton } from "@/components/forms/inline";
import { ListDetail } from "@/components/lists/list-detail";
import { FeedNeeded } from "@/components/farm/feed-needed";
import { ShoppingExpenseModal } from "@/components/budget/budget-forms";
import { budgetCategories } from "@/lib/budget";
import { todayIn } from "@/lib/dates";
import { getViewer } from "@/lib/dal";
import { itemVisible, loadList } from "@/lib/lists";

export const metadata: Metadata = { title: "Shopping list" };

export default async function ShoppingListPage({ params }: PageProps<"/shopping/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const viewer = await getViewer();
  const list = await loadList(viewer, id).catch(() => null);
  if (!list) notFound();
  const own = list.ownerMemberId === viewer.member.id;
  const [{ n, cart } = { n: 0, cart: 0 }] = await db.select({ n: count(), cart: sql<number>`coalesce(sum(${listItems.priceCents}),0)::int` }).from(listItems).where(and(eq(listItems.listId, id), eq(listItems.checked, true), itemVisible(viewer)));
  const cats = viewer.can("budget", "edit") ? await budgetCategories(viewer) : [];
  return (
    <ListDetail
      viewer={viewer}
      id={id}
      aside={list.ownerMemberId ? undefined : <FeedNeeded viewer={viewer} />}
      backHref={list.ownerMemberId ? (own ? "/shopping?space=mine&all=1" : `/shopping?space=${list.ownerMemberId}&all=1`) : "/shopping?all=1"}
      printHref={`/shopping/${id}/print`}
      extraActions={
        <>
          {(list.ownerMemberId ? own : viewer.can("kitchen", "add")) && n > 0 && (
            <ActionButton action={putAwayChecked} fields={{ id }} className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-primary-600 px-2 text-[13px] font-semibold text-white hover:bg-primary-700 sm:h-9 sm:gap-1.5 sm:px-3 sm:text-sm">
              <PackageCheck className={TOOL_ICON} /> Put {n} away in {list.ownerMemberId ? "My Pantry" : "the Family Pantry"}
            </ActionButton>
          )}
          {viewer.can("budget", "edit") && <ShoppingExpenseModal listId={id} categories={cats} today={todayIn(viewer.family.timezone)} defaultCategory={cats.find((c) => /grocer/i.test(c.name))?.id} defaultAmount={cart || undefined} />}
          {!list.ownerMemberId && viewer.can("shopping", "add") && viewer.can("kitchen") && (
            <ActionButton action={restockLowItems} fields={{}} className={TOOL_BUTTON}>
              <TriangleAlert className={TOOL_ICON} /> Add low stock
            </ActionButton>
          )}
        </>
      }
    />
  );
}
