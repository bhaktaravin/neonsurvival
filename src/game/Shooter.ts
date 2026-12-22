import { Enemy, type EnemyScaling } from "./Enemy";

const PREFERRED_DISTANCE = 260;
const DISTANCE_TOLERANCE = 50;
const FIRE_RANGE = 480;
const FIRE_INTERVAL = 2.4;
const WIND_UP = 0.35; // telegraph flash before each shot

/**
 * Ranged enemy. Holds position at a distance from the player, circling
 * sideways, and fires an aimed bullet every few seconds. It flashes white
 * just before firing so the player can react.
 */
export class Shooter extends Enemy {
    private fireTimer: number;
    private strafeDirection: number = Math.random() < 0.5 ? 1 : -1;
    private angle: number = 0;

    constructor(x: number, y: number, scaling?: EnemyScaling) {
        super(x, y, "shooter", scaling);
        // Stagger first shots so groups don't fire in unison
        this.fireTimer = FIRE_INTERVAL * (0.6 + Math.random() * 0.6);
    }

    public override update(
        deltaTime: number,
        targetX: number,
        targetY: number,
        nearbyEnemies: Enemy[]
    ): void {
        if (this.hitFlashTimer > 0) this.hitFlashTimer -= deltaTime;

        const dx = targetX - this.x;
        const dy = targetY - this.y;
        const distance = Math.hypot(dx, dy) || 1;
        const towardX = dx / distance;
        const towardY = dy / distance;
        this.angle = Math.atan2(dy, dx);

        // Approach, back off, or strafe around the player
        let moveX: number;
        let moveY: number;

        if (distance > PREFERRED_DISTANCE + DISTANCE_TOLERANCE) {
            moveX = towardX;
            moveY = towardY;
        } else if (distance < PREFERRED_DISTANCE - DISTANCE_TOLERANCE) {
            moveX = -towardX;
            moveY = -towardY;
        } else {
            moveX = -towardY * this.strafeDirection;
            moveY = towardX * this.strafeDirection;
        }

        // Light separation so shooters don't stack on each other
        for (const other of nearbyEnemies) {
            if (other === this) continue;
            const ox = this.x - other.x;
            const oy = this.y - other.y;
            const d = Math.hypot(ox, oy);
            if (d > 0 && d < this.radius + other.getRadius() + 10) {
                moveX += (ox / d) * 1.5;
                moveY += (oy / d) * 1.5;
            }
        }

        const length = Math.hypot(moveX, moveY) || 1;
        this.x += (moveX / length) * this.speed * deltaTime;
        this.y += (moveY / length) * this.speed * deltaTime;

        // Fire only when reasonably close, i.e. on screen
        this.fireTimer -= deltaTime;
        if (this.fireTimer <= 0 && distance < FIRE_RANGE) {
            this.pendingShots.push({ x: this.x, y: this.y, angle: this.angle });
            this.fireTimer = FIRE_INTERVAL;
            if (Math.random() < 0.3) this.strafeDirection *= -1;
        }
    }

    public override render(ctx: CanvasRenderingContext2D): void {
        const color = this.getColor();
        const windingUp = this.fireTimer < WIND_UP;
        const flashing = this.hitFlashTimer > 0 || windingUp;
        const r = this.radius;

        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);

        ctx.shadowBlur = windingUp ? 26 : 16;
        ctx.shadowColor = color;
        ctx.fillStyle = flashing ? "#ffffff" : color;

        // Triangle pointing at the player
        ctx.beginPath();
        ctx.moveTo(r * 1.3, 0);
        ctx.lineTo(-r, r * 0.95);
        ctx.lineTo(-r * 0.5, 0);
        ctx.lineTo(-r, -r * 0.95);
        ctx.closePath();
        ctx.fill();

        ctx.restore();

        // Health ring when damaged (multi-hit enemy)
        if (this.health < this.maxHealth) {
            ctx.save();
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(
                this.x,
                this.y,
                r + 6,
                -Math.PI / 2,
                -Math.PI / 2 + (Math.PI * 2 * this.health) / this.maxHealth
            );
            ctx.stroke();
            ctx.restore();
        }
    }
}
