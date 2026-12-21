
export class Input {
    private keys: Set<string> = new Set();
    private virtualKeys: Set<string> = new Set();

    constructor() {
        window.addEventListener("keydown", (event) => {
            this.keys.add(event.key.toLowerCase());
        });

        window.addEventListener("keyup", (event) => {
            this.keys.delete(event.key.toLowerCase());
        });
    }

    public isKeyDown(key: string): boolean {
        const normalized = key.toLowerCase();

        return (
            this.keys.has(normalized) ||
            this.virtualKeys.has(normalized)
        );
    }

    public setVirtualKey(key: string, pressed: boolean): void {
        const normalized = key.toLowerCase();

        if (pressed) {
            this.virtualKeys.add(normalized);
        } else {
            this.virtualKeys.delete(normalized);
        }
    }
}
