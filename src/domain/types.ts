/** A single chore inside a set. */
export interface Task {
  id: string;
  name: string;
  /** Optional detail, e.g. which rooms. */
  details?: string;
  /** Points awarded when the task is fully done for the week. */
  points: number;
  /** How many times per week it must be done. 7 = every day. */
  timesPerWeek: number;
  /** Ticks that already earn full points, if fewer than `timesPerWeek` (e.g. dishwasher: daily, 5 is enough). */
  fullPointsAt?: number;
  /** Each tick earns its share of the points (e.g. half for one of two times), instead of nothing until fully done. */
  perTime?: boolean;
  /** Optional extra job: adds its points on top of the set's maximum, and the week is complete without it. */
  bonus?: boolean;
}

/** A set of chores (e.g. "Set A"). */
export interface ChoreSet {
  id: string;
  name: string;
  /** Short description shown under the name, e.g. "Kitchen + plants". */
  subtitle?: string;
  /** Sets in rotation are swapped between children every week. */
  inRotation: boolean;
  tasks: Task[];
}

export interface Child {
  id: string;
  name: string;
  /** Accent colour for the child's screens. */
  color: string;
}

export interface Rotation {
  enabled: boolean;
  /** Monday (YYYY-MM-DD) of the week the assignment below applies to. */
  anchorWeekId: string;
  /** childId -> setId for the anchor week. */
  anchorAssignment: Record<string, string>;
}

export interface Settings {
  /** Bumped when the stored shape changes. */
  schemaVersion: number;
  familyName: string;
  currency: string;
  /** Money for one point, e.g. 1 (PLN). */
  moneyPerPoint: number;
  /** "Send to parent" unlocks on Sunday from this hour (0-23). */
  submitFromHour: number;
  /** SHA-256 hex of the parent PIN. */
  parentPinHash: string;
  children: Child[];
  sets: ChoreSet[];
  rotation: Rotation;
  /** Monday (YYYY-MM-DD) of the first week the family used the app. Earlier weeks are not shown or counted. */
  firstWeekId?: string;
}

export type WeekStatus = 'open' | 'submitted' | 'approved';

/** One child's card for one week. Stored as `${weekId}_${childId}`. */
export interface WeekRecord {
  id: string;
  weekId: string;
  childId: string;
  setId: string;
  /** taskId -> 7 booleans, Monday..Sunday. */
  checks: Record<string, boolean[]>;
  status: WeekStatus;
  submittedAt?: number;
  /** Copy of the set's tasks taken when the card was sent, so later edits don't change history. */
  tasksSnapshot?: Task[];
  /** Points the app calculated from the ticks. */
  autoPoints?: number;
  /** Final points per task, decided by the parent. */
  approvedTaskPoints?: Record<string, number>;
  approvedPoints?: number;
  approvedMoney?: number;
  approvedAt?: number;
  parentNote?: string;
  paid?: boolean;
  paidAt?: number;
}
