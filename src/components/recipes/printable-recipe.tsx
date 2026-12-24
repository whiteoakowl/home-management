import { has, type RecipeDoc, type RecipeSection } from "@/lib/recipe-output";

/**
 * One recipe laid out for paper: title and chosen details, then ingredients
 * in a narrower left column beside the instructions, then special notes
 * across the full width. Only the chosen sections that have content show.
 */
export function PrintableRecipe({ doc, show }: { doc: RecipeDoc; show: RecipeSection[] }) {
  const on = (s: RecipeSection) => show.includes(s) && has(doc, s);
  const details = [...(on("details") ? doc.details : []), ...(doc.scaledNote ? [doc.scaledNote] : [])];
  const both = on("ingredients") && on("instructions");
  return (
    <article className="text-[15px] leading-relaxed text-ink print:text-[11pt] print:text-black">
      <h1 className="text-3xl font-semibold print:text-[22pt]">{doc.name}</h1>
      {on("byline") && <p className="mt-1 text-sm text-ink-soft print:text-black/70">{doc.byline}</p>}
      {details.length > 0 && <p className="mt-1 text-sm text-muted print:text-black/70">{details.join(" · ")}</p>}
      {on("tags") && <p className="mt-1 text-sm text-muted print:text-black/70">{doc.tags.join(", ")}</p>}
      {on("photo") && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={doc.imageUrl!} alt="" className="mt-4 max-h-64 w-full rounded-xl object-cover print:max-h-[3in]" />
      )}
      {on("description") && <p className="mt-4 text-ink-soft print:text-black">{doc.description}</p>}

      {(on("ingredients") || on("instructions")) && (
        <div className={both ? "mt-6 grid grid-cols-1 gap-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)] sm:gap-8 print:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)] print:gap-8" : "mt-6"}>
          {on("ingredients") && (
            <section className="break-inside-avoid-page">
              <h2 className="mb-2 font-sans text-xs font-semibold tracking-[0.12em] text-muted uppercase print:text-black/60">Ingredients</h2>
              <ul className="flex flex-col gap-1 text-[14px] print:text-[10pt]">
                {doc.ingredients.map((i, n) =>
                  "section" in i ? (
                    <li key={n} className={n > 0 ? "mt-2 font-semibold" : "font-semibold"}>
                      {i.section}
                    </li>
                  ) : (
                    <li key={n} className="flex gap-2">
                      <span aria-hidden className="mt-[0.6em] size-1 shrink-0 rounded-full bg-current opacity-60" />
                      <span>{i.text}</span>
                    </li>
                  ),
                )}
              </ul>
            </section>
          )}
          {on("instructions") && (
            <section>
              <h2 className="mb-2 font-sans text-xs font-semibold tracking-[0.12em] text-muted uppercase print:text-black/60">Instructions</h2>
              <ol className="flex list-decimal flex-col gap-2 pl-5 marker:font-semibold">
                {doc.instructions.map((s, i) => (
                  <li key={i} className="break-inside-avoid">
                    {s}
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      )}

      {on("notes") && (
        <section className="mt-6 break-inside-avoid rounded-xl border-2 border-olive-300 p-3 print:border-black/50">
          <h2 className="mb-1 font-sans text-xs font-semibold tracking-[0.12em] uppercase">Special notes</h2>
          <p className="whitespace-pre-line">{doc.notes}</p>
        </section>
      )}
      {on("source") && <p className="mt-4 text-sm break-all text-muted print:text-black/70">Source: {doc.source}</p>}
    </article>
  );
}
