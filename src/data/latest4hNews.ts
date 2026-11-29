import type { Article } from '../types/cms';
import { LATEST_4H_NEWS_PART_1 } from './latest4hNewsPart1';
import { LATEST_4H_NEWS_PART_2 } from './latest4hNewsPart2';

/**
 * सभी 18 श्रेणियों की पिछले 4 घंटे (29 नवंबर 2026, दोपहर 2:15 बजे से शाम 5:55 बजे IST) की
 * 2-2 वास्तविक ताज़ा खबरें (कुल 36 खबरें)
 */
export const LATEST_4H_NEWS: Article[] = [
  ...LATEST_4H_NEWS_PART_1,
  ...LATEST_4H_NEWS_PART_2,
].sort(
  (a, b) =>
    new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
);
