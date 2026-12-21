export class Projectile {
    public x: number;
    public y: number;
    public alive: boolean = true;

    public readonly damage: number;
    public readonly color: string;
    public pierceLeft: number;
    /** Enemies already hit, so a piercing shot can't hit the same one twice. */
    public readonly hitTargets = new Set<object>();

    private vx: number;
    private vy: number;
    private life: number = 1.5;
    private readonly radius: number;

    constructor(
        x: number,
        y: number,
        directionX: number,
        directionY: number,
        speed: number,
        damage: number = 1,
        pierce: number = 0,
        color: string = "#e6ff00",
        radius: number = 4
    ) {
        this.color = color;
        this.radius = radius;
        this.damage = damage;
        this.pierceLeft = pierce;
        this.x = x;
        this.y = y;
        this.vx = directionX * speed;
        this.vy = directionY * speed;
    }

    public update(deltaTime: number, width: number, height: number): void {
        this.x += this.vx * deltaTime;
        this.y += this.vy * deltaTime;
        this.life -= deltaTime;

        if (
            this.life <= 0 ||
            this.x < -20 || this.y < -20 ||
            this.x > width + 20 || this.y > height + 20
        ) {
            this.alive = false;
        }
    }

    public render(ctx: CanvasRenderingContext2D): void {
        ctx.save();

        ctx.shadowBlur = 12;
        ctx.shadowColor = this.color;
        ctx.strokeStyle = this.color;
        ctx.lineWidth = this.radius;
        ctx.lineCap = "round";

        // Short streak behind the bullet
        ctx.beginPath();
        ctx.moveTo(this.x - this.vx * 0.02, this.y - this.vy * 0.02);
        ctx.lineTo(this.x, this.y);
        ctx.stroke();

        ctx.restore();
    }

    public getRadius(): number {
        return this.radius;
    }
}
