import { streakLabel, streakOf } from "./streaks";
import "server-only";
import { memberNameRaw, memberNameSql } from "./names";
import { and, asc, desc, eq, gte, inArray, isNotNull, isNull, lte, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  categories,
  choreChecklistItems,
  choreOccurrenceItems,
  choreOccurrences,
  chores,
  familyMembers,
  recurrenceRules,
  rooms,
} from "@/db/schema";
import type { Viewer } from "./dal";
import { addDays, todayIn } from "./dates";
import { nextOccurrence, type Rule } from "./recurrence";

export type ChoreKind = (typeof chores.$inferSelect)["kind"];

/** Module that governs a chore kind. */
export const kindModule = (kind: ChoreKind) => (kind === "cleaning" ? "cleaning" : kind === "maintenance" ? "maintenance" : kind === "farm" ? "farm" : "chores");

/** Occurrences this member is on the team for. */
export const onTeam = (memberId: string) => sql`${memberId}::uuid = any(${choreOccurrences.assigneeIds})`;

/**
 * Members without module access still see work assigned to them
 * (permission layer 4). Returns a filter on occurrences.
 */
function accessFilter(viewer: Viewer, kinds: ChoreKind[]): SQL | undefined {
  const modules = new Set(kinds.map(kindModule));
  const canAll = [...modules].every((m) => viewer.can(m));
  if (canAll) return undefined;
  return or(
    eq(choreOccurrences.assigneeId, viewer.member.id),
    onTeam(viewer.member.id),
    inArray(
      choreOccurrences.id,
      db.select({ id: choreOccurrenceItems.occurrenceId }).from(choreOccurrenceItems).where(eq(choreOccurrenceItems.assigneeId, viewer.member.id)),
    ),
  );
}

type OccurrenceQuery = {
  kinds: ChoreKind[];
  from?: string;
  to?: string;
  statuses?: ("pending" | "done" | "skipped" | "missed")[];
  assigneeId?: string;
  choreId?: string;
  petIds?: string[];
  projectId?: string;
  poolId?: string;
  order?: "asc" | "desc";
  limit?: number;
};

/** The one filter behind every occurrence list and count, so lists and counts always agree. */
function occurrenceWhere(viewer: Viewer, opts: OccurrenceQuery) {
  return and(
    eq(choreOccurrences.familyId, viewer.family.id),
    inArray(chores.kind, opts.kinds),
    // Deleted chores keep their history on their own page, but leave every list and count.
    opts.choreId ? undefined : isNull(chores.deletedAt),
    opts.from ? gte(choreOccurrences.dueDate, opts.from) : undefined,
    opts.to ? lte(choreOccurrences.dueDate, opts.to) : undefined,
    opts.statuses ? inArray(choreOccurrences.status, opts.statuses) : undefined,
    opts.choreId ? eq(choreOccurrences.choreId, opts.choreId) : undefined,
    opts.petIds ? (opts.petIds.length ? inArray(chores.petId, opts.petIds) : sql`false`) : undefined,
    opts.projectId ? eq(chores.projectId, opts.projectId) : undefined,
    opts.poolId ? eq(chores.poolId, opts.poolId) : undefined,
    opts.assigneeId
      ? or(
          eq(choreOccurrences.assigneeId, opts.assigneeId),
          onTeam(opts.assigneeId),
          // Open to anyone (nobody assigned): it's on everyone's list.
          and(isNull(choreOccurrences.assigneeId), sql`cardinality(${choreOccurrences.assigneeIds}) = 0`),
          inArray(
            choreOccurrences.id,
            db.select({ id: choreOccurrenceItems.occurrenceId }).from(choreOccurrenceItems).where(eq(choreOccurrenceItems.assigneeId, opts.assigneeId)),
          ),
        )
      : undefined,
    accessFilter(viewer, opts.kinds),
  );
}

/** How many occurrences match (no cap), using exactly the same rules as listOccurrences. */
export async function countOccurrences(viewer: Viewer, opts: Omit<OccurrenceQuery, "order" | "limit">) {
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(choreOccurrences)
    .innerJoin(chores, eq(chores.id, choreOccurrences.choreId))
    .where(occurrenceWhere(viewer, opts));
  return r?.n ?? 0;
}

/**
 * Overdue = still to do (pending) and due before today. After a week the
 * "Mark missed chores" automation files them as missed (history), so they
 * stop counting as overdue.
 */
export const overdueQuery = (today: string, kinds: ChoreKind[], assigneeId?: string) => ({ kinds, to: addDays(today, -1), statuses: ["pending" as const], assigneeId });

export async function listOccurrences(viewer: Viewer, opts: OccurrenceQuery) {
  const assignee = alias(familyMembers, "assignee");
  const completer = alias(familyMembers, "completer");
  const tapper = alias(familyMembers, "tapper");
  const rows = await db
    .select({
      id: choreOccurrences.id,
      choreId: chores.id,
      kind: chores.kind,
      title: chores.title,
      instructions: chores.instructions,
      priority: chores.priority,
      estimatedMinutes: chores.estimatedMinutes,
      roomName: rooms.name,
      categoryName: categories.name,
      dueDate: choreOccurrences.dueDate,
      status: choreOccurrences.status,
      completedAt: choreOccurrences.completedAt,
      actualCostCents: choreOccurrences.actualCostCents,
      estimatedCostCents: chores.estimatedCostCents,
      points: chores.points,
      assigneeId: choreOccurrences.assigneeId,
      assigneeName: memberNameSql(viewer, assignee),
      assigneeColor: assignee.color,
      assigneeIds: choreOccurrences.assigneeIds,
      /** Everyone on the team, in the order they were picked. */
      team: sql<{ id: string; name: string; color: string }[]>`coalesce((select json_agg(json_build_object('id', fm.id, 'name', ${memberNameRaw(viewer, "fm")}, 'color', fm.color) order by array_position(${choreOccurrences.assigneeIds}, fm.id)) from family_members fm where fm.id = any(${choreOccurrences.assigneeIds})), '[]'::json)`,
      awardedMemberIds: choreOccurrences.awardedMemberIds,
      completedByName: memberNameSql(viewer, completer),
      /** Set when someone else (a parent) checked it off for the person credited. */
      checkedOffByName: memberNameSql(viewer, tapper),
      pointsAwarded: choreOccurrences.pointsAwarded,
    })
    .from(choreOccurrences)
    .innerJoin(chores, eq(chores.id, choreOccurrences.choreId))
    .leftJoin(rooms, eq(rooms.id, chores.roomId))
    .leftJoin(categories, eq(categories.id, chores.categoryId))
    .leftJoin(assignee, eq(assignee.id, choreOccurrences.assigneeId))
    .leftJoin(completer, eq(completer.id, choreOccurrences.completedByMemberId))
    .leftJoin(tapper, eq(tapper.id, choreOccurrences.checkedOffByMemberId))
    .where(occurrenceWhere(viewer, opts))
    .orderBy(
      opts.order === "desc" ? desc(choreOccurrences.dueDate) : asc(choreOccurrences.dueDate),
      sql`case ${chores.priority} when 'high' then 0 when 'normal' then 1 else 2 end`,
      asc(chores.title),
    )
    .limit(opts.limit ?? 300);

  const itemAssignee = alias(familyMembers, "item_assignee");
  const items = rows.length
    ? await db
        .select({
          id: choreOccurrenceItems.id,
          occurrenceId: choreOccurrenceItems.occurrenceId,
          text: choreOccurrenceItems.text,
          completedAt: choreOccurrenceItems.completedAt,
          assigneeId: choreOccurrenceItems.assigneeId,
          assigneeName: memberNameSql(viewer, itemAssignee),
          assigneeColor: itemAssignee.color,
        })
        .from(choreOccurrenceItems)
        .leftJoin(itemAssignee, eq(itemAssignee.id, choreOccurrenceItems.assigneeId))
        .where(inArray(choreOccurrenceItems.occurrenceId, rows.map((r) => r.id)))
        .orderBy(asc(choreOccurrenceItems.position))
    : [];
  const byOcc = Map.groupBy(items, (i) => i.occurrenceId);
  // Streaks (🔥 12-day streak): each chore's recent history for the same person.
  const today = todayIn(viewer.family.timezone);
  const recurring = [...new Set(rows.filter((r) => r.kind === "chore" || r.kind === "cleaning" || r.kind === "farm").map((r) => r.choreId))];
  const history = recurring.length
    ? await db
        .select({ choreId: choreOccurrences.choreId, assigneeId: choreOccurrences.assigneeId, date: choreOccurrences.dueDate, status: choreOccurrences.status })
        .from(choreOccurrences)
        .where(and(inArray(choreOccurrences.choreId, recurring), gte(choreOccurrences.dueDate, addDays(today, -400)), lte(choreOccurrences.dueDate, today)))
    : [];
  const streakFor = (choreId: string, assigneeId: string | null) => {
    const s = streakOf(history.filter((h) => h.choreId === choreId && h.assigneeId === assigneeId), today);
    return s.count >= 2 ? streakLabel(s) : null;
  };
  // canUse: "Use" access or better lets someone tick it off and earn the points.
  return rows.map((r) => ({ ...r, canUse: viewer.can(kindModule(r.kind), "use"), items: byOcc.get(r.id) ?? [], streak: recurring.includes(r.choreId) ? streakFor(r.choreId, r.assigneeId) : null }));
}

export type Occurrence = Awaited<ReturnType<typeof listOccurrences>>[number];

/** Chore templates with their schedule, checklist and last/next dates. */
/** state: active (default), archived (not deleted), or deleted. */
export async function listChoreTemplates(viewer: Viewer, kinds: ChoreKind[], today: string, opts: { choreId?: string; state?: "active" | "archived" | "deleted" } = {}) {
  const state = opts.state ?? "active";
  const assignee = alias(familyMembers, "assignee");
  const rows = await db
    .select({
      chore: chores,
      rule: recurrenceRules,
      roomName: rooms.name,
      categoryName: categories.name,
      assigneeName: memberNameSql(viewer, assignee),
      assigneeColor: assignee.color,
      team: sql<{ id: string; name: string; color: string }[]>`coalesce((select json_agg(json_build_object('id', fm.id, 'name', ${memberNameRaw(viewer, "fm")}, 'color', fm.color) order by array_position(${chores.assigneeIds}, fm.id)) from family_members fm where fm.id = any(${chores.assigneeIds})), '[]'::json)`,
      nextDue: sql<string | null>`(select min(o.due_date) from chore_occurrences o where o.chore_id = ${chores.id} and o.status = 'pending' and o.due_date >= ${today})`,
      lastDone: sql<string | null>`(select max(o.completed_at)::text from chore_occurrences o where o.chore_id = ${chores.id} and o.status = 'done')`,
      doneCount: sql<number>`(select count(*)::int from chore_occurrences o where o.chore_id = ${chores.id} and o.status = 'done')`,
      missedCount: sql<number>`(select count(*)::int from chore_occurrences o where o.chore_id = ${chores.id} and o.status = 'missed')`,
    })
    .from(chores)
    .leftJoin(recurrenceRules, eq(recurrenceRules.id, chores.recurrenceRuleId))
    .leftJoin(rooms, eq(rooms.id, chores.roomId))
    .leftJoin(categories, eq(categories.id, chores.categoryId))
    .leftJoin(assignee, eq(assignee.id, chores.defaultAssigneeId))
    .where(
      and(
        eq(chores.familyId, viewer.family.id),
        inArray(chores.kind, kinds),
        state === "active" ? isNull(chores.archivedAt) : state === "archived" ? and(isNotNull(chores.archivedAt), isNull(chores.deletedAt)) : isNotNull(chores.deletedAt),
        opts.choreId ? eq(chores.id, opts.choreId) : undefined,
      ),
    )
    .orderBy(state === "active" ? asc(chores.title) : desc(state === "deleted" ? chores.deletedAt : chores.archivedAt));
  const checklist = rows.length
    ? await db
        .select()
        .from(choreChecklistItems)
        .where(inArray(choreChecklistItems.choreId, rows.map((r) => r.chore.id)))
        .orderBy(asc(choreChecklistItems.position))
    : [];
  const byChore = Map.groupBy(checklist, (c) => c.choreId);
  return rows.map((r) => {
    const rule = r.rule as (Rule & { id: string }) | null;
    // Beyond the 14-day materialisation window, compute the next date from the schedule.
    const nextDue = r.nextDue ?? (rule ? nextOccurrence(rule, today) : r.chore.dueDate && r.chore.dueDate >= today ? r.chore.dueDate : null);
    return { ...r, nextDue, rule, checklist: byChore.get(r.chore.id) ?? [] };
  });
}

export type ChoreTemplate = Awaited<ReturnType<typeof listChoreTemplates>>[number];
