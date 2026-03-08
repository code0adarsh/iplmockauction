const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const google = require('googlethis');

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
                return downloadImage(response.headers.location, dest).then(resolve).catch(reject);
            }
            if (response.statusCode !== 200) {
                file.end(() => {
                    try { fs.unlinkSync(dest); } catch (e) { }
                    reject(new Error(`Status ${response.statusCode}`));
                });
                return;
            }
            response.pipe(file);
            file.on('finish', () => {
                file.end(resolve);
            });
        }).on('error', err => {
            file.end(() => {
                try { fs.unlinkSync(dest); } catch (e) { }
                reject(err);
            });
        });

        req.on('timeout', () => {
            req.destroy();
            file.end(() => {
                try { fs.unlinkSync(dest); } catch (e) { }
                reject(new Error('Timeout'));
            });
        });
    });
}

async function run() {
    let successCount = 0;

    for (let i = 0; i < oldPlayers.length; i++) {
        let p = oldPlayers[i];

        const dest = path.join(srcDir, `${p.id}.jpg`);
        // Resume logic: if there is already a large valid file here from the previous run, skip
        if (fs.existsSync(dest) && fs.statSync(dest).size > 15000 && p.image === `src/${p.id}.jpg`) {
            console.log(`[${i + 1}/${oldPlayers.length}] Skipping ${p.name} (already downloaded)...`);
            continue;
        }

        console.log(`[${i + 1}/${oldPlayers.length}] Searching Google Images for ${p.name}...`);
        try {
            const query = `${p.name} match action photo cricket HD`;
            const images = await google.image(query, { safe: false });

            if (images && images.length > 0) {
                let downloaded = false;
                for (let j = 0; j < Math.min(3, images.length); j++) {
                    const imgUrl = images[j].url;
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
                            try { if (fs.existsSync(dest)) fs.unlinkSync(dest); } catch (e) {
                                console.log("Can't delete file, maybe locked by Windows");
                            }
                        }
                    } catch (e) {
                        // e
                    }
                }
                if (!downloaded) {
                    console.log(`  -> All top 3 action shots failed to download. Trying previews...`);
                    const previewUrl = images[0].preview.url;
                    try {
                        await downloadImage(previewUrl, dest);
                        if (fs.existsSync(dest) && fs.statSync(dest).size > 2000) {
                            p.image = `src/${p.id}.jpg`;
                            successCount++;
                            console.log(`  -> Saved preview thumbnail fallback.`);
                        }
                    } catch (e) { console.log("     -> preview fallback failed"); }
                }
            } else {
                console.log(`  -> No search results found.`);
            }
        } catch (e) {
            console.log(`  -> Search API error: ${e.message}`);
        }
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
