import { Enemy, type EnemyType } from "./Enemy";
import { Collision } from "./Collision";
import { Boss } from "./Boss";

/** Normal spawns slow down by this factor while a boss is alive. */
const BOSS_SPAWN_SLOWDOWN = 2.2;

export class Spawner {
    private enemies: Enemy[] = [];
    private spawnTimer: number = 0;

    public update(
        deltaTime: number,
        width: number,
        height: number,
        playerX: number,
        playerY: number,
        survivalTime: number
    ): void {
        this.spawnTimer += deltaTime;

        const currentSpawnInterval =
            this.getSpawnInterval(survivalTime) * (this.getBoss() ? BOSS_SPAWN_SLOWDOWN : 1);

        if (this.spawnTimer >= currentSpawnInterval) {
            this.spawnTimer -= currentSpawnInterval;
            this.spawnEnemy(width, height, survivalTime);
        }

        for (const enemy of this.enemies) {
            enemy.update(deltaTime, playerX, playerY, this.enemies);
        }
    }

    private pickType(survivalTime: number): EnemyType {
        const roll = Math.random();

        if (survivalTime >= 90 && roll < 0.15) return "brute";
        if (survivalTime >= 45 && roll < 0.4) return "runner";
        return "chaser";
    }

    private spawnEnemy(width: number, height: number, survivalTime: number): void {
        const { x, y } = this.edgePoint(width, height, 25);
        this.enemies.push(new Enemy(x, y, this.pickType(survivalTime)));
    }

    public spawnBoss(width: number, height: number, bossNumber: number): Boss {
        const { x, y } = this.edgePoint(width, height, 60);
        const boss = new Boss(x, y, bossNumber);
        this.enemies.push(boss);
        return boss;
    }

    public getBoss(): Boss | null {
        for (const enemy of this.enemies) {
            if (enemy instanceof Boss) return enemy;
        }
        return null;
    }

    /** A random point just outside one of the four screen edges. */
    private edgePoint(width: number, height: number, margin: number): { x: number; y: number } {
        const side = Math.floor(Math.random() * 4);

        let x = 0;
        let y = 0;

        switch (side) {
            case 0: // Top
                x = Math.random() * width;
                y = -margin;
                break;
            case 1: // Bottom
                x = Math.random() * width;
                y = height + margin;
                break;
            case 2: // Left
                x = -margin;
                y = Math.random() * height;
                break;
            case 3: // Right
                x = width + margin;
                y = Math.random() * height;
                break;
        }

        return { x, y };
    }

    private getSpawnInterval(survivalTime: number): number {
        const difficultyLevel = Math.floor(survivalTime / 30);
        return Math.max(0.4, 1.6 - difficultyLevel * 0.2);
    }

    public render(ctx: CanvasRenderingContext2D): void {
        for (const enemy of this.enemies) {
            enemy.render(ctx);
        }
    }

    /** Returns enemies touching the player. Regular enemies are removed; bosses stay. */
    public takeCollidingEnemies(
        playerX: number,
        playerY: number,
        playerRadius: number
    ): Enemy[] {
        const hits: Enemy[] = [];

        this.enemies = this.enemies.filter((enemy) => {
            const touching = Collision.circlesOverlap(
                playerX, playerY, playerRadius,
                enemy.x, enemy.y, enemy.getRadius()
            );

            if (touching) hits.push(enemy);
            return !touching || enemy.isBoss();
        });

        return hits;
    }

    public findNearest(x: number, y: number, maxRange: number): Enemy | null {
        let nearest: Enemy | null = null;
        let bestDistance = maxRange;

        for (const enemy of this.enemies) {
            const distance = Math.hypot(enemy.x - x, enemy.y - y);

            if (distance < bestDistance) {
                bestDistance = distance;
                nearest = enemy;
            }
        }

        return nearest;
    }

    public getEnemies(): readonly Enemy[] {
        return this.enemies;
    }

    public remove(enemy: Enemy): void {
        const index = this.enemies.indexOf(enemy);
        if (index !== -1) this.enemies.splice(index, 1);
    }

    public getEnemyCount(): number {
        return this.enemies.length;
    }

    public reset(): void {
        this.enemies = [];
        this.spawnTimer = 0;
    }
}
