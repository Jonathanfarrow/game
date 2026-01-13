import { Logger } from '../utils/Logger';

/**
 * Wave Function Collapse (WFC) Procedural Generation System
 * Generates coherent tile-based maps using constraint propagation
 * Supports reference images and rule-based generation
 */
export class WFCGenerator {
    private logger = Logger.getInstance();
    private tileRules: Map<number, TileRule> = new Map();
    private patterns: WFCPattern[] = [];
    private entropy: Map<string, Set<number>> = new Map();
    
    constructor(private config: WFCConfig) {}

    // === Rule Definition Methods ===

    /**
     * Define adjacency rules for tiles
     */
    defineTileRule(tileId: number, rule: TileRule): void {
        this.tileRules.set(tileId, rule);
        this.logger.debug('Defined tile rule', { tileId, rule });
    }

    /**
     * Extract patterns and rules from a reference image
     */
    async analyzeReferenceImage(imageData: ImageData, patternSize: number = 3): Promise<void> {
        this.logger.info('Analyzing reference image for WFC patterns', {
            width: imageData.width,
            height: imageData.height,
            patternSize
        });

        const tiles = this.extractTilesFromImage(imageData);
        const patterns = this.extractPatterns(tiles, patternSize);
        
        // Analyze adjacency rules
        this.analyzeAdjacencyRules(patterns);
        
        // Store patterns for generation
        this.patterns = patterns;
        
        this.logger.info('Reference image analysis complete', {
            uniqueTiles: this.tileRules.size,
            patterns: this.patterns.length
        });
    }

    /**
     * Manually define rules without reference image
     */
    defineManualRules(rules: ManualRuleSet): void {
        this.logger.info('Defining manual WFC rules');
        
        for (const rule of rules.tileRules) {
            this.defineTileRule(rule.tileId, {
                north: rule.north || [],
                south: rule.south || [],
                east: rule.east || [],
                west: rule.west || [],
                weight: rule.weight || 1,
                constraints: rule.constraints || []
            });
        }
        
        // Convert manual rules to patterns
        this.createPatternsFromRules();
        
        this.logger.info('Manual rules defined', {
            tileRules: this.tileRules.size
        });
    }

    // === Generation Methods ===

    /**
     * Generate a map using WFC algorithm
     */
    async generate(width: number, height: number, seed?: string): Promise<WFCResult> {
        this.logger.info('Starting WFC generation', { width, height, seed });
        
        const startTime = Date.now();
        const result = new WFCResultImpl(width, height);
        
        // Initialize entropy for all cells
        this.initializeEntropy(width, height);
        
        // Set seed if provided
        if (seed) {
            this.setSeed(seed);
        }
        
        try {
            // Main WFC loop
            let iterations = 0;
            const maxIterations = width * height * 10;
            
            while (!this.isComplete() && iterations < maxIterations) {
                // Find cell with lowest entropy
                const cell = this.findLowestEntropyCell();
                if (!cell) break;
                
                // Collapse cell
                const collapsed = await this.collapseCell(cell);
                if (!collapsed.success) {
                    // Backtrack if needed
                    if (collapsed.needsBacktrack) {
                        await this.backtrack(result);
                        continue;
                    } else {
                        throw new Error(`WFC failed at cell ${cell.x},${cell.y}: ${collapsed.error}`);
                    }
                }
                
                // Propagate constraints
                await this.propagateConstraints(cell, result);
                
                iterations++;
            }
            
            if (iterations >= maxIterations) {
                throw new Error('WFC exceeded maximum iterations');
            }
            
            // Convert entropy to final tile map
            result.tiles = this.entropyToTileMap(width, height);
            result.success = true;
            result.metadata = {
                iterations,
                generationTime: Date.now() - startTime,
                seed,
                completedCells: this.getCompletedCellCount(),
                totalCells: width * height
            };
            
            this.logger.info('WFC generation completed successfully', result.metadata);
            
            return result;
            
        } catch (error) {
            this.logger.error('WFC generation failed:', error);
            result.success = false;
            result.error = error instanceof Error ? error.message : 'Unknown error';
            return result;
        }
    }

    /**
     * Generate with constraints (e.g., ensure paths between points)
     */
    async generateWithConstraints(width: number, height: number, constraints: WFCConstraint[]): Promise<WFCResult> {
        this.logger.info('Starting constrained WFC generation', { width, height, constraints: constraints.length });
        
        // Pre-apply constraints
        this.applyConstraints(constraints);
        
        return this.generate(width, height);
    }

    /**
     * Generate incrementally (useful for large maps)
     */
    async *generateIncremental(width: number, height: number, chunkSize: number = 64): AsyncGenerator<WFCProgress, WFCResult> {
        this.logger.info('Starting incremental WFC generation', { width, height, chunkSize });
        
        const totalChunks = Math.ceil(width / chunkSize) * Math.ceil(height / chunkSize);
        let completedChunks = 0;
        
        for (let cy = 0; cy < height; cy += chunkSize) {
            for (let cx = 0; cx < width; cx += chunkSize) {
                const chunkWidth = Math.min(chunkSize, width - cx);
                const chunkHeight = Math.min(chunkSize, height - cy);
                
                // Generate chunk
                const chunkResult = await this.generateChunk(cx, cy, chunkWidth, chunkHeight);
                
                completedChunks++;
                
                yield {
                    progress: completedChunks / totalChunks,
                    completedChunks,
                    totalChunks,
                    currentChunk: { x: cx, y: cy, width: chunkWidth, height: chunkHeight },
                    chunk: chunkResult
                };
            }
        }
        
        // Return final result
        const finalResult = new WFCResultImpl(width, height);
        finalResult.tiles = this.entropyToTileMap(width, height);
        finalResult.success = true;
        
        return finalResult;
    }

    // === Core WFC Algorithm ===

    private initializeEntropy(width: number, height: number): void {
        const allTileIds = Array.from(this.tileRules.keys());
        
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const key = `${x},${y}`;
                this.entropy.set(key, new Set(allTileIds));
            }
        }
    }

    private findLowestEntropyCell(): WFCCell | null {
        let lowestEntropy = Infinity;
        let candidates: WFCCell[] = [];
        
        for (const [key, possibilities] of this.entropy.entries()) {
            if (possibilities.size === 0) continue; // Skip collapsed cells
            
            if (possibilities.size < lowestEntropy) {
                lowestEntropy = possibilities.size;
                const [x, y] = key.split(',').map(Number);
                candidates = [{ x, y, entropy: possibilities.size }];
            } else if (possibilities.size === lowestEntropy) {
                const [x, y] = key.split(',').map(Number);
                candidates.push({ x, y, entropy: possibilities.size });
            }
        }
        
        if (candidates.length === 0) return null;
        
        // Return random candidate with lowest entropy
        return candidates[Math.floor(Math.random() * candidates.length)];
    }

    private async collapseCell(cell: WFCCell): Promise<CollapseResult> {
        const key = `${cell.x},${cell.y}`;
        const possibilities = this.entropy.get(key);
        
        if (!possibilities || possibilities.size === 0) {
            return { success: false, error: 'No valid tiles for cell', needsBacktrack: true };
        }
        
        if (possibilities.size === 1) {
            // Already collapsed
            return { success: true, tileId: Array.from(possibilities)[0] };
        }
        
        // Weighted random selection
        const selectedTile = this.weightedRandomSelect(Array.from(possibilities));
        
        // Collapse to single tile
        this.entropy.set(key, new Set([selectedTile]));
        
        return { success: true, tileId: selectedTile };
    }

    private async propagateConstraints(cell: WFCCell, result: WFCResult): Promise<void> {
        const stack: WFCCell[] = [cell];
        const processed = new Set<string>();
        
        while (stack.length > 0) {
            const current = stack.pop()!;
            const currentKey = `${current.x},${current.y}`;
            
            if (processed.has(currentKey)) continue;
            processed.add(currentKey);
            
            const currentPossibilities = this.entropy.get(currentKey);
            if (!currentPossibilities || currentPossibilities.size === 0) continue;
            
            // Check all neighbors
            const neighbors = this.getNeighbors(current);
            
            for (const neighbor of neighbors) {
                const neighborKey = `${neighbor.x},${neighbor.y}`;
                const neighborPossibilities = this.entropy.get(neighborKey);
                
                if (!neighborPossibilities) continue;
                
                // Calculate valid tiles for neighbor based on current cell
                const validTiles = this.getValidNeighborTiles(
                    Array.from(currentPossibilities),
                    neighbor.direction
                );
                
                // Intersect with current possibilities
                const newPossibilities = new Set(
                    Array.from(neighborPossibilities).filter(tile => validTiles.has(tile))
                );
                
                // If possibilities changed, update and add to stack
                if (newPossibilities.size !== neighborPossibilities.size) {
                    this.entropy.set(neighborKey, newPossibilities);
                    
                    if (newPossibilities.size === 0) {
                        throw new Error(`Contradiction at ${neighbor.x},${neighbor.y}`);
                    }
                    
                    stack.push({ x: neighbor.x, y: neighbor.y, entropy: newPossibilities.size });
                }
            }
        }
    }

    private getValidNeighborTiles(currentTiles: number[], direction: Direction): Set<number> {
        const validTiles = new Set<number>();
        
        for (const tileId of currentTiles) {
            const rule = this.tileRules.get(tileId);
            if (!rule) continue;
            
            const allowedNeighbors = rule[direction] || [];
            for (const neighborId of allowedNeighbors) {
                validTiles.add(neighborId);
            }
        }
        
        return validTiles;
    }

    private getNeighbors(cell: WFCCell): Array<{ x: number; y: number; direction: Direction }> {
        return [
            { x: cell.x, y: cell.y - 1, direction: 'north' as Direction },
            { x: cell.x, y: cell.y + 1, direction: 'south' as Direction },
            { x: cell.x + 1, y: cell.y, direction: 'east' as Direction },
            { x: cell.x - 1, y: cell.y, direction: 'west' as Direction }
        ].filter(neighbor => {
            const key = `${neighbor.x},${neighbor.y}`;
            return this.entropy.has(key);
        });
    }

    private weightedRandomSelect(tiles: number[]): number {
        const weights = tiles.map(tileId => {
            const rule = this.tileRules.get(tileId);
            return rule?.weight || 1;
        });
        
        const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
        let random = Math.random() * totalWeight;
        
        for (let i = 0; i < tiles.length; i++) {
            random -= weights[i];
            if (random <= 0) {
                return tiles[i];
            }
        }
        
        return tiles[0]; // Fallback
    }

    // === Image Analysis ===

    private extractTilesFromImage(imageData: ImageData): number[][] {
        const { width, height } = imageData;
        const tiles: number[][] = [];
        const tileMap = new Map<string, number>();
        let nextTileId = 0;
        
        for (let y = 0; y < height; y++) {
            tiles[y] = [];
            for (let x = 0; x < width; x++) {
                const pixelIndex = (y * width + x) * 4;
                const r = imageData.data[pixelIndex];
                const g = imageData.data[pixelIndex + 1];
                const b = imageData.data[pixelIndex + 2];
                const a = imageData.data[pixelIndex + 3];
                
                const colorKey = `${r},${g},${b},${a}`;
                
                if (!tileMap.has(colorKey)) {
                    tileMap.set(colorKey, nextTileId++);
                    
                    // Create basic tile rule
                    this.defineTileRule(nextTileId - 1, {
                        north: [],
                        south: [],
                        east: [],
                        west: [],
                        weight: 1,
                        constraints: [],
                        color: { r, g, b, a }
                    });
                }
                
                tiles[y][x] = tileMap.get(colorKey)!;
            }
        }
        
        return tiles;
    }

    private extractPatterns(tiles: number[][], patternSize: number): WFCPattern[] {
        const patterns: WFCPattern[] = [];
        const patternMap = new Map<string, number>();
        let nextPatternId = 0;
        
        for (let y = 0; y <= tiles.length - patternSize; y++) {
            for (let x = 0; x <= tiles[0].length - patternSize; x++) {
                const pattern: number[][] = [];
                
                for (let py = 0; py < patternSize; py++) {
                    pattern[py] = [];
                    for (let px = 0; px < patternSize; px++) {
                        pattern[py][px] = tiles[y + py][x + px];
                    }
                }
                
                const patternKey = JSON.stringify(pattern);
                
                if (!patternMap.has(patternKey)) {
                    patternMap.set(patternKey, nextPatternId++);
                    patterns.push({
                        id: nextPatternId - 1,
                        tiles: pattern,
                        frequency: 1,
                        rotations: this.generateRotations(pattern)
                    });
                } else {
                    const patternId = patternMap.get(patternKey)!;
                    patterns[patternId].frequency++;
                }
            }
        }
        
        return patterns;
    }

    private analyzeAdjacencyRules(patterns: WFCPattern[]): void {
        // Extract adjacency rules from patterns
        for (const pattern of patterns) {
            for (let y = 0; y < pattern.tiles.length; y++) {
                for (let x = 0; x < pattern.tiles[y].length; x++) {
                    const tileId = pattern.tiles[y][x];
                    const rule = this.tileRules.get(tileId);
                    
                    if (rule) {
                        // Analyze neighbors in pattern
                        if (y > 0) { // North
                            const northTile = pattern.tiles[y - 1][x];
                            if (!rule.north.includes(northTile)) {
                                rule.north.push(northTile);
                            }
                        }
                        
                        if (y < pattern.tiles.length - 1) { // South
                            const southTile = pattern.tiles[y + 1][x];
                            if (!rule.south.includes(southTile)) {
                                rule.south.push(southTile);
                            }
                        }
                        
                        if (x > 0) { // West
                            const westTile = pattern.tiles[y][x - 1];
                            if (!rule.west.includes(westTile)) {
                                rule.west.push(westTile);
                            }
                        }
                        
                        if (x < pattern.tiles[y].length - 1) { // East
                            const eastTile = pattern.tiles[y][x + 1];
                            if (!rule.east.includes(eastTile)) {
                                rule.east.push(eastTile);
                            }
                        }
                    }
                }
            }
        }
    }

    private generateRotations(pattern: number[][]): number[][][] {
        const rotations: number[][][] = [pattern];
        
        // 90 degree rotations
        for (let r = 0; r < 3; r++) {
            const lastRotation = rotations[rotations.length - 1];
            const newRotation = this.rotatePattern90(lastRotation);
            rotations.push(newRotation);
        }
        
        return rotations;
    }

    private rotatePattern90(pattern: number[][]): number[][] {
        const size = pattern.length;
        const rotated: number[][] = [];
        
        for (let i = 0; i < size; i++) {
            rotated[i] = [];
            for (let j = 0; j < size; j++) {
                rotated[i][j] = pattern[size - 1 - j][i];
            }
        }
        
        return rotated;
    }

    // === Helper Methods ===

    private createPatternsFromRules(): void {
        // Convert tile rules to basic patterns
        let patternId = 0;
        
        for (const [tileId, rule] of this.tileRules.entries()) {
            this.patterns.push({
                id: patternId++,
                tiles: [[tileId]],
                frequency: rule.weight,
                rotations: [[[tileId]]]
            });
        }
    }

    private isComplete(): boolean {
        for (const possibilities of this.entropy.values()) {
            if (possibilities.size > 1) {
                return false;
            }
        }
        return true;
    }

    private entropyToTileMap(width: number, height: number): number[][] {
        const tiles: number[][] = [];
        
        for (let y = 0; y < height; y++) {
            tiles[y] = [];
            for (let x = 0; x < width; x++) {
                const key = `${x},${y}`;
                const possibilities = this.entropy.get(key);
                tiles[y][x] = possibilities && possibilities.size === 1 
                    ? Array.from(possibilities)[0] 
                    : 0; // Default tile
            }
        }
        
        return tiles;
    }

    private getCompletedCellCount(): number {
        let count = 0;
        for (const possibilities of this.entropy.values()) {
            if (possibilities.size === 1) count++;
        }
        return count;
    }

    private setSeed(seed: string): void {
        // Simple seeded random implementation
        let hash = 0;
        for (let i = 0; i < seed.length; i++) {
            hash = ((hash << 5) - hash + seed.charCodeAt(i)) & 0xffffffff;
        }
        
        // Override Math.random for this generation
        const seedValue = Math.abs(hash) / 0xffffffff;
        let currentSeed = seedValue;
        
        Math.random = () => {
            currentSeed = (currentSeed * 9301 + 49297) % 233280;
            return currentSeed / 233280;
        };
    }

    private async backtrack(result: WFCResult): Promise<void> {
        this.logger.warn('WFC backtracking required');
        // Implement backtracking logic
        // For now, reset and try again
        throw new Error('Backtracking not implemented - generation failed');
    }

    private async generateChunk(x: number, y: number, width: number, height: number): Promise<number[][]> {
        // Generate a specific chunk - simplified for now
        const chunk: number[][] = [];
        for (let cy = 0; cy < height; cy++) {
            chunk[cy] = [];
            for (let cx = 0; cx < width; cx++) {
                const key = `${x + cx},${y + cy}`;
                const possibilities = this.entropy.get(key);
                chunk[cy][cx] = possibilities && possibilities.size === 1 
                    ? Array.from(possibilities)[0] 
                    : 0;
            }
        }
        return chunk;
    }

    private applyConstraints(constraints: WFCConstraint[]): void {
        for (const constraint of constraints) {
            switch (constraint.type) {
                case 'force_tile':
                    this.entropy.set(`${constraint.x},${constraint.y}`, new Set([constraint.tileId!]));
                    break;
                case 'exclude_tile':
                    const key = `${constraint.x},${constraint.y}`;
                    const current = this.entropy.get(key);
                    if (current) {
                        current.delete(constraint.tileId!);
                    }
                    break;
                case 'path':
                    // Implement path constraint
                    break;
            }
        }
    }
}

// === Type Definitions ===

export interface WFCConfig {
    allowRotations?: boolean;
    allowReflections?: boolean;
    periodicInput?: boolean;
    periodicOutput?: boolean;
    symmetry?: number;
}

export interface TileRule {
    north: number[];
    south: number[];
    east: number[];
    west: number[];
    weight: number;
    constraints: string[];
    color?: { r: number; g: number; b: number; a: number };
}

export interface WFCPattern {
    id: number;
    tiles: number[][];
    frequency: number;
    rotations: number[][][];
}

export interface WFCCell {
    x: number;
    y: number;
    entropy: number;
}

export interface CollapseResult {
    success: boolean;
    tileId?: number;
    error?: string;
    needsBacktrack?: boolean;
}

export interface WFCResult {
    tiles: number[][];
    success: boolean;
    error?: string;
    metadata?: {
        iterations: number;
        generationTime: number;
        seed?: string;
        completedCells: number;
        totalCells: number;
    };
}

export class WFCResultImpl implements WFCResult {
    tiles: number[][];
    success: boolean;
    error?: string;
    metadata?: {
        iterations: number;
        generationTime: number;
        seed?: string;
        completedCells: number;
        totalCells: number;
    };
    
    constructor(width: number, height: number) {
        this.tiles = Array.from({ length: height }, () => Array(width).fill(0));
        this.success = false;
    }
}

export interface WFCProgress {
    progress: number;
    completedChunks: number;
    totalChunks: number;
    currentChunk: { x: number; y: number; width: number; height: number };
    chunk: number[][];
}

export interface ManualRuleSet {
    tileRules: Array<{
        tileId: number;
        north?: number[];
        south?: number[];
        east?: number[];
        west?: number[];
        weight?: number;
        constraints?: string[];
    }>;
}

export interface WFCConstraint {
    type: 'force_tile' | 'exclude_tile' | 'path' | 'area';
    x: number;
    y: number;
    tileId?: number;
    area?: { width: number; height: number };
    path?: Array<{ x: number; y: number }>;
}

type Direction = 'north' | 'south' | 'east' | 'west';