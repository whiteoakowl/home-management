import Link from "next/link";
import { TOOL_BUTTON, TOOL_ICON, TOOL_ICON_BUTTON } from "@/components/ui/tool-button";
import { notFound } from "next/navigation";
import { Archive, ArchiveRestore, ArrowLeft, Lock, Pencil, Printer, Trash2, Users } from "lucide-react";
import { archiveList, clearChecked, deleteList } from "@/app/actions/lists";
import { ActionButton } from "@/components/forms/inline";
import { Card } from "@/components/ui/card";
import { Badge, PageHeader } from "@/components/ui/display";
import { type Viewer } from "@/lib/dal";
import { todayIn } from "@/lib/dates";
import { frequentItems, listModule, loadList, canAddToList, canCheckList, loadListItems } from "@/lib/lists";
import { categoryOptions, memberOptions } from "@/lib/queries";
import { getRecordAccess } from "@/lib/records";
import type { ReactNode } from "react";
import { ListFormModal } from "./list-form";
import { ListView } from "./list-view";

const KIND_LABEL = { checklist: "Checklist", bullet: "Bullet list", numbered: "Numbered list", todo: "To-do list", shopping: "Shopping list" };

/** Shared detail page for /lists/[id] and /shopping/[id]. */
/** Small round icon buttons beside the list's title. */
const TITLE_ICON = "inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-sunken hover:text-ink";

export async function ListDetail({ viewer, id, backHref, extraActions, aside, printHref }: { viewer: Viewer; id: string; backHref: string; extraActions?: ReactNode; aside?: ReactNode; printHref?: string }) {
  const list = await loadList(viewer, id).catch(() => null);
  if (!list) notFound();
  const mod = listModule(list.kind);
  // Private-space lists: the owner manages them; anyone else (a parent, if allowed) only reads.
  const canEdit = list.ownerMemberId ? list.ownerMemberId === viewer.member.id : (viewer.isParent && viewer.can(mod, "edit")) || list.createdByMemberId === viewer.member.id;
  const canAdd = canAddToList(viewer, list);
  const [items, members, cats, access] = await Promise.all([
    loadListItems(list.id, viewer),
    memberOptions(viewer),
    categoryOptions(viewer, "list"),
    getRecordAccess("list", [list.id]),
  ]);
  const frequent = list.kind === "shopping" && canAdd ? await frequentItems(viewer.family.id, list.id) : [];
  const shared = access.get(list.id) ?? [];
  const checked = items.filter((i) => i.checked).length;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <Link href={backHref} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft className="size-4" /> All lists
      </Link>
      <PageHeader
        eyebrow={
          <span className="flex items-center gap-2">
            {KIND_LABEL[list.kind]}
            {list.store && <span className="text-muted">· {list.store}</span>}
            {list.ownerMemberId ? (
              <Badge tone="olive">
                <Lock className="size-3" /> My private list
              </Badge>
            ) : list.visibility === "private" ? (
              <Badge tone="mist">
                <Lock className="size-3" /> Only me
              </Badge>
            ) : list.visibility === "parents" && (
              <Badge tone="mist">
                <Lock className="size-3" /> Parents &amp; me
              </Badge>
            )}
            {list.visibility === "selected" && (
              <Badge tone="mist">
                <Users className="size-3" /> {shared.length} people
              </Badge>
            )}
            {list.archivedAt && <Badge>Archived</Badge>}
          </span>
        }
        title={list.title}
        description={`${items.length - checked} open · ${checked} done`}
        titleActions={
          canEdit ? (
            <>
              <ListFormModal
                members={members}
                categories={cats}
                list={{ id: list.id, title: list.title, kind: list.kind, categoryId: list.categoryId, store: list.store, visibility: list.visibility, sharedWith: shared }}
                triggerClassName={TITLE_ICON}
                triggerAriaLabel="Edit list"
                triggerContent={<Pencil className="size-4" aria-hidden />}
              />
              <ActionButton action={archiveList} fields={{ id: list.id }} label={list.archivedAt ? "Restore list" : "Archive list"} className={TITLE_ICON}>
                {list.archivedAt ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
              </ActionButton>
            </>
          ) : undefined
        }
        actions={
          canEdit || printHref ? (
            <>
              {printHref && (
                <Link href={printHref} className={TOOL_BUTTON}>
                  <Printer className={TOOL_ICON} /> Print
                </Link>
              )}
              {canEdit && (
                <>
                  {extraActions}
                  {checked > 0 && (
                    <ActionButton action={clearChecked} fields={{ id: list.id }} confirm="Remove all checked items?" className={TOOL_BUTTON}>
                      Clear checked
                    </ActionButton>
                  )}
                  <ActionButton action={deleteList} fields={{ id: list.id }} confirm="Delete this list and all its items?" label="Delete list" className={TOOL_ICON_BUTTON}>
                    <Trash2 className="size-4" />
                  </ActionButton>
                </>
              )}
            </>
          ) : undefined
        }
      />
      {aside}
      <Card className="p-3 sm:p-4">
        <ListView
          listId={list.id}
          kind={list.kind}
          items={items}
          members={members}
          canEdit={canEdit}
          canAdd={canAdd}
          canCheck={canCheckList(viewer, list)}
          today={todayIn(viewer.family.timezone)}
          personal={list.kind === "shopping" && !list.ownerMemberId ? { isParent: viewer.isParent, viewerId: viewer.member.id, onlyPersonal: !canAdd } : undefined}
          quickAdd={canAdd ? frequent.map((f) => f.text) : []}
        />
        {items.length === 0 && <p className="px-2 pt-3 text-[15px] text-muted">This list is empty. Add your first item above.</p>}
      </Card>
    </div>
  );
}
