import type { Article } from '../../types/cms';
import { DEC12_MAHASAMUND_CRIME_ADMIN_NEWS } from './mahasamundCrimeAdminNews';
import { DEC12_SARAIPALI_GARIABAND_RAIPUR_NEWS } from './saraipaliGariabandRaipurNews';
import { DEC12_DESHBANDHU_REGIONAL_NEWS } from './deshbandhuRegionalNews';
import { DEC12_RAIPUR_STATE_CAPITAL_NEWS } from './raipurStateCapitalNews';
import { DEC12_BASTAR_DURG_REGIONAL_NEWS } from './bastarDurgRegionalNews';
import { DEC12_BILASPUR_DIVISION_NEWS } from './bilaspurDivisionNews';
import { DEC12_NATIONAL_WORLD_BUSINESS_SPORTS_NEWS } from './nationalWorldBusinessSportsNews';

export const LATEST_DEC12_EPAPER_NEWS: Article[] = [
  ...DEC12_RAIPUR_STATE_CAPITAL_NEWS,
  ...DEC12_BASTAR_DURG_REGIONAL_NEWS,
  ...DEC12_BILASPUR_DIVISION_NEWS,
  ...DEC12_NATIONAL_WORLD_BUSINESS_SPORTS_NEWS,
  ...DEC12_MAHASAMUND_CRIME_ADMIN_NEWS,
  ...DEC12_SARAIPALI_GARIABAND_RAIPUR_NEWS,
  ...DEC12_DESHBANDHU_REGIONAL_NEWS,
].sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

