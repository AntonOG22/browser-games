const YandexSaveStorage = (() => {
    function isObject(value) {
        return value !== null && typeof value === 'object' && !Array.isArray(value);
    }

    function parseJson(json) {
        try {
            return JSON.parse(json);
        } catch (_) {
            // JsonUtility can write NaN and Infinity, which are not JSON. One bad number must not stop saving.
            return JSON.parse(json.replace(/([:,[])\s*-?(?:NaN|Infinity|inf)(?=\s*[,}\]])/gi, '$10'));
        }
    }

    function parseSave(json) {
        if (typeof json !== 'string' || !json)
            return null;

        try {
            const save = parseJson(json);
            if (!isObject(save) || !Number.isSafeInteger(save.idSave) || save.idSave < 0
                || save.SavesWaitToDelete_9609257925 !== false || !isObject(save.GlobalData))
                return null;

            // These fields are present in all published save versions. An empty object would start with defaults.
            return isObject(save.GlobalData.GameStatistics) && isObject(save.GlobalData.Wallet) ? save : null;
        } catch (_) {
            return null;
        }
    }

    function isSave(json) {
        return parseSave(json) !== null;
    }

    function normalize(json) {
        const save = parseSave(json);
        if (!save) return null;
        try {
            JSON.parse(json);
            return json;
        } catch (_) {
            return JSON.stringify(save);
        }
    }

    function revision(json) {
        return parseSave(json)?.idSave ?? -1;
    }

    // Top-level service fields only. Game data stays as Unity wrote it.
    function withFields(json, fields) {
        return JSON.stringify({ ...parseSave(json), ...fields });
    }

    // A missing key and an emptied one both mean that nothing was saved yet.
    function cloudRecord(data) {
        if (!isObject(data))
            return { status: 'failed' };
        const value = data.saves;
        if (value == null || value === '' || (Array.isArray(value) && !value.length))
            return { status: 'empty' };

        const json = (Array.isArray(value) ? value : [value]).map(normalize).find(Boolean);
        return json ? { status: 'valid', json } : { status: 'failed' };
    }

    function read(storage, key) {
        if (!storage) return { status: 'failed' };
        try {
            const json = storage.getItem(key);
            return json == null ? { status: 'empty' } : { status: 'valid', json };
        } catch {
            return { status: 'failed' };
        }
    }

    function write(storage, key, value) {
        if (!storage) return false;
        try {
            storage.setItem(key, value);
            return storage.getItem(key) === value;
        } catch {
            return false;
        }
    }

    function readOwned(storage, key) {
        const record = read(storage, key);
        if (record.status !== 'valid')
            return record;
        try {
            return decodeDraft(JSON.parse(record.json), record.json);
        } catch (_) {
            // Keep the raw record for recovery even when it cannot be decoded.
        }
        return { status: 'failed', json: record.json };
    }

    function decodeDraft(envelope, raw) {
        if (!isObject(envelope)) return { status: 'failed', json: raw };
        const json = normalize(envelope.json);
        const snapshot = json !== null;
        const base = envelope.base === null || isSave(envelope.base);
        const owned = snapshot && base ? { status: 'valid', json }
            : { status: 'failed', json: raw };
        if (snapshot && !base) owned.recoverable = json;
        if (base) owned.base = envelope.base;
        if (envelope.baseUnknown === true) owned.baseUnknown = true;
        if (envelope.archiveBase === true) owned.archiveBase = true;
        if (isSave(envelope.origin)) owned.origin = envelope.origin;
        if (isSave(envelope.pending)) owned.pending = envelope.pending;
        return owned;
    }

    function comparableProgress(data) {
        return JSON.stringify(data, (key, value) => {
            // PierItemsHandler excludes these countdowns from the game's own save-change filter.
            if (key === '_expiryGrace' || key === '_expiryLeft') return undefined;
            if (!isObject(value)) return value;
            return Object.fromEntries(Object.keys(value).sort().map(name => [name, value[name]]));
        });
    }

    function hasSameProgress(left, right) {
        if (left === right || !left || !right)
            return left === right;

        const leftSave = parseSave(left);
        const rightSave = parseSave(right);
        return leftSave !== null && rightSave !== null
            && comparableProgress(leftSave.GlobalData) === comparableProgress(rightSave.GlobalData);
    }

    function sameArchive(left, right) {
        if (left === right) return true;
        const previous = parseSave(left);
        const next = parseSave(right);
        if (!previous || !next) return false;
        delete previous.idSave;
        delete next.idSave;
        return comparableProgress(previous) === comparableProgress(next);
    }

    function keysOf(storage) {
        try {
            const length = storage.length;
            return Array.from({ length: Number.isSafeInteger(length) ? length : 0 }, (_, index) => storage.key(index))
                .filter(key => typeof key === 'string');
        } catch (_) {
            return [];
        }
    }

    // Progress that another account of this browser already owns is never offered to a new owner.
    function otherAccounts(storage, owner) {
        let records;
        return json => {
            const save = parseSave(json);
            if (!save) return false;
            if (!records) {
                records = [];
                for (const key of keysOf(storage)) {
                    if (key === owner || !/^savesData:account:[^:]+$/.test(key)) continue;
                    const mirror = readOwned(storage, key);
                    const copies = [mirror.base, mirror.json, read(storage, key + ':cloud-before-migration').json,
                        read(storage, key + ':matched-legacy').json];
                    for (const copy of new Set(copies)) {
                        const other = parseSave(copy);
                        if (other && (!other.saveOwner || other.saveOwner === key)) records.push(other);
                    }
                }
            }
            return records.some(other => save.saveLineage && other.saveLineage === save.saveLineage
                || samePlaythrough(other, save)
                || comparableProgress(other.GlobalData) === comparableProgress(save.GlobalData));
        };
    }

    function readArchive(storage, key) {
        const record = read(storage, key);
        if (record.status !== 'valid')
            return record;

        try {
            const envelope = JSON.parse(record.json);
            if (isObject(envelope) && envelope.preserved === true) {
                if (envelope.draft === true)
                    return { ...decodeDraft(envelope, record.json), draft: true, preserved: true, owner: envelope.owner };
                if (typeof envelope.json === 'string')
                    return { status: 'valid', json: envelope.json, preserved: true, owner: envelope.owner, rejected: envelope.rejected === true };
            }
        } catch (_) {
            // Older archive slots can contain the original unreadable browser data.
        }
        return record;
    }

    function writeArchive(storage, key, json, owner, rejected) {
        const record = { json, preserved: true, owner };
        if (rejected) record.rejected = true;
        return write(storage, key, JSON.stringify(record));
    }

    // Older numbers of the same playthrough are covered by a stored newer one.
    function discardSuperseded(storage, owner, json, includeArchives) {
        const current = parseSave(json);
        if (!current) return;
        for (const key of keysOf(storage)) {
            if (!key.startsWith(owner + ':backup:') && key !== owner + ':recovery' && key !== owner + ':account-cloud') continue;
            try {
                const raw = storage.getItem(key);
                const copy = key === owner + ':account-cloud' ? readOwned(storage, key) : readArchive(storage, key);
                const saved = parseSave(copy.json);
                if (!saved || copy.rejected || saved.idSave > current.idSave || (saved.saveOwner && saved.saveOwner !== current.saveOwner)) continue;
                if (copy.owner && copy.owner !== owner) continue;
                if (!copy.draft && key.startsWith(owner + ':backup:') && !includeArchives) continue;
                const same = sameArchive(copy.json, json);
                const older = saved.saveLineage && saved.saveLineage === current.saveLineage && retainsPurchases(json, copy.json);
                if ((same || older) && storage.getItem(key) === raw) storage.removeItem(key);
            } catch (_) { /* A copy that cannot be removed only takes space. */ }
        }
    }

    // The last resort for a full storage. Saves rejected by this build stay.
    function discardArchives(storage, owner) {
        for (const key of keysOf(storage)) {
            if (!key.startsWith(owner + ':backup:') && !key.startsWith(owner + ':cloud-conflict:')) continue;
            try {
                const copy = readArchive(storage, key);
                if (!copy.rejected && !copy.draft) storage.removeItem(key);
            } catch (_) { /* A copy that cannot be removed only takes space. */ }
        }
    }

    function readArchives(storage, key) {
        const archiveKeys = new Set([key + ':before-migration', key + ':backup:latest', key + ':backup:stale']);
        for (const name of keysOf(storage))
            if (name.startsWith(key + ':backup:') || name.startsWith(key + ':cloud-conflict:')) archiveKeys.add(name);
        return [...archiveKeys].map(name => readArchive(storage, name)).filter(record => record.status !== 'empty');
    }

    const branchPrefix = 'cfBranch1_';

    async function packBranch(json) {
        if (json.length < 8192 || typeof CompressionStream === 'undefined'
            || new TextEncoder().encode(json).byteLength > YandexSaveGzip.MAX_BRANCH_BYTES)
            return { json };
        try {
            const stream = new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'));
            const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
            let binary = '';
            for (let i = 0; i < bytes.length; i += 8192)
                binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
            const gzip = btoa(binary);
            return gzip.length < json.length ? { gzip } : { json };
        } catch (_) {
            return { json };
        }
    }

    async function readBranches(fields, owner, previous = []) {
        const branches = [];
        for (const [key, record] of Object.entries(fields)) {
            if (!key.startsWith(branchPrefix) || record?.owner !== owner || !isObject(record.heads)) continue;
            try {
                let json = record.json;
                if (typeof record.gzip === 'string') {
                    const cached = previous.find(copy => copy.key === key && copy.gzip === record.gzip);
                    json = cached?.json ?? YandexSaveGzip.decode(Uint8Array.from(atob(record.gzip), ch => ch.charCodeAt(0)));
                }
                if (parseSave(json)?.saveOwner === owner && typeof record.heads[key] === 'string')
                    branches.push({ key, json, heads: record.heads, gzip: record.gzip, rejected: record.rejected === true });
            } catch (_) { /* One damaged branch must not hide the other slots. */ }
        }
        return branches;
    }

    function activeBranches(branches) {
        return branches.filter(branch => !branches.some(other => other.key !== branch.key && other.json !== branch.json
            && other.heads[branch.key] === branch.heads[branch.key]));
    }

    function purchaseCounts(save) {
        const result = new Map();
        const purchases = save.GlobalData.InappsCountData?._data;
        if (Array.isArray(purchases)) {
            for (const entry of purchases) {
                if (Number.isInteger(entry?.PaymentID) && Number.isSafeInteger(entry.PurchasesCount) && entry.PurchasesCount > 0)
                    result.set(entry.PaymentID, entry.PurchasesCount);
            }
        }
        return result;
    }

    function summary(json) {
        const save = parseSave(json);
        if (!save)
            return null;
        const data = save.GlobalData;
        const cells = data.GameStatistics._gameStatistics?._cells;
        const earned = Array.isArray(cells) ? cells.find(entry => entry?.Key === 0)?.Value?.Value : null;
        const nonnegative = value => Number.isFinite(value) ? Math.max(0, Math.floor(value)) : null;
        const purchases = [...purchaseCounts(save).values()].reduce((sum, count) => sum + count, 0);
        return {
            // Earned_Money = 0. Match the float division in LeaderboardUpdater.CalculateScore.
            score: nonnegative(Math.fround(Math.fround(earned ?? 0) / 10)),
            purchases, catches: nonnegative(data.StoryData?._catchCount),
            gold: nonnegative(data.Wallet._currentValue), pearls: nonnegative(data.Pearls?._currentValue)
        };
    }

    function retainsPurchases(candidateJson, originalJson) {
        const original = parseSave(originalJson);
        const candidate = parseSave(candidateJson);
        if (!original || !candidate)
            return !original;
        if (original.GlobalData.AdsEnabled === false && candidate.GlobalData.AdsEnabled === true)
            return false;
        const counts = purchaseCounts(candidate);
        for (const [product, count] of purchaseCounts(original)) {
            if ((counts.get(product) ?? 0) < count)
                return false;
        }
        const tokens = new Set(savedReceiptTokens(candidate));
        return savedReceiptTokens(original).every(token => tokens.has(token));
    }

    function samePlaythrough(older, newer) {
        if (older.saveLineage && newer.saveLineage && older.saveLineage !== newer.saveLineage) return false;
        if (/^[a-f0-9]{32}$/i.test(older.saveLineage) && older.saveLineage === newer.saveLineage) return true;
        const previous = older.GlobalData;
        const current = newer.GlobalData;
        // Published saves can share the default seed of zero. A receipt or a retained, randomly rolled item can corroborate them.
        if (Number.isSafeInteger(previous.GameSeed) && previous.GameSeed > 0 && previous.GameSeed === current.GameSeed) return true;
        const tokens = new Set(savedReceiptTokens(newer));
        if (savedReceiptTokens(older).some(token => token && tokens.has(token))) return true;
        const items = current.InventoryData?._items;
        if (!Array.isArray(items) || !Array.isArray(previous.InventoryData?._items)) return false;
        const rolled = new Set(items.map(comparableProgress));
        return previous.InventoryData._items.some(item => {
            const mass = item?._massKg * 100;
            const condition = item?._condition01 * 1000;
            const randomRoll = Number.isSafeInteger(item?._dirtSeed) && item._dirtSeed > 0
                || Math.abs(mass - Math.round(mass)) > 0.01 && Math.abs(condition - Math.round(condition)) > 0.001;
            return Number.isSafeInteger(item?._uid) && item._uid > 0 && item._definitionId && randomRoll
                && rolled.has(comparableProgress(item));
        });
    }

    function savedReceiptTokens(save) {
        const receipts = save?.GlobalData.InappsCountData?._receipts;
        return Array.isArray(receipts) ? receipts.map(receipt => receipt?._token).filter(token => typeof token === 'string') : [];
    }

    function receiptTokens(json) {
        return new Set(savedReceiptTokens(parseSave(json)));
    }

    return {
        cloudRecord, isSave, parseSave, normalize, revision, withFields, read, write, readOwned, readArchive, writeArchive,
        readArchives, keysOf, otherAccounts, retainsPurchases, receiptTokens, hasSameProgress, sameArchive, samePlaythrough,
        summary, discardSuperseded, discardArchives, packBranch, readBranches, activeBranches,
    };
})();
