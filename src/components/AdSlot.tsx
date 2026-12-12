/**
 * Reusable AdSense-compliant AdSlot component.
 * Re-exports the CLS-safe, consent-gated, label-compliant AdSlot implementation.
 */
export {
  TestAdSlot as AdSlot,
  isLiveDirectAd,
  type AdSlotVariant,
  type TestAdSlotProps as AdSlotProps,
} from './TestAdSlot';
