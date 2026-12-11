import type { Article } from '../../types/cms';
import { DEC11_DPR_PIB_CONGRESS_DELIMITATION_NEWS } from './dprPibCongressDelimitation';
import { DEC11_NAGAR_NIGAM_AND_MAHASAMUND_NEWS } from './cgNagarNigamAndMahasamund10';

export const LATEST_DEC11_SPECIAL_NEWS: Article[] = [
  ...DEC11_DPR_PIB_CONGRESS_DELIMITATION_NEWS,
  ...DEC11_NAGAR_NIGAM_AND_MAHASAMUND_NEWS,
].sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
