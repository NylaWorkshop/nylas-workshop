import { ShopAudio } from "./audio";
import { loadShopImages, visitorSpriteIndex, type ShopAssetUrls, type ShopImages } from "./assets";
import { copyEn, copyEs } from "./copy";
import { buildNav, cellCenter, loadLayout, WORLD_H, WORLD_W, worldToCell, type ShopNav } from "./layout";
import { findPath, nearestWalkable } from "./path";
import { hashString, mulberry32, pick } from "./rng";
import type { ActivityId, Actor, Dir, EmoteId, Follower, FollowerFile, LibreriaCopy, StaffId } from "./types";

const TARGET_CROWD = 14;
const MAX_CROWD = 16;
const MIN_CROWD = 12;
const FOOT_AX = 0.5;
const FOOT_AY = 0.975;
const EMOTES: EmoteId[] = ["book", "sparkle", "heart", "music", "dots"];

export type LibreriaElements = {
  canvas: HTMLCanvasElement;
  stage: HTMLElement;
  card: HTMLElement;
  searchForm: HTMLFormElement;
  searchInput: HTMLInputElement;
  searchStatus: HTMLElement;
  guestCount: HTMLElement;
  guestUpdated: HTMLElement;
  guestList: HTMLElement;
  audioToggle: HTMLButtonElement;
  lang: "es" | "en";
  followersUrl: string;
  assets: ShopAssetUrls;
};

type RainDrop = { x: number; y: number; len: number; speed: number; windowId: string };
type Mote = { x: number; y: number; v: number; drift: number };
type Dust = { x: number; y: number; life: number };

export class LibreriaEngine {
  private nav: ShopNav | null = null;
  private images: ShopImages | null = null;
  private ctx: CanvasRenderingContext2D;
  private actors: Actor[] = [];
  private followers: Follower[] = [];
  private inside = new Set<string>();
  private copy: LibreriaCopy;
  private audio = new ShopAudio();
  private tick = 0;
  private raf = 0;
  private running = false;
  private rain: RainDrop[] = [];
  private motes: Mote[] = [];
  private dust: Dust[] = [];
  private hoverId: string | null = null;
  private selectedId: string | null = null;
  private spotlightId: string | null = null;
  private rotateTimer = 0;
  private lastTs = 0;

  constructor(private els: LibreriaElements) {
    const ctx = els.canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D no disponible");
    this.ctx = ctx;
    this.copy = els.lang === "en" ? copyEn : copyEs;
  }

  async start(): Promise<void> {
    this.resize();
    window.addEventListener("resize", this.resize);
    this.bindInput();
    try {
      const [layout, images] = await Promise.all([
        loadLayout(this.els.assets.layout),
        loadShopImages(this.els.assets),
      ]);
      this.nav = buildNav(layout);
      this.images = images;
      this.seedAtmosphere();
    } catch (error) {
      console.error("No se pudo abrir la librería ilustrada", error);
      return;
    }
    await this.loadFollowers();
    this.spawnStaff();
    this.spawnCat();
    this.spawnInitialCrowd();
    this.running = true;
    this.lastTs = performance.now();
    this.raf = requestAnimationFrame(this.loop);
    this.renderGuestBook();
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.resize);
    void this.audio.setEnabled(false);
  }

  private seedAtmosphere(): void {
    if (!this.nav) return;
    for (const windowRect of this.nav.layout.windows) {
      for (let i = 0; i < 18; i += 1) {
        this.rain.push({
          windowId: windowRect.id,
          x: windowRect.px.x + 8 + Math.random() * (windowRect.px.w - 16),
          y: windowRect.px.y + 8 + Math.random() * (windowRect.px.h - 16),
          len: 7 + Math.random() * 8,
          speed: 1.4 + Math.random() * 1.6,
        });
      }
    }
    for (let i = 0; i < 30; i += 1) {
      this.motes.push({
        x: 80 + Math.random() * (WORLD_W - 160),
        y: 80 + Math.random() * (WORLD_H - 140),
        v: 0.12 + Math.random() * 0.18,
        drift: Math.random() * Math.PI * 2,
      });
    }
  }

  private async loadFollowers(): Promise<void> {
    try {
      const res = await fetch(this.els.followersUrl, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as FollowerFile;
      this.followers = Array.isArray(data.followers) ? data.followers : [];
      this.els.guestCount.textContent = String(this.followers.length);
      this.els.guestUpdated.textContent = formatWhen(data.updatedAt, this.els.lang);
    } catch (error) {
      console.error("No se pudo cargar el libro de visitas", error);
      this.followers = [];
      this.els.guestCount.textContent = "0";
    }
  }

  private spawnStaff(): void {
    if (!this.nav) return;
    const staff: Array<{ id: StaffId; name: string; point: { x: number; y: number } }> = [
      { id: "nyla", name: "Nyla", point: this.nav.spots.counterStaff },
      { id: "elowen", name: "Elowen", point: this.nav.spots.shelves[1] ?? this.nav.spots.sofa },
      { id: "tsuki", name: "Tsuki", point: this.nav.spots.table },
    ];
    for (const person of staff) {
      this.actors.push(this.makeActor({
        id: person.id,
        kind: "staff",
        staffId: person.id,
        username: "NylaKatsuki",
        name: person.name,
        x: person.point.x,
        y: person.point.y,
        spriteIndex: 0,
      }));
    }
  }

  private spawnCat(): void {
    if (!this.nav) return;
    this.actors.push(this.makeActor({
      id: "cat",
      kind: "cat",
      username: "",
      name: this.copy.catName,
      x: this.nav.spots.cat.x,
      y: this.nav.spots.cat.y,
      spriteIndex: 0,
    }));
  }

  private spawnInitialCrowd(): void {
    if (!this.nav) return;
    const newest = this.followers.slice(0, Math.min(TARGET_CROWD, this.followers.length));
    newest.forEach((follower, index) => {
      const wander = this.nav?.spots.wander ?? [];
      const stride = Math.max(1, Math.floor(wander.length / Math.max(newest.length, 1)));
      const spot = wander[(index * stride) % Math.max(wander.length, 1)] ?? this.nav!.spots.entrance;
      this.addVisitor(follower, spot.x, spot.y, false);
    });
  }

  private addVisitor(follower: Follower, x: number, y: number, entering: boolean): Actor {
    const actor = this.makeActor({
      id: `f-${follower.id}`,
      kind: "visitor",
      username: follower.username,
      name: follower.name,
      x,
      y,
      spriteIndex: visitorSpriteIndex(follower.id, follower.username),
    });
    actor.entering = entering;
    actor.activity = entering ? "enter" : "browse";
    this.actors.push(actor);
    this.inside.add(follower.id);
    if (entering && this.nav) {
      actor.bubble = pick(mulberry32(hashString(follower.id)), this.copy.bubbles.welcome);
      actor.bubbleTimer = 160;
      void this.audio.chime();
      this.goTo(actor, this.randomSpot(this.nav.spots.wander));
    }
    return actor;
  }

  private makeActor(
    partial: Pick<Actor, "id" | "kind" | "username" | "name" | "x" | "y" | "spriteIndex"> & { staffId?: StaffId },
  ): Actor {
    return {
      ...partial,
      tx: partial.x,
      ty: partial.y,
      dir: "down",
      frame: 0,
      anim: 0,
      walkPhase: Math.random() * Math.PI * 2,
      path: [],
      activity: partial.kind === "cat" ? "wander" : "idle",
      activityTimer: 50 + Math.floor(Math.random() * 80),
      bubble: null,
      bubbleTimer: 0,
      emote: null,
      emoteTimer: 0,
      scale: 0.92,
      entering: false,
      leaving: false,
      highlight: false,
    };
  }

  private loop = (ts: number): void => {
    if (!this.running) return;
    const dt = Math.min(32, ts - this.lastTs);
    this.lastTs = ts;
    this.tick += 1;
    this.update(dt);
    this.draw();
    this.raf = requestAnimationFrame(this.loop);
  };

  private update(_dt: number): void {
    if (!this.nav) return;
    for (const drop of this.rain) {
      const pane = this.nav.layout.windows.find((item) => item.id === drop.windowId);
      if (!pane) continue;
      drop.y += drop.speed;
      drop.x += drop.speed * 0.28;
      if (drop.y > pane.px.y + pane.px.h - 8 || drop.x > pane.px.x + pane.px.w - 8) {
        drop.y = pane.px.y + 8;
        drop.x = pane.px.x + 8 + Math.random() * (pane.px.w - 16);
      }
    }
    for (const mote of this.motes) {
      mote.y -= mote.v;
      mote.x += Math.sin(this.tick / 40 + mote.drift) * 0.18;
      if (mote.y < 50) {
        mote.y = WORLD_H - 40;
        mote.x = 80 + Math.random() * (WORLD_W - 160);
      }
    }
    this.dust = this.dust.filter((puff) => {
      puff.life -= 1;
      puff.y -= 0.25;
      return puff.life > 0;
    });

    for (const actor of this.actors) this.stepActor(actor);
    this.separateActors();

    this.rotateTimer += 1;
    if (this.rotateTimer > 300) {
      this.rotateTimer = 0;
      this.rotateCrowd();
    }
  }

  private stepActor(actor: Actor): void {
    if (actor.bubbleTimer > 0) {
      actor.bubbleTimer -= 1;
      if (actor.bubbleTimer <= 0) actor.bubble = null;
    }
    if (actor.emoteTimer > 0) {
      actor.emoteTimer -= 1;
      if (actor.emoteTimer <= 0) actor.emote = null;
    }

    actor.scale = 0.88 + Math.max(0, Math.min(1, (actor.y - 285) / 360)) * 0.12;

    if (actor.path.length > 0) {
      const next = actor.path[0];
      const dx = next.x - actor.x;
      const dy = next.y - actor.y;
      const dist = Math.hypot(dx, dy);
      const speed = actor.kind === "cat" ? 0.7 : 1.15;
      if (dist < speed) {
        actor.x = next.x;
        actor.y = next.y;
        actor.tx = next.x;
        actor.ty = next.y;
        actor.path.shift();
      } else {
        actor.x += (dx / dist) * speed;
        actor.y += (dy / dist) * speed;
        actor.dir = dirFromDelta(dx, dy);
        actor.activity = actor.leaving ? "leave" : actor.entering && actor.path.length > 2 ? "enter" : "walk";
      }
      actor.walkPhase += 0.28;
      actor.anim += 1;
      if (actor.kind !== "cat" && actor.anim % 10 === 0) {
        this.dust.push({ x: actor.x + (Math.random() * 8 - 4), y: actor.y - 2, life: 16 });
      }
      if (actor.path.length === 0) this.onArrive(actor);
      if (this.selectedId === actor.id) this.showCard(actor);
      return;
    }

    actor.activityTimer -= 1;
    actor.anim += 1;
    if (actor.activityTimer <= 0) this.chooseActivity(actor);
    else if (Math.random() < 0.004) this.maybeFlavor(actor);
    if (this.selectedId === actor.id) this.showCard(actor);
  }

  private onArrive(actor: Actor): void {
    actor.entering = false;
    if (actor.leaving) {
      this.removeVisitor(actor);
      return;
    }
    if (actor.kind === "cat") {
      actor.activity = Math.random() < 0.4 ? "nap" : "wander";
      actor.activityTimer = actor.activity === "nap" ? 200 : 90;
      return;
    }
    actor.activityTimer = 100 + Math.floor(Math.random() * 130);
    this.maybeFlavor(actor);
    if (actor.activity === "pet") this.petCat();
  }

  private chooseActivity(actor: Actor): void {
    if (!this.nav) return;
    if (actor.kind === "cat") {
      if (actor.activity === "nap" && Math.random() < 0.55) {
        actor.activity = "nap";
        actor.activityTimer = 140;
        return;
      }
      const home = this.nav.spots.cat;
      this.goTo(actor, {
        x: home.x + (Math.random() * 36 - 18),
        y: home.y + (Math.random() * 24 - 12),
      });
      actor.activity = "wander";
      return;
    }

    if (actor.kind === "staff" && actor.staffId) {
      this.chooseStaffActivity(actor, actor.staffId);
      return;
    }

    const roll = Math.random();
    if (roll < 0.26) {
      actor.activity = "browse";
      this.goTo(actor, this.randomSpot(this.nav.spots.shelves));
    } else if (roll < 0.42) {
      actor.activity = "rain";
      this.goTo(actor, this.randomSpot(this.nav.spots.windows));
    } else if (roll < 0.56) {
      actor.activity = "tea";
      this.goTo(actor, this.nav.spots.table);
    } else if (roll < 0.7) {
      actor.activity = "read";
      this.goTo(actor, this.nav.spots.sofa);
    } else if (roll < 0.82) {
      actor.activity = "chat";
      this.goTo(actor, this.nav.spots.counterCustomer);
    } else {
      actor.activity = "wander";
      this.goTo(actor, this.randomSpot(this.nav.spots.wander));
    }
  }

  private chooseStaffActivity(actor: Actor, staffId: StaffId): void {
    if (!this.nav) return;
    const cat = this.actors.find((item) => item.kind === "cat");
    if (staffId === "nyla") {
      const roll = Math.random();
      if (roll < 0.3) {
        actor.activity = "counter";
        this.goTo(actor, this.nav.spots.counterStaff);
      } else if (roll < 0.48) {
        actor.activity = "read";
        this.goTo(actor, this.nav.spots.sofa);
      } else if (roll < 0.66 && cat) {
        actor.activity = "pet";
        this.goTo(actor, { x: cat.x, y: cat.y + 8 });
      } else if (roll < 0.82) {
        actor.activity = "shelf";
        this.goTo(actor, this.randomSpot(this.nav.spots.shelves));
      } else {
        actor.activity = "chat";
        this.goTo(actor, this.nav.spots.entrance);
      }
      return;
    }
    if (staffId === "elowen") {
      const roll = Math.random();
      if (roll < 0.38) {
        actor.activity = "shelf";
        this.goTo(actor, this.randomSpot(this.nav.spots.shelves));
      } else if (roll < 0.58) {
        actor.activity = "read";
        this.goTo(actor, this.nav.spots.sofa);
      } else if (roll < 0.76) {
        actor.activity = "rain";
        this.goTo(actor, this.randomSpot(this.nav.spots.windows));
      } else if (roll < 0.88 && cat) {
        actor.activity = "pet";
        this.goTo(actor, { x: cat.x, y: cat.y + 8 });
      } else {
        actor.activity = "chat";
        this.goTo(actor, this.nav.spots.counterCustomer);
      }
      return;
    }
    const roll = Math.random();
    if (roll < 0.28) {
      actor.activity = "counter";
      this.goTo(actor, this.nav.spots.counterCustomer);
    } else if (roll < 0.5) {
      actor.activity = "tea";
      this.goTo(actor, this.nav.spots.table);
    } else if (roll < 0.68) {
      actor.activity = "shelf";
      this.goTo(actor, this.randomSpot(this.nav.spots.shelves));
    } else if (roll < 0.84 && cat) {
      actor.activity = "pet";
      this.goTo(actor, { x: cat.x, y: cat.y + 8 });
    } else {
      actor.activity = "rain";
      this.goTo(actor, this.randomSpot(this.nav.spots.windows));
    }
  }

  private goTo(actor: Actor, goal: { x: number; y: number } | undefined): void {
    if (!goal || !this.nav) return;
    const grid = actor.kind === "staff" ? this.nav.staffWalkable : this.nav.walkable;
    const startCell = nearestWalkable(grid, worldToCell(actor).x, worldToCell(actor).y);
    const endCell = this.freeCell(goal, actor, grid);
    if (!startCell || !endCell) return;
    const path = findPath(grid, startCell, endCell).map((cell) => cellCenter(cell.x, cell.y));
    actor.path = path;
    const end = cellCenter(endCell.x, endCell.y);
    actor.tx = end.x;
    actor.ty = end.y;
    if (path.length === 0) this.onArrive(actor);
  }

  private maybeFlavor(actor: Actor): void {
    if (!actor.bubble && Math.random() < 0.55) this.maybeBubble(actor);
    if (!actor.emote && Math.random() < 0.7) {
      actor.emote = actor.kind === "cat" ? "heart" : pick(() => Math.random(), EMOTES);
      actor.emoteTimer = 90;
    }
  }

  private maybeBubble(actor: Actor): void {
    if (actor.bubble) return;
    if (actor.kind === "cat") {
      actor.bubble = pick(() => Math.random(), this.copy.bubbles.cat);
      actor.bubbleTimer = 90;
      return;
    }
    if (actor.kind === "staff" && actor.staffId) {
      actor.bubble = pick(() => Math.random(), this.copy.bubbles.staff[actor.staffId]);
      actor.bubbleTimer = 140;
      return;
    }
    actor.bubble = pick(() => Math.random(), this.copy.bubbles.visitor);
    actor.bubbleTimer = 120;
  }

  private petCat(): void {
    const cat = this.actors.find((actor) => actor.kind === "cat");
    if (!cat) return;
    cat.emote = "heart";
    cat.emoteTimer = 110;
    cat.bubble = this.els.lang === "en" ? "Purr…" : "Purr…";
    cat.bubbleTimer = 90;
    void this.audio.purr();
  }

  private rotateCrowd(): void {
    if (!this.nav) return;
    const visitors = this.actors.filter((actor) => actor.kind === "visitor" && !actor.leaving);
    if (visitors.length > MIN_CROWD && Math.random() < 0.7) {
      const leaving = visitors[Math.floor(Math.random() * visitors.length)];
      if (leaving && leaving.id !== this.spotlightId) {
        leaving.leaving = true;
        leaving.activity = "leave";
        this.goTo(leaving, this.nav.spots.entrance);
      }
    }
    if (visitors.length < MAX_CROWD) this.admitNext();
  }

  private admitNext(): void {
    if (!this.nav) return;
    const next = this.followers.find((follower) => !this.inside.has(follower.id));
    if (!next) {
      const current = this.actors.filter((actor) => actor.kind === "visitor" && !actor.leaving);
      if (current.length >= TARGET_CROWD) return;
      const recycle = this.followers[Math.floor(Math.random() * this.followers.length)];
      if (recycle && !this.inside.has(recycle.id)) {
        this.addVisitor(recycle, this.nav.spots.entrance.x, this.nav.spots.entrance.y, true);
      }
      return;
    }
    this.addVisitor(next, this.nav.spots.entrance.x, this.nav.spots.entrance.y, true);
    this.renderGuestBook();
  }

  private removeVisitor(actor: Actor): void {
    this.actors = this.actors.filter((item) => item.id !== actor.id);
    const follower = this.followers.find((item) => `f-${item.id}` === actor.id);
    if (follower) this.inside.delete(follower.id);
    if (this.selectedId === actor.id) this.hideCard();
  }

  search(raw: string): void {
    const handle = raw.trim().replace(/^@/, "").toLowerCase();
    if (!handle) {
      this.els.searchStatus.textContent = this.copy.emptySearch;
      return;
    }
    const follower = this.followers.find((item) => item.username.toLowerCase() === handle);
    const staff = this.actors.find((actor) => actor.kind === "staff" && actor.name.toLowerCase() === handle);
    if (staff) {
      this.focusActor(staff);
      this.els.searchStatus.textContent = this.copy.alreadyHere;
      return;
    }
    if (!follower) {
      this.els.searchStatus.textContent = this.copy.notFound;
      this.selectedId = null;
      this.hideCard();
      return;
    }
    let actor = this.actors.find((item) => item.id === `f-${follower.id}`);
    if (!actor && this.nav) {
      actor = this.addVisitor(follower, this.nav.spots.entrance.x, this.nav.spots.entrance.y, true);
      this.els.searchStatus.textContent = this.copy.summoned;
    } else if (actor) {
      this.els.searchStatus.textContent = this.copy.alreadyHere;
    }
    if (actor) this.focusActor(actor);
  }

  private focusActor(actor: Actor): void {
    this.spotlightId = actor.id;
    this.selectedId = actor.id;
    actor.highlight = true;
    this.showCard(actor);
    window.setTimeout(() => {
      actor.highlight = false;
      if (this.spotlightId === actor.id) this.spotlightId = null;
    }, 6000);
  }

  private draw(): void {
    if (!this.nav || !this.images) return;
    const { canvas } = this.els;
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.clearRect(0, 0, canvas.width, canvas.height);
    this.ctx.drawImage(this.images.bg, 0, 0, WORLD_W, WORLD_H);
    this.drawWindowFx();

    for (const puff of this.dust) {
      this.ctx.fillStyle = `rgba(92, 64, 38, ${puff.life / 28})`;
      this.ctx.fillRect(puff.x | 0, puff.y | 0, 2, 2);
    }

    const sorted = [...this.actors].sort((a, b) => a.y - b.y);
    for (const actor of sorted) this.drawActor(actor);

    if (this.spotlightId) {
      const target = this.actors.find((actor) => actor.id === this.spotlightId);
      if (target) this.drawSpotlight(target);
    }

    this.drawLighting();
    this.drawBubbles();
    if (this.selectedId) {
      const selected = this.actors.find((actor) => actor.id === this.selectedId);
      if (selected) this.showCard(selected);
    }
  }

  private drawWindowFx(): void {
    if (!this.nav) return;
    this.ctx.save();
    this.ctx.beginPath();
    for (const pane of this.nav.layout.windows) {
      this.ctx.rect(pane.px.x + 7, pane.px.y + 7, pane.px.w - 14, pane.px.h - 14);
    }
    this.ctx.clip();

    for (const drop of this.rain) {
      this.ctx.strokeStyle = drop.windowId === "center" ? "rgba(122, 220, 255, 0.55)" : "rgba(186, 140, 255, 0.5)";
      this.ctx.beginPath();
      this.ctx.moveTo(drop.x, drop.y);
      this.ctx.lineTo(drop.x + 2.4, drop.y + drop.len);
      this.ctx.stroke();
    }

    const shimmer = 0.05 + Math.sin(this.tick / 28) * 0.03;
    this.ctx.fillStyle = `rgba(180, 230, 255, ${shimmer})`;
    for (const pane of this.nav.layout.windows) {
      this.ctx.fillRect(pane.px.x + 7, pane.px.y + 7, pane.px.w - 14, pane.px.h - 14);
    }
    if (Math.sin(this.tick / 17) > 0.92) {
      this.ctx.fillStyle = "rgba(232, 90, 208, 0.12)";
      for (const pane of this.nav.layout.windows) {
        this.ctx.fillRect(pane.px.x + 7, pane.px.y + 7, pane.px.w - 14, pane.px.h - 14);
      }
    }
    this.ctx.restore();
  }

  private drawActor(actor: Actor): void {
    if (!this.images) return;
    const walking = actor.path.length > 0;
    const bounce = walking ? Math.abs(Math.sin(actor.walkPhase)) * 3.5 : Math.sin(this.tick / 22 + actor.x) * 1.4;
    const tilt = walking ? Math.sin(actor.walkPhase) * 0.038 : 0;
    const image = this.spriteFor(actor);
    const width = (actor.kind === "cat" ? 64 : 128) * actor.scale;
    const height = (actor.kind === "cat" ? 64 : 160) * actor.scale;
    const footX = actor.x;
    const footY = actor.y - bounce;

    this.ctx.save();
    this.ctx.fillStyle = "rgba(12, 8, 6, 0.34)";
    this.ctx.beginPath();
    this.ctx.ellipse(actor.x, actor.y + 2, actor.kind === "cat" ? 16 : 22, actor.kind === "cat" ? 5 : 7, 0, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.translate(footX, footY);
    if (actor.dir === "left") this.ctx.scale(-1, 1);
    this.ctx.rotate(actor.dir === "left" ? -tilt : tilt);
    this.ctx.drawImage(image, -width * FOOT_AX, -height * FOOT_AY, width, height);
    this.ctx.restore();

    if (actor.kind === "staff") {
      this.ctx.fillStyle = "#fff4c8";
      this.ctx.font = "12px monospace";
      this.ctx.fillText(actor.name, actor.x - 16, actor.y - height + 8);
    }
    if (actor.emote) this.drawEmote(actor, height);
    if (actor.highlight || this.hoverId === actor.id || this.selectedId === actor.id) {
      this.ctx.strokeStyle = "#e8c97a";
      this.ctx.strokeRect(actor.x - width / 2, actor.y - height, width, height);
    }
  }

  private spriteFor(actor: Actor): HTMLImageElement {
    const images = this.images as ShopImages;
    if (actor.kind === "cat") return images.cat;
    if (actor.staffId === "nyla") return images.nyla;
    if (actor.staffId === "elowen") return images.elowen;
    if (actor.staffId === "tsuki") return images.tsuki;
    return images.visitors[actor.spriteIndex] ?? images.visitors[0];
  }

  private drawEmote(actor: Actor, height: number): void {
    const x = actor.x + 18;
    const y = actor.y - height - 6 - Math.sin(this.tick / 10) * 2;
    this.ctx.fillStyle = "#1a120c";
    this.ctx.fillRect(x - 7, y - 7, 14, 14);
    this.ctx.strokeStyle = "#e8c97a";
    this.ctx.strokeRect(x - 7, y - 7, 14, 14);
    if (actor.emote === "heart") {
      this.ctx.fillStyle = "#e85a7a";
      this.ctx.fillRect(x - 3, y - 2, 3, 3);
      this.ctx.fillRect(x + 1, y - 2, 3, 3);
      this.ctx.fillRect(x - 2, y + 1, 5, 3);
    } else if (actor.emote === "book") {
      this.ctx.fillStyle = "#c45a3a";
      this.ctx.fillRect(x - 4, y - 4, 8, 8);
      this.ctx.fillStyle = "#f5f0e6";
      this.ctx.fillRect(x - 2, y - 2, 4, 5);
    } else if (actor.emote === "sparkle") {
      this.ctx.fillStyle = "#f0d78c";
      this.ctx.fillRect(x - 1, y - 5, 2, 10);
      this.ctx.fillRect(x - 5, y - 1, 10, 2);
    } else if (actor.emote === "music") {
      this.ctx.fillStyle = "#c9a0e8";
      this.ctx.fillRect(x - 1, y - 5, 2, 8);
      this.ctx.fillRect(x - 1, y - 5, 5, 2);
      this.ctx.fillRect(x - 4, y + 2, 4, 3);
    } else {
      this.ctx.fillStyle = "#f5f0e6";
      this.ctx.fillRect(x - 4, y - 1, 2, 2);
      this.ctx.fillRect(x - 1, y - 1, 2, 2);
      this.ctx.fillRect(x + 2, y - 1, 2, 2);
    }
  }

  private drawSpotlight(actor: Actor): void {
    this.ctx.fillStyle = "rgba(232, 201, 122, 0.2)";
    this.ctx.beginPath();
    this.ctx.ellipse(actor.x, actor.y + 3, 28, 9, 0, 0, Math.PI * 2);
    this.ctx.fill();
    const bob = Math.round(Math.sin(this.tick / 8) * 3);
    const y = actor.y - 150 + bob;
    this.ctx.fillStyle = "#e8c97a";
    this.ctx.fillRect(actor.x - 2, y, 4, 10);
    this.ctx.fillRect(actor.x - 6, y + 8, 12, 3);
    this.ctx.fillRect(actor.x - 4, y + 11, 8, 3);
    this.ctx.fillRect(actor.x - 2, y + 14, 4, 3);
  }

  private drawLighting(): void {
    if (!this.nav) return;
    this.ctx.save();
    this.ctx.globalCompositeOperation = "lighter";
    for (const light of this.nav.layout.lights) {
      const flicker = light.id.startsWith("neon")
        ? 0.16 + Math.sin(this.tick / 19 + light.px.x) * 0.04
        : 0.18 + Math.sin(this.tick / 11 + light.px.y) * 0.05;
      const gradient = this.ctx.createRadialGradient(light.px.x, light.px.y, 8, light.px.x, light.px.y, light.px.radius);
      gradient.addColorStop(0, hexAlpha(light.color, flicker));
      gradient.addColorStop(1, hexAlpha(light.color, 0));
      this.ctx.fillStyle = gradient;
      this.ctx.beginPath();
      this.ctx.arc(light.px.x, light.px.y, light.px.radius, 0, Math.PI * 2);
      this.ctx.fill();
    }
    for (const mote of this.motes) {
      this.ctx.fillStyle = "rgba(240, 215, 140, 0.55)";
      this.ctx.fillRect(mote.x | 0, mote.y | 0, 2, 2);
    }
    this.ctx.restore();

    const vignette = this.ctx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, 220, WORLD_W / 2, WORLD_H / 2, 760);
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(1, "rgba(8,4,2,0.42)");
    this.ctx.fillStyle = vignette;
    this.ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }

  private drawBubbles(): void {
    const stage = this.els.stage;
    stage.querySelectorAll(".shop-bubble").forEach((node) => node.remove());
    const rect = this.els.canvas.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    const compact = rect.width < 560;
    for (const actor of this.actors) {
      if (!actor.bubble) continue;
      if (compact && actor.kind === "visitor") continue;
      const bubble = document.createElement("div");
      bubble.className = "shop-bubble";
      bubble.textContent = actor.bubble;
      const sx = rect.left - stageRect.left + (actor.x / WORLD_W) * rect.width;
      const sy = rect.top - stageRect.top + ((actor.y - 130) / WORLD_H) * rect.height;
      bubble.style.left = `${Math.min(stageRect.width - 70, Math.max(70, sx))}px`;
      bubble.style.top = `${Math.max(rect.top - stageRect.top + 22, sy)}px`;
      stage.appendChild(bubble);
    }
  }

  private bindInput(): void {
    const canvas = this.els.canvas;
    canvas.addEventListener("pointermove", (event) => {
      const hit = this.hitTest(event);
      this.hoverId = hit?.id ?? null;
      canvas.style.cursor = hit ? "pointer" : "default";
      if (hit && event.pointerType === "mouse") this.showCard(hit);
    });
    canvas.addEventListener("pointerleave", () => {
      this.hoverId = null;
      if (!this.selectedId) this.hideCard();
    });
    canvas.addEventListener("pointerdown", (event) => {
      const hit = this.hitTest(event);
      if (hit) {
        this.selectedId = hit.id;
        this.showCard(hit);
        if (hit.kind === "cat") this.petCat();
      } else {
        this.selectedId = null;
        this.hideCard();
      }
    });

    this.els.searchForm.addEventListener("submit", (event) => {
      event.preventDefault();
      this.search(this.els.searchInput.value);
    });

    this.els.audioToggle.addEventListener("click", () => {
      const next = !this.audio.enabled;
      void this.audio.setEnabled(next);
      this.els.audioToggle.setAttribute("aria-pressed", String(next));
      this.els.audioToggle.classList.toggle("is-on", next);
    });
  }

  private hitTest(event: PointerEvent): Actor | null {
    const rect = this.els.canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * WORLD_W;
    const y = ((event.clientY - rect.top) / rect.height) * WORLD_H;
    let best: Actor | null = null;
    let bestDist = 46;
    for (const actor of this.actors) {
      const dist = Math.hypot(actor.x - x, actor.y - 50 - y);
      if (dist < bestDist) {
        best = actor;
        bestDist = dist;
      }
    }
    return best;
  }

  private showCard(actor: Actor): void {
    const card = this.els.card;
    const activity = this.describe(actor);
    const handle = actor.username ? `@${actor.username}` : "";
    const role =
      actor.kind === "staff" && actor.staffId
        ? this.copy.staffRole[actor.staffId]
        : actor.kind === "cat"
          ? this.copy.catRole
          : this.copy.visitorRole;
    const profile =
      actor.username && actor.kind !== "cat"
        ? `<a class="shop-card-link" href="https://x.com/${encodeURIComponent(actor.username)}" target="_blank" rel="noopener noreferrer">${this.copy.profile}</a>`
        : "";
    card.innerHTML = `
      <p class="shop-card-role">${role}</p>
      <h3 class="shop-card-name">${escapeHtml(actor.name)}</h3>
      ${handle ? `<p class="shop-card-handle">${escapeHtml(handle)}</p>` : ""}
      <p class="shop-card-doing"><span>${this.copy.doing}:</span> ${escapeHtml(activity)}</p>
      ${profile}
    `;
    card.hidden = false;
  }

  private hideCard(): void {
    this.els.card.innerHTML = `<p class="shop-card-role">${this.copy.inspectHint}</p>`;
  }

  private describe(actor: Actor): string {
    if (actor.kind === "staff" && actor.staffId) {
      return this.copy.staffActivities[actor.staffId][actor.activity] ?? this.copy.activities[actor.activity];
    }
    return this.copy.activities[actor.activity];
  }

  private renderGuestBook(): void {
    const latest = this.followers.slice(0, 8);
    this.els.guestList.innerHTML = latest
      .map((follower) => {
        const inside = this.inside.has(follower.id);
        return `<li>
          <button type="button" data-handle="${escapeHtml(follower.username)}" class="guest-row">
            <span class="guest-name">${escapeHtml(follower.name)}</span>
            <span class="guest-handle">@${escapeHtml(follower.username)}</span>
            <span class="guest-flag">${inside ? "●" : "○"}</span>
          </button>
        </li>`;
      })
      .join("");
    this.els.guestList.querySelectorAll<HTMLButtonElement>("[data-handle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const handle = btn.dataset.handle ?? "";
        this.els.searchInput.value = handle;
        this.search(handle);
      });
    });
  }

  private randomSpot(list: Array<{ x: number; y: number }>): { x: number; y: number } {
    return list[Math.floor(Math.random() * list.length)] ?? list[0] ?? { x: 640, y: 560 };
  }

  private freeCell(
    goal: { x: number; y: number },
    actor: Actor,
    grid: boolean[][],
  ): { x: number; y: number } | null {
    const base = nearestWalkable(grid, worldToCell(goal).x, worldToCell(goal).y);
    if (!base) return null;
    if (!this.isTaken(base.x, base.y, actor.id)) return base;
    for (let r = 1; r < 6; r += 1) {
      for (let dy = -r; dy <= r; dy += 1) {
        for (let dx = -r; dx <= r; dx += 1) {
          const nx = base.x + dx;
          const ny = base.y + dy;
          if (grid[ny]?.[nx] && !this.isTaken(nx, ny, actor.id)) return { x: nx, y: ny };
        }
      }
    }
    return base;
  }

  private isTaken(gx: number, gy: number, exceptId?: string): boolean {
    return this.actors.some((actor) => {
      if (actor.id === exceptId || actor.kind === "cat") return false;
      const cell = worldToCell({ x: actor.path.length > 0 ? actor.tx : actor.x, y: actor.path.length > 0 ? actor.ty : actor.y });
      return cell.x === gx && cell.y === gy;
    });
  }

  private separateActors(): void {
    for (let i = 0; i < this.actors.length; i += 1) {
      for (let j = i + 1; j < this.actors.length; j += 1) {
        const a = this.actors[i];
        const b = this.actors[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < 54) {
          const push = (54 - dist) * 0.12;
          this.nudgeActor(a, -(dx / dist) * push, -(dy / dist) * push);
          this.nudgeActor(b, (dx / dist) * push, (dy / dist) * push);
        }
      }
    }
  }

  private nudgeActor(actor: Actor, dx: number, dy: number): void {
    if (!this.nav || actor.path.length > 0) return;
    const next = { x: actor.x + dx, y: actor.y + dy };
    const grid = actor.kind === "staff" ? this.nav.staffWalkable : this.nav.walkable;
    const cell = worldToCell(next);
    if (grid[cell.y]?.[cell.x]) {
      actor.x = next.x;
      actor.y = next.y;
    }
  }

  private resize = (): void => {
    const wrap = this.els.canvas.parentElement;
    const maxW = Math.max(280, (wrap?.clientWidth ?? WORLD_W) - 8);
    this.els.canvas.width = WORLD_W;
    this.els.canvas.height = WORLD_H;
    const cssW = Math.min(maxW, WORLD_W);
    const cssH = Math.round(cssW * (WORLD_H / WORLD_W));
    this.els.canvas.style.width = `${cssW}px`;
    this.els.canvas.style.height = `${cssH}px`;
    this.ctx.imageSmoothingEnabled = false;
  };
}

function dirFromDelta(dx: number, dy: number): Dir {
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "right" : "left";
  return dy > 0 ? "down" : "up";
}

function formatWhen(iso: string, lang: "es" | "en"): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(lang === "en" ? "en-GB" : "es-ES", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function hexAlpha(hex: string, alpha: number): string {
  const raw = hex.replace("#", "");
  const n = Number.parseInt(raw.length === 3 ? raw.split("").map((c) => c + c).join("") : raw, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function bootLibreria(els: LibreriaElements): LibreriaEngine {
  const engine = new LibreriaEngine(els);
  void engine.start();
  return engine;
}
