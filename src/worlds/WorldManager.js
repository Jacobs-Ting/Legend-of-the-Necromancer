// 世界管理：依關卡資料建立對應場景。新章節只需註冊 builder。
import { buildGraveyard } from './Graveyard.js';
import { buildPlagueVillage } from './PlagueVillage.js';
import { buildCathedral } from './Cathedral.js';

const builders = {
  graveyard: buildGraveyard,
  plagueVillage: buildPlagueVillage,
  cathedral: buildCathedral,
  // 擴充介面：abyss / imperialCity 將於後續版本實作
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
