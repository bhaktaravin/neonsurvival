import type { Upgrade, WeaponStats } from "./Upgrades";
import type { Player } from "./Player";

/** DOM overlay that presents upgrade choices. Works with mouse, touch and keys 1-3. */
export class LevelUpMenu {
    private root: HTMLDivElement;
    private title: HTMLDivElement;
    private cards: HTMLDivElement;
    private choices: Upgrade[] = [];
    private onPick: ((upgrade: Upgrade) => void) | null = null;

    constructor() {
        this.root = document.createElement("div");
        this.root.className = "levelup";
        this.root.style.display = "none";

        this.title = document.createElement("div");
        this.title.className = "levelup-title";

        const hint = document.createElement("div");
        hint.className = "levelup-hint";
        hint.textContent = "CHOOSE AN UPGRADE · PRESS 1 / 2 / 3";

        this.cards = document.createElement("div");
        this.cards.className = "levelup-cards";

        this.root.append(this.title, hint, this.cards);
        document.body.appendChild(this.root);

        window.addEventListener("keydown", (event) => {
            if (!this.isOpen()) return;
            const index = Number(event.key) - 1;
            if (index >= 0 && index < this.choices.length) {
                this.pick(this.choices[index]);
            }
        });
    }

    public open(
        level: number,
        choices: Upgrade[],
        levels: Map<string, number>,
        weapon: WeaponStats,
        player: Player,
        onPick: (upgrade: Upgrade) => void
    ): void {
        this.choices = choices;
        this.onPick = onPick;
        this.title.textContent = `LEVEL ${level}`;
        this.cards.replaceChildren();

        choices.forEach((upgrade, i) => {
            const owned = levels.get(upgrade.id) ?? 0;

            const card = document.createElement("button");
            card.className = "levelup-card";
            card.innerHTML = `
                <span class="levelup-key">${i + 1}</span>
                <span class="levelup-icon"></span>
                <span class="levelup-name"></span>
                <span class="levelup-desc"></span>
                <span class="levelup-rank"></span>
            `;
            card.querySelector(".levelup-icon")!.textContent = upgrade.icon;
            card.querySelector(".levelup-name")!.textContent = upgrade.name;
            card.querySelector(".levelup-desc")!.textContent = upgrade.describe(weapon, player);
            card.querySelector(".levelup-rank")!.textContent = Number.isFinite(upgrade.maxLevel)
                ? `RANK ${owned} → ${owned + 1} / ${upgrade.maxLevel}`
                : "";

            card.addEventListener("click", () => this.pick(upgrade));
            this.cards.appendChild(card);
        });

        this.root.style.display = "flex";
    }

    public close(): void {
        this.root.style.display = "none";
        this.choices = [];
        this.onPick = null;
    }

    public isOpen(): boolean {
        return this.root.style.display !== "none";
    }

    private pick(upgrade: Upgrade): void {
        const callback = this.onPick;
        this.close();
        callback?.(upgrade);
    }
}
