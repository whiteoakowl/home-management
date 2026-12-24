"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Download, LoaderCircle, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { DEFAULT_SECTIONS, has, pdfFileName, RECIPE_SECTIONS, recipePdf, type RecipeDoc, type RecipeSection } from "@/lib/recipe-output";
import { cn } from "@/lib/utils";

const KEY = "hearth.recipeSections";
const remembered = (): RecipeSection[] | null => {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) ?? "null");
    return Array.isArray(v) ? v.filter((k) => RECIPE_SECTIONS.some((s) => s.key === k)) : null;
  } catch {
    return null;
  }
};
const remember = (v: RecipeSection[]) => {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(v));
  } catch {
    /* private mode */
  }
};

/** Fetch the recipe photo as a data URL for the PDF (same site, so the sign-in cookie applies). */
async function photoData(url: string | null) {
  if (!url) return null;
  try {
    const blob = await (await fetch(url)).blob();
    if (!/^image\/(jpe?g|png)$/.test(blob.type)) {
      // pdfmake takes JPEG and PNG: redraw anything else (WebP, HEIC previews) as JPEG.
      const img = await createImageBitmap(blob);
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      c.getContext("2d")!.drawImage(img, 0, 0);
      return c.toDataURL("image/jpeg", 0.85);
    }
    return await new Promise<string>((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(String(fr.result));
      fr.onerror = rej;
      fr.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/**
 * Print or download a recipe: first a popup to tick what to include. Print
 * opens the print page (one sheet, ingredients beside the instructions);
 * Download builds a PDF file in the browser.
 */
export function RecipeOutputButton({ recipeId, doc, servings, mode, className, children }: { recipeId: string; doc: RecipeDoc; servings: number; mode: "print" | "pdf"; className?: string; children: ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<RecipeSection[]>(DEFAULT_SECTIONS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const offered = RECIPE_SECTIONS.filter((s) => has(doc, s.key));

  const show = () => {
    setPicked(remembered() ?? DEFAULT_SECTIONS);
    setError(null);
    setOpen(true);
  };
  const toggle = (k: RecipeSection) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  const chosen = offered.map((s) => s.key).filter((k) => picked.includes(k));

  const go = async () => {
    if (!chosen.length) return setError("Tick at least one thing to include.");
    remember(picked);
    if (mode === "print") {
      setOpen(false);
      router.push(`/recipes/${recipeId}/print?show=${chosen.join(",")}&servings=${servings}&auto=print`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const [{ default: pdfMake }, vfs] = await Promise.all([import("pdfmake/build/pdfmake"), import("pdfmake/build/vfs_fonts")]);
      pdfMake.addVirtualFileSystem(vfs.default ?? vfs);
      const image = chosen.includes("photo") ? await photoData(doc.imageUrl) : null;
      await pdfMake.createPdf(recipePdf(doc, chosen, image)).download(pdfFileName(doc.name));
      setOpen(false);
    } catch (e) {
      console.error(e);
      setError("The PDF couldn't be made. Try again, or use Print and choose Save as PDF.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" onClick={show} className={className} aria-label={mode === "pdf" ? "Download recipe as PDF" : "Print recipe"} title={mode === "pdf" ? "Download PDF" : "Print"}>
        {children}
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        size="sm"
        title={mode === "pdf" ? "Download as PDF" : "Print recipe"}
        description="Tick what to include."
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={go} disabled={busy} icon={busy ? <LoaderCircle className="size-4 animate-spin" /> : mode === "pdf" ? <Download className="size-4" /> : <Printer className="size-4" />}>
              {mode === "pdf" ? (busy ? "Making PDF…" : "Download PDF") : "Print"}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-1">
          <div className="mb-1 flex gap-3 text-sm">
            <button type="button" className="font-medium text-primary-700 hover:underline" onClick={() => setPicked(offered.map((s) => s.key))}>
              Select all
            </button>
            <button type="button" className="font-medium text-primary-700 hover:underline" onClick={() => setPicked([])}>
              Clear
            </button>
          </div>
          {offered.map((s) => (
            <label key={s.key} className={cn("flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-sunken")}>
              <input type="checkbox" className="size-5 accent-primary-600" checked={picked.includes(s.key)} onChange={() => toggle(s.key)} />
              <span className="text-[15px]">{s.label}</span>
            </label>
          ))}
          {doc.scaledNote && <p className="mt-1 text-xs text-muted">Quantities are for {servings} servings, as shown on the recipe.</p>}
          {error && (
            <p role="alert" className="mt-2 rounded-xl bg-wine-50 px-3 py-2 text-sm text-wine-700">
              {error}
            </p>
          )}
        </div>
      </Modal>
    </>
  );
}
