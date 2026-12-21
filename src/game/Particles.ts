interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    maxLife: number;
    size: number;
    color: string;
}

export class Particles {
    private particles: Particle[] = [];

    public burst(x: number, y: number, color: string, count: number = 14, speed: number = 220): void {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const velocity = speed * (0.3 + Math.random() * 0.7);
            const life = 0.3 + Math.random() * 0.4;

            this.particles.push({
                x,
                y,
                vx: Math.cos(angle) * velocity,
                vy: Math.sin(angle) * velocity,
                life,
                maxLife: life,
                size: 2 + Math.random() * 2.5,
                color
            });
        }
    }

    public update(deltaTime: number): void {
        const drag = Math.pow(0.04, deltaTime);

        for (const p of this.particles) {
            p.x += p.vx * deltaTime;
            p.y += p.vy * deltaTime;
            p.vx *= drag;
            p.vy *= drag;
            p.life -= deltaTime;
        }

        this.particles = this.particles.filter((p) => p.life > 0);
    }

    public render(ctx: CanvasRenderingContext2D): void {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";

        for (const p of this.particles) {
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillStyle = p.color;
            ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }

        ctx.restore();
    }

    public clear(): void {
        this.particles = [];
    }
}
