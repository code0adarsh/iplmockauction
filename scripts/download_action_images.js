const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

let duckDuckScrape;
try {
    duckDuckScrape = require('duck-duck-scrape');
} catch (e) {
    console.error("Please run: npm install duck-duck-scrape");
    process.exit(1);
}

const srcDir = path.join(__dirname, '..', 'src');
if (!fs.existsSync(srcDir)) {
    fs.mkdirSync(srcDir, { recursive: true });
}

const playersFile = path.join(__dirname, '..', 'js', 'players.js');
const content = fs.readFileSync(playersFile, 'utf8');
let oldPlayers = [];
eval(content.replace('const PLAYERS =', 'oldPlayers ='));

const delay = ms => new Promise(res => setTimeout(res, ms));

function downloadImage(url, dest) {
    return new Promise((resolve, reject) => {
        const file = fs.createWriteStream(dest);
        const client = url.startsWith('https') ? https : http;

        const req = client.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0 Safari/537.36'
            },
            timeout: 5000
        }, response => {
            if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
                // handle simple redirect
                return downloadImage(response.headers.location, dest).then(resolve).catch(reject);
            }
            if (response.statusCode !== 200) {
                file.close();
                fs.unlink(dest, () => reject(new Error(`Status ${response.statusCode}`)));
                return;
            }
            response.pipe(file);
            file.on('finish', () => {
                file.close();
                resolve();
            });
        }).on('error', err => {
            file.close();
            fs.unlink(dest, () => reject(err));
        });

        req.on('timeout', () => {
            req.destroy();
            file.close();
            fs.unlink(dest, () => reject(new Error('Timeout')));
        });
    });
}

async function run() {
    let successCount = 0;

    for (let i = 0; i < oldPlayers.length; i++) {
        let p = oldPlayers[i];

        const dest = path.join(srcDir, `${p.id}.jpg`);
        // We will overwrite existing wiki images since the user explicitly asked for "action shots"

        console.log(`[${i + 1}/${oldPlayers.length}] Searching Action Shot for ${p.name}...`);
        try {
            const query = `${p.name} batsman bowler ipl action match photo high resolution hd`;
            const results = await duckDuckScrape.searchImages(query, {
                safeSearch: duckDuckScrape.SafeSearchType.OFF
            });

            if (results && results.results && results.results.length > 0) {
                // Try the first 3 results until one downloads successfully
                let downloaded = false;
                for (let j = 0; j < Math.min(3, results.results.length); j++) {
                    const imgUrl = results.results[j].image;
                    try {
                        console.log(`  -> Trying URL: ${imgUrl.substring(0, 60)}...`);
                        await downloadImage(imgUrl, dest);
                        // Validate file size
                        if (fs.existsSync(dest) && fs.statSync(dest).size > 15000) {
                            p.image = `src/${p.id}.jpg`;
                            successCount++;
                            downloaded = true;
                            console.log(`  -> Success! Saved action shot.`);
                            break;
                        } else {
                            if (fs.existsSync(dest)) fs.unlinkSync(dest);
                        }
                    } catch (e) {
                        console.log(`  -> Failed (${e.message})`);
                    }
                }
                if (!downloaded) {
                    console.log(`  -> All top 3 action shots failed to download.`);
                }
            } else {
                console.log(`  -> No search results found.`);
            }
        } catch (e) {
            console.log(`  -> Search API error: ${e.message}`);
        }

        await delay(1000); // Be respectful to DDG servers
    }

    let output = 'const PLAYERS = [\n';
    for (let p of oldPlayers) {
        output += `  ${JSON.stringify(p)},\n`;
    }
    output += '];\n';

    fs.writeFileSync(playersFile, output);
    console.log(`\nSuccessfully downloaded ${successCount} action shots to /src folder.`);
    process.exit(0);
}

run();
