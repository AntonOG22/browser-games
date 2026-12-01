function createUnityInstance(canvas, config, onProgress) {
    const downloads = new Map();
    const files = [config.frameworkUrl, config.codeUrl, config.dataUrl];

    const parts = {"game.data.unityweb":7,"game.wasm.unityweb":2};

    async function read(url) {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Could not load ${url} (HTTP ${response.status}).`);
        return response.arrayBuffer();
    }

    async function download(url) {
        const name = url.split("/").pop();
        const count = parts[name];
        const buffers = count
            ? await Promise.all(Array.from({ length: count }, (_, i) => read(url + ".part" + i)))
            : [await read(url)];
        const bytes = new Uint8Array(await new Blob(buffers).arrayBuffer());
        downloads.set(url, true);
        onProgress(0.9 * downloads.size / files.length);

        // Static servers can deliver .unityweb files with or without a gzip header.
        if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
        if (typeof DecompressionStream === 'undefined') return pako.ungzip(bytes);
        const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        return new Uint8Array(await new Response(stream).arrayBuffer());
    }

    function loadFramework(bytes) {
        const url = URL.createObjectURL(new Blob([bytes], { type: 'text/javascript' }));
        const script = document.createElement('script');
        script.src = url;
        return new Promise((resolve, reject) => {
            script.onload = () => {
                if (typeof window.unityFramework === 'function') resolve(window.unityFramework);
                else reject(new Error('The Unity framework did not initialize.'));
            };
            script.onerror = () => reject(new Error('Could not load the Unity framework.'));
            document.head.append(script);
        }).finally(() => {
            script.remove();
            URL.revokeObjectURL(url);
        });
    }

    function installGameData(module, data) {
        const decoder = new TextDecoder();
        const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
        const magic = 'UnityWebData1.0\0';
        if (decoder.decode(data.subarray(0, magic.length)) !== magic) {
            throw new Error('Invalid Unity data header.');
        }

        const headerEnd = view.getUint32(magic.length, true);
        let cursor = magic.length + 4;
        if (headerEnd < cursor || headerEnd > data.length) throw new Error('Invalid Unity data header length.');
        while (cursor < headerEnd) {
            if (cursor + 12 > headerEnd) throw new Error('Incomplete Unity data entry.');
            const offset = view.getUint32(cursor, true);
            const length = view.getUint32(cursor + 4, true);
            const pathLength = view.getUint32(cursor + 8, true);
            cursor += 12;
            if (cursor + pathLength > headerEnd || offset < headerEnd || offset + length > data.length) {
                throw new Error('Invalid Unity data entry bounds.');
            }
            const path = decoder.decode(data.subarray(cursor, cursor + pathLength));
            cursor += pathLength;
            const parts = path.split('/');
            if (parts.some(part => !part || part === '.' || part === '..')) throw new Error('Invalid Unity data path.');
            const name = parts.pop();
            if (parts.length) module.FS_createPath('/', parts.join('/'), true, true);
            module.FS_createDataFile('/' + parts.join('/'), name, data.subarray(offset, offset + length), true, true, true);
        }
    }

    return new Promise((resolve, reject) => {
        Promise.all(files.map(download)).then(async ([framework, wasm, data]) => {
            const boot = await loadFramework(framework);
            const intervals = new Set();
            const module = {
                ...config,
                canvas,
                streamingAssetsUrl: new URL(config.streamingAssetsUrl + '/', document.baseURI).href,
                wasmBinary: wasm,
                wasmFileSize: wasm.length,
                pageStartupTime: performance.now(),
                onAbort: reason => reject(new Error(String(reason))),
                webglContextAttributes: { preserveDrawingBuffer: false, powerPreference: 'high-performance' },
                autoSyncPersistentDataPath: true,
                disableAccessToMediaDevices: true,
                deinitializers: [],
                preRun: [() => installGameData(module, data)],
                SystemInfo: {
                    width: screen.width,
                    height: screen.height,
                    gpu: 'WebGL',
                    os: navigator.platform || '',
                    osVersion: '',
                    hasCursorLock: 'pointerLockElement' in document,
                    hasFullscreen: Boolean(document.fullscreenEnabled),
                    hasWebGL: 2,
                    hasWebGPU: false
                },
                fetchWithProgress: (resource, options) => {
                    const url = new URL(resource, document.baseURI);
                    if (url.origin !== new URL(document.baseURI).origin) return Promise.reject(new Error('External requests are disabled.'));
                    return fetch(url, options);
                },
                setInterval(callback, delay) {
                    const id = window.setInterval(callback, delay);
                    intervals.add(id);
                    return id;
                },
                clearInterval(id) {
                    intervals.delete(id);
                    window.clearInterval(id);
                },
                QuitCleanup() {
                    for (const id of intervals) module.clearInterval(id);
                    for (const cleanup of module.deinitializers.splice(0)) cleanup();
                    module.onQuit?.();
                },
                WebPlayer: { PlayerIsInitialized() {} }
            };

            await boot(module);
            onProgress(1);
            resolve({
                Module: module,
                SendMessage: (...args) => module.SendMessage(...args),
                SetFullscreen: state => module.SetFullscreen(state),
                Quit: () => new Promise(done => {
                    module.onQuit = done;
                    module.shouldQuit = true;
                })
            });
        }).catch(reject);
    });
}
