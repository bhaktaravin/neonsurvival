import type { Sound } from "./Sound";
import type { Settings } from "./Settings";
import { ENEMY_STATS } from "./Enemy";

type Screen = "main" | "howto" | "settings" | "pause";

export interface MenuActions {
    onPlay(): void;
    onResume(): void;
    onRestart(): void;
    onQuitToMenu(): void;
    onResetBest(): void;
    getBestScore(): number;
}

/**
 * DOM overlay for the main menu, pause menu, how-to-play and settings screens.
 * Keyboard input is passed in by the game through handleKey() so there's a
 * single keydown listener deciding who reacts to a key.
 */
export class Menu {
    private root: HTMLDivElement;
    private screens = new Map<Screen, HTMLDivElement>();
    private current: Screen | null = null;
    /** Where "Back" goes from how-to / settings (main menu or pause menu). */
    private returnTo: Screen = "main";

    private bestScoreLabel!: HTMLDivElement;
    private soundToggle!: HTMLButtonElement;
    private volumeSlider!: HTMLInputElement;
    private shakeToggle!: HTMLButtonElement;
    private fpsToggle!: HTMLButtonElement;
    private resetBestButton!: HTMLButtonElement;
    private resetArmed = false;

    private actions: MenuActions;
    private sound: Sound;
    private settings: Settings;

    constructor(actions: MenuActions, sound: Sound, settings: Settings) {
        this.actions = actions;
        this.sound = sound;
        this.settings = settings;

        this.root = document.createElement("div");
        this.root.className = "menu";
        this.root.style.display = "none";

        this.screens.set("main", this.buildMain());
        this.screens.set("pause", this.buildPause());
        this.screens.set("howto", this.buildHowTo());
        this.screens.set("settings", this.buildSettings());

        for (const screen of this.screens.values()) this.root.appendChild(screen);
        document.body.appendChild(this.root);
    }

    // ---------- Public API ----------

    public showMain(): void {
        this.root.classList.remove("menu-overlay");
        this.show("main");
    }

    public showPause(): void {
        this.root.classList.add("menu-overlay");
        this.show("pause");
    }

    public hide(): void {
        this.root.style.display = "none";
        this.current = null;
        (document.activeElement as HTMLElement | null)?.blur();
    }

    public isOpen(): boolean {
        return this.current !== null;
    }

    /** Returns true if the menu consumed the key. */
    public handleKey(key: string): boolean {
        if (!this.current) return false;

        if (key === "escape" || key === "p") {
            if (this.current === "howto" || this.current === "settings") {
                if (key === "escape") this.navigate(this.returnTo);
                return true;
            }
            if (this.current === "pause") {
                this.actions.onResume();
                return true;
            }
            return true;
        }

        if (key === "arrowdown" || key === "arrowup" || key === "s" || key === "w") {
            this.moveFocus(key === "arrowdown" || key === "s" ? 1 : -1);
            return true;
        }

        return false;
    }

    // ---------- Navigation ----------

    private show(screen: Screen): void {
        this.root.style.display = "flex";
        this.navigate(screen);
    }

    private navigate(screen: Screen): void {
        if (screen === "main" || screen === "pause") this.returnTo = screen;

        for (const [name, element] of this.screens) {
            element.style.display = name === screen ? "flex" : "none";
        }
        this.current = screen;

        if (screen === "main") {
            this.bestScoreLabel.textContent = `PERSONAL BEST · ${this.actions.getBestScore()}`;
        }
        if (screen === "settings") this.refreshSettings();

        // Focus the first button so Enter / Space work right away
        this.focusables()[0]?.focus();
    }

    private focusables(): HTMLElement[] {
        if (!this.current) return [];
        return Array.from(
            this.screens.get(this.current)!.querySelectorAll<HTMLElement>("button, input")
        );
    }

    private moveFocus(direction: number): void {
        const items = this.focusables();
        if (items.length === 0) return;
        const index = items.indexOf(document.activeElement as HTMLElement);
        const next = (index + direction + items.length) % items.length;
        items[next].focus();
    }

    // ---------- Screen builders ----------

    private buildMain(): HTMLDivElement {
        const screen = this.screen();

        const title = this.el("div", "menu-title");
        title.innerHTML = `NEON<br>SURVIVAL`;

        const tagline = this.el("div", "menu-tagline", "SURVIVE THE GRID");
        this.bestScoreLabel = this.el("div", "menu-best");

        screen.append(
            title,
            tagline,
            this.bestScoreLabel,
            this.buttonGroup(
                this.button("PLAY", () => this.actions.onPlay(), "menu-btn-primary"),
                this.button("HOW TO PLAY", () => this.navigate("howto")),
                this.button("SETTINGS", () => this.navigate("settings"))
            ),
            this.el("div", "menu-footer", "WASD / ARROWS TO NAVIGATE · ENTER TO SELECT")
        );
        return screen;
    }

    private buildPause(): HTMLDivElement {
        const screen = this.screen();

        screen.append(
            this.el("div", "menu-heading", "PAUSED"),
            this.buttonGroup(
                this.button("RESUME", () => this.actions.onResume(), "menu-btn-primary"),
                this.button("RESTART", () => this.actions.onRestart()),
                this.button("SETTINGS", () => this.navigate("settings")),
                this.button("MAIN MENU", () => this.actions.onQuitToMenu())
            ),
            this.el("div", "menu-footer", "P / ESC TO RESUME")
        );
        return screen;
    }

    private buildHowTo(): HTMLDivElement {
        const screen = this.screen();
        const panel = this.el("div", "menu-panel");

        const controls: [string, string][] = [
            ["WASD / ARROWS", "Move"],
            ["AUTOMATIC", "Fire at the nearest enemy"],
            ["1 / 2 / 3", "Pick an upgrade on level-up"],
            ["P / ESC", "Pause"],
            ["M", "Mute"]
        ];

        const enemies: [string, string, string][] = [
            [ENEMY_STATS.chaser.color, "CHASER", "Steady hunter"],
            [ENEMY_STATS.runner.color, "RUNNER", "Fast and fragile · from 0:45"],
            [ENEMY_STATS.brute.color, "BRUTE", "Takes 4 hits · from 1:30"],
            [ENEMY_STATS.boss.color, "BOSS", "Bullet rings and dashes · every 2:00"]
        ];

        panel.append(
            this.el("div", "menu-section-title", "CONTROLS"),
            this.table(controls.map(([k, v]) => [this.el("span", "menu-key", k), this.el("span", "", v)])),
            this.el("div", "menu-section-title", "ENEMIES"),
            this.table(enemies.map(([color, name, desc]) => {
                const label = this.el("span", "menu-enemy");
                const dot = this.el("span", "menu-dot");
                dot.style.background = color;
                dot.style.boxShadow = `0 0 8px ${color}`;
                label.append(dot, name);
                return [label, this.el("span", "", desc)];
            })),
            this.el("div", "menu-section-title", "TIPS"),
            this.el(
                "p",
                "menu-text",
                "Kills give XP. Each level lets you choose a weapon or survival upgrade. " +
                "Green crosses restore health. Watch for the red lane before a boss dashes."
            )
        );

        screen.append(
            this.el("div", "menu-heading", "HOW TO PLAY"),
            panel,
            this.buttonGroup(this.button("BACK", () => this.navigate(this.returnTo)))
        );
        return screen;
    }

    private buildSettings(): HTMLDivElement {
        const screen = this.screen();
        const panel = this.el("div", "menu-panel");

        this.soundToggle = this.button("", () => {
            this.sound.toggleMute();
            this.refreshSettings();
        }, "menu-toggle");

        this.volumeSlider = document.createElement("input");
        this.volumeSlider.type = "range";
        this.volumeSlider.min = "0";
        this.volumeSlider.max = "100";
        this.volumeSlider.className = "menu-slider";
        this.volumeSlider.setAttribute("aria-label", "Volume");
        this.volumeSlider.addEventListener("input", () => {
            this.sound.setVolume(Number(this.volumeSlider.value) / 100);
        });
        this.volumeSlider.addEventListener("change", () => this.sound.pickup());

        this.shakeToggle = this.button("", () => {
            this.settings.set("screenShake", !this.settings.get("screenShake"));
            this.refreshSettings();
        }, "menu-toggle");

        this.fpsToggle = this.button("", () => {
            this.settings.set("showFps", !this.settings.get("showFps"));
            this.refreshSettings();
        }, "menu-toggle");

        // Two-step confirm so the best score isn't wiped by accident
        this.resetBestButton = this.button("RESET", () => {
            if (!this.resetArmed) {
                this.resetArmed = true;
                this.resetBestButton.textContent = "CONFIRM?";
                this.resetBestButton.classList.add("menu-danger");
                return;
            }
            this.actions.onResetBest();
            this.resetArmed = false;
            this.resetBestButton.textContent = "DONE";
            this.resetBestButton.classList.remove("menu-danger");
        }, "menu-toggle");

        panel.append(
            this.table([
                [this.el("span", "", "SOUND"), this.soundToggle],
                [this.el("span", "", "VOLUME"), this.volumeSlider],
                [this.el("span", "", "SCREEN SHAKE"), this.shakeToggle],
                [this.el("span", "", "SHOW FPS"), this.fpsToggle],
                [this.el("span", "", "BEST SCORE"), this.resetBestButton]
            ])
        );

        screen.append(
            this.el("div", "menu-heading", "SETTINGS"),
            panel,
            this.buttonGroup(this.button("BACK", () => this.navigate(this.returnTo)))
        );
        return screen;
    }

    private refreshSettings(): void {
        this.setToggle(this.soundToggle, !this.sound.isMuted());
        this.volumeSlider.value = String(Math.round(this.sound.getVolume() * 100));
        this.setToggle(this.shakeToggle, this.settings.get("screenShake"));
        this.setToggle(this.fpsToggle, this.settings.get("showFps"));

        if (!this.resetArmed) {
            this.resetBestButton.textContent = "RESET";
            this.resetBestButton.classList.remove("menu-danger");
        }
    }

    private setToggle(button: HTMLButtonElement, on: boolean): void {
        button.textContent = on ? "ON" : "OFF";
        button.classList.toggle("menu-toggle-off", !on);
        button.setAttribute("aria-pressed", String(on));
    }

    // ---------- DOM helpers ----------

    private screen(): HTMLDivElement {
        const div = this.el("div", "menu-screen");
        div.style.display = "none";
        return div;
    }

    private el<K extends keyof HTMLElementTagNameMap>(
        tag: K,
        className: string,
        text?: string
    ): HTMLElementTagNameMap[K] {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text !== undefined) element.textContent = text;
        return element;
    }

    private button(label: string, onClick: () => void, extraClass: string = ""): HTMLButtonElement {
        const button = this.el("button", `menu-btn ${extraClass}`.trim(), label);
        button.addEventListener("click", () => {
            if (button !== this.resetBestButton) this.resetArmed = false;
            this.sound.select();
            onClick();
        });
        button.addEventListener("mouseenter", () => button.focus());
        return button;
    }

    private buttonGroup(...buttons: HTMLButtonElement[]): HTMLDivElement {
        const group = this.el("div", "menu-buttons");
        group.append(...buttons);
        return group;
    }

    private table(rows: [HTMLElement, HTMLElement][]): HTMLDivElement {
        const table = this.el("div", "menu-table");
        for (const [left, right] of rows) {
            const row = this.el("div", "menu-row");
            row.append(left, right);
            table.appendChild(row);
        }
        return table;
    }
}
