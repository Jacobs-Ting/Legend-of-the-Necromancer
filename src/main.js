// 進入點：JSON 資料定義於建置時直接打包進程式，因此可用 file:// 雙擊 index.html 執行
import './style.css';
import { Game } from './core/Game.js';
import monsters from './data/monsters.json';
import skills from './data/skills.json';
import levels from './data/levels.json';
import stages from './data/stages.json';
import gems from './data/gems.json';
import story from './data/story.json';

function boot() {
  const loading = document.getElementById('loading');
  try {
    // 深拷貝，避免執行期修改到模組內的原始資料
    const data = JSON.parse(JSON.stringify({ monsters, skills, levels, stages, gems, story }));
    const game = new Game(data, document.getElementById('game'), document.getElementById('ui'));
    game.start();
    loading.classList.add('done');
    setTimeout(() => loading.remove(), 800);
  } catch (e) {
    console.error(e);
    loading.querySelector('.ld-t').textContent = '載入失敗：' + e.message;
  }
}
boot();
