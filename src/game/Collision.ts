
export class Collision {
    public static circlesOverlap(
        x1: number,
        y1: number,
        radius1: number,
        x2: number,
        y2: number,
        radius2: number
    ): boolean {
        const dx = x2 - x1;
        const dy = y2 - y1;

        const distance = Math.hypot(dx, dy);

        return distance <= radius1 + radius2;
    }
}
