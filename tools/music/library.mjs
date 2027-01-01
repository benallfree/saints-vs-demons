// The recordings the music uses, from VSCO 2: Community Edition by Versilian Studios (CC0).
// Each instrument lists [MIDI note, file, ...more takes of the same note]. `seconds` is how much of each recording to keep.
export const REPOSITORY = 'sgossner/VSCO-2-CE';
export const COMMIT = '6dd651d55dde97fd4028699be9d4481f26917891';

export const LIBRARY = {
  organ: {
    folder: 'Keys/Organ/Loud', seconds: 4.2,
    notes: [[45, 'Rode_Man3Open_10'], [51, 'Rode_Man3Open_16'], [57, 'Rode_Man3Open_22'], [63, 'Rode_Man3Open_28'], [69, 'Rode_Man3Open_34'], [75, 'Rode_Man3Open_40'], [81, 'Rode_Man3Open_46']],
  },
  pedal: { folder: 'Keys/Organ/Loud', seconds: 4.2, notes: [[36, 'Rode_Pedal_01'], [42, 'Rode_Pedal_07'], [48, 'Rode_Pedal_13']] },
  bassShort: {
    folder: 'Strings/Solo Contrabass/Spic', seconds: 0.7,
    notes: [[31, 'BKCtbss_Spic_G0_v3_rr1', 'BKCtbss_Spic_G0_v3_rr2'], [34, 'BKCtbss_Spic_A#0_v3_rr1', 'BKCtbss_Spic_A#0_v3_rr2'], [38, 'BKCtbss_Spic_D1_v3_rr1', 'BKCtbss_Spic_D1_v3_rr2']],
  },
  celloShort: {
    folder: 'Strings/Cello Section/spic', seconds: 0.7,
    notes: [[43, 'spic_G1_v2_RR1', 'spic_G1_v2_RR2'], [47, 'spic_B1_v2_RR1', 'spic_B1_v2_RR2'], [50, 'spic_D2_v2_RR1', 'spic_D2_v2_RR2'], [53, 'spic_F2_v2_RR1', 'spic_F2_v2_RR2'], [57, 'spic_A2_v2_RR1', 'spic_A2_v2_RR2']],
  },
  violaShort: {
    folder: 'Strings/Viola Section/spic', seconds: 0.6,
    notes: [[62, 'Violas_spic_D3_v2_rr1', 'Violas_spic_D3_v2_rr2'], [65, 'Violas_spic_F3_v2_rr1', 'Violas_spic_F3_v2_rr2'], [69, 'Violas_spic_A3_v2_rr1', 'Violas_spic_A3_v2_rr2']],
  },
  violinShort: {
    folder: 'Strings/Violin Section/Spic', seconds: 0.6,
    notes: [[72, 'VlnEns_Spic_C4_v2_rr1'], [76, 'VlnEns_Spic_E4_v2_rr1'], [79, 'VlnEns_Spic_G4_v2_rr1'], [83, 'VlnEns_Spic_B4_v2_rr1'], [86, 'VlnEns_Spic_D5_v2_rr1']],
  },
  cello: {
    folder: 'Strings/Cello Section/susvib', seconds: 4,
    notes: [[40, 'susvib_E1_v3_1'], [43, 'susvib_G1_v3_1'], [47, 'susvib_B1_v3_1'], [50, 'susvib_D2_v3_1'], [53, 'susvib_F2_v3_1'], [57, 'susvib_A2_v3_1']],
  },
  viola: {
    folder: 'Strings/Viola Section/susvib', seconds: 4,
    notes: [[55, 'ViolaEns_susvib_G2_v2_1'], [59, 'ViolaEns_susvib_B2_v2_1'], [62, 'ViolaEns_susvib_D3_v2_1'], [65, 'ViolaEns_susvib_F3_v2_1'], [69, 'ViolaEns_susvib_A3_v2_1']],
  },
  violin: {
    folder: 'Strings/Violin Section/susVib', seconds: 4,
    notes: [[69, 'VlnEns_susVib_A3_v2'], [72, 'VlnEns_susVib_C4_v2'], [76, 'VlnEns_susVib_E4_v2'], [79, 'VlnEns_susVib_G4_v2'], [83, 'VlnEns_susVib_B4_v2'], [86, 'VlnEns_susVib_D5_v2']],
  },
  horn: {
    folder: 'Brass/F Horn/sus', seconds: 4,
    notes: [[46, 'MOHorn_sus_A#1_v3_1'], [50, 'MOHorn_sus_D2_v4_1'], [53, 'MOHorn_sus_F2_v3_1'], [57, 'MOHorn_sus_A2_v3_1'], [60, 'MOHorn_sus_C3_v4_1']],
  },
  trumpet: {
    folder: 'Brass/Trumpet/sus', seconds: 3,
    notes: [[63, 'Sum_SHTrumpet_sus_D#3_v3_rr1'], [67, 'Sum_SHTrumpet_sus_G3_v3_rr1'], [70, 'Sum_SHTrumpet_sus_A#3_v3_rr1'], [74, 'Sum_SHTrumpet_sus_D4_v3_rr1'], [77, 'Sum_SHTrumpet_sus_F4_v3_rr1'], [81, 'Sum_SHTrumpet_sus_A4_v3_rr1']],
  },
  trombone: {
    folder: 'Brass/Tenor Trombone/sus', seconds: 3,
    notes: [[41, 'tenortbn_sus_F1_v3_1'], [46, 'tenortbn_sus_A#1_v3_1'], [50, 'tenortbn_sus_D2_v3_1'], [53, 'tenortbn_sus_F2_v3_1'], [60, 'tenortbn_sus_C3_v3_1'], [63, 'tenortbn_sus_D#3_v3_1']],
  },
  tromboneShort: {
    folder: 'Brass/Tenor Trombone/stac', seconds: 0.7,
    notes: [[41, 'tenortbn_stac_F1_v4_rr1'], [46, 'tenortbn_stac_A#1_v4_rr1'], [53, 'tenortbn_stac_F2_v4_rr1'], [58, 'tenortbn_stac_A#2_v4_rr1'], [62, 'tenortbn_stac_D3_v4_rr1']],
  },
  tuba: {
    folder: 'Brass/Tuba/sus', seconds: 2.5,
    notes: [[34, 'Tuba3_sus_A#0_v3_rr1_Mid'], [39, 'Tuba3_sus_D#1_v3_rr1_Mid'], [41, 'Tuba3_sus_F1_v3_rr1_Mid'], [46, 'Tuba3_sus_A#1_v3_rr1_Mid']],
  },
  bell: { folder: 'Percussion', seconds: 6, notes: [[60, 'TB_hit_C4_v4_rr1'], [67, 'TB_hit_G4_v4_rr1'], [72, 'TB_hit_C5_v4_rr1']] },
  timpani: {
    folder: 'Percussion/Timpani', seconds: 2.2,
    // Measured: the library names each drum after the nearest key, and the recordings are about half a semitone away.
    cents: { 42: -57, 46: 79, 49: 48 },
    notes: [[42, 'Timpani1_Hit_v3_rr1_Sum'], [46, 'Timpani2_Hit_v4_rr1_Sum', 'Timpani2_Hit_v4_rr2_Sum'], [49, 'Timpani3_Hit_v4_rr1_Sum', 'Timpani3_Hit_v4_rr2_Sum']],
  },
  timpaniRoll: { folder: 'Percussion/Timpani/Rolls', seconds: 4, cents: { 49: 48 }, notes: [[49, 'Timpani3_Roll_v5_rr1_Sum']] },
  // For the instruments below, the number only names the sound.
  drums: {
    folder: 'Percussion', seconds: 1.5,
    notes: [[36, 'BDrumNewhit_v7_rr1_Sum', 'BDrumNewhit_v7_rr2_Sum'], [38, 'Snare2-HitSN_v9_rr1_Sum', 'Snare2-HitSN_v9_rr2_Sum'], [54, 'Tamb1-Hit_v2_rr1_Sum', 'Tamb1-Hit_v2_rr2_Sum'], [67, 'Anvil_Hit1_v3_Sum']],
  },
  cymbals: {
    folder: 'Percussion', seconds: 4,
    notes: [[39, 'Snare2-rollSN_v5_rr1_Sum'], [46, 'gongHit_f'], [49, 'cymbal-crash1_ff_rr1']],
  },
  // A cymbal that gets louder up to a peak, which the music puts on the next downbeat.
  swell: { folder: 'Percussion', seconds: 5, notes: [[48, 'susCymb1-cresc-Median_v1']] },
};

export const files = Object.values(LIBRARY).flatMap(i => i.notes.flatMap(([, ...takes]) => takes.map(t => `${i.folder}/${t}.wav`)));
