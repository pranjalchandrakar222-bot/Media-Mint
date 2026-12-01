export const PORTAL_IMAGES = {
  cgVidhanSabha: '/src/assets/images/cg_vidhansabha_hero_1795890652809.jpg',
  cgChitrakote: '/src/assets/images/cg_chitrakote_falls_1795890652708.jpg',
  cgPaddy: '/src/assets/images/cg_paddy_farmers_1795890673844.jpg',
  cgHospital: '/src/assets/images/cg_mahasamund_hospital_1795890656119.jpg',
  cgFortVideo: '/src/assets/images/cg_heritage_fort_video_1795890656512.jpg',
  cgDistrictSquare: '/src/assets/images/cg_district_civic_square_1795935101882.jpg',
  mahasamundWorkers: '/src/assets/images/mahasamund_rural_workers_1795935097050.jpg',
  vrindavanAshram: '/src/assets/images/vrindavan_temple_courtyard_1795935096023.jpg',
  delhiParliament: '/src/assets/images/hero_parliament_delhi_1795889119796.jpg',
  techScience: '/src/assets/images/national_science_corridor_1795889123033.jpg',
  urbanMetro: '/src/assets/images/local_lucknow_metro_1795889121360.jpg',
  mumbaiFinance: '/src/assets/images/local_mumbai_coast_1795889122141.jpg',
  worldSummit: '/src/assets/images/intl_diplomatic_summit_1795889123708.jpg',
  globalTrade: '/src/assets/images/intl_maritime_trade_1795889125035.jpg',
  sportsCricket: '/src/assets/images/sports_cricket_stadium_1795926257476.jpg',
  cricketAuction: '/src/assets/images/cricket_auction_podium_1795935099660.jpg',
  cricketPractice: '/src/assets/images/cricket_practice_nets_1795935101129.jpg',
  cricketCoachDugout: '/src/assets/images/cricket_coach_dugout_1795935559269.jpg',
  cricketDaytimeMatch: '/src/assets/images/cricket_daytime_match_1795935561491.jpg',
  cinemaPremiere: '/src/assets/images/cinema_ott_premiere_1795935101055.jpg',
  techSmartphoneAi: '/src/assets/images/tech_smartphone_ai_1795935560583.jpg',
  techCyberDatacenter: '/src/assets/images/tech_cyber_datacenter_1795935562054.jpg',
  businessRbi: '/src/assets/images/business_rbi_market_1795926258637.jpg',
  educationCampus: '/src/assets/images/education_campus_exam_1795926259608.jpg',
  educationLibrary: '/src/assets/images/education_classroom_study_1795935563504.jpg',
  lifestyleWellness: '/src/assets/images/lifestyle_winter_wellness_1795926260102.jpg',
  autoEv: '/src/assets/images/auto_ev_highway_1795926262081.jpg',
  autoSuvShowroom: '/src/assets/images/auto_suv_showroom_1795935563232.jpg',
  congressCgPress: '/src/assets/images/congress_cg_party_press_1796050794095.jpg',
  sansadPoliticalMedia: '/src/assets/images/sansad_political_media_1796050756686.jpg',
  cgPeopleChaupal: '/src/assets/images/cg_people_gram_chaupal_1796050756316.jpg',
  cgPeoplePublicLife: '/src/assets/images/cg_people_public_life_1796050759187.jpg',
  amitShahVenugopalSplit: '/src/assets/images/amit_shah_kc_venugopal_split.jpg',
} as const;

// Fixed baseline for initial catalog articles so newly uploaded live news always ranks newer
const SEED_CATALOG_EPOCH_MS = Date.parse('2026-11-29T07:00:00.000Z');

export function hoursAgo(h: number): string {
  return new Date(SEED_CATALOG_EPOCH_MS - h * 3_600_000).toISOString();
}
