const SETTINGS_KEY = "neon-survival-settings";

export interface GameSettings {
    screenShake: boolean;
    showFps: boolean;
}

const DEFAULTS: GameSettings = {
    screenShake: true,
    showFps: true
};

/** Gameplay/display preferences, persisted to localStorage. (Audio settings live in Sound.) */
export class Settings {
    private values: GameSettings;

    constructor() {
        let stored: Partial<GameSettings> = {};
        try {
            stored = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
        } catch {
            // Corrupt value: fall back to defaults
        }
        this.values = { ...DEFAULTS, ...stored };
    }

    public get<K extends keyof GameSettings>(key: K): GameSettings[K] {
        return this.values[key];
    }

    public set<K extends keyof GameSettings>(key: K, value: GameSettings[K]): void {
        this.values[key] = value;
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.values));
    }
}
