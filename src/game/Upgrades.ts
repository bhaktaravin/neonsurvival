import type { Player } from "./Player";

/** Mutable weapon stats that upgrades modify. */
export interface WeaponStats {
    fireInterval: number;   // seconds between volleys
    range: number;          // targeting range in px
    projectileSpeed: number;
    damage: number;         // damage per projectile hit
    projectiles: number;    // projectiles per volley
    pierce: number;         // extra enemies a projectile can pass through
}

export function createWeaponStats(): WeaponStats {
    return {
        fireInterval: 0.3,
        range: 420,
        projectileSpeed: 650,
        damage: 1,
        projectiles: 1,
        pierce: 0
    };
}

export interface Upgrade {
    id: string;
    name: string;
    icon: string;
    maxLevel: number;
    /** Describes the effect of taking the next level. */
    describe(weapon: WeaponStats, player: Player): string;
    apply(weapon: WeaponStats, player: Player): void;
}

export const UPGRADES: Upgrade[] = [
    {
        id: "rapid",
        name: "RAPID FIRE",
        icon: "»",
        maxLevel: 6,
        describe: (w) => `Fire 20% faster (${(1 / w.fireInterval).toFixed(1)} → ${(1 / (w.fireInterval * 0.8)).toFixed(1)} shots/s)`,
        apply: (w) => { w.fireInterval *= 0.8; }
    },
    {
        id: "multishot",
        name: "MULTISHOT",
        icon: "⋔",
        maxLevel: 4,
        describe: (w) => `+1 projectile per volley (${w.projectiles} → ${w.projectiles + 1})`,
        apply: (w) => { w.projectiles += 1; }
    },
    {
        id: "damage",
        name: "OVERCHARGE",
        icon: "✦",
        maxLevel: 4,
        describe: (w) => `+1 damage per hit (${w.damage} → ${w.damage + 1})`,
        apply: (w) => { w.damage += 1; }
    },
    {
        id: "pierce",
        name: "PIERCING ROUNDS",
        icon: "➶",
        maxLevel: 3,
        describe: (w) => `Projectiles pass through ${w.pierce + 1} more ${w.pierce + 1 === 1 ? "enemy" : "enemies"}`,
        apply: (w) => { w.pierce += 1; }
    },
    {
        id: "range",
        name: "LONG BARREL",
        icon: "◎",
        maxLevel: 3,
        describe: () => "+25% range and projectile speed",
        apply: (w) => { w.range *= 1.25; w.projectileSpeed *= 1.25; }
    },
    {
        id: "vitality",
        name: "VITALITY",
        icon: "♥",
        maxLevel: 5,
        describe: (_w, p) => `+20 max HP (${p.getMaxHealth()} → ${p.getMaxHealth() + 20}) and heal 20`,
        apply: (_w, p) => { p.increaseMaxHealth(20); }
    },
    {
        id: "speed",
        name: "THRUSTERS",
        icon: "⇡",
        maxLevel: 4,
        describe: () => "+12% movement speed",
        apply: (_w, p) => { p.multiplySpeed(1.12); }
    },
    {
        id: "repair",
        name: "NANO REPAIR",
        icon: "+",
        maxLevel: Infinity,
        describe: () => "Restore 40 HP",
        apply: (_w, p) => { p.heal(40); }
    }
];

/** Picks up to `count` distinct upgrades that aren't maxed out yet. */
export function rollUpgradeChoices(levels: Map<string, number>, count: number): Upgrade[] {
    const available = UPGRADES.filter(
        (u) => (levels.get(u.id) ?? 0) < u.maxLevel && u.id !== "repair"
    );

    // Fisher–Yates shuffle
    for (let i = available.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [available[i], available[j]] = [available[j], available[i]];
    }

    const choices = available.slice(0, count);

    // Always offer something, even when everything else is maxed.
    if (choices.length < count) {
        choices.push(UPGRADES.find((u) => u.id === "repair")!);
    }

    return choices;
}

/** XP required to go from `level` to `level + 1`. */
export function xpForLevel(level: number): number {
    const n = level - 1;
    // Quadratic term keeps late levels from snowballing the player's damage
    return 5 + n * 5 + Math.floor(n * n * 0.35);
}
