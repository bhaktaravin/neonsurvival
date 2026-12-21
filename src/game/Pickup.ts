export class Pickup {
    public x: number;
    public y: number;
    public readonly healAmount: number = 15;

    private readonly radius: number = 9;
    private life: number = 10;
    private age: number = 0;

    constructor(x: number, y: number) {
        this.x = x;
        this.y = y;
    }

    public update(deltaTime: number): void {
        this.life -= deltaTime;
        this.age += deltaTime;
    }

    public isExpired(): boolean {
        return this.life <= 0;
    }

    public render(ctx: CanvasRenderingContext2D): void {
        // Blink during the last 2 seconds
        if (this.life < 2 && Math.floor(this.life * 8) % 2 === 0) return;

        const pulse = 1 + Math.sin(this.age * 6) * 0.15;
        const r = this.radius * pulse;

        ctx.save();
        ctx.shadowBlur = 16;
        ctx.shadowColor = "#39ff88";
        ctx.fillStyle = "#39ff88";

        // Plus-sign shape
        const t = r * 0.38;
        ctx.fillRect(this.x - r, this.y - t, r * 2, t * 2);
        ctx.fillRect(this.x - t, this.y - r, t * 2, r * 2);

        ctx.restore();
    }

    public getRadius(): number {
        return this.radius;
    }
}
