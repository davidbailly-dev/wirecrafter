// Affiche, en JSON, la version de Node.js en cours d'exécution et les versions
// publiées utiles pour décider d'une mise à jour. Aucune dépendance : Node >= 18.
//
// Usage : node .claude/skills/stack-update/node-releases.mjs

const INDEX_URL = 'https://nodejs.org/dist/index.json';

function majorOf(version) {
    return Number(version.replace(/^v/, '').split('.')[0]);
}

const response = await fetch(INDEX_URL);
if (!response.ok) {
    console.error(`Impossible de lire ${INDEX_URL} : HTTP ${response.status}`);
    process.exit(1);
}

// index.json est trié de la version la plus récente à la plus ancienne.
// Les pré-versions (alpha, rc…) sont écartées.
const releases = (await response.json()).filter((release) => !release.version.includes('-'));
const current = process.version;
const currentMajor = majorOf(current);

const latestSameMajor = releases.find((release) => majorOf(release.version) === currentMajor);
const latestLts = releases.find((release) => release.lts !== false);
const latest = releases[0];

console.log(JSON.stringify({
    current,
    latestSameMajor: latestSameMajor?.version ?? null,
    currentMajorIsLts: latestSameMajor ? latestSameMajor.lts !== false : null,
    latestLts: latestLts ? { version: latestLts.version, codename: latestLts.lts } : null,
    latest: latest.version,
}, null, 4));
