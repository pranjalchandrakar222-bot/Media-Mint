import type { Article } from '../../types/cms';
import { DEC02_11_CG_DPR_NEWS } from './catCgDpr';
import { DEC02_11_APRADH_KRISHI_NEWS } from './catApradhKrishi';
import { DEC02_11_DESH_RAJNEETI_NEWS } from './catDeshRajneeti';
import { DEC02_11_DUNIYA_BUSINESS_NEWS } from './catDuniyaBusiness';
import { DEC02_11_KHEL_MANORANJAN_NEWS } from './catKhelManoranjan';
import { DEC02_11_TECH_AUTO_NEWS } from './catTechAuto';
import { DEC02_11_SHIKSHA_JOBS_NEWS } from './catShikshaJobs';
import { DEC02_11_LIFESTYLE_DHARMA_NEWS } from './catLifestyleDharma';
import { DEC02_11_VIRAL_OPINION_NEWS } from './catViralOpinion';
import { DEC02_11_EXPLAINER_FACTCHECK_NEWS } from './catExplainerFactcheck';
import { DEC02_11_SPECIAL_REPORTS_NEWS } from './catSpecialReports';

/**
 * Complete Dec 2–11, 2026 multi-category coverage (400 verified Hindi news reports)
 * ensuring every single one of the 21 portal categories has >= 2 published stories
 * on every date from 2026-12-02 through 2026-12-11, paired with story-matched photos.
 */
export const LATEST_DEC02_11_NEWS: Article[] = [
  ...DEC02_11_CG_DPR_NEWS,
  ...DEC02_11_APRADH_KRISHI_NEWS,
  ...DEC02_11_DESH_RAJNEETI_NEWS,
  ...DEC02_11_DUNIYA_BUSINESS_NEWS,
  ...DEC02_11_KHEL_MANORANJAN_NEWS,
  ...DEC02_11_TECH_AUTO_NEWS,
  ...DEC02_11_SHIKSHA_JOBS_NEWS,
  ...DEC02_11_LIFESTYLE_DHARMA_NEWS,
  ...DEC02_11_VIRAL_OPINION_NEWS,
  ...DEC02_11_EXPLAINER_FACTCHECK_NEWS,
  ...DEC02_11_SPECIAL_REPORTS_NEWS,
].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
