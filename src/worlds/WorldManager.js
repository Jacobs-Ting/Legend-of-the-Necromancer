// 世界管理：依關卡資料建立對應場景。新章節只需註冊 builder。
import { buildGraveyard } from './Graveyard.js';
import { buildPlagueVillage } from './PlagueVillage.js';
import { buildCathedral } from './Cathedral.js';
import { buildAbyss } from './Abyss.js';
import { buildImperialCity } from './ImperialCity.js';
import { buildEndLands } from './EndLands.js';
import { buildUndeadBattlefield } from './UndeadBattlefield.js';
import { buildRuinedCity } from './RuinedCity.js';
import { buildBunker } from './Bunker.js';
import { buildDataCenter } from './DataCenter.js';
import { buildArkSurface } from './ArkSurface.js';
import { buildEternityTower } from './EternityTower.js';
import { buildCastleGates } from './CastleGates.js';
import { buildNuahShip } from './NuahShip.js';
import { buildNuahHull } from './NuahHull.js';
import { buildPreceptSanctum } from './PreceptSanctum.js';
import { buildSupremeRealm } from './SupremeRealm.js';
import { buildRiftCity } from './RiftCity.js';
import { buildMirrorCity } from './MirrorCity.js';
import { buildFrontFortress } from './FrontFortress.js';
import { buildChaosRim } from './ChaosRim.js';
import { buildEmperorFortress } from './EmperorFortress.js';
import { buildThroneHall } from './ThroneHall.js';

const builders = {
  graveyard: buildGraveyard,
  plagueVillage: buildPlagueVillage,
  cathedral: buildCathedral,
  abyss: buildAbyss,
  imperialCity: buildImperialCity,
  endLands: buildEndLands,
  undeadBattlefield: buildUndeadBattlefield,
  ruinedCity: buildRuinedCity,
  bunker: buildBunker,
  dataCenter: buildDataCenter,
  arkSurface: buildArkSurface,
  eternityTower: buildEternityTower,
  castleGates: buildCastleGates,
  nuahShip: buildNuahShip,
  nuahHull: buildNuahHull,
  preceptSanctum: buildPreceptSanctum,
  supremeRealm: buildSupremeRealm,
  riftCity: buildRiftCity,
  mirrorCity: buildMirrorCity,
  frontFortress: buildFrontFortress,
  chaosRim: buildChaosRim,
  emperorFortress: buildEmperorFortress,
  throneHall: buildThroneHall,
};

export const WorldManager = {
  has(id) { return !!builders[id]; },
  register(id, fn) { builders[id] = fn; },
  build(id, scene, collision, quality) {
    const fn = builders[id];
    if (!fn) throw new Error(`尚未實作的場景：${id}`);
    return fn(scene, collision, quality);
  },
};
