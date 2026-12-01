const YandexSaveGzip = (() => {
    const MAX_BRANCH_BYTES = 204800;

    function decode(bytes) {
        if (bytes.length < 20 || bytes[0] !== 0x1f || bytes[1] !== 0x8b || bytes[2] !== 8)
            throw new Error('Invalid gzip save branch');

        // ISIZE is untrusted. Check it before inflating and enforce the bound on actual output.
        const trailer = new DataView(bytes.buffer, bytes.byteOffset + bytes.length - 4, 4);
        const expectedSize = trailer.getUint32(0, true);
        if (expectedSize > MAX_BRANCH_BYTES)
            throw new Error('A save branch exceeds the player data limit');

        const inflater = new pako.Inflate({ windowBits: 31, chunkSize: 8192 });
        const decoder = new TextDecoder('utf-8', { fatal: true });
        let size = 0;
        let json = '';
        inflater.onData = chunk => {
            size += chunk.byteLength;
            if (size > expectedSize)
                throw new Error('Invalid gzip save branch size');

            json += decoder.decode(chunk, { stream: true });
        };

        // Pako checks the gzip checksum. Require a complete stream and the exact declared size.
        if (!inflater.push(bytes, true) || !inflater.ended || inflater.err !== 0 || size !== expectedSize)
            throw new Error('Invalid gzip save branch');

        return json + decoder.decode();
    }

    return { decode, MAX_BRANCH_BYTES };
})();
