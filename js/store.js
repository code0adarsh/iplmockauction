// ─── State Store (Supabase-backed + Local Fallback) ─────────────────────────

// Replace with credentials from .env
const SUPABASE_URL = "https://alcqdavzogmyyrgvbccl.supabase.co";
const SUPABASE_KEY = "sb_publishable_WNuG24vbn3yhzViu19AA2w_NyZbSaCv";

// Only init if Supabase is globally available (loaded via CDN on the page)
const supabaseClient = typeof window.supabase !== 'undefined'
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
    : null;

const Store = {
    KEY: "ipl_auction_state",

    // Save auction state locally without triggering network update (prevents loops)
    saveLocal(state) {
        localStorage.setItem(this.KEY, JSON.stringify(state));
    },

    // Save auction state to Supabase
    async save(state, roomCode) {
        if (supabaseClient && roomCode) {
            const { error } = await supabaseClient
                .from('auctions')
                .update({ state: state })
                .eq('id', roomCode);

            if (error) console.error("Error saving to Supabase:", error);
        }
        // Always fall back to local storage for safety/offline
        this.saveLocal(state);
    },

    // Load auction state
    async load(roomCode) {
        if (supabaseClient && roomCode) {
            const { data, error } = await supabaseClient
                .from('auctions')
                .select('state')
                .eq('id', roomCode)
                .single();

            if (!error && data) {
                // Also cache locally
                localStorage.setItem(this.KEY, JSON.stringify(data.state));
                return data.state;
            }
        }
        // Local fallback
        const raw = localStorage.getItem(this.KEY);
        return raw ? JSON.parse(raw) : null;
    },

    // Check if room exists
    async checkRoomExists(roomCode) {
        if (!supabaseClient) return false;
        const { data, error } = await supabaseClient
            .from('auctions')
            .select('id')
            .eq('id', roomCode)
            .single();
        return !error && !!data;
    },

    // Clear auction state
    clear() {
        localStorage.removeItem(this.KEY);
    },

    // Generate a fallback UUID
    generateUUID() {
        if (typeof crypto !== 'undefined' && crypto.randomUUID) {
            return crypto.randomUUID();
        }
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
            const r = Math.random() * 16 | 0;
            const v = c === 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    },

    // Generate 6 letter room code
    generateRoomCode() {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let result = '';
        for (let i = 0; i < 6; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return result;
    },

    // Create fresh session from setup config
    async createSession({ teams, purse, maxSquad, playerOrder, increment, overseas }) {
        const roomCode = this.generateRoomCode();

        const state = {
            config: { purse, maxSquad, increment, overseas },
            // team map: { teamId: { purse, squad: [] } }
            teamState: {},
            // flat player list in auction order
            playerQueue: playerOrder.map(p => ({ ...p, status: "pending" })),
            currentIndex: 0,
            currentBid: 0,
            currentLeader: null,
            bidHistory: [],
            phase: "auction", // auction | done
        };

        teams.forEach(t => {
            state.teamState[t.id] = {
                info: t,
                purse: purse,
                squad: [],
            };
        });

        if (supabaseClient) {
            const { error } = await supabaseClient
                .from('auctions')
                .insert([{
                    id: roomCode,
                    host_id: this.generateUUID(),
                    state: state
                }]);

            if (error) throw new Error("Failed to create room in database: " + error.message);
        }

        this.save(state, roomCode);
        return roomCode;
    },

    // Update team purse & squad after SOLD
    async sellPlayer(state, playerId, teamId, soldPrice, roomCode) {
        const player = state.playerQueue.find(p => p.id === playerId);
        if (player) {
            player.status = "sold";
            player.soldTo = teamId;
            player.soldPrice = soldPrice;
        }
        state.teamState[teamId].purse -= soldPrice;
        state.teamState[teamId].squad.push({ ...player });
        state.currentBid = 0;
        state.currentLeader = null;
        await this.save(state, roomCode);
    },

    async markUnsold(state, playerId, roomCode) {
        const player = state.playerQueue.find(p => p.id === playerId);
        if (player) player.status = "unsold";
        state.currentBid = 0;
        state.currentLeader = null;
        await this.save(state, roomCode);
    },
};
