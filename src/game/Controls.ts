
import { Input } from "./Input";

export class Controls {
    private input: Input;
    private container: HTMLDivElement;

    constructor(input: Input) {
        this.input = input;

        this.container = document.createElement("div");

        Object.assign(this.container.style, {
            position: "fixed",
            bottom: "30px",
            left: "30px",
            display: "grid",
            gridTemplateColumns: "60px 60px 60px",
            gridTemplateRows: "60px 60px",
            gap: "6px",
            zIndex: "1000",
            touchAction: "none"
        });

        this.createButton("W", "ArrowUp", 1, 1);
        this.createButton("A", "ArrowLeft", 0, 2);
        this.createButton("S", "ArrowDown", 1, 2);
        this.createButton("D", "ArrowRight", 2, 2);

        document.body.appendChild(this.container);
    }

    private createButton(
        key: string,
        label: string,
        column: number,
        row: number
    ): void {
        const button = document.createElement("button");
        const arrows: Record<string, string> = {
            ArrowUp: "▲",
            ArrowDown: "▼",
            ArrowLeft: "◀",
            ArrowRight: "▶"
        };

        button.textContent = arrows[label];

        button.setAttribute("aria-label", `Move ${label}`);

        Object.assign(button.style, {
            width: "60px",
            height: "60px",
            background: "rgba(0, 245, 255, 0.12)",
            border: "2px solid #00f5ff",
            borderRadius: "12px",
            color: "#00f5ff",
            fontSize: "24px",
            fontWeight: "bold",
            cursor: "pointer",
            touchAction: "none",
            gridColumn: String(column + 1),
            gridRow: String(row)
        });

        button.addEventListener("pointerdown", (event) => {
            event.preventDefault();
            button.setPointerCapture(event.pointerId);
            this.input.setVirtualKey(key, true);
            button.style.background = "rgba(0, 245, 255, 0.4)";
        });

        const release = () => {
            this.input.setVirtualKey(key, false);
            button.style.background = "rgba(0, 245, 255, 0.12)";
        };

        button.addEventListener("pointerup", release);
        button.addEventListener("pointercancel", release);
        button.addEventListener("lostpointercapture", release);

        this.container.appendChild(button);
    }
}
