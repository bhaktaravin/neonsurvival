import { Enemy, type EnemyScaling, type EnemyType } from "./Enemy";
import { Collision } from "./Collision";
import { Boss } from "./Boss";
import { Shooter } from "./Shooter";

// ---------- Difficulty curve (t = seconds survived) ----------
// Tuned with a headless bot simulation: a player who keeps moving should
// usually fall somewhere around the 5-7 minute mark; standing still is fatal
// within a minute or two.

/** Enemies spawned per second. Keeps rising for the whole run (no cap). */
export function spawnRate(t: number): number {
    return 0.6 + t / 50 + (t / 300) ** 2;
}

/** Stat multipliers so later enemies take more hits and move a bit faster. */
export function enemyScaling(t: number): EnemyScaling {
    return {
        // Linear early, accelerating later to keep up with player upgrades
        health: 1 + t / 150 + (t / 150) ** 2,
        speed: 1 + Math.min(0.45, t / 600)
    };
}

/** Normal spawns slow down by this factor while a boss is alive. */
const BOSS_SPAWN_SLOWDOWN = 2.2;

// Swarms: a ring of chasers that closes in on the player from every side
const FIRST_SWARM_TIME = 100;
const SWARM_INTERVAL = 55;
const SWARM_RADIUS = 420;

export class Spawner {
    private enemies: Enemy[] = [];
    /** Fractional enemies owed; whole ones are spawned each frame. */
    private spawnBudget: number = 0;
    private nextSwarmTime: number = FIRST_SWARM_TIME;

    /** Set on the frame a swarm spawns; the game reads and clears it (banner/sound). */
    public swarmStarted: boolean = false;

    public update(
        deltaTime: number,
        width: number,
        height: number,
        playerX: number,
        playerY: number,
        survivalTime: number
    ): void {
        const bossAlive = this.getBoss() !== null;
        const rate = spawnRate(survivalTime) / (bossAlive ? BOSS_SPAWN_SLOWDOWN : 1);

        this.spawnBudget += rate * deltaTime;
        while (this.spawnBudget >= 1) {
            this.spawnBudget -= 1;
            this.spawnEnemy(width, height, survivalTime);
        }

        // Swarms wait until any boss fight is over
        if (survivalTime >= this.nextSwarmTime && !bossAlive) {
            this.spawnSwarm(playerX, playerY, survivalTime);
            this.nextSwarmTime = survivalTime + SWARM_INTERVAL;
        }

        for (const enemy of this.enemies) {
            enemy.update(deltaTime, playerX, playerY, this.enemies);
        }
    }

    private pickType(survivalTime: number): EnemyType {
        const roll = Math.random();

        if (survivalTime >= 90 && roll < 0.12) return "brute";
        if (survivalTime >= 90 && roll < 0.27) return "shooter";
        if (survivalTime >= 45 && roll < 0.55) return "runner";
        return "chaser";
    }

    private createEnemy(x: number, y: number, type: EnemyType, survivalTime: number): Enemy {
        const scaling = enemyScaling(survivalTime);
        return type === "shooter"
            ? new Shooter(x, y, scaling)
            : new Enemy(x, y, type, scaling);
    }

    private spawnEnemy(width: number, height: number, survivalTime: number): void {
        const { x, y } = this.edgePoint(width, height, 25);
        this.enemies.push(this.createEnemy(x, y, this.pickType(survivalTime), survivalTime));
    }

    private spawnSwarm(playerX: number, playerY: number, survivalTime: number): void {
        const count = Math.min(48, 6 + Math.floor(survivalTime / 20));
        const offset = Math.random() * Math.PI * 2;

        for (let i = 0; i < count; i++) {
            const angle = offset + (i / count) * Math.PI * 2;
            this.enemies.push(
                this.createEnemy(
                    playerX + Math.cos(angle) * SWARM_RADIUS,
                    playerY + Math.sin(angle) * SWARM_RADIUS,
                    "chaser",
                    survivalTime
                )
            );
        }

        this.swarmStarted = true;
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
        this.spawnBudget = 0;
        this.nextSwarmTime = FIRST_SWARM_TIME;
        this.swarmStarted = false;
    }
}
