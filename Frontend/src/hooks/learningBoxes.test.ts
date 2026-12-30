import { expect, it } from "vitest";
import { countLearningBoxes } from "./learningBoxes";

it("keeps all visible learning boxes and excludes mastered cards from them", () => {
  const cards = [0, 1, 1, 3, 4, 5].map((currentLearningLevel) => ({ currentLearningLevel }));
  expect(countLearningBoxes(cards)).toEqual({
    counts: [
      { level: 0, count: 1 },
      { level: 1, count: 2 },
      { level: 2, count: 0 },
      { level: 3, count: 1 },
    ],
    masteredCount: 1,
  });
});
