/**
 * Client-side Wave Function Collapse Generator
 * Lightweight implementation for procedural generation in the editor
 */

export interface WFCOptions {
    allowRotations?: boolean;
    allowReflections?: boolean;
    periodicInput?: boolean;
    periodicOutput?: boolean;
}

export interface TileRule {
    id: number;
    weight: number;
    north: number[];
    south: number[];
    east: number[];
    west: number[];
}

export interface WFCPattern {
    id: number;
    tiles: number[][];
    weight: number;
    rotations?: WFCPattern[];
}

export interface WFCResult {
    success: boolean;
    tiles: number[][];
    error?: string;
    metadata?: {
        iterations: number;
        backtrackCount: number;
        duration: number;
    };
}

export class WFCGenerator {
    private options: WFCOptions;
    private tileRules: Map<number, TileRule> = new Map();
    private patterns: WFCPattern[] = [];
    private entropy: Map<string, Set<number>> = new Map();
    private grid: (number | null)[][] = [];
    private width: number = 0;
    private height: number = 0;

    constructor(options: WFCOptions = {}) {
        this.options = {
            allowRotations: false,
            allowReflections: false,
            periodicInput: false,
            periodicOutput: false,
            ...options
        };
    }

    async analyzeReferenceImage(imageData: ImageData, patternSize: number = 3): Promise<void> {
        this.patterns = [];
        this.tileRules.clear();
        
        const patterns = this.extractPatterns(imageData, patternSize);
        const uniquePatterns = this.deduplicatePatterns(patterns);
        
        this.patterns = uniquePatterns;
        this.generateRulesFromPatterns();
    }

    private extractPatterns(imageData: ImageData, size: number): WFCPattern[] {
        const patterns: WFCPattern[] = [];
        const { width, height, data } = imageData;
        
        // Convert RGBA to simple tile IDs based on color
        const tileGrid: number[][] = [];
        for (let y = 0; y < height; y++) {
            tileGrid[y] = [];
            for (let x = 0; x < width; x++) {
                const idx = (y * width + x) * 4;
                const r = data[idx];
                const g = data[idx + 1];
                const b = data[idx + 2];
                
                // Simple color to tile ID conversion
                tileGrid[y][x] = this.colorToTileId(r, g, b);
            }
        }
        
        // Extract patterns
        for (let y = 0; y <= height - size; y++) {
            for (let x = 0; x <= width - size; x++) {
                const pattern: number[][] = [];
                for (let py = 0; py < size; py++) {
                    pattern[py] = [];
                    for (let px = 0; px < size; px++) {
                        pattern[py][px] = tileGrid[y + py][x + px];
                    }
                }
                
                patterns.push({
                    id: patterns.length,
                    tiles: pattern,
                    weight: 1
                });
            }
        }
        
        return patterns;
    }

    private colorToTileId(r: number, g: number, b: number): number {
        // Simple hash function to convert RGB to tile ID
        return ((r << 16) | (g << 8) | b) % 16;
    }

    private deduplicatePatterns(patterns: WFCPattern[]): WFCPattern[] {
        const unique: WFCPattern[] = [];
        const seen = new Set<string>();
        
        for (const pattern of patterns) {
            const key = this.patternToString(pattern.tiles);
            if (!seen.has(key)) {
                seen.add(key);
                pattern.id = unique.length;
                unique.push(pattern);
            } else {
                // Increase weight of existing pattern
                const existing = unique.find(p => this.patternToString(p.tiles) === key);
                if (existing) existing.weight++;
            }
        }
        
        return unique;
    }

    private patternToString(tiles: number[][]): string {
        return tiles.map(row => row.join(',')).join(';');
    }

    private generateRulesFromPatterns(): void {
        this.tileRules.clear();
        
        // Extract adjacency rules from patterns
        for (const pattern of this.patterns) {
            const centerTile = pattern.tiles[Math.floor(pattern.tiles.length / 2)][Math.floor(pattern.tiles[0].length / 2)];
            
            if (!this.tileRules.has(centerTile)) {
                this.tileRules.set(centerTile, {
                    id: centerTile,
                    weight: 0,
                    north: [],
                    south: [],
                    east: [],
                    west: []
                });
            }
            
            const rule = this.tileRules.get(centerTile)!;
            rule.weight += pattern.weight;
            
            // Add adjacent tiles to rules
            const centerY = Math.floor(pattern.tiles.length / 2);
            const centerX = Math.floor(pattern.tiles[0].length / 2);
            
            if (centerY > 0) {
                const northTile = pattern.tiles[centerY - 1][centerX];
                if (!rule.north.includes(northTile)) rule.north.push(northTile);
            }
            
            if (centerY < pattern.tiles.length - 1) {
                const southTile = pattern.tiles[centerY + 1][centerX];
                if (!rule.south.includes(southTile)) rule.south.push(southTile);
            }
            
            if (centerX > 0) {
                const westTile = pattern.tiles[centerY][centerX - 1];
                if (!rule.west.includes(westTile)) rule.west.push(westTile);
            }
            
            if (centerX < pattern.tiles[0].length - 1) {
                const eastTile = pattern.tiles[centerY][centerX + 1];
                if (!rule.east.includes(eastTile)) rule.east.push(eastTile);
            }
        }
    }

    defineManualRules(rulesData: { tileRules: any[] }): void {
        this.tileRules.clear();
        
        for (const ruleData of rulesData.tileRules) {
            this.tileRules.set(ruleData.tileId, {
                id: ruleData.tileId,
                weight: ruleData.weight || 1,
                north: ruleData.north || [],
                south: ruleData.south || [],
                east: ruleData.east || [],
                west: ruleData.west || []
            });
        }
    }

    async generate(width: number, height: number, seed?: string): Promise<WFCResult> {
        const startTime = performance.now();
        let iterations = 0;
        let backtrackCount = 0;
        
        try {
            this.initializeGrid(width, height);
            
            if (seed) {
                this.setSeed(seed);
            }
            
            while (!this.isComplete()) {
                iterations++;
                
                if (iterations > width * height * 100) {
                    return {
                        success: false,
                        tiles: [],
                        error: 'Generation timeout - too many iterations'
                    };
                }
                
                const cell = this.findLowestEntropyCell();
                if (!cell) {
                    return {
                        success: false,
                        tiles: [],
                        error: 'No valid cell found'
                    };
                }
                
                const possibleTiles = this.getPossibleTiles(cell.x, cell.y);
                if (possibleTiles.length === 0) {
                    // Backtrack
                    backtrackCount++;
                    if (backtrackCount > 100) {
                        return {
                            success: false,
                            tiles: [],
                            error: 'Too many backtracks'
                        };
                    }
                    this.backtrack();
                    continue;
                }
                
                const selectedTile = this.selectWeightedRandom(possibleTiles);
                this.placeTile(cell.x, cell.y, selectedTile);
                this.propagateConstraints(cell.x, cell.y);
            }
            
            const endTime = performance.now();
            
            return {
                success: true,
                tiles: this.grid as number[][],
                metadata: {
                    iterations,
                    backtrackCount,
                    duration: endTime - startTime
                }
            };
            
        } catch (error) {
            return {
                success: false,
                tiles: [],
                error: error instanceof Error ? error.message : 'Unknown error'
            };
        }
    }

    private initializeGrid(width: number, height: number): void {
        this.width = width;
        this.height = height;
        this.grid = Array(height).fill(null).map(() => Array(width).fill(null));
        this.entropy.clear();
        
        // Initialize entropy for all cells
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const key = `${x},${y}`;
                this.entropy.set(key, new Set(Array.from(this.tileRules.keys())));
            }
        }
    }

    private setSeed(seed: string): void {
        // Simple deterministic random based on seed
        let hash = 0;
        for (let i = 0; i < seed.length; i++) {
            const char = seed.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        Math.random = () => {
            hash = Math.sin(hash) * 10000;
            return hash - Math.floor(hash);
        };
    }

    private isComplete(): boolean {
        for (let y = 0; y < this.height; y++) {
            for (let x = 0; x < this.width; x++) {
                if (this.grid[y][x] === null) return false;
            }
        }
        return true;
    }

    private findLowestEntropyCell(): { x: number; y: number } | null {
        let minEntropy = Infinity;
        const candidates: { x: number; y: number }[] = [];
        
        for (let y = 0; y < this.height; y++) {
            for (let x = 0; x < this.width; x++) {
                if (this.grid[y][x] === null) {
                    const entropy = this.entropy.get(`${x},${y}`)?.size || 0;
                    if (entropy < minEntropy) {
                        minEntropy = entropy;
                        candidates.length = 0;
                        candidates.push({ x, y });
                    } else if (entropy === minEntropy) {
                        candidates.push({ x, y });
                    }
                }
            }
        }
        
        return candidates.length > 0 ? candidates[Math.floor(Math.random() * candidates.length)] : null;
    }

    private getPossibleTiles(x: number, y: number): number[] {
        const entropySet = this.entropy.get(`${x},${y}`);
        return entropySet ? Array.from(entropySet) : [];
    }

    private selectWeightedRandom(tiles: number[]): number {
        const weights = tiles.map(t => this.tileRules.get(t)?.weight || 1);
        const totalWeight = weights.reduce((sum, w) => sum + w, 0);
        
        let random = Math.random() * totalWeight;
        for (let i = 0; i < tiles.length; i++) {
            random -= weights[i];
            if (random <= 0) return tiles[i];
        }
        
        return tiles[tiles.length - 1];
    }

    private placeTile(x: number, y: number, tileId: number): void {
        this.grid[y][x] = tileId;
        this.entropy.set(`${x},${y}`, new Set([tileId]));
    }

    private propagateConstraints(x: number, y: number): void {
        const queue = [{ x, y }];
        const processed = new Set<string>();
        
        while (queue.length > 0) {
            const cell = queue.shift()!;
            const key = `${cell.x},${cell.y}`;
            
            if (processed.has(key)) continue;
            processed.add(key);
            
            const neighbors = [
                { x: cell.x, y: cell.y - 1, dir: 'north' },
                { x: cell.x, y: cell.y + 1, dir: 'south' },
                { x: cell.x + 1, y: cell.y, dir: 'east' },
                { x: cell.x - 1, y: cell.y, dir: 'west' }
            ];
            
            for (const neighbor of neighbors) {
                if (this.isInBounds(neighbor.x, neighbor.y)) {
                    const changed = this.constrainCell(neighbor.x, neighbor.y, cell.x, cell.y, neighbor.dir);
                    if (changed) {
                        queue.push({ x: neighbor.x, y: neighbor.y });
                    }
                }
            }
        }
    }

    private constrainCell(nx: number, ny: number, cx: number, cy: number, direction: string): boolean {
        if (this.grid[ny][nx] !== null) return false;
        
        const neighborEntropy = this.entropy.get(`${nx},${ny}`);
        if (!neighborEntropy) return false;
        
        const centerTile = this.grid[cy][cx];
        if (centerTile === null) return false;
        
        const centerRule = this.tileRules.get(centerTile);
        if (!centerRule) return false;
        
        const allowedTiles = new Set<number>();
        
        // Get allowed tiles based on direction
        let allowedFromCenter: number[] = [];
        switch (direction) {
            case 'north':
                allowedFromCenter = centerRule.north;
                break;
            case 'south':
                allowedFromCenter = centerRule.south;
                break;
            case 'east':
                allowedFromCenter = centerRule.east;
                break;
            case 'west':
                allowedFromCenter = centerRule.west;
                break;
        }
        
        for (const tileId of allowedFromCenter) {
            allowedTiles.add(tileId);
        }
        
        // Intersect with current possibilities
        const originalSize = neighborEntropy.size;
        const newEntropy = new Set<number>();
        for (const tile of neighborEntropy) {
            if (allowedTiles.has(tile)) {
                newEntropy.add(tile);
            }
        }
        
        this.entropy.set(`${nx},${ny}`, newEntropy);
        return newEntropy.size !== originalSize;
    }

    private isInBounds(x: number, y: number): boolean {
        return x >= 0 && x < this.width && y >= 0 && y < this.height;
    }

    private backtrack(): void {
        // Simple backtrack: reset a random placed cell
        const placedCells: { x: number; y: number }[] = [];
        for (let y = 0; y < this.height; y++) {
            for (let x = 0; x < this.width; x++) {
                if (this.grid[y][x] !== null) {
                    placedCells.push({ x, y });
                }
            }
        }
        
        if (placedCells.length > 0) {
            const randomCell = placedCells[Math.floor(Math.random() * placedCells.length)];
            this.grid[randomCell.y][randomCell.x] = null;
            this.entropy.set(`${randomCell.x},${randomCell.y}`, new Set(Array.from(this.tileRules.keys())));
        }
    }

    getTileCount(): number {
        return this.tileRules.size;
    }

    getPatternCount(): number {
        return this.patterns.length;
    }
}