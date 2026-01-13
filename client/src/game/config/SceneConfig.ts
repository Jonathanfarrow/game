export interface SceneConfig {
  id: string;
  name: string;
  mapPath: string;
  tilesetPath: string;
  tilesetName: string;
  groundLayerName: string;
  npcs: Array<{
    type: string;
    x: number;
    y: number;
    name?: string;
    behavior?: string;
    quest?: string;
  }>;
  music?: string;
}

export const defaultScene: SceneConfig = {
  id: 'start_area',
  name: 'Starting Village',
  mapPath: '/Tiny Swords (Free Pack)/Maps/test_square.json',
  tilesetPath: '/Tiny Swords (Free Pack)/Terrain/Tilemap_color1.png',
  tilesetName: 'tiles',
  groundLayerName: 'ground', // Will check both 'ground' and 'Tile Layer 1'
  npcs: [
    { type: 'oldman', x: 400, y: 300, name: 'Elder Wisdom', quest: 'kill_enemies_quest' },
    { type: 'swordman', x: 200, y: 200, name: 'Patrolling Swordsman', behavior: 'patrol' },
    { type: 'swordman', x: 600, y: 400, name: 'Crimson Warrior' },
    { type: 'spearman', x: 500, y: 150, name: 'Guard Captain' }
  ]
};



