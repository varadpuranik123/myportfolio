import type { Scene } from "./engine";

/** What happens to everything that stands near while a world is in motion. */
export type Light = { warm: number; dark: number };
/** A world being painted on the graphics card. */
export type Moving = {
  canvas: HTMLCanvasElement;
  /** Second t, between two columns, in the colours of this moment. */
  draw(t: number, base: Float32Array, over: Float32Array, from: number, to: number, wet: number): void;
  /** What has come nearer than the table by then; false when there is nothing. */
  veil?(t: number, from: number, to: number): boolean;
  lost(): boolean; destroy(): void;
};
/** The story it follows. Everything is worked out from one number, the second it has got to. */
export type Story = {
  /** Which second it is, or null once it is over; turned is when it was told to stop. */
  secondAt(now: number, begun: number, turned: number | null): number | null;
  lightAt(t: number): Light;
  hushed(t: number): number;
  /** Where something afloat has been pushed to, and how much of it is gone. */
  shoved(x: number, y: number, t: number): [dx: number, dy: number, gone: number];
  /** How far the world above has come down. */
  sunk?(t: number): number;
  /** How hard it blows, from 0 to 1. */
  gust?(t: number): number;
  /** Where to look, and when it is at its worst. */
  MIDDLE_OF_IT: number; BANG: number;
};
export type Act = { sky: Moving; story: Story };

/** Gets a scene's own show ready; null when this browser cannot. */
export async function prepare({ stage }: Scene): Promise<Act | null> {
  if (!stage) return null;
  if (stage.kind === "valley") { const story = await import("./incursion"), sky = await story.createIncursion(stage as Parameters<typeof story.createIncursion>[0]); return sky && { sky, story }; }
  const story = await import("./collision"), sky = await story.createCollision(stage as Parameters<typeof story.createCollision>[0]);
  return sky && { sky, story };
}
