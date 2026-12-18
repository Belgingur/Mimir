import { describe, expect, it } from "vitest";
import { appFolderUrl, appUrl } from "../src/lib/appUrl";

describe("appUrl", () => {
  it("resolves a file at the root of a site", () => {
    expect(appUrl("data/places.json", "https://example.org/")).toBe(
      "https://example.org/data/places.json",
    );
  });

  it("resolves a file in the folder Mímir is served from", () => {
    expect(
      appUrl("data/places.json", "https://example.org/ext/mimir/htdocs/"),
    ).toBe("https://example.org/ext/mimir/htdocs/data/places.json");
  });

  it("ignores the page's own file name and query", () => {
    expect(
      appUrl("weather-icons/01d.png", "https://example.org/maps/index.html?lang=fo&lang_menu=1"),
    ).toBe("https://example.org/maps/weather-icons/01d.png");
  });

  it("defaults to the current page", () => {
    expect(appUrl("data/cities.json")).toBe(
      new URL("data/cities.json", document.baseURI).href,
    );
  });
});

describe("appFolderUrl", () => {
  it("gives the site's origin at the root, without a trailing slash", () => {
    expect(appFolderUrl("https://example.org/?lang=is")).toBe("https://example.org");
  });

  it("gives the folder index.html is in", () => {
    expect(appFolderUrl("https://example.org/ext/mimir/htdocs/index.html")).toBe(
      "https://example.org/ext/mimir/htdocs",
    );
  });
});
