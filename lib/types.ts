export const SKILLS = ["api", "ui", "data", "security"] as const;
export const PRIORITIES = [1, 2, 3] as const;

export type Skill = (typeof SKILLS)[number];
export type Priority = (typeof PRIORITIES)[number];
export type UnassignedReason = "no_matching_skill" | "no_capacity";

export interface Agent {
  id: string;
  name: string;
  skills: Skill[];
  capacity: number;
}

export interface NewRequest {
  title: string;
  priority: Priority;
  skill: Skill;
  effortPoints: number;
}

export interface QueueRequest extends NewRequest {
  id: string;
  createdAt: string;
  assignedAgentId: string | null;
  /** null when assigned, or when assignment has not run for this request yet. */
  unassignedReason: UnassignedReason | null;
}

export interface AssignmentSummary {
  assignedCount: number;
  unassignedIds: string[];
  unassigned: { id: string; reason: UnassignedReason }[];
}
