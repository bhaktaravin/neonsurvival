import { Player } from "./Player";
import { Input, isTypingTarget } from "./Input";
import { Arena } from "./Arena";
import { Controls } from "./Controls";
import { Spawner } from "./Spawner";
import { HUD } from "./HUD";
import { Projectile } from "./Projectile";
import { Particles } from "./Particles";
import { Pickup } from "./Pickup";
import { Collision } from "./Collision";
import type { GameState } from "./GameState";
import type { Enemy } from "./Enemy";
import type { Boss } from "./Boss";
import { LevelUpMenu } from "./LevelUpMenu";
import { Sound } from "./Sound";
import { Menu } from "./Menu";
import { Settings } from "./Settings";
import { Leaderboard, MAX_NAME_LENGTH } from "./Leaderboard";
import {
    createWeaponStats,
    rollUpgradeChoices,
    xpForLevel,
    type Upgrade,
    type WeaponStats
} from "./Upgrades";

const BEST_SCORE_KEY = "neon-survival-best-score";
const PLAYER_NAME_KEY = "neon-survival-name";

// Tuning (weapon stats live in Upgrades.ts)
const SPREAD_ANGLE = 0.14; // radians between projectiles in a volley
const PICKUP_DROP_CHANCE = 0.08;
const DAMAGE_COOLDOWN = 0.6;
const MAX_DELTA = 0.05; // avoid huge jumps after tab switches

// Boss waves
const FIRST_BOSS_TIME = 120;    // seconds survived before the first boss
const BOSS_INTERVAL = 120;      // seconds after a boss dies until the next one
const BOSS_WARNING_TIME = 3;    // warning banner shown this long before a boss
const BOSS_BULLET_SPEED = 230;
const BOSS_BULLET_DAMAGE = 10;
const BOSS_HEALTH_DROPS = 3;

// Shooter enemies
const SHOOTER_BULLET_SPEED = 250;
const SHOOTER_BULLET_DAMAGE = 8;

export class Game {
    private canvas: HTMLCanvasElement;
    private ctx: CanvasRenderingContext2D;
    private arena: Arena;
    private spawner: Spawner;
    private hud: HUD;
    private particles: Particles;
    private input: Input;
    private player: Player;
    private gameOverPanel: HTMLDivElement;
    private submitForm!: HTMLFormElement;
    private nameInput!: HTMLInputElement;
    private submitButton!: HTMLButtonElement;
    private submitStatus!: HTMLDivElement;
    /** Bumped on every restart so late leaderboard replies don't touch a new run. */
    private runId: number = 0;
    private leaderboard: Leaderboard;
    private menu: Menu;
    private settings: Settings;
    /** Phantom point the attract-mode enemies chase on the main menu. */
    private attractAngle: number = 0;

    private levelUpMenu: LevelUpMenu;
    private sound: Sound;
    private weapon: WeaponStats = createWeaponStats();
    private upgradeLevels = new Map<string, number>();
    private level: number = 1;
    private xp: number = 0;
    private pendingLevelUps: number = 0;

    private projectiles: Projectile[] = [];
    private hostileProjectiles: Projectile[] = [];

    private nextBossTime: number = FIRST_BOSS_TIME;
    private bossCount: number = 0;
    private bossWarned: boolean = false;
    private bannerText: string = "";
    private bannerSubtext: string = "";
    private bannerColor: string = "#ff2457";
    private bannerTimer: number = 0;
    private pickups: Pickup[] = [];

    private gameState: GameState = "menu";
    private damageTimer: number = 0;
    private fireTimer: number = 0;
    private shakeTimer: number = 0;
    private shakeStrength: number = 0;

    private survivalTime: number = 0;
    private score: number = 0;
    private kills: number = 0;
    private bestScore: number = 0;
    private newBest: boolean = false;

    private running: boolean = false;
    private lastFrameTime: number = 0;
    private fps: number = 0;
    private frameCount: number = 0;
    private fpsTimer: number = 0;

    constructor(canvas: HTMLCanvasElement) {
        this.canvas = canvas;

        const context = canvas.getContext("2d");
        if (!context) {
            throw new Error("Unable to initialize Canvas 2D context.");
        }
        this.ctx = context;

        this.bestScore = Number(localStorage.getItem(BEST_SCORE_KEY) || 0);

        this.resize();

        this.arena = new Arena();
        this.input = new Input();
        new Controls(this.input);
        this.player = new Player(this.canvas.width / 2, this.canvas.height / 2);
        this.spawner = new Spawner();
        this.hud = new HUD();
        this.particles = new Particles();
        this.levelUpMenu = new LevelUpMenu();
        this.sound = new Sound();
        this.settings = new Settings();
        this.leaderboard = new Leaderboard();

        this.menu = new Menu(
            {
                onPlay: () => this.startGame(),
                onResume: () => this.resume(),
                onRestart: () => this.startGame(),
                onQuitToMenu: () => this.quitToMenu(),
                onResetBest: () => this.resetBestScore(),
                getBestScore: () => this.bestScore,
                loadLeaderboard: this.leaderboard.isAvailable()
                    ? async () => ({
                        entries: await this.leaderboard.top(10),
                        uid: await this.leaderboard.getUid()
                    })
                    : null
            },
            this.sound,
            this.settings
        );

        this.gameOverPanel = this.createGameOverPanel();

        window.addEventListener("resize", this.resize);
        window.addEventListener("keydown", this.handleKeyDown);
        window.addEventListener("blur", () => {
            if (this.gameState === "playing") this.pause();
        });

        this.quitToMenu();
    }

    private createGameOverPanel(): HTMLDivElement {
        const panel = document.createElement("div");
        panel.className = "gameover-panel";

        // Score submission (only shown when the leaderboard is configured)
        this.submitForm = document.createElement("form");
        this.submitForm.className = "gameover-submit";

        this.nameInput = document.createElement("input");
        this.nameInput.type = "text";
        this.nameInput.className = "gameover-name";
        this.nameInput.placeholder = "YOUR NAME";
        this.nameInput.maxLength = MAX_NAME_LENGTH;
        this.nameInput.setAttribute("autocomplete", "nickname");
        this.nameInput.setAttribute("aria-label", "Name for the leaderboard");

        this.submitButton = document.createElement("button");
        this.submitButton.type = "submit";
        this.submitButton.className = "menu-btn";
        this.submitButton.textContent = "SUBMIT SCORE";

        this.submitForm.append(this.nameInput, this.submitButton);
        this.submitForm.addEventListener("submit", (event) => {
            event.preventDefault();
            void this.submitScore();
        });

        this.submitStatus = document.createElement("div");
        this.submitStatus.className = "gameover-status";

        const container = document.createElement("div");
        container.className = "gameover-buttons";

        const restart = document.createElement("button");
        restart.className = "menu-btn menu-btn-primary";
        restart.textContent = "RESTART";
        restart.addEventListener("click", () => {
            this.sound.select();
            this.startGame();
        });

        const menu = document.createElement("button");
        menu.className = "menu-btn";
        menu.textContent = "MAIN MENU";
        menu.addEventListener("click", () => {
            this.sound.select();
            this.quitToMenu();
        });

        container.append(restart, menu);
        panel.append(this.submitForm, this.submitStatus, container);
        document.body.appendChild(panel);
        return panel;
    }

    private async submitScore(): Promise<void> {
        const name = Leaderboard.cleanName(this.nameInput.value);
        if (!name) {
            this.setSubmitStatus("ENTER A NAME FIRST", "error");
            this.nameInput.focus();
            return;
        }

        localStorage.setItem(PLAYER_NAME_KEY, name);
        const run = this.runId;

        this.nameInput.disabled = true;
        this.submitButton.disabled = true;
        this.setSubmitStatus("SUBMITTING…", "");

        try {
            const result = await this.leaderboard.submit({
                name,
                score: this.getScore(),
                kills: this.kills,
                level: this.level,
                time: this.survivalTime
            });
            if (run !== this.runId) return;

            this.submitForm.style.display = "none";
            this.sound.pickup();
            this.setSubmitStatus(
                result.improved
                    ? `SUBMITTED! YOU'RE RANK #${result.rank}`
                    : `YOUR BEST (${result.best}) IS STILL RANK #${result.rank}`,
                "success"
            );
        } catch (error) {
            if (run !== this.runId) return;
            console.error("Score submit failed:", error);
            this.nameInput.disabled = false;
            this.submitButton.disabled = false;
            this.setSubmitStatus("SUBMIT FAILED. TRY AGAIN.", "error");
        }
    }

    private setSubmitStatus(text: string, kind: "" | "error" | "success"): void {
        this.submitStatus.textContent = text;
        this.submitStatus.className = `gameover-status ${kind}`.trim();
    }

    private showGameOverPanel(): void {
        const canSubmit = this.leaderboard.isAvailable() && this.getScore() > 0;

        this.submitForm.style.display = canSubmit ? "flex" : "none";
        this.nameInput.disabled = false;
        this.submitButton.disabled = false;
        this.nameInput.value = localStorage.getItem(PLAYER_NAME_KEY) ?? "";
        this.setSubmitStatus("", "");

        this.gameOverPanel.style.display = "flex";
    }

    private handleKeyDown = (event: KeyboardEvent): void => {
        // Typing a name shouldn't trigger pause, restart, etc.
        if (isTypingTarget(event.target)) return;

        const key = event.key.toLowerCase();

        // Menus get first say over keys while open
        if (this.menu.handleKey(key)) {
            event.preventDefault();
            return;
        }

        if ((key === "p" || key === "escape") && this.gameState === "playing") {
            this.pause();
        }

        if (key === "enter" && this.gameState === "gameOver") {
            this.startGame();
        }
    };

    // ---------- Screen flow ----------

    private startGame(): void {
        this.restart();
        this.menu.hide();
    }

    private pause(): void {
        this.gameState = "paused";
        this.sound.pause();
        this.menu.showPause();
    }

    private resume(): void {
        this.gameState = "playing";
        this.sound.pause();
        this.menu.hide();
    }

    private quitToMenu(): void {
        this.restart();
        this.gameState = "menu";
        this.menu.showMain();
    }

    private resetBestScore(): void {
        this.bestScore = 0;
        localStorage.removeItem(BEST_SCORE_KEY);
    }

    private resize = (): void => {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
    };

    public start(): void {
        if (this.running) return;

        this.running = true;
        this.lastFrameTime = performance.now();
        requestAnimationFrame(this.loop);
    }

    private loop = (timestamp: number): void => {
        if (!this.running) return;

        const rawDelta = (timestamp - this.lastFrameTime) / 1000;
        this.lastFrameTime = timestamp;

        this.frameCount++;
        this.fpsTimer += rawDelta;
        if (this.fpsTimer >= 1) {
            this.fps = this.frameCount;
            this.frameCount = 0;
            this.fpsTimer = 0;
        }

        const deltaTime = Math.min(rawDelta, MAX_DELTA);

        this.update(deltaTime);
        this.render();

        requestAnimationFrame(this.loop);
    };

    private update(deltaTime: number): void {
        if (this.gameState === "menu") {
            this.updateAttractMode(deltaTime);
            return;
        }

        // Let particles finish animating on the game over screen
        if (this.gameState === "gameOver") {
            this.particles.update(deltaTime);
            return;
        }

        if (this.gameState !== "playing") return;

        const { width, height } = this.canvas;

        // Player movement and bounds
        this.player.update(deltaTime, this.input);

        const radius = this.player.getRadius();
        this.player.x = Math.max(radius, Math.min(width - radius, this.player.x));
        this.player.y = Math.max(radius, Math.min(height - radius, this.player.y));

        this.survivalTime += deltaTime;
        this.score += 10 * deltaTime;

        this.spawner.update(
            deltaTime,
            width,
            height,
            this.player.x,
            this.player.y,
            this.survivalTime
        );

        this.updateBossWave(deltaTime);
        this.updateEnemyShots();
        this.updateShooting(deltaTime);
        this.updateProjectiles(deltaTime);
        this.updateHostileProjectiles(deltaTime);
        this.updatePickups(deltaTime);
        this.particles.update(deltaTime);

        if (this.shakeTimer > 0) this.shakeTimer -= deltaTime;
        if (this.damageTimer > 0) this.damageTimer -= deltaTime;

        this.handlePlayerCollisions();

        if (!this.player.isAlive()) {
            this.endGame();
            return;
        }

        this.openLevelUp();
    }

    /**
     * Main menu background: enemies swarm a phantom point orbiting the
     * screen and pop when they reach it. Silent, and no scoring.
     */
    private updateAttractMode(deltaTime: number): void {
        const { width, height } = this.canvas;

        this.attractAngle += deltaTime * 0.5;
        const targetX = width / 2 + Math.cos(this.attractAngle) * width * 0.3;
        const targetY = height / 2 + Math.sin(this.attractAngle * 1.3) * height * 0.3;

        // Survival time of 100 lets every regular enemy type appear
        this.spawner.update(deltaTime, width, height, targetX, targetY, 100);

        for (const enemy of [...this.spawner.getEnemies()]) {
            if (Math.hypot(enemy.x - targetX, enemy.y - targetY) < 30) {
                this.spawner.remove(enemy);
                this.particles.burst(enemy.x, enemy.y, enemy.getColor(), 12);
            }
        }

        this.particles.update(deltaTime);
    }

    private updateShooting(deltaTime: number): void {
        this.fireTimer -= deltaTime;
        if (this.fireTimer > 0) return;

        const w = this.weapon;
        const target = this.spawner.findNearest(this.player.x, this.player.y, w.range);
        if (!target) return;

        const baseAngle = Math.atan2(target.y - this.player.y, target.x - this.player.x);

        // Fan multiple projectiles evenly around the aim direction
        for (let i = 0; i < w.projectiles; i++) {
            const offset = (i - (w.projectiles - 1) / 2) * SPREAD_ANGLE;
            const angle = baseAngle + offset;

            this.projectiles.push(
                new Projectile(
                    this.player.x,
                    this.player.y,
                    Math.cos(angle),
                    Math.sin(angle),
                    w.projectileSpeed,
                    w.damage,
                    w.pierce
                )
            );
        }

        this.fireTimer = w.fireInterval;
        this.sound.shoot();
    }

    private updateProjectiles(deltaTime: number): void {
        const { width, height } = this.canvas;

        for (const projectile of this.projectiles) {
            projectile.update(deltaTime, width, height);
            if (!projectile.alive) continue;

            // Copy: killEnemy() removes from the live list
            for (const enemy of [...this.spawner.getEnemies()]) {
                if (projectile.hitTargets.has(enemy)) continue;
                if (!Collision.circlesOverlap(
                    projectile.x, projectile.y, projectile.getRadius(),
                    enemy.x, enemy.y, enemy.getRadius()
                )) continue;

                projectile.hitTargets.add(enemy);

                if (enemy.hit(projectile.damage)) {
                    this.killEnemy(enemy);
                } else {
                    this.particles.burst(projectile.x, projectile.y, enemy.getColor(), 5, 120);
                    this.sound.hit();
                }

                if (projectile.pierceLeft <= 0) {
                    projectile.alive = false;
                    break;
                }
                projectile.pierceLeft--;
            }
        }

        this.projectiles = this.projectiles.filter((p) => p.alive);
    }

    private updateBossWave(deltaTime: number): void {
        if (this.bannerTimer > 0) this.bannerTimer -= deltaTime;

        const boss = this.spawner.getBoss();

        if (boss) {
            if (boss.dashChargeStarted) {
                boss.dashChargeStarted = false;
                this.sound.bossDashCharge();
            }

            if (boss.pendingShots.length > 0) this.sound.bossRing();

            // Turn the boss's queued shots into bullets
            for (const shot of boss.pendingShots) {
                this.hostileProjectiles.push(
                    new Projectile(
                        shot.x,
                        shot.y,
                        Math.cos(shot.angle),
                        Math.sin(shot.angle),
                        BOSS_BULLET_SPEED,
                        BOSS_BULLET_DAMAGE,
                        0,
                        boss.isEnraged() ? "#ff2457" : "#ff3df2",
                        6
                    )
                );
            }
            boss.pendingShots = [];
            return;
        }

        if (!this.bossWarned && this.survivalTime >= this.nextBossTime - BOSS_WARNING_TIME) {
            this.bossWarned = true;
            this.showBanner("⚠ BOSS INCOMING ⚠", "", "#ff2457", BOSS_WARNING_TIME);
            this.sound.bossWarning();
        }

        if (this.survivalTime >= this.nextBossTime) {
            this.bossCount++;
            this.spawner.spawnBoss(this.canvas.width, this.canvas.height, this.bossCount);
            this.sound.bossSpawn();
            this.shake(0.5, 10);
        }
    }

    /** Turns shots queued by ranged (non-boss) enemies into bullets; announces swarms. */
    private updateEnemyShots(): void {
        let fired = false;

        for (const enemy of this.spawner.getEnemies()) {
            if (enemy.isBoss() || enemy.pendingShots.length === 0) continue;

            for (const shot of enemy.pendingShots) {
                this.hostileProjectiles.push(
                    new Projectile(
                        shot.x,
                        shot.y,
                        Math.cos(shot.angle),
                        Math.sin(shot.angle),
                        SHOOTER_BULLET_SPEED,
                        SHOOTER_BULLET_DAMAGE,
                        0,
                        "#8fb0ff",
                        5
                    )
                );
            }
            enemy.pendingShots = [];
            fired = true;
        }

        if (fired) this.sound.enemyShot();

        if (this.spawner.swarmStarted) {
            this.spawner.swarmStarted = false;
            this.showBanner("SWARM!", "BREAK OUT OF THE RING", "#ff2457", 1.8);
            this.sound.swarm();
        }
    }

    private updateHostileProjectiles(deltaTime: number): void {
        const { width, height } = this.canvas;

        for (const bullet of this.hostileProjectiles) {
            bullet.update(deltaTime, width, height);
            if (!bullet.alive) continue;

            if (Collision.circlesOverlap(
                bullet.x, bullet.y, bullet.getRadius(),
                this.player.x, this.player.y, this.player.getRadius()
            )) {
                bullet.alive = false;

                // Bullets fizzle harmlessly during invulnerability frames
                if (this.damageTimer <= 0) {
                    this.player.takeDamage(bullet.damage);
                    this.sound.playerHurt();
                    this.damageTimer = DAMAGE_COOLDOWN;
                    this.shake(0.2, 6);
                }
                this.particles.burst(bullet.x, bullet.y, bullet.color, 6, 120);
            }
        }

        this.hostileProjectiles = this.hostileProjectiles.filter((b) => b.alive);
    }

    private showBanner(text: string, subtext: string, color: string, duration: number): void {
        this.bannerText = text;
        this.bannerSubtext = subtext;
        this.bannerColor = color;
        this.bannerTimer = duration;
    }

    private onBossDefeated(boss: Boss): void {
        this.particles.burst(boss.x, boss.y, "#ff3df2", 80, 420);
        this.sound.bossDeath();
        this.particles.burst(boss.x, boss.y, "#ffffff", 30, 250);
        this.shake(0.6, 16);

        // Clear remaining boss bullets and drop health
        this.hostileProjectiles = [];
        for (let i = 0; i < BOSS_HEALTH_DROPS; i++) {
            const angle = (i / BOSS_HEALTH_DROPS) * Math.PI * 2;
            this.pickups.push(
                new Pickup(boss.x + Math.cos(angle) * 40, boss.y + Math.sin(angle) * 40)
            );
        }

        this.showBanner(
            "BOSS DEFEATED",
            `+${boss.getPoints()} POINTS`,
            "#e6ff00",
            2.5
        );

        this.nextBossTime = this.survivalTime + BOSS_INTERVAL;
        this.bossWarned = false;
    }

    private killEnemy(enemy: Enemy): void {
        this.spawner.remove(enemy);
        this.kills++;
        this.score += enemy.getPoints();
        this.gainXP(enemy.getXP());
        this.particles.burst(enemy.x, enemy.y, enemy.getColor(), enemy.getRadius() * 1.5);

        if (this.isBoss(enemy)) {
            this.onBossDefeated(enemy);
            return;
        }

        this.sound.enemyDeath();

        if (Math.random() < PICKUP_DROP_CHANCE) {
            this.pickups.push(new Pickup(enemy.x, enemy.y));
        }
    }

    private isBoss(enemy: Enemy): enemy is Boss {
        return enemy.isBoss();
    }

    private gainXP(amount: number): void {
        this.xp += amount;

        while (this.xp >= xpForLevel(this.level)) {
            this.xp -= xpForLevel(this.level);
            this.level++;
            this.pendingLevelUps++;
        }
    }

    /** Opens the upgrade menu for the next queued level-up, if any. */
    private openLevelUp(): void {
        if (this.pendingLevelUps <= 0 || this.gameState !== "playing") return;

        this.pendingLevelUps--;
        this.gameState = "levelUp";
        this.sound.levelUp();
        this.particles.burst(this.player.x, this.player.y, "#e6ff00", 24, 260);

        const shownLevel = this.level - this.pendingLevelUps;
        const choices = rollUpgradeChoices(this.upgradeLevels, 3);

        this.levelUpMenu.open(
            shownLevel,
            choices,
            this.upgradeLevels,
            this.weapon,
            this.player,
            (upgrade) => this.applyUpgrade(upgrade)
        );
    }

    private applyUpgrade(upgrade: Upgrade): void {
        upgrade.apply(this.weapon, this.player);
        this.sound.select();
        this.upgradeLevels.set(upgrade.id, (this.upgradeLevels.get(upgrade.id) ?? 0) + 1);
        this.gameState = "playing";

        // Chain into the next menu if several levels were gained at once
        this.openLevelUp();
    }

    private updatePickups(deltaTime: number): void {
        this.pickups = this.pickups.filter((pickup) => {
            pickup.update(deltaTime);

            if (Collision.circlesOverlap(
                this.player.x, this.player.y, this.player.getRadius(),
                pickup.x, pickup.y, pickup.getRadius()
            )) {
                this.player.heal(pickup.healAmount);
                this.sound.pickup();
                this.particles.burst(pickup.x, pickup.y, "#39ff88", 12, 160);
                return false;
            }

            return !pickup.isExpired();
        });
    }

    private handlePlayerCollisions(): void {
        if (this.damageTimer > 0) return;

        const hits = this.spawner.takeCollidingEnemies(
            this.player.x,
            this.player.y,
            this.player.getRadius()
        );

        if (hits.length === 0) return;

        const damage = hits.reduce((sum, enemy) => sum + enemy.getDamage(), 0);
        this.player.takeDamage(damage);
        this.sound.playerHurt();
        this.damageTimer = DAMAGE_COOLDOWN;

        for (const enemy of hits) {
            this.particles.burst(enemy.x, enemy.y, enemy.getColor(), 10);

            // Bosses survive contact, so knock the player clear instead
            if (enemy.isBoss()) {
                const dx = this.player.x - enemy.x;
                const dy = this.player.y - enemy.y;
                const distance = Math.hypot(dx, dy) || 1;
                const pushTo = enemy.getRadius() + this.player.getRadius() + 40;
                this.player.x = enemy.x + (dx / distance) * pushTo;
                this.player.y = enemy.y + (dy / distance) * pushTo;
            }
        }

        this.shake(0.25, 8);
    }

    private shake(duration: number, strength: number): void {
        if (!this.settings.get("screenShake")) return;
        this.shakeTimer = duration;
        this.shakeStrength = strength;
    }

    private endGame(): void {
        this.gameState = "gameOver";
        this.sound.gameOver();
        this.particles.burst(this.player.x, this.player.y, "#00f5ff", 40, 300);
        this.shake(0.5, 14);

        const finalScore = this.getScore();
        this.newBest = finalScore > this.bestScore;

        if (this.newBest) {
            this.bestScore = finalScore;
            localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
        }

        this.showGameOverPanel();
    }

    private render(): void {
        const { width, height } = this.canvas;
        const ctx = this.ctx;

        ctx.save();

        if (this.shakeTimer > 0) {
            const s = this.shakeStrength * (this.shakeTimer / 0.5);
            ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
        }

        this.arena.render(ctx, width, height);

        if (this.gameState === "menu") {
            this.spawner.render(ctx);
            this.particles.render(ctx);
            ctx.restore();
            return;
        }

        this.renderTitle();

        for (const pickup of this.pickups) pickup.render(ctx);
        this.spawner.render(ctx);
        for (const projectile of this.projectiles) projectile.render(ctx);
        for (const bullet of this.hostileProjectiles) bullet.render(ctx);
        if (this.gameState !== "gameOver") this.player.render(ctx);
        this.particles.render(ctx);

        ctx.restore();

        if (this.gameState !== "gameOver") {
            this.hud.showFps = this.settings.get("showFps");
            this.hud.render(ctx, {
                health: this.player.getHealth(),
                maxHealth: this.player.getMaxHealth(),
                enemyCount: this.spawner.getEnemyCount(),
                fps: this.fps,
                survivalTime: this.survivalTime,
                score: this.score,
                kills: this.kills,
                bestScore: this.bestScore,
                level: this.level,
                xp: this.xp,
                xpToNext: xpForLevel(this.level)
            });

            const boss = this.spawner.getBoss();
            if (boss) {
                this.hud.drawBossBar(
                    ctx,
                    `BOSS ${this.toRoman(boss.bossNumber)}${boss.isEnraged() ? " · ENRAGED" : ""}`,
                    boss.getHealth(),
                    boss.getMaxHealth(),
                    boss.isEnraged()
                );
            }

            this.renderBanner();
        }

        if (this.gameState === "gameOver") this.renderGameOver();
    }

    private renderBanner(): void {
        if (this.bannerTimer <= 0) return;

        const { width, height } = this.canvas;
        const ctx = this.ctx;
        const alpha = Math.min(1, this.bannerTimer / 0.4);
        const pulse = 0.75 + Math.sin(performance.now() / 90) * 0.25;

        ctx.save();
        ctx.globalAlpha = alpha * (this.bannerText.startsWith("⚠") ? pulse : 1);
        ctx.textAlign = "center";
        ctx.shadowBlur = 25;
        ctx.shadowColor = this.bannerColor;
        ctx.fillStyle = this.bannerColor;
        ctx.font = "bold 48px monospace";
        ctx.fillText(this.bannerText, width / 2, height * 0.3);

        if (this.bannerSubtext) {
            ctx.shadowBlur = 10;
            ctx.font = "bold 20px monospace";
            ctx.fillText(this.bannerSubtext, width / 2, height * 0.3 + 36);
        }
        ctx.restore();
    }

    private toRoman(n: number): string {
        const numerals: [number, string][] = [
            [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]
        ];
        let result = "";
        for (const [value, symbol] of numerals) {
            while (n >= value) {
                result += symbol;
                n -= value;
            }
        }
        return result;
    }

    /** Title fades out over the first few seconds so it doesn't clutter play. */
    private renderTitle(): void {
        const alpha = Math.max(0, 1 - this.survivalTime / 3);
        if (alpha <= 0) return;

        const ctx = this.ctx;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textAlign = "center";

        ctx.fillStyle = "#00f5ff";
        ctx.font = "bold 42px monospace";
        ctx.fillText("NEON SURVIVAL", this.canvas.width / 2, 80);

        ctx.fillStyle = "#8995ac";
        ctx.font = "16px monospace";
        ctx.fillText("MOVE: WASD / ARROWS · AUTO-FIRE · PAUSE: P", this.canvas.width / 2, 110);

        ctx.restore();
    }

    private renderGameOver(): void {
        const { width, height } = this.canvas;
        const ctx = this.ctx;

        ctx.save();

        ctx.fillStyle = "rgba(0, 0, 0, 0.75)";
        ctx.fillRect(0, 0, width, height);

        ctx.textAlign = "center";
        ctx.shadowBlur = 20;
        ctx.shadowColor = "#ff2457";
        ctx.fillStyle = "#ff2457";
        ctx.font = "bold 64px monospace";
        ctx.fillText("GAME OVER", width / 2, height / 2 - 60);

        ctx.shadowBlur = 0;
        ctx.fillStyle = "#8995ac";
        ctx.font = "18px monospace";
        ctx.fillText(
            `SURVIVED ${this.hud.formatTime(this.survivalTime)} · ${this.kills} KILLS · LEVEL ${this.level}` +
                (this.bossCount > 0 ? ` · ${this.bossCount} BOSS${this.bossCount > 1 ? "ES" : ""}` : ""),
            width / 2,
            height / 2 - 15
        );

        ctx.fillStyle = "#00f5ff";
        ctx.font = "bold 28px monospace";
        ctx.shadowBlur = 15;
        ctx.shadowColor = "#00f5ff";
        ctx.fillText(`FINAL SCORE: ${this.getScore()}`, width / 2, height / 2 + 40);

        ctx.shadowBlur = 0;
        ctx.font = "18px monospace";
        if (this.newBest) {
            ctx.fillStyle = "#e6ff00";
            ctx.fillText("★ NEW PERSONAL BEST ★", width / 2, height / 2 + 80);
        } else {
            ctx.fillStyle = "#ffffff";
            ctx.fillText(`PERSONAL BEST: ${this.bestScore}`, width / 2, height / 2 + 80);
        }

        ctx.fillStyle = "#8995ac";
        ctx.font = "14px monospace";
        ctx.fillText("ENTER TO RESTART", width / 2, height / 2 + 110);

        ctx.restore();
    }

    private restart(): void {
        this.player.reset(this.canvas.width / 2, this.canvas.height / 2);
        this.spawner.reset();
        this.particles.clear();
        this.projectiles = [];
        this.pickups = [];
        this.levelUpMenu.close();
        this.weapon = createWeaponStats();
        this.upgradeLevels.clear();
        this.level = 1;
        this.xp = 0;
        this.pendingLevelUps = 0;
        this.hostileProjectiles = [];
        this.nextBossTime = FIRST_BOSS_TIME;
        this.bossCount = 0;
        this.bossWarned = false;
        this.bannerTimer = 0;

        this.score = 0;
        this.kills = 0;
        this.survivalTime = 0;
        this.damageTimer = 0;
        this.fireTimer = 0;
        this.shakeTimer = 0;
        this.newBest = false;

        this.gameState = "playing";
        this.gameOverPanel.style.display = "none";
        this.runId++;
    }

    public getScore(): number {
        return Math.floor(this.score);
    }
}
