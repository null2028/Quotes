import { z } from 'zod';
import {
  PAPER_INK_VALUES,
  QUOTE_FONT_VALUES,
  QUOTE_SIZE_MODE_VALUES,
  PaperTextureValue,
  isDeprecatedTsPaperTexture,
  isValidPaperTextureValue,
  normalizePaperTexture,
} from '../theme/paperLibrary';
import { StageScriptSchema } from '../stage/stageScriptSchema';
import { QUOTE_BLOCK_ALIGN_VALUES } from '../theme/palettes';

export const ArchetypeEnum = z.enum([
  'TENSION_RELEASE',
  'ORBIT_DISTANCE',
  'CHAOS_TO_ORDER',
  'LINE_RUPTURE_HEAL',
  'BALANCE_SCALE',
  'GAUGE_TRANSITION',
]);

export const StageMotifEnum = z.enum([
  'STEINBERG_OBJECT_SPOTLIGHT',
  'YES_BUT_DIPTYCH',
  'MISDIRECTION_PULLBACK',
  'FORCEVILLE_METAMORPHOSIS',
  'MCCLOUD_STILL_VIGNETTE',
  'DE_WIT_HORIZON_PARABLE',
]);

export const PacingModeEnum = z.enum(['CONTEMPLATIVE', 'WRY_BATHOS']);

export const ThemeIdEnum = z.enum([
  'MINIMAL_LIGHT',
  'MINIMAL_DARK',
  'WARM_NOIR',
]);

export const AudioModeEnum = z.enum([
  'TIKTOK_SILENT',
  'PIVOT_ACCENT',
  'FOLEY_MASTER',
]);

export const MusicTrackModeEnum = z.enum(['MIX', 'ONLY']);

export type MusicTrackMode = z.infer<typeof MusicTrackModeEnum>;

export const DurationModeEnum = z.enum(['FIXED', 'AUTO_SEED']);

export const FoleyPivotStyleEnum = z.enum([
  'AUTO',
  'TEA_CUP',
  'WIND_CHIME',
  'WOOD_SEAL',
]);

export const LayoutVariantEnum = z.enum([
  'CLASSIC_TOP_STAGE',
  'SKY_QUOTE_BOTTOM_STAGE',
  'WINDOW_FRAME',
  'ASYMMETRIC_THIRD',
]);

export const LightingGoboEnum = z.enum([
  'NONE',
  'FOLIAGE_DAPPLE',
  'WINDOW_SLATS',
  'WARM_LANTERN',
  'PORCH_MIST',
]);

export const ShotModeEnum = z.enum([
  'SOLID_SCENE',
  'MACRO_PROP',
  'BRUSH_DRAW',
]);

export const PivotMechanicEnum = z.enum([
  'PARALLAX_DRIFT',
  'PULLBACK_REVEAL',
  'ACCENT_PUSH_IN',
  'SPOTLIGHT_DIM',
]);

export const VisualDNAModeEnum = z.enum(['AUTO', 'CUSTOM', 'LEGACY_LOCK']);

export const VisualDNASchema = z.object({
  mode: VisualDNAModeEnum.default('AUTO'),
  layout: LayoutVariantEnum.optional(),
  lightingGobo: LightingGoboEnum.optional(),
  shotMode: ShotModeEnum.optional(),
  pivotMechanic: PivotMechanicEnum.optional(),
  horizonOffsetPx: z.number().min(-48).max(48).optional(),
  forceSolidStyle: z.boolean().optional(),
});

export type AudioMode = z.infer<typeof AudioModeEnum>;
export type DurationMode = z.infer<typeof DurationModeEnum>;
export type FoleyPivotStyle = z.infer<typeof FoleyPivotStyleEnum>;
export type LayoutVariant = z.infer<typeof LayoutVariantEnum>;
export type LightingGobo = z.infer<typeof LightingGoboEnum>;
export type ShotMode = z.infer<typeof ShotModeEnum>;
export type PivotMechanic = z.infer<typeof PivotMechanicEnum>;
export type VisualDNAMode = z.infer<typeof VisualDNAModeEnum>;
export type VisualDNASpec = z.infer<typeof VisualDNASchema>;

export const StageTuningSchema = z.object({
  offsetX: z.number().min(-120).max(120).default(0),
  offsetY: z.number().min(-80).max(80).default(0),
  scale: z.number().min(0.65).max(1.5).default(1.0),
  strokeScale: z.number().min(0.7).max(1.4).default(1.0),
});

export type StageTuning = z.infer<typeof StageTuningSchema>;

export const MotionParamsSchema = z.object({
  sceneId: z.string().optional(),
  archetype: z.string().default('BOULDER_TO_BENCH'),
  stageMotif: StageMotifEnum.optional(),
  pacingMode: PacingModeEnum.default('CONTEMPLATIVE'),
  stageScript: StageScriptSchema.optional(),
  stateA: z
    .object({
      intensity: z.number().min(0).max(1).default(0.8),
      spread: z.number().min(0).max(1).default(0.2),
      tiltDeg: z.number().min(-45).max(45).default(-18),
    })
    .default({ intensity: 0.8, spread: 0.2, tiltDeg: -18 }),
  stateB: z
    .object({
      intensity: z.number().min(0).max(1).default(0.1),
      spread: z.number().min(0).max(1).default(0.75),
      tiltDeg: z.number().min(-45).max(45).default(0),
    })
    .default({ intensity: 0.1, spread: 0.75, tiltDeg: 0 }),
});

export const SkillKieuMoiEnum = z.enum([
  'chon_phe',
  'tag',
  'viet_tiep',
  'ke_mot_cau',
]);

export const SkillGioDangEnum = z.enum(['sang', 'trua', 'chieu', 'toi']);

export type SkillKieuMoi = z.infer<typeof SkillKieuMoiEnum>;
export type SkillGioDang = z.infer<typeof SkillGioDangEnum>;

export const VideoInputSchema = z.object({
  id: z.string().default('cup-01'),
  textFormat: z.enum(['PROSE', 'POEM']).default('POEM'),
  title: z.string().optional(),
  author: z.string().optional(),
  customCaption: z.string().optional(),
  seedComment: z.string().optional(),
  kieuMoi: SkillKieuMoiEnum.optional(),
  gioDang: SkillGioDangEnum.optional(),
  publishSlot: z.enum(['Morning', 'Anytime', 'Night']).optional(),
  publishMood: z.string().optional(),
  publishTopic: z.string().optional(),
  sourceRecordId: z.string().optional(),
  fontSizeScale: z.number().min(0.8).max(1.3).optional(),
  /** TQ2: Hệ số nhân tạm cho palette.grainOpacity (truyền từ TN_GRAIN_BOOST khi render thử, mặc định 1, không lưu vào tủ Chén) */
  grainBoost: z.number().min(0).max(5).optional(),
  /** TQ3: Công tắc tạm cho nền giấy tĩnh (truyền từ TN_NEN=giay / TN_NEN_STRENGTH / TN_NEN_TAM khi render, mặc định undefined = nền cũ) */
  paperMode: z.enum(['giay']).optional(),
  paperStrength: z.number().min(0).max(2).optional(),
  paperTexture: z.preprocess(
    (val) =>
      typeof val === 'string' && isDeprecatedTsPaperTexture(val)
        ? normalizePaperTexture(val)
        : val,
    z
      .string()
      .refine(
        (v): v is PaperTextureValue => isValidPaperTextureValue(v),
        'Giá trị paperTexture không hợp lệ'
      )
      .optional()
  ),
  /** TQ11: Đèn chéo tĩnh & tông màu nền giấy (mặc định undefined = 'off' / 'xam', không đổi hành vi cũ) */
  paperLight: z.enum(['off', 'n3', 'n5']).optional(),
  paperTone: z.enum(['xam', 'am', 'giua']).optional(),
  /** TQ16 + TQ17 + TQ18: Mực thấm / mép thớ giấy (`TN_MUC=off|nhe|vua|mep`, chỉ áp khi nền là `ts*`), thử kiểu chữ (`TN_CHU_FONT=cu|bvp|may|dan|sach|bao`) & giữ cỡ chữ (`TN_CHU_CO=co|giu`), mặc định tắt */
  paperInk: z.enum(PAPER_INK_VALUES).optional(),
  quoteFont: z.enum(QUOTE_FONT_VALUES).optional(),
  quoteSizeMode: z.enum(QUOTE_SIZE_MODE_VALUES).optional(),
  /** TQ30 + TQ32: Căn khối chữ theo bề rộng thực W & khe dọc dưới sân khấu (`TN_KHOI=ngang|cu|ngang+khe`), TQ32 chốt mặc định `ngang` (`cu` để quay lại bản cũ) */
  quoteBlockAlign: z.enum(QUOTE_BLOCK_ALIGN_VALUES).optional(),
  /** TQ7: Công tắc thử độ đậm chữ quote & sàn cỡ thơ (truyền từ TN_CHU=cu|500|500s40 khi render, mặc định undefined = 'cu') */
  quoteTextStyle: z.enum(['cu', '500', '500s40']).optional(),
  /** TX1/TX2: Ghi đè thời lượng hậu vị (giây). Không đặt = mặc định 2.5s; 'cu' = dùng tDwellSec theo hồ sơ nhịp cũ; số kẹp [1.5..5.0]. */
  dwellOverrideSec: z.union([z.number().min(1.5).max(5.0), z.literal('cu')]).optional(),
  segments: z.array(z.string()).min(1).max(12),
  pivotWord: z.string(),
  highlightStyle: z
    .enum(['ACCENT_COLOR', 'UNDERLINE_DOT', 'BOTH'])
    .default('BOTH'),
  durationMode: DurationModeEnum.optional(),
  targetDurationSeconds: z.number().min(8).max(30).default(15),
  typingSpeedMsPerChar: z.number().min(25).max(100).default(55),
  holdAfterFinishSeconds: z.number().min(1.5).max(8).default(5.5),
  themeId: ThemeIdEnum.default('MINIMAL_LIGHT'),
  stageTuning: StageTuningSchema.optional(),
  visualDNA: VisualDNASchema.optional(),
  motion: MotionParamsSchema,
  bgm: z
    .object({
      audioMode: AudioModeEnum.catch('PIVOT_ACCENT').default('PIVOT_ACCENT'),
      foleyPivotStyle: FoleyPivotStyleEnum.catch('AUTO').default('AUTO'),
      // TQ24: Nhạc nền tuỳ chọn (mặc định TẮT hoàn toàn khi bỏ trống trackFile)
      trackFile: z.string().min(1).optional(),
      trackStartSec: z.number().min(0).optional(),
      trackGainDb: z.number().min(-40).max(6).optional(),
      trackMode: MusicTrackModeEnum.optional(),
    })
    .default({
      audioMode: 'PIVOT_ACCENT',
      foleyPivotStyle: 'AUTO',
    }),
  brandText: z.string().default('TRÀ NGUỘI'),
  // TQ25 + TQ26 + TQ28 + TQ50: Chế độ xuất ảnh bìa thumbnail (mặc định TẮT, không ảnh hưởng render video)
  coverMode: z.boolean().optional(),
  coverFrame: z.number().min(0).optional(),
  coverStyle: z.enum(['nhan', 'lon', 'sach']).optional(),
  coverLabelWeight: z.union([z.literal(300), z.literal(400)]).optional(),
});

export type VideoInputProps = z.infer<typeof VideoInputSchema>;
