import { test, expect } from "@playwright/test";
import { sanitizeVisualEdits, visualTargetKey } from "../lib/visual-edits";

test("visual edit sanitizer keeps supported, bounded settings", () => {
  const clean = sanitizeVisualEdits([{
    target: { section: "features", path: [0, 2, 1] },
    style: { fontSize: 36, fontWeight: 700, textAlign: "left", color: "#aabbcc", aspectRatio: "16/9", imageScale: 140 },
    layout: "bento",
    sectionOrder: 3,
    alt: "Team at work",
    href: "/about",
  }]);

  expect(clean).toEqual([{
    target: { section: "features", path: [0, 2, 1] },
    style: { fontSize: 36, fontWeight: 700, textAlign: "left", color: "#aabbcc", aspectRatio: "16/9", imageScale: 140 },
    layout: "bento",
    sectionOrder: 3,
    alt: "Team at work",
    href: "/about",
  }]);
  expect(visualTargetKey(clean[0]!.target)).toBe("features:0.2.1");
});

test("visual edit sanitizer drops unsafe links, styles, and unknown sections", () => {
  const clean = sanitizeVisualEdits([
    { target: { section: "not-a-section", path: [] }, style: { fontSize: 36 } },
    { target: { section: "features", path: [] }, style: { fontSize: 999, color: "red", backgroundColor: "url(javascript:alert(1))" }, href: "javascript:alert(1)", src: "data:image/svg+xml,<svg/>" },
    { target: { section: "features", path: [0] }, style: { fontSize: 48 }, href: "https://example.com", src: "https://example.com/photo.webp" },
  ]);

  expect(clean).toEqual([{
    target: { section: "features", path: [0] },
    style: { fontSize: 48 },
    href: "https://example.com",
    src: "https://example.com/photo.webp",
  }]);
});

test("visual edit sanitizer caps item count and rejects invalid target paths", () => {
  const many = Array.from({ length: 100 }, (_, index) => ({
    target: { section: "features", path: [index] },
    style: { fontSize: 20 },
  }));
  const clean = sanitizeVisualEdits([
    ...many,
    { target: { section: "features", path: Array(17).fill(0) }, style: { fontSize: 24 } },
    { target: { section: "features", path: [-1] }, style: { fontSize: 24 } },
  ]);
  expect(clean).toHaveLength(80);
});
