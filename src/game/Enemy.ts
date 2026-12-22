export type EnemyType = "chaser" | "runner" | "brute" | "shooter" | "boss";

/** A bullet an enemy wants to fire this frame; the game turns it into a projectile. */
export interface EnemyShot {
    x: number;
    y: number;
    angle: number;
}

/** Multipliers applied to an enemy's base stats as the run goes on. */
export interface EnemyScaling {
    health: number;
    speed: number;
}

interface EnemyStats {
    xp: number;
    radius: number;
    speed: number;
    health: number;
    damage: number;
    points: number;
    color: string;
}

export const ENEMY_STATS: Record<EnemyType, EnemyStats> = {
    chaser: { xp: 1, radius: 12, speed: 90, health: 1, damage: 10, points: 25, color: "#ff2457" },
    runner: { xp: 2, radius: 9, speed: 160, health: 1, damage: 8, points: 40, color: "#ff9f1c" },
    brute: { xp: 5, radius: 20, speed: 55, health: 4, damage: 25, points: 100, color: "#b14cff" },
    shooter: { xp: 3, radius: 11, speed: 80, health: 2, damage: 10, points: 60, color: "#4d7cff" },
    boss: { xp: 30, radius: 42, speed: 60, health: 60, damage: 30, points: 1500, color: "#ff3df2" }
};

export class Enemy {
    public x: number;
    public y: number;
    public readonly type: EnemyType;

    protected radius: number;
    protected speed: number;
    protected health: number;
    protected maxHealth: number;
    protected hitFlashTimer: number = 0;

    /** Bullets fired this frame; drained by the game each update. */
    public pendingShots: EnemyShot[] = [];

    constructor(
        x: number,
        y: number,
        type: EnemyType = "chaser",
        scaling: EnemyScaling = { health: 1, speed: 1 }
    ) {
        this.x = x;
        this.y = y;
        this.type = type;

        const stats = ENEMY_STATS[type];
        this.radius = stats.radius;
        this.speed = stats.speed * scaling.speed;
        this.health = Math.max(1, Math.round(stats.health * scaling.health));
        this.maxHealth = this.health;
    }

    public update(
        deltaTime: number,
        targetX: number,
        targetY: number,
        nearbyEnemies: Enemy[]
    ): void {
        if (this.hitFlashTimer > 0) {
            this.hitFlashTimer -= deltaTime;
        }

        // Direction toward the player
        const chaseX = targetX - this.x;
        const chaseY = targetY - this.y;
        const chaseDistance = Math.hypot(chaseX, chaseY);

        let directionX = 0;
        let directionY = 0;

        if (chaseDistance > 0) {
            directionX = chaseX / chaseDistance;
            directionY = chaseY / chaseDistance;
        }

        // Separation: push away from nearby enemies
        let separationX = 0;
        let separationY = 0;

        for (const enemy of nearbyEnemies) {
            if (enemy === this) continue;

            const dx = this.x - enemy.x;
            const dy = this.y - enemy.y;
            const distance = Math.hypot(dx, dy);
            const separationDistance = this.radius + enemy.radius + 11;

            if (distance > 0 && distance < separationDistance) {
                separationX += dx / distance;
                separationY += dy / distance;
            }
        }

        directionX += separationX * 1.5;
        directionY += separationY * 1.5;

        const finalLength = Math.hypot(directionX, directionY);

        if (finalLength > 0) {
            directionX /= finalLength;
            directionY /= finalLength;
        }

        this.x += directionX * this.speed * deltaTime;
        this.y += directionY * this.speed * deltaTime;
    }

    public render(ctx: CanvasRenderingContext2D): void {
        const { color } = ENEMY_STATS[this.type];
        const flashing = this.hitFlashTimer > 0;

        ctx.save();

        ctx.shadowBlur = 18;
        ctx.shadowColor = color;
        ctx.fillStyle = flashing ? "#ffffff" : color;

        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();

        // Health ring for multi-hit enemies
        if (this.maxHealth > 1 && this.health < this.maxHealth) {
            ctx.shadowBlur = 0;
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(
                this.x,
                this.y,
                this.radius + 5,
                -Math.PI / 2,
                -Math.PI / 2 + (Math.PI * 2 * this.health) / this.maxHealth
            );
            ctx.stroke();
        }

        ctx.restore();
    }

    /** Applies damage and returns true if the enemy died. */
    public hit(amount: number = 1): boolean {
        this.health -= amount;
        this.hitFlashTimer = 0.08;
        return this.health <= 0;
    }

    public isBoss(): boolean {
        return false;
    }

    public getHealth(): number {
        return this.health;
    }

    public getMaxHealth(): number {
        return this.maxHealth;
    }

    public getRadius(): number {
        return this.radius;
    }

    public getDamage(): number {
        return ENEMY_STATS[this.type].damage;
    }

    public getPoints(): number {
        return ENEMY_STATS[this.type].points;
    }

    public getXP(): number {
        return ENEMY_STATS[this.type].xp;
    }

    public getColor(): string {
        return ENEMY_STATS[this.type].color;
    }
}
