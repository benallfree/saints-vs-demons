// The recordings that the sound effects use. Credits and licenses are in assets/sfx/CREDITS.md.
const github = (repository, commit) => `https://raw.githubusercontent.com/${repository}/${commit}/`;
const OCULUS = github('facebookincubator/Meta-open-sound', 'a35af6ccc89efbb119778d41d12db03ecafb3889');
const FREE = github('Robj1925/free-sfx-library', '813cc8a0956de622a273504a2d173e1462894e3b'), PACKS = 'sounds/lavender-cc0-sounds/';
const VCSL = github('sgossner/VCSL', '7f9e4b50cf48d03092cbcb8091c77bc67cd81409'), STRUCK = 'Idiophones/Struck Idiophones/';
const PARKS = 'https://www.nps.gov/nps-audiovideo/legacy/mp3/';

/** Where each set of recordings comes from: the folder in build/sfx/, the address, the path in both, and the file type. */
export const SETS = {
  oculus: ['oculus', OCULUS, 'corpora/oculus-audio-pack/ogg/', 'ogg'],
  impact: ['free-sfx', FREE, `${PACKS}kenney_impactsounds/Audio/`, 'ogg'],
  rpg: ['free-sfx', FREE, `${PACKS}kenney_rpgaudio/Audio/`, 'ogg'],
  fantasy: ['free-sfx', FREE, `${PACKS}80-CC0-RPG-SFX/`, 'ogg'],
  creature: ['free-sfx', FREE, `${PACKS}80-CC0-creature-SFX/`, 'ogg'],
  creature2: ['free-sfx', FREE, `${PACKS}80-CC0-creature-sfx-2/`, 'ogg'],
  fall: ['free-sfx', FREE, `${PACKS}75-cc0-breaking-falling-hit-sfx/`, 'ogg'],
  whoosh: ['free-sfx', FREE, `${PACKS}Micro Pack - Organic Wooshes/`, 'wav'],
  knife: ['free-sfx', FREE, `${PACKS}Micro Pack - Kitchen Knives/`, 'wav'],
  beast: ['free-sfx', FREE, `${PACKS}beast_or_animal/`, 'wav'],
  anvil: ['vcsl', VCSL, `${STRUCK}Anvil/`, 'wav'],
  brake: ['vcsl', VCSL, `${STRUCK}Brake Drum/`, 'wav'],
  gong: ['vcsl', VCSL, `${STRUCK}Gong 1/`, 'wav'],
  handbell: ['vcsl', VCSL, `${STRUCK}Hand Bells, Nepalese/`, 'wav'],
  chime: ['vcsl', VCSL, `${STRUCK}Hand Chimes/`, 'wav'],
  tubular: ['vcsl', VCSL, `${STRUCK}Tubular Bells 1/`, 'wav'],
  drum: ['vcsl', VCSL, 'Membranophones/Struck Membranophones/Bass Drum 1/', 'wav'],
  // These two sites have one address for each recording, and build/sfx/ holds them without folders.
  parks: ['nps', PARKS, '', 'mp3'],
  commons: ['commons', 'https://commons.wikimedia.org/wiki/Special:FilePath/', '', 'ogg'],
};

const list = (set, name, numbers) => numbers.map(n => `${set}:${name}${n}`);

/**
 * Each sound lists its takes, as 'set:recording' or ['set:recording', options].
 *
 * seconds: the most to keep of each take.
 * options.from: where to begin in the recording, in seconds. Without it, the silence before the sound is cut.
 * options.filter: an ffmpeg audio filter to apply first.
 * options.reverse: play the kept part backwards.
 * loud: how loud the takes are made, in decibels. The mix is in src/sfx/choose.js.
 * sharp: cut a slow beginning, so that the sound is heard at the moment of contact.
 */
export const SOUNDS = {
  // Swings
  whooshLight: { seconds: 0.35, takes: ['whoosh:Swish 1', 'whoosh:Swish 2', 'whoosh:Swish 4', 'whoosh:Swish 6', 'whoosh:Classic Swish 1', 'whoosh:Classic Swish 3'] },
  whooshHeavy: { seconds: 0.4, takes: list('oculus', 'SWSH_Swoosh_OS_0', [1, 2, 3, 4, 5, 6]) },
  whooshSword: { seconds: 0.4, takes: ['whoosh:Slash', 'whoosh:Swish 3', 'whoosh:Classic Swish 2', 'whoosh:Swish 5'] },
  ring: { seconds: 0.45, takes: ['rpg:drawKnife1', 'rpg:drawKnife2', 'rpg:knifeSlice'] },
  cloth: { seconds: 0.5, takes: list('oculus', 'CLOTHMvmt_ClothingMovement_OS_0', [1, 2, 3, 4]) },
  gear: { seconds: 0.6, takes: [...list('oculus', 'CLOTHMvmt_MovementWithGear_OS_0', [1, 2, 3]), 'fantasy:chain_01', 'fantasy:chain_02'] },

  // Contact
  punch: { seconds: 0.3, sharp: true, takes: [...list('oculus', 'FGHTImpt_PunchRegular_OS_0', [1, 3, 4, 6]), ...list('impact', 'impactPunch_medium_00', [0, 2, 3])] },
  punchHeavy: { seconds: 0.4, sharp: true, takes: [...list('oculus', 'FGHTImpt_PunchHarder_OS_0', [1, 2, 4]), ...list('impact', 'impactPunch_heavy_00', [0, 1, 4])] },
  kick: { seconds: 0.35, sharp: true, takes: list('oculus', 'FGHTImpt_Kick_OS_0', [1, 2, 3, 4, 5]) },
  smack: { seconds: 0.2, sharp: true, takes: ['rpg:bookPlace1', 'rpg:bookPlace2', 'rpg:bookPlace3', 'fall:bfh1_hit_06', 'fall:bfh1_hit_08', 'rpg:chop'] },
  crack: { seconds: 0.3, sharp: true, takes: ['fall:bfh1_hit_01', 'fall:bfh1_hit_03', 'fall:bfh1_hit_12', ['oculus:GOREBone_SkullCracking_OS_02', { from: 0.03 }]] },
  slice: { seconds: 0.32, sharp: true, takes: [['rpg:knifeSlice2', { from: 0 }], 'creature:eat_02', 'creature:eat_04', 'fantasy:creature_slime_02'] },
  low: { seconds: 0.5, sharp: true, takes: ['drum:BDrumNew_hit_v7_rr1_Sum', 'drum:BDrumNew_hit_v7_rr2_Sum', 'drum:BDrumNew_hit_v5_rr1_Sum'] },
  plate: { seconds: 0.45, sharp: true, takes: [...list('impact', 'impactPlate_medium_00', [0, 1, 4]), ...list('impact', 'impactPlate_light_00', [1, 4])] },
  clank: { seconds: 0.5, sharp: true, takes: [...list('oculus', 'METLImpt_MetalHitSurface_OS_0', [1, 2, 5]), 'oculus:METLImpt_MetalObjDrop_OS_03', 'impact:impactMetal_heavy_003'] },
  clash: { seconds: 0.55, sharp: true, takes: ['knife:Big Knife - Tap 1', 'knife:Big Knife - Tap 2', 'knife:Big Knife - Tap 3', 'knife:Big Knife - Scrape 6'] },
  anvil: { seconds: 0.5, sharp: true, takes: ['anvil:Anvil_Hit2_v3_rr1_Mid', 'anvil:Anvil_Hit3_v3_rr1_Mid', 'brake:BrakeDrum1_Susp_v3_rr1_Mid', 'brake:BrakeDrum2_Hammer3_v3_rr1_Mid'] },
  dull: { seconds: 0.25, sharp: true, takes: [...list('impact', 'impactSoft_medium_00', [1, 3, 4]), 'rpg:dropLeather', 'oculus:OBJBag_CanvasCaseDrop_OS_01'] },
  horn: { seconds: 0.2, sharp: true, takes: [...list('impact', 'impactWood_medium_00', [0, 2, 4]), 'fall:bfh1_wood_hit_03'] },

  // Feet and falls
  stone: { seconds: 0.25, sharp: true, takes: ['oculus:FEETHmn_ShoeConcreteLand_OS_01', 'oculus:FEETHmn_ShoeConcreteLand_OS_02', 'rpg:footstep00', 'rpg:footstep05', 'rpg:footstep09'] },
  mud: { seconds: 0.4, sharp: true, takes: ['oculus:FEETHmn_ShoeDirtLand_OS_01', 'oculus:FEETHmn_ShoeDirtLand_OS_02', 'oculus:FEETHmn_ShoeSnowLand_OS_02'] },
  grass: { seconds: 0.4, sharp: true, takes: ['oculus:FEETHmn_ShoeGrassLand_OS_01', 'oculus:FEETHmn_ShoeGrassLand_OS_02', ...list('impact', 'footstep_grass_00', [1, 2])] },
  body: { seconds: 0.45, sharp: true, takes: [...list('impact', 'impactSoft_heavy_00', [0, 1, 2]), 'oculus:OBJBag_ToolBagDrop_OS_01'] },
  clatter: { seconds: 0.8, takes: ['oculus:METLImpt_MetalObjDrop_OS_04', 'oculus:METLImpt_BucketDrop_OS_01', 'fall:bfh1_metal_falling_02'] },

  // Voices. man1 and man2, woman1 and woman2 are four speakers.
  man1Effort: { seconds: 0.4, takes: ['oculus:VOXEfrt_Male01Effort_OS_01', 'oculus:VOXMale_Male01Hurt_OS_03'] },
  man1Pain: { seconds: 0.7, takes: list('oculus', 'VOXMale_Male01Hurt_OS_0', [1, 2, 3]) },
  man1Death: { seconds: 1.4, takes: list('oculus', 'VOXMale_Male01Death_OS_0', [1, 2, 3]) },
  man2Effort: { seconds: 0.4, takes: ['oculus:VOXEfrt_Male02Effort_OS_01', 'oculus:VOXMale_Male02Hurt_OS_02'] },
  man2Pain: { seconds: 0.7, takes: list('oculus', 'VOXMale_Male02Hurt_OS_0', [1, 2, 3]) },
  man2Death: { seconds: 1.3, takes: list('oculus', 'VOXMale_Male02Death_OS_0', [1, 2, 3]) },
  woman1Effort: { seconds: 0.7, takes: ['oculus:VOXEfrt_Female01Effort_OS_01', 'oculus:VOXFem_Female01Hurt_OS_03'] },
  woman1Pain: { seconds: 0.8, takes: list('oculus', 'VOXFem_Female01Hurt_OS_0', [1, 2, 3]) },
  woman1Death: { seconds: 1.1, takes: list('oculus', 'VOXFem_Female01Death_OS_0', [1, 2, 3]) },
  woman2Effort: { seconds: 0.7, takes: ['oculus:VOXEfrt_Female02Effort_OS_01', 'oculus:VOXFem_Female02Hurt_OS_02'] },
  woman2Pain: { seconds: 0.5, takes: list('oculus', 'VOXFem_Female02Hurt_OS_0', [1, 2, 3]) },
  woman2Death: { seconds: 1.2, takes: list('oculus', 'VOXFem_Female02Death_OS_0', [1, 2, 3]) },
  demonEffort: { seconds: 0.6, takes: ['oculus:CREAHmn_OgreEffort_OS_01', 'creature2:grunt_07', 'creature:troll_01', 'creature2:grunt_08'] },
  demonPain: { seconds: 0.7, takes: [...list('oculus', 'CREAHmn_OgreHurt_OS_0', [1, 2, 3]), 'creature2:misc_11'] },
  demonRoar: { seconds: 1, takes: ['creature2:roar_06', 'creature2:roar_05', 'creature2:monster_20'] },
  demonDeath: { seconds: 2, takes: ['oculus:CREAHmn_OgreDeathScream_OS_01', 'oculus:CREAHmn_OgreDeath_OS_01', 'oculus:CREAHmn_OgreDeath_OS_03'] },
  demonDeep: { seconds: 2, takes: ['oculus:CREAHmn_GiantDeath_OS_02', 'oculus:CREAHmn_GiantDeath_OS_03'] },
  demonLaugh: { seconds: 2.7, takes: ['oculus:CREAHmn_GiantLaugh_OS_02', 'oculus:CREAHmn_OgreLaugh_OS_02'] },

  // Special moves
  toll: { seconds: 3, takes: ['tubular:chimes_C3_f_rr1', 'tubular:chimes_D3_ff_rr1'] },
  clapper: { seconds: 1, takes: ['impact:impactBell_heavy_001', 'impact:impactBell_heavy_000'] },
  chimes: { seconds: 2.2, takes: ['chime:sus_A4_r01_main', 'chime:sus_C5_r01_main', 'chime:sus_E5_r01_main'] },
  shimmer: { seconds: 1.8, takes: ['oculus:UIMisc_BelltreeUp_OS_01'] },
  wings: { seconds: 0.45, takes: [2.85, 5.07, 7.32].map(from => ['oculus:CLOTHFlp_FlagFlapping_LOOP_01', { from: from - 0.1 }]) },
  vanish: { seconds: 0.5, takes: [['chime:sus_E5_r01_main', { reverse: true }], ['chime:sus_C5_r01_main', { reverse: true }]] },
  air: { seconds: 0.45, takes: [['whoosh:Gentle Swish', { reverse: true }], ['creature:breath', { reverse: true }]] },
  rattle: { seconds: 1.1, takes: [3, 7.5].map(from => ['commons:Rattlesnake', { from }]) },
  hiss: { seconds: 0.5, takes: ['creature2:attack_03', 'fantasy:creature_slime_04', 'creature2:bug_07'] },
  bark: { seconds: 0.35, takes: ['creature:barking_02', 'oculus:ANMLDog_DogBark_OS_01', 'oculus:ANMLDog_DogBark_OS_02'] },
  growl: { seconds: 0.9, takes: [['beast:Growl 1', { from: 1.3, filter: 'highpass=f=90' }], ['beast:Growl 2', { from: 0.25, filter: 'highpass=f=90' }]] },
  bite: { seconds: 0.25, sharp: true, takes: ['creature:eat_03', 'creature2:attack_01', 'fantasy:creature_misc_04'] },
  howl: { seconds: 2.6, takes: [['parks:nri/avElement/nri-WolfDENA', { from: 0.25, filter: 'highpass=f=250' }]] },
  flames: { seconds: 1.2, takes: ['fantasy:spell_fire_05', 'fantasy:spell_fire_04', 'fantasy:spell_fire_03'] },
  burst: { seconds: 0.7, takes: ['fantasy:spell_fire_06', 'fantasy:spell_fire_07'] },
  blaze: { seconds: 1.2, takes: [['parks:imr/avElement/yell-YELLMapleFire20160814T08ms', { from: 18.5, filter: 'highpass=f=110' }]] },

  // Announcements and menus
  gong: { seconds: 4, takes: ['gong:gong_f'] },
  gongSoft: { seconds: 2.5, takes: ['gong:gong_mf'] },
  thunder: { seconds: 3.5, takes: [['parks:nri/avElement/nri-Thunder', { from: 12.65 }]] },
  tick: { seconds: 0.12, sharp: true, takes: ['impact:impactWood_light_000', 'impact:impactWood_light_002', 'impact:impactWood_light_004'] },
  handbell: { seconds: 1, takes: ['handbell:HB_1'] },
};

/** A recording's path in build/sfx/ and its address. */
export function locate(id) {
  const [set, name] = id.split(/:(.*)/s), [folder, base, path, type] = SETS[set];
  const file = `${path}${name}.${type}`;
  return { file: `${folder}/${set === 'parks' ? `${name.split('/').pop()}.${type}` : file}`, url: base + file.split('/').map(encodeURIComponent).join('/') };
}
export const takes = sound => sound.takes.map(t => (Array.isArray(t) ? t : [t, {}]));
export const recordings = [...new Set(Object.values(SOUNDS).flatMap(s => takes(s).map(([id]) => id)))];
