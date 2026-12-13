"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { GripVertical, Plus, X } from "lucide-react";
import { addSide, moveMeal, removeMeal, setMeal } from "@/app/actions/meals";
import { FormModal } from "@/components/forms/action-form";
import { CheckboxField, FormRow, NumberField, SelectField, TextField } from "@/components/forms/fields";
import { ActionButton } from "@/components/forms/inline";
import { cn } from "@/lib/utils";

/** A side dish listed on its meal. */
export type PlannedSide = { id: string; recipeId: string | null; name: string; missing: number | null; warnings?: string[]; canRemove?: boolean };
export type PlannedMeal = { id: string; date: string; slot: string; recipeId: string | null; name: string; servings: number | null; missing: number | null; thumbUrl: string | null; warnings?: string[]; canRemove?: boolean; sides?: PlannedSide[] };

const SLOTS = [
  { key: "breakfast", label: "Breakfast" },
  { key: "lunch", label: "Lunch" },
  { key: "dinner", label: "Dinner" },
] as const;

/**
 * Side dishes: one box per side, with the family's recipes suggested as you type
 * (a recipe's name links the side to that recipe; anything else is just text).
 */
function SidesInput({ recipes, start = 0 }: { recipes: { id: string; name: string }[]; start?: number }) {
  const [count, setCount] = useState(start);
  const listId = useId();
  return (
    <div className="flex flex-col gap-2">
      {count > 0 && <span className="text-sm font-medium text-ink-soft">Sides</span>}
      <datalist id={listId}>
        {recipes.map((r) => (
          <option key={r.id} value={r.name} />
        ))}
      </datalist>
      {Array.from({ length: count }, (_, i) => (
        <input
          key={i}
          name="side"
          list={listId}
          autoFocus={i === count - 1 && i > 0}
          maxLength={120}
          aria-label={`Side ${i + 1}`}
          placeholder={i === 0 ? "Mashed potatoes, salad, garlic bread…" : "Another side"}
          className="h-11 rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-[15px] placeholder:text-muted focus:border-primary-500 focus:outline-none"
        />
      ))}
      {count < 6 && (
        <button type="button" onClick={() => setCount((c) => c + 1)} className="inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-1 text-sm font-medium text-primary-700 hover:bg-primary-50">
          <Plus className="size-4" /> {count ? "Add another side" : "Add a side"}
        </button>
      )}
    </div>
  );
}

/** "+ Side" on a planned meal. */
function AddSide({ meal, recipes, canShop }: { meal: PlannedMeal; recipes: { id: string; name: string }[]; canShop: boolean }) {
  return (
    <FormModal
      title={`Add a side to ${meal.name}`}
      action={addSide}
      submitLabel="Add side"
      size="sm"
      triggerAriaLabel={`Add a side to ${meal.name}`}
      triggerContent={
        <>
          <Plus className="size-3" /> Side
        </>
      }
      triggerClassName="inline-flex h-6 items-center gap-0.5 rounded-full px-1.5 text-[11px] font-medium text-primary-700 hover:bg-surface"
    >
      <input type="hidden" name="entryId" value={meal.id} />
      <SidesInput recipes={recipes} start={1} />
      {canShop && <CheckboxField name="addMissing" label="Add missing ingredients for side recipes to the shopping list" defaultChecked />}
    </FormModal>
  );
}

function AddMeal({ date, slot, recipes, canShop, privateSpace, another }: { date: string; slot: string; recipes: { id: string; name: string }[]; canShop: boolean; privateSpace?: boolean; another?: boolean }) {
  const [mode, setMode] = useState<"recipe" | "text">(recipes.length ? "recipe" : "text");
  const day = new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
  return (
    <FormModal
      title={`${SLOTS.find((s) => s.key === slot)?.label ?? "Meal"} · ${day}`}
      action={setMeal}
      submitLabel="Add to plan"
      size="sm"
      triggerAriaLabel={another ? `Add another ${slot} on ${day}` : `Add ${slot} on ${day}`}
      triggerContent={
        another ? (
          <>
            <Plus className="size-3.5" /> Add another
          </>
        ) : (
          <Plus className="size-4" />
        )
      }
      triggerClassName={cn(
        "flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-line-strong text-muted hover:border-primary-400 hover:bg-primary-50 hover:text-primary-600",
        another ? "h-7 text-xs" : "h-8",
      )}
    >
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="slot" value={slot} />
      {privateSpace && <input type="hidden" name="space" value="mine" />}
      {recipes.length > 0 && (
        <div className="inline-flex w-fit rounded-xl bg-sunken p-1">
          {(["recipe", "text"] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMode(m)} className={cn("rounded-lg px-3 py-1.5 text-sm font-medium", mode === m ? "bg-surface shadow-sm" : "text-muted")}>
              {m === "recipe" ? "From recipes" : "Something else"}
            </button>
          ))}
        </div>
      )}
      {mode === "recipe" ? (
        <>
          <SelectField name="recipeId" label="Recipe" required placeholder="Choose a recipe…" options={recipes.map((r) => ({ value: r.id, label: r.name }))} />
          <FormRow>
            <NumberField name="servings" label="Servings" min={1} placeholder="Recipe default" />
          </FormRow>
          <SidesInput recipes={recipes} />
          {canShop && <CheckboxField name="addMissing" label="Check the pantry and add missing ingredients to the shopping list" defaultChecked />}
        </>
      ) : (
        <>
          <TextField name="title" label="Meal" placeholder="Leftovers, pizza night, eat out…" hint="Leave blank to use the recipe's name from the link." />
          <TextField name="recipeUrl" type="url" inputMode="url" label="Recipe link (optional)" placeholder="https://…" hint="Paste a recipe website. We'll save it to recipes with its ingredient list." />
          <SidesInput recipes={recipes} />
          {canShop && <CheckboxField name="addMissing" label="Check the pantry and add missing ingredients to the shopping list" defaultChecked />}
        </>
      )}
    </FormModal>
  );
}

/** Where a dragged meal would land: a day and meal slot. */
type Spot = { date: string; slot: string; meal?: string };
type Drag = { id: string; name: string; from: Spot; x: number; y: number; over: Spot | null };

/**
 * The week's meals. Drag a meal (on phones, by its ⋮⋮ handle) to another day
 * or meal to move it; dropping on a meal swaps the two.
 */
export function MealPlanner({
  days,
  today,
  meals,
  recipes,
  canEdit,
  canShop,
  privateSpace,
}: {
  days: string[];
  today: string;
  meals: PlannedMeal[];
  recipes: { id: string; name: string }[];
  /** May add meals (Add or Edit access, or their own private plan). */
  canEdit: boolean;
  canShop: boolean;
  privateSpace?: boolean;
}) {
  // Local copy so a move shows instantly; reset whenever the server sends new meals.
  const [list, setList] = useState(meals);
  const [prev, setPrev] = useState(meals);
  if (prev !== meals) {
    setPrev(meals);
    setList(meals);
  }
  const [drag, setDrag] = useState<Drag | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [, start] = useTransition();
  const router = useRouter();
  const dragRef = useRef<Drag | null>(null);
  const pending = useRef<{ id: string; from: Spot; x0: number; y0: number; pointer: number; name: string; handle: boolean } | null>(null);
  const scrollV = useRef(0);

  const at = (d: string, s: string) => list.filter((m) => m.date === d && m.slot === s);
  const spotAt = (x: number, y: number): Spot | null => {
    const hit = document.elementFromPoint(x, y);
    const el = hit?.closest<HTMLElement>("[data-spot]");
    if (!el) return null;
    const [date, slot] = el.dataset.spot!.split("|");
    // Over another meal's card: swap with it. Over the slot itself: join that meal.
    const meal = hit?.closest<HTMLElement>("[data-meal]")?.dataset.meal;
    return { date: date!, slot: slot!, meal: meal && meal !== dragRef.current?.id ? meal : undefined };
  };

  const drop = (d: Drag) => {
    const to = d.over;
    if (!to || (!to.meal && to.date === d.from.date && to.slot === d.from.slot)) return;
    const before = list;
    // Optimistic: move it there (dropped on a meal: the two swap places).
    setList((xs) => xs.map((m) => (m.id === d.id ? { ...m, date: to.date, slot: to.slot } : m.id === to.meal ? { ...m, ...d.from } : m)));
    setMsg(null);
    start(async () => {
      const res = await moveMeal({ id: d.id, date: to.date, slot: to.slot, swapWith: to.meal ?? null });
      if (!res.ok) {
        setList(before);
        setMsg(res.message ?? "That didn't move.");
      }
      router.refresh();
    });
  };

  // Follow the pointer once a drag starts; scroll the page near the top/bottom edge.
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const p = pending.current;
      if (!p || e.pointerId !== p.pointer) return;
      if (!dragRef.current) {
        if (Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 6) return;
        dragRef.current = { id: p.id, name: p.name, from: p.from, x: e.clientX, y: e.clientY, over: null };
      }
      e.preventDefault();
      const next = { ...dragRef.current, x: e.clientX, y: e.clientY, over: spotAt(e.clientX, e.clientY) };
      dragRef.current = next;
      setDrag(next);
      const edge = 70;
      scrollV.current = e.clientY < edge ? -14 : e.clientY > window.innerHeight - edge ? 14 : 0;
    };
    const up = (e: PointerEvent) => {
      const p = pending.current;
      if (!p || e.pointerId !== p.pointer) return;
      const d = dragRef.current;
      pending.current = null;
      dragRef.current = null;
      scrollV.current = 0;
      setDrag(null);
      if (d && e.type === "pointerup") drop(d);
    };
    let raf = 0;
    const tick = () => {
      if (scrollV.current) window.scrollBy(0, scrollV.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  });

  const begin = (e: React.PointerEvent, m: PlannedMeal, handle: boolean) => {
    // Touch: only from the handle (so the page still scrolls). Mouse/pen: anywhere on the card.
    if (e.button !== 0 || (e.pointerType === "touch" && !handle)) return;
    if ((e.target as HTMLElement).closest("a,button:not([data-grip])")) return;
    pending.current = { id: m.id, from: { date: m.date, slot: m.slot }, x0: e.clientX, y0: e.clientY, pointer: e.pointerId, name: m.name, handle };
  };

  const over = (d: string, s: string) => drag?.over?.date === d && drag.over.slot === s && !drag.over.meal && !(drag.from.date === d && drag.from.slot === s);

  return (
    <>
      {msg && (
        <p role="alert" className="mb-3 rounded-xl bg-wine-50 px-4 py-2 text-sm text-wine-700">
          {msg}
        </p>
      )}
      {canEdit && list.some((m) => m.canRemove ?? canEdit) && <p className="mb-2 text-xs text-muted">Drag a meal (on phones, by its ⋮⋮ handle) to move it with its sides to another day or meal. Drop it on another meal to swap them.</p>}
      <div className={cn("grid gap-3 md:grid-cols-7", drag && "select-none")}>
        {days.map((d) => {
          const date = new Date(`${d}T12:00:00Z`);
          const snacks = at(d, "snack");
          return (
            <section key={d} className={cn("flex flex-col gap-2 rounded-2xl border bg-surface p-3", d === today ? "border-primary-300 ring-2 ring-primary-100" : "border-line")}>
              <header className="flex items-baseline justify-between md:flex-col md:items-start">
                <h2 className="font-sans text-sm font-semibold">{date.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" })}</h2>
                <span className="text-xs text-muted">{date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}</span>
              </header>
              {[...SLOTS, ...(snacks.length ? [{ key: "snack", label: "Snack" } as const] : [])].map((s) => (
                <div key={s.key} data-spot={`${d}|${s.key}`} className={cn("flex flex-col gap-1.5 rounded-lg transition-colors", drag && "outline-dashed outline-1 outline-transparent", over(d, s.key) && "bg-primary-100/70 outline-primary-400")}>
                  <p className="text-[11px] font-semibold tracking-wide text-muted uppercase">{s.label}</p>
                  {at(d, s.key).map((m) => {
                    const movable = m.canRemove ?? canEdit;
                    const dragging = drag?.id === m.id;
                    return (
                      <div
                        key={m.id}
                        data-meal={m.id}
                        onPointerDown={movable ? (e) => begin(e, m, false) : undefined}
                        className={cn("group relative flex items-start gap-1.5 rounded-lg bg-primary-50/70 p-1.5", movable && "md:cursor-grab", dragging && "opacity-40", drag?.over?.meal === m.id && "ring-2 ring-primary-400")}
                      >
                        {movable && (
                          <button
                            type="button"
                            data-grip
                            aria-label={`Drag to move ${m.name}`}
                            onPointerDown={(e) => {
                              e.stopPropagation();
                              begin(e, m, true);
                            }}
                            className="-my-0.5 -ml-0.5 flex w-4 shrink-0 cursor-grab touch-none items-center justify-center self-stretch rounded text-muted hover:bg-surface xl:hidden"
                          >
                            <GripVertical className="size-4" />
                          </button>
                        )}
                        {m.thumbUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={m.thumbUrl} alt="" draggable={false} className="size-8 shrink-0 rounded-md object-cover" />
                        )}
                        <div className={cn("min-w-0 flex-1 [overflow-wrap:anywhere] xl:[overflow-wrap:normal]", movable && "pr-4")}>
                          {m.recipeId ? (
                            <Link href={`/recipes/${m.recipeId}`} draggable={false} className="line-clamp-2 text-sm font-medium hover:underline">
                              {m.name}
                            </Link>
                          ) : (
                            <p className="line-clamp-2 text-sm font-medium">{m.name}</p>
                          )}
                          {!!m.warnings?.length && (
                            <p className="mt-0.5 rounded bg-wine-50 px-1 text-[11px] font-medium text-wine-700" title={`Allergy / diet conflict: ${m.warnings.join("; ")}`}>
                              ⚠ {m.warnings.join("; ")}
                            </p>
                          )}
                          {m.missing !== null && (
                            <p className={cn("text-[11px] font-medium", m.missing ? "text-red-700" : "text-green-700")}>{m.missing ? `${m.missing} to buy` : "✓ All in stock"}</p>
                          )}
                          {!!m.sides?.length && (
                            <ul className="mt-1 flex flex-col gap-0.5" aria-label={`Sides with ${m.name}`}>
                              {m.sides.map((sd) => (
                                <li key={sd.id} className="group/side flex items-start gap-1 text-xs text-ink-soft">
                                  <span className="shrink-0 text-primary-500" aria-hidden>
                                    +
                                  </span>
                                  <span className="min-w-0 flex-1">
                                    {sd.recipeId ? (
                                      <Link href={`/recipes/${sd.recipeId}`} draggable={false} className="hover:underline">
                                        {sd.name}
                                      </Link>
                                    ) : (
                                      sd.name
                                    )}
                                    {sd.missing !== null && sd.missing > 0 && <span className="ml-1 font-medium text-red-700">· {sd.missing} to buy</span>}
                                    {!!sd.warnings?.length && (
                                      <span className="ml-1 font-medium text-wine-700" title={`Allergy / diet conflict: ${sd.warnings.join("; ")}`}>
                                        ⚠
                                      </span>
                                    )}
                                  </span>
                                  {(sd.canRemove ?? canEdit) && (
                                    <ActionButton action={removeMeal} fields={{ id: sd.id }} label={`Remove ${sd.name}`} className="size-4 shrink-0 rounded-full text-muted opacity-100 hover:text-wine-500 md:opacity-0 md:group-hover/side:opacity-100">
                                      <X className="size-3" />
                                    </ActionButton>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                          {movable && (
                            <div className={cn(drag && "invisible")}>
                              <AddSide meal={m} recipes={recipes} canShop={canShop} />
                            </div>
                          )}
                        </div>
                        {movable && (
                          <ActionButton action={removeMeal} fields={{ id: m.id }} label={`Remove ${m.name}`} className="absolute top-1 right-1 size-5 rounded-full text-muted opacity-100 hover:bg-surface hover:text-wine-500 md:opacity-0 md:group-hover:opacity-100">
                            <X className="size-3.5" />
                          </ActionButton>
                        )}
                      </div>
                    );
                  })}
                  {/* While dragging, buttons stay in place (hidden) so nothing shifts under the pointer. */}
                  {drag && at(d, s.key).length === 0 ? (
                    <span className="flex h-8 items-center justify-center rounded-lg border border-dashed border-line-strong text-xs text-muted">Drop here</span>
                  ) : (
                    canEdit && (
                      <div className={cn(drag && "invisible")}>
                        <AddMeal date={d} slot={s.key} recipes={recipes} canShop={canShop} privateSpace={privateSpace} another={at(d, s.key).length > 0} />
                      </div>
                    )
                  )}
                </div>
              ))}
            </section>
          );
        })}
      </div>
      {drag && (
        <div className="pointer-events-none fixed z-50 max-w-48 -translate-x-1/2 -translate-y-1/2 rounded-lg bg-surface px-3 py-2 text-sm font-medium shadow-[var(--shadow-pop)] ring-2 ring-primary-400" style={{ left: drag.x, top: drag.y }}>
          {drag.name}
        </div>
      )}
    </>
  );
}
