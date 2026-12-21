import { Input } from "./Input";



export class Player {
    public x: number; 
    public y: number; 

    private maxHealth: number = 100; 
    private health: number = 100; 


    private radius: number = 15; 
    private baseSpeed: number = 250;
    private speed: number = 250; 
    private damageFlashTimer: number = 0; 
    private damageFlashDuration: number = 0.2;

    constructor(x: number, y: number){
        this.x = x; 
        this.y = y;
    }

        public update(deltaTime: number, input: Input): void {
            if(this.damageFlashTimer > 0){
                this.damageFlashTimer -= deltaTime;
            }

        let dx = 0;
        let dy = 0;

        if (input.isKeyDown("w") || input.isKeyDown("arrowup")) dy -= 1;
        if (input.isKeyDown("s") || input.isKeyDown("arrowdown")) dy += 1;
        if (input.isKeyDown("a") || input.isKeyDown("arrowleft")) dx -= 1;
        if (input.isKeyDown("d") || input.isKeyDown("arrowright")) dx += 1;

        // Normalize diagonal movement.
        const length = Math.hypot(dx, dy);

        if (length > 0) {
            dx /= length;
            dy /= length;
        }

        this.x += dx * this.speed * deltaTime;
        this.y += dy * this.speed * deltaTime;
    }

    public render(ctx: CanvasRenderingContext2D): void {
        ctx.save();

    const isTakingDamage = this.damageFlashTimer > 0;

ctx.shadowBlur = isTakingDamage ? 30 : 20;
ctx.shadowColor = isTakingDamage ? "#ff2457" : "#00f5ff";
ctx.fillStyle = isTakingDamage ? "#ff2457" : "#00f5ff";
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        


        ctx.restore();
    }

    public getRadius(): number {
        return this.radius;
    }

    public takeDamage(amount: number): void {
    this.health = Math.max(0, this.health - amount);
    this.damageFlashTimer = this.damageFlashDuration;
}


    public heal(amount: number): void {
        this.health = Math.min(this.maxHealth, this.health + amount);
    }

    public getHealth(): number {
        return this.health;
    }

    public getMaxHealth(): number {
        return this.maxHealth;
    }


    public isAlive(): boolean {
        return this.health >0;
    }

    public increaseMaxHealth(amount: number): void {
        this.maxHealth += amount;
        this.health = Math.min(this.maxHealth, this.health + amount);
    }

    public multiplySpeed(factor: number): void {
        this.speed *= factor;
    }

    public reset(x: number, y: number): void {
        this.x = x; 
        this.y = y; 
        this.maxHealth = 100;
        this.speed = this.baseSpeed;
        this.health = this.maxHealth;
        this.damageFlashTimer = 0;
    }

    

}