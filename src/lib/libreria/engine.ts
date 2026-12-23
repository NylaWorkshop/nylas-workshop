import { ShopAudio } from "./audio";
import { copyEn, copyEs } from "./copy";
import { buildShopMap, drawWorld, WORLD_H, WORLD_W, type ShopMap } from "./map";
import { findPath, nearestWalkable } from "./path";
import { hashString, mulberry32, pick } from "./rng";
import { drawCat, drawShadow, drawStaff, drawVisitor, lookFromFollower, TILE } from "./sprites";
import type { ActivityId, Actor, Dir, Follower, FollowerFile, LibreriaCopy, StaffId } from "./types";

const TARGET_CROWD = 20;
const MAX_CROWD = 24;
const MIN_CROWD = 18;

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
};

type RainDrop = { x: number; y: number; s: number };
type Mote = { x: number; y: number; v: number };

export class LibreriaEngine {
  private map: ShopMap;
  private ctx: CanvasRenderingContext2D;
  private actors: Actor[] = [];
  private followers: Follower[] = [];
  private inside = new Set<string>();
  private copy: LibreriaCopy;
  private audio = new ShopAudio();
  private tick = 0;
  private raf = 0;
  private running = false;
  private scale = 2;
  private rain: RainDrop[] = [];
  private motes: Mote[] = [];
  private hoverId: string | null = null;
  private selectedId: string | null = null;
  private spotlightId: string | null = null;
  private rotateTimer = 0;
  private lastTs = 0;
  private pointer = { x: 0, y: 0 };

  constructor(private els: LibreriaElements) {
    const ctx = els.canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D no disponible");
    this.ctx = ctx;
    this.map = buildShopMap();
    this.copy = els.lang === "en" ? copyEn : copyEs;
    this.seedAtmosphere();
  }

  async start(): Promise<void> {
    this.resize();
    window.addEventListener("resize", this.resize);
    this.bindInput();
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
    for (let i = 0; i < 110; i += 1) {
      this.rain.push({
        x: 16 + Math.random() * (WORLD_W - 32),
        y: Math.random() * 32,
        s: 3 + Math.floor(Math.random() * 4),
      });
    }
    for (let i = 0; i < 28; i += 1) {
      this.motes.push({
        x: Math.random() * WORLD_W,
        y: 40 + Math.random() * (WORLD_H - 60),
        v: 0.08 + Math.random() * 0.12,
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
    const staff: Array<{ id: StaffId; name: string; username: string; x: number; y: number }> = [
      { id: "nyla", name: "Nyla", username: "NylaKatsuki", x: 10, y: 12 },
      { id: "elowen", name: "Elowen", username: "NylaKatsuki", x: 6, y: 6 },
      { id: "tsuki", name: "Tsuki", username: "NylaKatsuki", x: 22, y: 13 },
    ];
    for (const person of staff) {
      this.actors.push(this.makeActor({
        id: person.id,
        kind: "staff",
        staffId: person.id,
        username: person.username,
        name: person.name,
        x: person.x,
        y: person.y,
      }));
    }
  }

  private spawnCat(): void {
    this.actors.push(this.makeActor({
      id: "cat",
      kind: "cat",
      username: "",
      name: this.copy.catName,
      x: 18,
      y: 16,
    }));
  }

  private spawnInitialCrowd(): void {
    const newest = this.followers.slice(0, Math.min(TARGET_CROWD, this.followers.length));
    newest.forEach((follower, index) => {
      const spot = this.map.spots.wander[(index * 7) % this.map.spots.wander.length] ?? this.map.door;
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
    });
    actor.look = lookFromFollower(follower.id, follower.username);
    actor.entering = entering;
    actor.activity = entering ? "enter" : "browse";
    this.actors.push(actor);
    this.inside.add(follower.id);
    if (entering) {
      actor.bubble = pick(mulberry32(hashString(follower.id)), this.copy.bubbles.welcome);
      actor.bubbleTimer = 160;
      void this.audio.chime();
      this.goTo(actor, this.randomSpot(this.map.spots.wander));
    }
    return actor;
  }

  private makeActor(partial: Pick<Actor, "id" | "kind" | "username" | "name" | "x" | "y"> & { staffId?: StaffId }): Actor {
    return {
      ...partial,
      tx: partial.x,
      ty: partial.y,
      dir: "down",
      frame: 0,
      anim: 0,
      path: [],
      activity: partial.kind === "cat" ? "wander" : "idle",
      activityTimer: 40 + Math.floor(Math.random() * 80),
      bubble: null,
      bubbleTimer: 0,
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
    for (const drop of this.rain) {
      drop.y += 0.7 + drop.s * 0.15;
      if (drop.y > 32) {
        drop.y = 0;
        drop.x = 16 + Math.random() * (WORLD_W - 32);
      }
    }
    for (const mote of this.motes) {
      mote.y -= mote.v;
      mote.x += Math.sin((this.tick + mote.y) / 30) * 0.08;
      if (mote.y < 36) {
        mote.y = WORLD_H - 24;
        mote.x = Math.random() * WORLD_W;
      }
    }

    for (const actor of this.actors) {
      this.stepActor(actor);
    }

    this.rotateTimer += 1;
    if (this.rotateTimer > 280) {
      this.rotateTimer = 0;
      this.rotateCrowd();
    }
  }

  private stepActor(actor: Actor): void {
    if (actor.bubbleTimer > 0) {
      actor.bubbleTimer -= 1;
      if (actor.bubbleTimer <= 0) actor.bubble = null;
    }

    if (actor.path.length > 0) {
      const next = actor.path[0];
      const targetX = next.x;
      const targetY = next.y;
      const dx = targetX - actor.x;
      const dy = targetY - actor.y;
      const dist = Math.hypot(dx, dy);
      const speed = actor.kind === "cat" ? 0.035 : 0.045;
      if (dist < speed) {
        actor.x = targetX;
        actor.y = targetY;
        actor.tx = targetX;
        actor.ty = targetY;
        actor.path.shift();
      } else {
        actor.x += (dx / dist) * speed;
        actor.y += (dy / dist) * speed;
        actor.dir = dirFromDelta(dx, dy);
        actor.activity = actor.leaving ? "leave" : actor.entering && actor.path.length > 2 ? "enter" : "walk";
      }
      actor.anim += 1;
      if (actor.anim % 8 === 0) actor.frame = (actor.frame + 1) % 4;
      if (actor.path.length === 0) this.onArrive(actor);
      if (this.selectedId === actor.id) this.showCard(actor);
      return;
    }

    actor.activityTimer -= 1;
    actor.anim += 1;
    if (actor.anim % 20 === 0) actor.frame = (actor.frame + 1) % 2;

    if (actor.activityTimer <= 0) {
      this.chooseActivity(actor);
    } else if (Math.random() < 0.002) {
      this.maybeBubble(actor);
    }
    if (this.selectedId === actor.id) this.showCard(actor);
  }

  private onArrive(actor: Actor): void {
    actor.entering = false;
    if (actor.leaving) {
      this.removeVisitor(actor);
      return;
    }
    if (actor.kind === "cat") {
      actor.activity = Math.random() < 0.35 ? "nap" : "wander";
      actor.activityTimer = actor.activity === "nap" ? 180 : 80;
      return;
    }
    actor.activityTimer = 90 + Math.floor(Math.random() * 120);
    this.maybeBubble(actor);
  }

  private chooseActivity(actor: Actor): void {
    if (actor.kind === "cat") {
      if (actor.activity === "nap" && Math.random() < 0.5) {
        actor.activity = "nap";
        actor.activityTimer = 120;
        return;
      }
      this.goTo(actor, this.randomSpot(this.map.spots.cat));
      actor.activity = "wander";
      return;
    }

    if (actor.kind === "staff" && actor.staffId) {
      this.chooseStaffActivity(actor, actor.staffId);
      return;
    }

    const roll = Math.random();
    if (roll < 0.28) {
      actor.activity = "browse";
      this.goTo(actor, this.randomSpot(this.map.spots.shelf));
    } else if (roll < 0.42) {
      actor.activity = "rain";
      this.goTo(actor, this.randomSpot(this.map.spots.rain));
    } else if (roll < 0.55) {
      actor.activity = "tea";
      this.goTo(actor, this.randomSpot(this.map.spots.table));
    } else if (roll < 0.68) {
      actor.activity = "read";
      this.goTo(actor, this.randomSpot(this.map.spots.sofa));
    } else if (roll < 0.8) {
      actor.activity = "chat";
      const other = this.actors.find((a) => a.kind !== "cat" && a.id !== actor.id);
      if (other) this.goTo(actor, { x: Math.round(other.x), y: Math.round(other.y) });
      else this.goTo(actor, this.randomSpot(this.map.spots.wander));
    } else {
      actor.activity = "wander";
      this.goTo(actor, this.randomSpot(this.map.spots.wander));
    }
  }

  private chooseStaffActivity(actor: Actor, staffId: StaffId): void {
    const cat = this.actors.find((a) => a.kind === "cat");
    if (staffId === "nyla") {
      const roll = Math.random();
      if (roll < 0.28) {
        actor.activity = "counter";
        this.goTo(actor, this.randomSpot(this.map.spots.counter));
      } else if (roll < 0.5) {
        actor.activity = "read";
        this.goTo(actor, this.randomSpot(this.map.spots.sofa));
      } else if (roll < 0.68 && cat) {
        actor.activity = "pet";
        this.goTo(actor, { x: Math.round(cat.x), y: Math.round(cat.y) });
      } else if (roll < 0.84) {
        actor.activity = "tea";
        this.goTo(actor, this.randomSpot(this.map.spots.table));
      } else {
        actor.activity = "chat";
        this.goTo(actor, this.randomSpot(this.map.spots.wander));
      }
      return;
    }
    if (staffId === "elowen") {
      const roll = Math.random();
      if (roll < 0.4) {
        actor.activity = "shelf";
        this.goTo(actor, this.randomSpot(this.map.spots.shelf));
      } else if (roll < 0.65) {
        actor.activity = "read";
        this.goTo(actor, this.randomSpot(this.map.spots.shelf));
      } else if (roll < 0.82) {
        actor.activity = "rain";
        this.goTo(actor, this.randomSpot(this.map.spots.rain));
      } else {
        actor.activity = "chat";
        this.goTo(actor, this.randomSpot(this.map.spots.wander));
      }
      return;
    }
    const roll = Math.random();
    if (roll < 0.3) {
      actor.activity = "counter";
      this.goTo(actor, this.randomSpot(this.map.spots.counter));
    } else if (roll < 0.55) {
      actor.activity = "tea";
      this.goTo(actor, this.randomSpot(this.map.spots.table));
    } else if (roll < 0.75) {
      actor.activity = "chat";
      this.goTo(actor, this.randomSpot(this.map.spots.wander));
    } else {
      actor.activity = "shelf";
      this.goTo(actor, this.randomSpot(this.map.spots.shelf));
    }
  }

  private goTo(actor: Actor, goal: { x: number; y: number } | undefined): void {
    if (!goal) return;
    const start = nearestWalkable(this.map.walkable, Math.round(actor.x), Math.round(actor.y));
    const end = this.freeSpot(goal, actor.id);
    if (!start || !end) return;
    const path = findPath(this.map.walkable, start, end);
    actor.path = path;
    actor.tx = end.x;
    actor.ty = end.y;
    if (path.length === 0) this.onArrive(actor);
  }

  private maybeBubble(actor: Actor): void {
    if (actor.bubble) return;
    if (actor.kind === "cat") {
      if (Math.random() < 0.4) {
        actor.bubble = pick(() => Math.random(), this.copy.bubbles.cat);
        actor.bubbleTimer = 90;
      }
      return;
    }
    if (actor.kind === "staff" && actor.staffId) {
      actor.bubble = pick(() => Math.random(), this.copy.bubbles.staff[actor.staffId]);
      actor.bubbleTimer = 140;
      return;
    }
    if (Math.random() < 0.28) {
      actor.bubble = pick(() => Math.random(), this.copy.bubbles.visitor);
      actor.bubbleTimer = 110;
    }
  }

  private rotateCrowd(): void {
    const visitors = this.actors.filter((a) => a.kind === "visitor" && !a.leaving);
    if (visitors.length > MIN_CROWD && Math.random() < 0.7) {
      const leaving = visitors[Math.floor(Math.random() * visitors.length)];
      if (leaving && leaving.id !== this.spotlightId) {
        leaving.leaving = true;
        leaving.activity = "leave";
        this.goTo(leaving, this.map.door);
      }
    }
    if (visitors.length < MAX_CROWD) {
      this.admitNext();
    }
  }

  private admitNext(): void {
    const next = this.followers.find((f) => !this.inside.has(f.id));
    if (!next) {
      // recycle oldest inside if everyone has visited
      const current = this.actors.filter((a) => a.kind === "visitor" && !a.leaving);
      if (current.length >= TARGET_CROWD) return;
      const recycle = this.followers[Math.floor(Math.random() * this.followers.length)];
      if (recycle && !this.inside.has(recycle.id)) this.addVisitor(recycle, this.map.door.x, this.map.door.y, true);
      return;
    }
    this.addVisitor(next, this.map.door.x, this.map.door.y, true);
    this.renderGuestBook();
  }

  private removeVisitor(actor: Actor): void {
    this.actors = this.actors.filter((a) => a.id !== actor.id);
    const follower = this.followers.find((f) => `f-${f.id}` === actor.id);
    if (follower) this.inside.delete(follower.id);
    if (this.selectedId === actor.id) this.hideCard();
  }

  search(raw: string): void {
    const handle = raw.trim().replace(/^@/, "").toLowerCase();
    if (!handle) {
      this.els.searchStatus.textContent = this.copy.emptySearch;
      return;
    }
    const follower = this.followers.find((f) => f.username.toLowerCase() === handle);
    const staff = this.actors.find((a) => a.kind === "staff" && a.name.toLowerCase() === handle);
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
    let actor = this.actors.find((a) => a.id === `f-${follower.id}`);
    if (!actor) {
      actor = this.addVisitor(follower, this.map.door.x, this.map.door.y, true);
      this.els.searchStatus.textContent = this.copy.summoned;
    } else {
      this.els.searchStatus.textContent = this.copy.alreadyHere;
    }
    this.focusActor(actor);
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
    const { canvas } = this.els;
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.clearRect(0, 0, canvas.width, canvas.height);
    this.ctx.save();
    this.ctx.scale(this.scale, this.scale);
    drawWorld(this.ctx, this.map, this.tick, this.rain);

    const sorted = [...this.actors].sort((a, b) => a.y - b.y);
    for (const actor of sorted) {
      this.drawActor(actor);
    }

    for (const mote of this.motes) {
      this.ctx.fillStyle = "rgba(240, 215, 140, 0.35)";
      this.ctx.fillRect(mote.x | 0, mote.y | 0, 1, 1);
    }

    if (this.spotlightId) {
      const target = this.actors.find((a) => a.id === this.spotlightId);
      if (target) this.drawSpotlight(target);
    }

    this.ctx.restore();
    this.drawBubbles();
    if (this.selectedId) {
      const selected = this.actors.find((a) => a.id === this.selectedId);
      if (selected) this.showCard(selected);
    }
  }

  private drawActor(actor: Actor): void {
    const px = actor.x * TILE;
    const py = actor.y * TILE - 18;
    if (actor.kind === "cat") {
      drawCat(this.ctx, px, py + 10, actor.dir, actor.frame, actor.activity === "nap", this.tick);
      return;
    }
    drawShadow(this.ctx, px, py);
    if (actor.kind === "staff" && actor.staffId) {
      drawStaff(this.ctx, actor.staffId, px, py, actor.dir, actor.frame, actor.activity, this.tick);
      this.ctx.fillStyle = "#fff4c8";
      this.ctx.font = "7px monospace";
      this.ctx.fillText(actor.name, px - 4, py - 3);
    } else if (actor.look) {
      drawVisitor(this.ctx, actor.look, px, py, actor.dir, actor.frame, actor.activity);
    }
    if (actor.highlight || this.hoverId === actor.id || this.selectedId === actor.id) {
      this.ctx.strokeStyle = "#e8c97a";
      this.ctx.strokeRect(px + 1, py + 1, 14, 26);
    }
  }

  private drawSpotlight(actor: Actor): void {
    const x = actor.x * TILE + 8;
    const y = actor.y * TILE - 22;
    this.ctx.fillStyle = "rgba(232, 201, 122, 0.18)";
    this.ctx.beginPath();
    this.ctx.ellipse(actor.x * TILE + 8, actor.y * TILE + 26, 12, 5, 0, 0, Math.PI * 2);
    this.ctx.fill();
    const bob = Math.round(Math.sin(this.tick / 8) * 2);
    this.ctx.fillStyle = "#e8c97a";
    this.ctx.fillRect(x - 1, y + bob, 3, 6);
    this.ctx.fillRect(x - 3, y + 5 + bob, 7, 2);
    this.ctx.fillRect(x - 2, y + 7 + bob, 5, 2);
    this.ctx.fillRect(x - 1, y + 9 + bob, 3, 2);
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
      const sx = rect.left - stageRect.left + ((actor.x * TILE + 8) / WORLD_W) * rect.width;
      const sy = rect.top - stageRect.top + ((actor.y * TILE - 22) / WORLD_H) * rect.height;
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
    this.pointer = { x, y };
    let best: Actor | null = null;
    let bestDist = 18;
    for (const actor of this.actors) {
      const ax = actor.x * TILE + 8;
      const ay = actor.y * TILE + 4;
      const dist = Math.hypot(ax - x, ay - y);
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
    const free = list.filter((spot) => !this.isTaken(spot.x, spot.y));
    const pool = free.length > 0 ? free : list;
    return pool[Math.floor(Math.random() * pool.length)] ?? this.map.door;
  }

  private freeSpot(goal: { x: number; y: number }, exceptId: string): { x: number; y: number } | null {
    const base = nearestWalkable(this.map.walkable, goal.x, goal.y);
    if (!base) return null;
    if (!this.isTaken(base.x, base.y, exceptId)) return base;
    for (let r = 1; r < 5; r += 1) {
      for (let dy = -r; dy <= r; dy += 1) {
        for (let dx = -r; dx <= r; dx += 1) {
          const nx = base.x + dx;
          const ny = base.y + dy;
          if (this.map.walkable[ny]?.[nx] && !this.isTaken(nx, ny, exceptId)) return { x: nx, y: ny };
        }
      }
    }
    return base;
  }

  private isTaken(x: number, y: number, exceptId?: string): boolean {
    return this.actors.some((actor) => {
      if (actor.id === exceptId || actor.kind === "cat") return false;
      const ax = actor.path.length > 0 ? actor.tx : Math.round(actor.x);
      const ay = actor.path.length > 0 ? actor.ty : Math.round(actor.y);
      return ax === x && ay === y;
    });
  }

  private resize = (): void => {
    const wrap = this.els.canvas.parentElement;
    const maxW = Math.max(280, (wrap?.clientWidth ?? WORLD_W) - 8);
    const pixelScale = maxW >= WORLD_W * 2 - 8 ? 2 : 1;
    this.scale = pixelScale;
    this.els.canvas.width = WORLD_W * pixelScale;
    this.els.canvas.height = WORLD_H * pixelScale;
    const nativeW = WORLD_W * pixelScale;
    const cssW = Math.min(maxW, nativeW);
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

export function bootLibreria(els: LibreriaElements): LibreriaEngine {
  const engine = new LibreriaEngine(els);
  void engine.start();
  return engine;
}
