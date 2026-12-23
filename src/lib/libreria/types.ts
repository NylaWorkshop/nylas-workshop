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

export type EmoteId = "book" | "sparkle" | "heart" | "music" | "dots";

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
  walkPhase: number;
  path: Array<{ x: number; y: number }>;
  activity: ActivityId;
  activityTimer: number;
  bubble: string | null;
  bubbleTimer: number;
  emote: EmoteId | null;
  emoteTimer: number;
  spriteIndex: number;
  scale: number;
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
