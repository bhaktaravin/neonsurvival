export interface HUDStats {
    health: number;
    maxHealth: number;
    enemyCount: number;
    fps: number;
    survivalTime: number;
    score: number;
    kills: number;
    bestScore: number;
    level: number;
    xp: number;
    xpToNext: number;
}

export class HUD {
    public showFps: boolean = true;

    public render(ctx: CanvasRenderingContext2D, stats: HUDStats): void {
        const width = ctx.canvas.width;

        ctx.save();

        if (this.showFps) {
            ctx.fillStyle = "#8995ac";
            ctx.font = "12px monospace";
            ctx.textAlign = "left";
            ctx.fillText(`FPS: ${stats.fps}`, 20, 25);
        }

        this.drawHealthBar(ctx, stats.health, stats.maxHealth);
        this.drawXPBar(ctx, stats.level, stats.xp, stats.xpToNext);

        // Score and best
        ctx.textAlign = "left";
        ctx.fillStyle = "#00f5ff";
        ctx.font = "bold 20px monospace";
        ctx.fillText(`SCORE: ${Math.floor(stats.score)}`, 20, 115);

        ctx.fillStyle = "#8995ac";
        ctx.font = "13px monospace";
        ctx.fillText(`BEST: ${stats.bestScore}`, 20, 135);

        // Right side: time, enemies, kills
        ctx.textAlign = "right";

        ctx.fillStyle = "#ffffff";
        ctx.font = "16px monospace";
        ctx.fillText(`SURVIVED: ${this.formatTime(stats.survivalTime)}`, width - 20, 30);

        ctx.fillStyle = "#ff2457";
        ctx.font = "bold 16px monospace";
        ctx.fillText(`ENEMIES: ${stats.enemyCount}`, width - 20, 54);

        ctx.fillStyle = "#e6ff00";
        ctx.fillText(`KILLS: ${stats.kills}`, width - 20, 78);

        ctx.restore();
    }

    public formatTime(seconds: number): string {
        const minutes = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }

    /** Large boss health bar at the top center of the screen. */
    public drawBossBar(
        ctx: CanvasRenderingContext2D,
        label: string,
        health: number,
        maxHealth: number,
        enraged: boolean
    ): void {
        const screenWidth = ctx.canvas.width;
        const width = Math.min(460, screenWidth * 0.4);
        const height = 14;
        const x = (screenWidth - width) / 2;
        const y = 44;
        const percent = Math.max(0, health / maxHealth);
        const color = enraged ? "#ff2457" : "#ff3df2";

        ctx.save();

        ctx.textAlign = "center";
        ctx.fillStyle = color;
        ctx.font = "bold 16px monospace";
        ctx.shadowBlur = 12;
        ctx.shadowColor = color;
        ctx.fillText(label, screenWidth / 2, y - 10);

        ctx.shadowBlur = 0;
        ctx.fillStyle = "#252b3a";
        ctx.fillRect(x, y, width, height);

        ctx.shadowBlur = 14;
        ctx.fillStyle = color;
        ctx.fillRect(x, y, width * percent, height);

        // Mark the enrage threshold
        ctx.shadowBlur = 0;
        ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
        ctx.fillRect(x + width / 2 - 1, y, 2, height);

        ctx.strokeStyle = "#8995ac";
        ctx.strokeRect(x, y, width, height);

        ctx.restore();
    }

    /** Thin XP bar along the bottom edge of the screen. */
    private drawXPBar(
        ctx: CanvasRenderingContext2D,
        level: number,
        xp: number,
        xpToNext: number
    ): void {
        const { width, height } = ctx.canvas;
        const barX = 8;
        const barY = height - 14;
        const barWidth = width - 16;
        const barHeight = 6;
        const percent = Math.min(1, xp / xpToNext);

        ctx.save();

        ctx.fillStyle = "rgba(230, 255, 0, 0.12)";
        ctx.fillRect(barX, barY, barWidth, barHeight);

        ctx.shadowBlur = 10;
        ctx.shadowColor = "#e6ff00";
        ctx.fillStyle = "#e6ff00";
        ctx.fillRect(barX, barY, barWidth * percent, barHeight);

        ctx.shadowBlur = 0;
        ctx.textAlign = "right";
        ctx.font = "bold 14px monospace";
        ctx.fillText(`LV ${level}  ${xp}/${xpToNext} XP`, width - 20, barY - 8);

        ctx.restore();
    }

    private drawHealthBar(
        ctx: CanvasRenderingContext2D,
        health: number,
        maxHealth: number
    ): void {
        const x = 20;
        const y = 50;
        const width = 220;
        const height = 18;
        const healthPercent = Math.max(0, health / maxHealth);

        ctx.save();

        ctx.fillStyle = "#00f5ff";
        ctx.font = "bold 14px monospace";
        ctx.textAlign = "left";
        ctx.fillText("HEALTH", x, y - 8);

        ctx.fillStyle = "#252b3a";
        ctx.fillRect(x, y, width, height);

        ctx.fillStyle = healthPercent > 0.3 ? "#00f5ff" : "#ff2457";
        ctx.fillRect(x, y, width * healthPercent, height);

        ctx.strokeStyle = "#8995ac";
        ctx.strokeRect(x, y, width, height);

        ctx.fillStyle = "#ffffff";
        ctx.font = "12px monospace";
        ctx.fillText(`${health} / ${maxHealth} HP`, x, y + 34);

        ctx.restore();
    }
}
