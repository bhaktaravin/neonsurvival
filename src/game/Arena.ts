
export class Arena {
    private gridSize: number = 40;

    public render(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number
    ): void {
        this.drawBackground(ctx, width, height);
        this.drawGrid(ctx, width, height);
        this.drawBorder(ctx, width, height);
    }

    private drawBackground(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number
    ): void {
        ctx.fillStyle = "#080b14";
        ctx.fillRect(0, 0, width, height);
    }

    private drawGrid(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number
    ): void {
        ctx.save();

        ctx.strokeStyle = "rgba(0, 245, 255, 0.08)";
        ctx.lineWidth = 1;

        ctx.beginPath();

        // Vertical grid lines
        for (let x = 0; x <= width; x += this.gridSize) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
        }

        // Horizontal grid lines
        for (let y = 0; y <= height; y += this.gridSize) {
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
        }

        ctx.stroke();
        ctx.restore();
    }

    private drawBorder(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number
    ): void {
        ctx.save();

        ctx.shadowBlur = 15;
        ctx.shadowColor = "#00f5ff";

        ctx.strokeStyle = "#00f5ff";
        ctx.lineWidth = 3;

        ctx.strokeRect(
            8,
            8,
            width - 16,
            height - 16
        );

        ctx.restore();
    }
}
