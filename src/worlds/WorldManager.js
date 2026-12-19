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
