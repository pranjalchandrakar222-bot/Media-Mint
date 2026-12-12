import type { Article } from '../../types/cms';
import { DEC12_MAHASAMUND_CRIME_ADMIN_NEWS } from './mahasamundCrimeAdminNews';
import { DEC12_SARAIPALI_GARIABAND_RAIPUR_NEWS } from './saraipaliGariabandRaipurNews';
import { DEC12_DESHBANDHU_REGIONAL_NEWS } from './deshbandhuRegionalNews';

export const LATEST_DEC12_EPAPER_NEWS: Article[] = [
  ...DEC12_MAHASAMUND_CRIME_ADMIN_NEWS,
  ...DEC12_SARAIPALI_GARIABAND_RAIPUR_NEWS,
  ...DEC12_DESHBANDHU_REGIONAL_NEWS,
].sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
