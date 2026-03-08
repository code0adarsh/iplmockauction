# IPL Mock Auction Platform

A premium, interactive web application built to simulate the excitement of an Indian Premier League (IPL) mega auction. This project allows a host and multiple participants to bid in real-time on real cricket players, complete with live synchronized timers, dynamically generated team squads, and automated player databases.

## Features

- **Real-time Multiplayer:** Powered by Supabase, enabling synchronous bidding across multiple devices.
- **Host & Spectator Roles:** Clean separation of UI where the host controls the timer and sales, while participants compete.
- **Premium Styling:** Built using modern CSS techniques featuring glassmorphism, animated gradients, and high-quality "Trump Card" stylistic elements for the player podiums.
- **Rich Player Database:** A dataset of 180 curated IPL players with dynamic, high-definition action shots automatically retrieved by Python/Node web scraping tools included within the `scripts/` directory.
- **Dynamic Squad Validation:** Built-in safeguards restrict bids based on purse limits and total maximum squad capacity (25 players).

## Tech Stack

- **Frontend:** Vanilla HTML, CSS, JavaScript
- **Backend/State:** Supabase Base (PostgreSQL with Real-Time broadcasting)
- **Data Scraping Tools:** Node.js with `googlethis` for dynamic image fetching.

## Getting Started

1. **Clone the Repo:**
   ```bash
   git clone <your-repo-url>
   ```
2. **Setup Supabase:**
   - Create a table called `auctions` in Supabase with `id` (text, primary key) and `state` (jsonb).
   - Disable RLS (or configure anonymous read/write policies) so the unauthenticated frontend works as designed.
   - Insert your Supabase Project URL and Anon Public Key inside `js/store.js`.
3. **Run Locally:**
   - Use `Live Server` or any simple HTTP server to serve the root directory.
   - Open `index.html`.

## Directory Structure

- `/src`: Player images (dynamically downloaded).
- `/css`: Styling (glassmorphism/premium themes).
- `/js`: Local database (`players.js`, `teams.js`) and Supabase persistence/sync logic (`store.js`).
- `/scripts`: Contains the Node utility scripts that scrape the web for player action photos.

## Important Note

Currently, `store.js` contains hardcoded Supabase keys. Before pushing to a public GitHub repository, it is highly recommended to secure these keys or use environment variables via a bundler (like Vite) if your traffic scales.
