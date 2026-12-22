import { isTypingTarget } from "./Input";

const MUTE_KEY = "neon-survival-muted";
const VOLUME_KEY = "neon-survival-volume";
/** Loudest the master output goes; the volume setting (0-1) scales this. */
const MASTER_VOLUME = 0.35;
const DEFAULT_VOLUME = 0.8;

type Wave = OscillatorType;

/**
 * Synthesized sound effects using the Web Audio API (no audio files).
 * Browsers only allow audio after a user gesture, so the context is
 * created/resumed on the first key press or tap.
 */
export class Sound {
    private ctx: AudioContext | null = null;
    private master: GainNode | null = null;
    private noiseBuffer: AudioBuffer | null = null;
    private muted: boolean;
    private volume: number;
    private lastPlayed = new Map<string, number>();
    private muteButton: HTMLButtonElement;

    constructor() {
        this.muted = localStorage.getItem(MUTE_KEY) === "1";

        const storedVolume = Number(localStorage.getItem(VOLUME_KEY));
        this.volume = localStorage.getItem(VOLUME_KEY) !== null && Number.isFinite(storedVolume)
            ? Math.min(1, Math.max(0, storedVolume))
            : DEFAULT_VOLUME;

        const unlock = () => this.ensureContext();
        window.addEventListener("keydown", unlock);
        window.addEventListener("pointerdown", unlock);

        window.addEventListener("keydown", (event) => {
            if (event.key.toLowerCase() === "m" && !isTypingTarget(event.target)) {
                this.toggleMute();
            }
        });

        this.muteButton = this.createMuteButton();
        this.updateMuteButton();
    }

    // ---------- Public sound effects ----------

    public shoot(): void {
        if (!this.gate("shoot", 0.05)) return;
        this.tone(880, 440, 0.07, "square", 0.08);
    }

    public hit(): void {
        if (!this.gate("hit", 0.04)) return;
        this.tone(320, 180, 0.06, "triangle", 0.15);
    }

    public enemyDeath(): void {
        if (!this.gate("enemyDeath", 0.035)) return;
        this.noise(0.15, 0.22, 1800, 400);
        this.tone(260, 60, 0.15, "square", 0.08);
    }

    public playerHurt(): void {
        if (!this.gate("hurt", 0.1)) return;
        this.tone(200, 50, 0.3, "sawtooth", 0.3);
        this.noise(0.2, 0.25, 900, 200);
    }

    public pickup(): void {
        this.tone(660, 660, 0.08, "sine", 0.25);
        this.tone(990, 990, 0.12, "sine", 0.25, 0.07);
    }

    public levelUp(): void {
        [523, 659, 784, 1047].forEach((freq, i) => {
            this.tone(freq, freq, 0.14, "square", 0.12, i * 0.08);
        });
    }

    public select(): void {
        this.tone(784, 1568, 0.12, "triangle", 0.25);
    }

    public bossWarning(): void {
        for (let i = 0; i < 3; i++) {
            this.tone(440, 220, 0.4, "sawtooth", 0.18, i * 0.9);
            this.tone(445, 222, 0.4, "sawtooth", 0.18, i * 0.9);
        }
    }

    public bossSpawn(): void {
        this.tone(55, 40, 1.2, "sawtooth", 0.4);
        this.noise(1.0, 0.3, 400, 80);
    }

    public bossRing(): void {
        this.tone(160, 600, 0.25, "square", 0.14);
    }

    public enemyShot(): void {
        if (!this.gate("enemyShot", 0.08)) return;
        this.tone(520, 260, 0.12, "triangle", 0.12);
    }

    public swarm(): void {
        this.tone(220, 440, 0.25, "sawtooth", 0.18);
        this.tone(220, 440, 0.25, "sawtooth", 0.18, 0.3);
    }

    public bossDashCharge(): void {
        this.tone(120, 480, 0.8, "sawtooth", 0.12);
    }

    public bossDeath(): void {
        this.noise(1.4, 0.45, 3000, 60);
        this.tone(300, 30, 1.4, "sawtooth", 0.3);
        [392, 523, 659, 784].forEach((freq, i) => {
            this.tone(freq, freq, 0.25, "square", 0.1, 0.5 + i * 0.12);
        });
    }

    public gameOver(): void {
        [392, 330, 262, 196].forEach((freq, i) => {
            this.tone(freq, freq * 0.97, 0.3, "triangle", 0.3, i * 0.22);
        });
        this.noise(0.6, 0.3, 1200, 100);
    }

    public pause(): void {
        this.tone(600, 600, 0.06, "square", 0.1);
    }

    // ---------- Mute / volume ----------

    public isMuted(): boolean {
        return this.muted;
    }

    public getVolume(): number {
        return this.volume;
    }

    public setVolume(volume: number): void {
        this.volume = Math.min(1, Math.max(0, volume));
        localStorage.setItem(VOLUME_KEY, String(this.volume));
        if (this.master) this.master.gain.value = MASTER_VOLUME * this.volume;
    }

    public toggleMute(): void {
        this.muted = !this.muted;
        localStorage.setItem(MUTE_KEY, this.muted ? "1" : "0");
        this.updateMuteButton();
    }

    private createMuteButton(): HTMLButtonElement {
        const button = document.createElement("button");
        Object.assign(button.style, {
            position: "fixed",
            right: "20px",
            bottom: "56px",
            width: "44px",
            height: "44px",
            background: "rgba(0, 245, 255, 0.12)",
            border: "2px solid #00f5ff",
            borderRadius: "10px",
            color: "#00f5ff",
            fontSize: "20px",
            cursor: "pointer",
            zIndex: "1000"
        });

        button.addEventListener("click", () => {
            this.toggleMute();
            button.blur();
        });

        document.body.appendChild(button);
        return button;
    }

    private updateMuteButton(): void {
        this.muteButton.textContent = this.muted ? "🔇" : "🔊";
        this.muteButton.title = this.muted ? "Unmute (M)" : "Mute (M)";
        this.muteButton.setAttribute("aria-label", this.muteButton.title);
    }

    // ---------- Synthesis helpers ----------

    private ensureContext(): void {
        if (!this.ctx) {
            this.ctx = new AudioContext();
            this.master = this.ctx.createGain();
            this.master.gain.value = MASTER_VOLUME * this.volume;
            this.master.connect(this.ctx.destination);
            this.noiseBuffer = this.createNoiseBuffer(this.ctx);
        }

        if (this.ctx.state === "suspended") {
            void this.ctx.resume();
        }
    }

    /** Returns the audio context if sound can play right now. */
    private ready(): AudioContext | null {
        if (this.muted || !this.ctx || !this.master || this.ctx.state !== "running") {
            return null;
        }
        return this.ctx;
    }

    /** Rate-limits a sound so bursts (e.g. many kills in one frame) don't stack up. */
    private gate(name: string, minInterval: number): boolean {
        const now = performance.now() / 1000;
        const last = this.lastPlayed.get(name) ?? -Infinity;
        if (now - last < minInterval) return false;
        this.lastPlayed.set(name, now);
        return true;
    }

    /** A single oscillator note that slides from startFreq to endFreq. */
    private tone(
        startFreq: number,
        endFreq: number,
        duration: number,
        type: Wave,
        volume: number,
        delay: number = 0
    ): void {
        const ctx = this.ready();
        if (!ctx) return;

        const start = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(startFreq, start);
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), start + duration);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

        osc.connect(gain).connect(this.master!);
        osc.start(start);
        osc.stop(start + duration + 0.02);
    }

    /** Filtered white noise burst whose filter sweeps from startCutoff to endCutoff. */
    private noise(
        duration: number,
        volume: number,
        startCutoff: number,
        endCutoff: number,
        delay: number = 0
    ): void {
        const ctx = this.ready();
        if (!ctx || !this.noiseBuffer) return;

        const start = ctx.currentTime + delay;
        const source = ctx.createBufferSource();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        source.buffer = this.noiseBuffer;
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(startCutoff, start);
        filter.frequency.exponentialRampToValueAtTime(Math.max(20, endCutoff), start + duration);

        gain.gain.setValueAtTime(volume, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

        source.connect(filter).connect(gain).connect(this.master!);
        source.start(start);
        source.stop(start + duration + 0.02);
    }

    private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
        const length = ctx.sampleRate * 1.5;
        const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
        return buffer;
    }
}
