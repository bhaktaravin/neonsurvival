import type { FirebaseApp } from "firebase/app";
import type { Auth } from "firebase/auth";
import type { Firestore } from "firebase/firestore/lite";

const COLLECTION = "scores";
export const MAX_NAME_LENGTH = 16;

export interface LeaderboardEntry {
    uid: string;
    name: string;
    score: number;
    kills: number;
    level: number;
    time: number; // seconds survived
}

export interface SubmitResult {
    /** 1-based rank of the player's best score. */
    rank: number;
    /** False if the player already had an equal or higher score stored. */
    improved: boolean;
    best: number;
}

const config = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID
};

interface Services {
    app: FirebaseApp;
    auth: Auth;
    db: Firestore;
    uid: string;
}

/**
 * Online leaderboard backed by Cloud Firestore.
 *
 * Firebase is loaded lazily on first use so it doesn't slow down the
 * initial page load. Each player signs in anonymously and owns a single
 * document (id = their uid) holding their best score; Firestore security
 * rules (firestore.rules) enforce the shape and that scores only go up.
 */
export class Leaderboard {
    private services: Promise<Services> | null = null;

    /** True when the Firebase env vars were present at build time. */
    public isAvailable(): boolean {
        return Boolean(config.apiKey && config.projectId && config.appId);
    }

    public static cleanName(raw: string): string {
        return raw.replace(/\s+/g, " ").trim().slice(0, MAX_NAME_LENGTH);
    }

    public async getUid(): Promise<string> {
        return (await this.connect()).uid;
    }

    public async top(count: number = 10): Promise<LeaderboardEntry[]> {
        const { db } = await this.connect();
        const { collection, query, orderBy, limit, getDocs } = await import("firebase/firestore/lite");

        const snapshot = await getDocs(
            query(collection(db, COLLECTION), orderBy("score", "desc"), limit(count))
        );

        return snapshot.docs.map((doc) => {
            const data = doc.data();
            return {
                uid: doc.id,
                name: String(data.name ?? "???"),
                score: Number(data.score ?? 0),
                kills: Number(data.kills ?? 0),
                level: Number(data.level ?? 1),
                time: Number(data.time ?? 0)
            };
        });
    }

    public async submit(entry: Omit<LeaderboardEntry, "uid">): Promise<SubmitResult> {
        const { db, uid } = await this.connect();
        const { doc, getDoc, setDoc, serverTimestamp } = await import("firebase/firestore/lite");

        const ref = doc(db, COLLECTION, uid);
        const existing = await getDoc(ref);
        const previousBest = existing.exists() ? Number(existing.data().score) : -1;

        const name = Leaderboard.cleanName(entry.name);
        const improved = entry.score > previousBest;

        if (improved) {
            await setDoc(ref, {
                name,
                score: Math.floor(entry.score),
                kills: Math.floor(entry.kills),
                level: Math.floor(entry.level),
                time: Math.floor(entry.time),
                createdAt: serverTimestamp()
            });
        }

        const best = improved ? Math.floor(entry.score) : previousBest;
        return { rank: await this.rankOf(best), improved, best };
    }

    private async rankOf(score: number): Promise<number> {
        const { db } = await this.connect();
        const { collection, query, where, getCount } = await import("firebase/firestore/lite");

        const higher = await getCount(
            query(collection(db, COLLECTION), where("score", ">", score))
        );
        return higher.data().count + 1;
    }

    /** Loads the Firebase SDK and signs in anonymously (once). */
    private connect(): Promise<Services> {
        if (!this.isAvailable()) {
            return Promise.reject(new Error("Leaderboard is not configured."));
        }

        this.services ??= (async () => {
            const [{ initializeApp }, { getAuth, signInAnonymously }, { getFirestore }] =
                await Promise.all([
                    import("firebase/app"),
                    import("firebase/auth"),
                    import("firebase/firestore/lite")
                ]);

            const app = initializeApp(config);
            const auth = getAuth(app);
            const credential = await signInAnonymously(auth);
            const db = getFirestore(app);

            return { app, auth, db, uid: credential.user.uid };
        })();

        // Allow a retry after a failed connection (e.g. offline)
        this.services.catch(() => {
            this.services = null;
        });

        return this.services;
    }
}
