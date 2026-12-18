/**
 * The sample dataset in public/forecast-data/ is what a fresh checkout shows.
 * Each manifest's frame count must match its time list and the frames that are
 * actually there: the viewer trusts the count, and a frame it asks for that
 * isn't there fails to load.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "..", "public", "forecast-data");

const manifests = (): string[] => {
  const found: string[] = [];
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name === "manifest.json") found.push(path);
    }
  };
  walk(root);
  return found;
};

describe("sample forecast data", () => {
  const paths = manifests();

  it("has manifests to check", () => {
    expect(paths.length).toBeGreaterThan(0);
  });

  it.each(paths.map((p) => [p.slice(root.length + 1), p]))(
    "%s: count matches its times and frame files",
    (_name, path) => {
      const manifest = JSON.parse(readFileSync(path, "utf8")) as {
        count: number;
        times: string[];
        fileTemplate: string;
      };
      expect(manifest.times).toHaveLength(manifest.count);
      const dir = join(path, "..");
      for (let i = 0; i < manifest.count; i++) {
        const file = manifest.fileTemplate.replace(
          "{index:03d}",
          String(i).padStart(3, "0"),
        );
        expect(existsSync(join(dir, file)), file).toBe(true);
      }
    },
  );
});
