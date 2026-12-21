import { Enemy } from "./Enemy";

type BossPhase = "chase" | "telegraph" | "dash" | "recover";

export interface BossShot {
    x: number;
    y: number;
    angle: number;
}

const ATTACK_INTERVAL = 3.6;
const ENRAGED_ATTACK_INTERVAL = 2.4;
const TELEGRAPH_TIME = 0.8;
const DASH_TIME = 0.55;
const DASH_SPEED = 620;
const RECOVER_TIME = 0.6;

/**
 * Boss enemy. Chases slowly, then alternates between a radial bullet ring
 * and a telegraphed dash. Below 50% health it becomes enraged: attacks come
 * faster and the bullet ring is denser.
 */
export class Boss extends Enemy {
    public readonly bossNumber: number;

    private phase: BossPhase = "chase";
    private phaseTimer: number = 0;
    private attackTimer: number = 2;
    private nextAttack: "ring" | "dash" = "ring";
    private dashX: number = 0;
    private dashY: number = 0;
    private rotation: number = 0;
    private ringOffset: number = 0;

    /** Set when a dash telegraph begins; the game reads and clears it (for sound). */
    public dashChargeStarted: boolean = false;

    /** Bullets fired this frame; drained by the game each update. */
    public pendingShots: BossShot[] = [];

    constructor(x: number, y: number, bossNumber: number) {
        super(x, y, "boss");
        this.bossNumber = bossNumber;

        // Each boss is tougher than the last
        this.maxHealth = 60 + (bossNumber - 1) * 45;
        this.health = this.maxHealth;
        this.speed = 60 + (bossNumber - 1) * 8;
    }

    public override isBoss(): boolean {
        return true;
    }

    public isEnraged(): boolean {
        return this.health <= this.maxHealth / 2;
    }

    public override update(
        deltaTime: number,
        targetX: number,
        targetY: number,
        _nearbyEnemies: Enemy[]
    ): void {
        // In "chase", super.update() ticks the hit flash timer itself
        if (this.phase !== "chase" && this.hitFlashTimer > 0) {
            this.hitFlashTimer -= deltaTime;
        }

        const enraged = this.isEnraged();
        this.rotation += deltaTime * (enraged ? 2.4 : 1.2);

        switch (this.phase) {
            case "chase": {
                // Normal movement, ignoring other enemies so mobs don't push the boss around
                super.update(deltaTime, targetX, targetY, []);

                this.attackTimer -= deltaTime;
                if (this.attackTimer <= 0) {
                    this.startAttack(targetX, targetY);
                }
                break;
            }

            case "telegraph": {
                this.phaseTimer -= deltaTime;
                if (this.phaseTimer <= 0) {
                    this.phase = "dash";
                    this.phaseTimer = DASH_TIME;
                }
                break;
            }

            case "dash": {
                this.x += this.dashX * DASH_SPEED * deltaTime;
                this.y += this.dashY * DASH_SPEED * deltaTime;
                this.phaseTimer -= deltaTime;

                if (this.phaseTimer <= 0) {
                    // Enraged bosses finish a dash with a bullet ring
                    if (enraged) this.fireRing(10);
                    this.phase = "recover";
                    this.phaseTimer = RECOVER_TIME;
                }
                break;
            }

            case "recover": {
                this.phaseTimer -= deltaTime;
                if (this.phaseTimer <= 0) this.phase = "chase";
                break;
            }
        }
    }

    private startAttack(targetX: number, targetY: number): void {
        const enraged = this.isEnraged();
        this.attackTimer = enraged ? ENRAGED_ATTACK_INTERVAL : ATTACK_INTERVAL;

        if (this.nextAttack === "ring") {
            this.fireRing(enraged ? 22 : 14);
            this.nextAttack = "dash";
            return;
        }

        const dx = targetX - this.x;
        const dy = targetY - this.y;
        const distance = Math.hypot(dx, dy) || 1;
        this.dashX = dx / distance;
        this.dashY = dy / distance;

        this.phase = "telegraph";
        this.phaseTimer = TELEGRAPH_TIME;
        this.dashChargeStarted = true;
        this.nextAttack = "ring";
    }

    private fireRing(count: number): void {
        // Rotate each ring a little so safe gaps move around
        this.ringOffset += Math.PI / count;

        for (let i = 0; i < count; i++) {
            this.pendingShots.push({
                x: this.x,
                y: this.y,
                angle: this.ringOffset + (i / count) * Math.PI * 2
            });
        }
    }

    public override render(ctx: CanvasRenderingContext2D): void {
        const enraged = this.isEnraged();
        const color = enraged ? "#ff2457" : this.getColor();
        const flashing = this.hitFlashTimer > 0;

        ctx.save();

        // Dash telegraph: a warning lane in the dash direction
        if (this.phase === "telegraph") {
            const progress = 1 - this.phaseTimer / TELEGRAPH_TIME;
            const length = DASH_SPEED * DASH_TIME;

            ctx.strokeStyle = `rgba(255, 36, 87, ${0.15 + progress * 0.35})`;
            ctx.lineWidth = this.radius * 2;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(this.x, this.y);
            ctx.lineTo(this.x + this.dashX * length, this.y + this.dashY * length);
            ctx.stroke();
        }

        ctx.translate(this.x, this.y);

        // Outer rotating hexagon
        ctx.shadowBlur = enraged ? 40 : 28;
        ctx.shadowColor = color;
        ctx.strokeStyle = flashing ? "#ffffff" : color;
        ctx.lineWidth = 4;
        this.polygon(ctx, 6, this.radius, this.rotation);
        ctx.stroke();

        // Inner counter-rotating core
        ctx.fillStyle = flashing ? "#ffffff" : color;
        this.polygon(ctx, 6, this.radius * 0.55, -this.rotation * 1.5);
        ctx.fill();

        // Bright core while charging the dash
        if (this.phase === "telegraph") {
            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.arc(0, 0, this.radius * 0.2, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    }

    private polygon(
        ctx: CanvasRenderingContext2D,
        sides: number,
        radius: number,
        rotation: number
    ): void {
        ctx.beginPath();
        for (let i = 0; i < sides; i++) {
            const angle = rotation + (i / sides) * Math.PI * 2;
            const px = Math.cos(angle) * radius;
            const py = Math.sin(angle) * radius;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
    }
}
