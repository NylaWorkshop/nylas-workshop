export type Dir = "down" | "up" | "left" | "right";

export type StaffId = "nyla" | "elowen" | "tsuki";

export type ActorKind = "staff" | "visitor" | "cat";

export type ActivityId =
  | "idle"
  | "walk"
  | "counter"
  | "read"
  | "shelf"
  | "pet"
  | "tea"
  | "chat"
  | "browse"
  | "rain"
  | "enter"
  | "leave"
  | "nap"
  | "wander";

export type Follower = {
  id: string;
  username: string;
  name: string;
};

export type FollowerFile = {
  updatedAt: string;
  account: string;
  followers: Follower[];
};

export type VisitorLook = {
  skin: string;
  skinShadow: string;
  hair: string;
  hairDark: string;
  cloth: string;
  clothDark: string;
  accent: string;
  pants: string;
  shoes: string;
  hairStyle: number;
  outfit: number;
  accessory: number;
  neon: boolean;
};

export type Actor = {
  id: string;
  kind: ActorKind;
  staffId?: StaffId;
  username: string;
  name: string;
  x: number;
  y: number;
  tx: number;
  ty: number;
  dir: Dir;
  frame: number;
  anim: number;
  path: Array<{ x: number; y: number }>;
  activity: ActivityId;
  activityTimer: number;
  bubble: string | null;
  bubbleTimer: number;
  look?: VisitorLook;
  entering: boolean;
  leaving: boolean;
  highlight: boolean;
  chatWith?: string;
};

export type LibreriaCopy = {
  activities: Record<ActivityId, string>;
  staffActivities: Record<StaffId, Partial<Record<ActivityId, string>>>;
  bubbles: {
    staff: Record<StaffId, string[]>;
    visitor: string[];
    welcome: string[];
    cat: string[];
  };
  inspectHint: string;
  emptySearch: string;
  doing: string;
  profile: string;
  staffRole: Record<StaffId, string>;
  visitorRole: string;
  catName: string;
  catRole: string;
  summoned: string;
  notFound: string;
  alreadyHere: string;
};
