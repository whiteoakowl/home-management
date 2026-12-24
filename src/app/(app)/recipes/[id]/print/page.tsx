import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { AutoPrint } from "@/components/meals/week-controls";
import { PrintableRecipe } from "@/components/recipes/printable-recipe";
import { RecipeOutputButton } from "@/components/recipes/recipe-output";
import { PrintButton } from "@/components/recipes/recipe-actions";
import { getViewer } from "@/lib/dal";
import { parseSections } from "@/lib/recipe-output";
import { recipeDoc, servingsFor } from "@/lib/recipe-print";
import { getRecipe } from "@/lib/recipes";

export const metadata: Metadata = { title: "Print recipe" };

const btn = "inline-flex h-10 items-center gap-1.5 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm font-medium hover:bg-sunken";

/** One recipe on paper, with only the sections chosen in the popup (?show=…). */
export default async function PrintRecipePage({ params, searchParams }: PageProps<"/recipes/[id]/print">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const viewer = await getViewer();
  const data = await getRecipe(viewer, id);
  if (!data) notFound();
  const servings = servingsFor(data.r.servings ?? null, sp.servings);
  const doc = recipeDoc(data, servings);
  const show = parseSections(sp.show);
  return (
    <div className="mx-auto max-w-3xl">
      <AutoPrint when={sp.auto === "print"} />
      <style>{`@page { margin: 0.5in; }`}</style>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href={`/recipes/${id}${servings !== (data.r.servings ?? 1) ? `?servings=${servings}` : ""}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
          <ArrowLeft className="size-4" /> Back to the recipe
        </Link>
        <div className="flex flex-wrap gap-2">
          <RecipeOutputButton recipeId={id} doc={doc} servings={servings} mode="print" className={btn}>
            <Printer className="size-4" /> Change what&apos;s included
          </RecipeOutputButton>
          <RecipeOutputButton recipeId={id} doc={doc} servings={servings} mode="pdf" className={btn}>
            <Download className="size-4" /> PDF
          </RecipeOutputButton>
          <PrintButton />
        </div>
      </div>
      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-6 sm:p-8 print:border-0 print:bg-transparent print:p-0">
        <PrintableRecipe doc={doc} show={show} />
      </div>
    </div>
  );
}
