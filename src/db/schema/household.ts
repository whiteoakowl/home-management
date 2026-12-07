import {
  jsonb,
  boolean,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { id, timestamps } from "./_shared";
import { categories, families, familyMembers, files, visibility } from "./core";

export const recurrenceFreq = pgEnum("recurrence_freq", [
  "daily",
  "weekly",
  "monthly",
  "yearly",
]);
export const priority = pgEnum("priority", ["low", "normal", "high"]);
export const choreKind = pgEnum("chore_kind", ["chore", "cleaning", "maintenance", "task", "farm"]);
export const cleaningCadence = pgEnum("cleaning_cadence", [
  "daily",
  "weekly",
  "monthly",
  "seasonal",
  "biannual",
  "annual",
  "custom",
]);
export const occurrenceStatus = pgEnum("occurrence_status", [
  "pending",
  "done",
  "skipped",
  "missed",
]);

/**
 * Shared recurrence definition (RFC 5545-lite). Referenced by chores, events,
 * workouts and recurring transactions so there is a single materialiser.
 */
export const recurrenceRules = pgTable("recurrence_rules", {
  id: id(),
  familyId: uuid("family_id")
    .notNull()
    .references(() => families.id, { onDelete: "cascade" }),
  freq: recurrenceFreq("freq").notNull(),
  interval: smallint("interval").notNull().default(1),
  /** 0 = Sunday … 6 = Saturday */
  byWeekday: smallint("by_weekday").array(),
  byMonthDay: smallint("by_month_day").array(),
  byMonth: smallint("by_month").array(),
  startsOn: date("starts_on").notNull(),
  until: date("until"),
  count: integer("count"),
  enabled: boolean("enabled").notNull().default(true),
  ...timestamps,
});

export const rooms = pgTable(
  "rooms",
  {
    id: id(),
    familyId: uuid("family_id")
      .notNull()
      .references(() => families.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** room | area | system (HVAC, plumbing…) */
    kind: text("kind").notNull().default("room"),
    description: text("description"),
    notes: text("notes"),
    imageFileId: uuid("image_file_id"),
    icon: text("icon"),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [index("rooms_family_idx").on(t.familyId)],
);

/** Template for chores, cleaning tasks, maintenance and one-off tasks. */
export const chores = pgTable(
  "chores",
  {
    id: id(),
    familyId: uuid("family_id")
      .notNull()
      .references(() => families.id, { onDelete: "cascade" }),
    kind: choreKind("kind").notNull().default("chore"),
    title: text("title").notNull(),
    description: text("description"),
    instructions: text("instructions"),
    roomId: uuid("room_id").references(() => rooms.id, { onDelete: "set null" }),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    cleaningCadence: cleaningCadence("cleaning_cadence"),
    priority: priority("priority").notNull().default("normal"),
    estimatedMinutes: integer("estimated_minutes"),
    defaultAssigneeId: uuid("default_assignee_id").references(() => familyMembers.id, {
      onDelete: "set null",
    }),
    recurrenceRuleId: uuid("recurrence_rule_id").references(() => recurrenceRules.id, {
      onDelete: "set null",
    }),
    /** For one-off tasks without recurrence. */
    dueDate: date("due_date"),
    notes: text("notes"),
    /** Reward points earned per completion (0/null = none). */
    points: integer("points"),
    /** Everyone assigned (a team). defaultAssigneeId mirrors the first; all of them earn the points. */
    assigneeIds: uuid("assignee_ids").array().notNull().default([]),
    /** Round-robin rotation: occurrences are assigned to these members in turn. */
    rotationMemberIds: uuid("rotation_member_ids").array().notNull().default([]),
    /** Pet care chores (feeding, grooming…). */
    petId: uuid("pet_id"),
    /** Remodeling project tasks. */
    projectId: uuid("project_id"),
    /** Pool / spa this chore cares for (pool routine). */
    poolId: uuid("pool_id"),
    projectStageId: uuid("project_stage_id"),
    estimatedCostCents: integer("estimated_cost_cents"),
    imageFileId: uuid("image_file_id"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    /** Deleted chores are kept (with their history and points) and can be restored. Implies archived. */
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    createdByMemberId: uuid("created_by_member_id").references(() => familyMembers.id, {
      onDelete: "set null",
    }),
    ...timestamps,
  },
  (t) => [index("chores_family_kind_idx").on(t.familyId, t.kind)],
);

export const choreChecklistItems = pgTable(
  "chore_checklist_items",
  {
    id: id(),
    choreId: uuid("chore_id")
      .notNull()
      .references(() => chores.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    assigneeId: uuid("assignee_id").references(() => familyMembers.id, {
      onDelete: "set null",
    }),
    position: integer("position").notNull().default(0),
  },
  (t) => [index("chore_items_chore_idx").on(t.choreId)],
);

/** Concrete, dated instance of a chore. Completion history lives here. */
export const choreOccurrences = pgTable(
  "chore_occurrences",
  {
    id: id(),
    familyId: uuid("family_id")
      .notNull()
      .references(() => families.id, { onDelete: "cascade" }),
    choreId: uuid("chore_id")
      .notNull()
      .references(() => chores.id, { onDelete: "cascade" }),
    dueDate: date("due_date").notNull(),
    assigneeId: uuid("assignee_id").references(() => familyMembers.id, {
      onDelete: "set null",
    }),
    status: occurrenceStatus("status").notNull().default("pending"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    completedByMemberId: uuid("completed_by_member_id").references(() => familyMembers.id, {
      onDelete: "set null",
    }),
    notes: text("notes"),
    actualCostCents: integer("actual_cost_cents"),
    /** Everyone assigned to this day (assigneeId mirrors the first). */
    assigneeIds: uuid("assignee_ids").array().notNull().default([]),
    /** Points each person earned (kept even if the chore's points change later). */
    pointsAwarded: integer("points_awarded"),
    /** Who earned pointsAwarded: every assignee. Empty on older records = completedByMemberId. */
    awardedMemberIds: uuid("awarded_member_ids").array().notNull().default([]),
    /** Someone picked this day's person by hand: rotation keeps it and carries on from them. */
    assignedManually: boolean("assigned_manually").notNull().default(false),
    /** Who tapped it done when that wasn't the person credited (a parent checking it off for a child). */
    checkedOffByMemberId: uuid("checked_off_by_member_id").references(() => familyMembers.id, { onDelete: "set null" }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("occurrence_chore_date_uq").on(t.choreId, t.dueDate),
    index("occurrence_family_due_idx").on(t.familyId, t.dueDate),
    index("occurrence_assignee_idx").on(t.assigneeId, t.status),
  ],
);

export const choreOccurrenceItems = pgTable(
  "chore_occurrence_items",
  {
    id: id(),
    occurrenceId: uuid("occurrence_id")
      .notNull()
      .references(() => choreOccurrences.id, { onDelete: "cascade" }),
    checklistItemId: uuid("checklist_item_id").references(() => choreChecklistItems.id, {
      onDelete: "set null",
    }),
    text: text("text").notNull(),
    assigneeId: uuid("assignee_id").references(() => familyMembers.id, {
      onDelete: "set null",
    }),
    position: integer("position").notNull().default(0),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    completedByMemberId: uuid("completed_by_member_id").references(() => familyMembers.id, {
      onDelete: "set null",
    }),
    checkedOffByMemberId: uuid("checked_off_by_member_id").references(() => familyMembers.id, { onDelete: "set null" }),
  },
  (t) => [index("occ_items_occurrence_idx").on(t.occurrenceId)],
);

export const homeProjects = pgTable(
  "home_projects",
  {
    id: id(),
    familyId: uuid("family_id")
      .notNull()
      .references(() => families.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    /** idea | planning | budgeting | ready | in_progress | on_hold | completed */
    status: text("status").notNull().default("idea"),
    roomId: uuid("room_id").references(() => rooms.id, { onDelete: "set null" }),
    budgetCents: integer("budget_cents"),
    startDate: date("start_date"),
    targetDate: date("target_date"),
    completedOn: date("completed_on"),
    estimatedCostCents: integer("estimated_cost_cents"),
    coverFileId: uuid("cover_file_id"),
    contractor: text("contractor"),
    measurements: text("measurements"),
    notes: text("notes"),
    shoppingListId: uuid("shopping_list_id"),
    ownerMemberId: uuid("owner_member_id").references(() => familyMembers.id, {
      onDelete: "set null",
    }),
    /** Set = in this member's own private space (only they ever see it, never parents); null = the family's. */
    privateOwnerId: uuid("private_owner_id").references(() => familyMembers.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (t) => [index("projects_family_idx").on(t.familyId)],
);

export const homeDocuments = pgTable(
  "home_documents",
  {
    id: id(),
    familyId: uuid("family_id")
      .notNull()
      .references(() => families.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    fileId: uuid("file_id").references(() => files.id, { onDelete: "set null" }),
    notes: text("notes"),
    /** manual | warranty | estimate | receipt | plan | inspection | paint | product | instructions | other */
    docType: text("doc_type").notNull().default("other"),
    roomId: uuid("room_id").references(() => rooms.id, { onDelete: "set null" }),
    projectId: uuid("project_id").references(() => homeProjects.id, { onDelete: "set null" }),
    applianceName: text("appliance_name"),
    expiresOn: date("expires_on"),
    visibility: visibility("visibility").notNull().default("family"),
    createdByMemberId: uuid("created_by_member_id").references(() => familyMembers.id, {
      onDelete: "set null",
    }),
    ...timestamps,
  },
  (t) => [index("documents_family_idx").on(t.familyId)],
);

/** Important household info: wifi password, alarm code, contractor numbers… */
export const householdInfo = pgTable(
  "household_info",
  {
    id: id(),
    familyId: uuid("family_id")
      .notNull()
      .references(() => families.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body").notNull(),
    /** Family Binder section (src/lib/binder.ts): emergency, school, doctor, wifi… "note" = free text. */
    kind: text("kind").notNull().default("note"),
    /** The section's fields (phone, address, policy number…). */
    fields: jsonb("fields").$type<Record<string, string>>().notNull().default({}),
    categoryId: uuid("category_id").references(() => categories.id, { onDelete: "set null" }),
    visibility: visibility("visibility").notNull().default("family"),
    createdByMemberId: uuid("created_by_member_id").references(() => familyMembers.id, {
      onDelete: "set null",
    }),
    /** Set = in this member's own private space (only they ever see it, never parents); null = the family's. */
    privateOwnerId: uuid("private_owner_id").references(() => familyMembers.id, { onDelete: "cascade" }),
    ...timestamps,
  },
  (t) => [index("household_info_family_idx").on(t.familyId)],
);
