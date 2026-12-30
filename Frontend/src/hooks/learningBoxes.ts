import type { Card } from "../database/cardTypes";

export const countLearningBoxes = (cards: readonly Pick<Card, "currentLearningLevel">[]) => ({
  counts: [0, 1, 2, 3].map((level) => ({
    level,
    count: cards.filter((card) => card.currentLearningLevel === level).length,
  })),
  masteredCount: cards.filter((card) => card.currentLearningLevel === 4).length,
});
