(function (globalScope) {
    "use strict";

    // Tablas ISO/IEC 18004 para Versiones 1–10 en niveles ECC L y M
    // Formato: [totalCodewords, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data]
    const RS_BLOCKS = {
        L: {
            1: [26, 7, 1, 19, 0, 0],
            2: [44, 10, 1, 34, 0, 0],
            3: [70, 15, 1, 55, 0, 0],
            4: [100, 20, 1, 80, 0, 0],
            5: [134, 26, 1, 108, 0, 0],
            6: [172, 18, 2, 68, 0, 0],
            7: [196, 20, 2, 78, 0, 0],
            8: [242, 24, 2, 97, 0, 0],
            9: [292, 30, 2, 116, 0, 0],
            10: [346, 18, 2, 68, 2, 69]
        },
        M: {
            1: [26, 10, 1, 16, 0, 0],
            2: [44, 16, 1, 28, 0, 0],
            3: [70, 26, 1, 44, 0, 0],
            4: [100, 18, 2, 32, 0, 0],
            5: [134, 24, 2, 43, 0, 0],
            6: [172, 16, 4, 27, 0, 0],
            7: [196, 18, 4, 31, 0, 0],
            8: [242, 22, 2, 38, 2, 39],
            9: [292, 22, 3, 36, 2, 37],
            10: [346, 26, 4, 43, 1, 44]
        }
    };

    const ALIGNMENT_POSITIONS = {
        1: [],
        2: [6, 18],
        3: [6, 22],
        4: [6, 26],
        5: [6, 30],
        6: [6, 34],
        7: [6, 22, 38],
        8: [6, 24, 42],
        9: [6, 26, 46],
        10: [6, 28, 50]
    };

    const REMAINDER_BITS = {
        1: 0,
        2: 7,
        3: 7,
        4: 7,
        5: 7,
        6: 7,
        7: 0,
        8: 0,
        9: 0,
        10: 0
    };

    const ECC_INDICATOR = {
        L: 1, // 01
        M: 0  // 00
    };

    // Tablas GF(256) con polinomio primitivo x^8 + x^4 + x^3 + x^2 + 1 (0x11D)
    const GF_EXP = new Uint8Array(512);
    const GF_LOG = new Uint8Array(256);
    (function initGaloisTables() {
        let x = 1;
        for (let i = 0; i < 255; i++) {
            GF_EXP[i] = x;
            GF_LOG[x] = i;
            x <<= 1;
            if (x & 0x100) {
                x ^= 0x11D;
            }
        }
        for (let i = 255; i < 512; i++) {
            GF_EXP[i] = GF_EXP[i - 255];
        }
    })();

    function gfMul(a, b) {
        if (a === 0 || b === 0) return 0;
        return GF_EXP[GF_LOG[a] + GF_LOG[b]];
    }

    function polyMul(p, q) {
        const res = new Uint8Array(p.length + q.length - 1);
        for (let i = 0; i < p.length; i++) {
            if (p[i] === 0) continue;
            for (let j = 0; j < q.length; j++) {
                res[i + j] ^= gfMul(p[i], q[j]);
            }
        }
        return res;
    }

    function getRsGeneratorPoly(degree) {
        let poly = new Uint8Array([1]);
        for (let i = 0; i < degree; i++) {
            poly = polyMul(poly, new Uint8Array([1, GF_EXP[i]]));
        }
        return poly;
    }

    function computeRsEcc(dataBytes, ecCount) {
        const gen = getRsGeneratorPoly(ecCount);
        const buf = new Uint8Array(dataBytes.length + ecCount);
        buf.set(dataBytes, 0);
        for (let i = 0; i < dataBytes.length; i++) {
            const factor = buf[i];
            if (factor === 0) continue;
            for (let j = 0; j < gen.length; j++) {
                buf[i + j] ^= gfMul(gen[j], factor);
            }
        }
        return buf.slice(dataBytes.length);
    }

    function encodeUtf8Bytes(text) {
        if (typeof TextEncoder !== "undefined") {
            return Array.from(new TextEncoder().encode(text));
        }
        const utf8 = unescape(encodeURIComponent(text));
        const bytes = new Array(utf8.length);
        for (let i = 0; i < utf8.length; i++) {
            bytes[i] = utf8.charCodeAt(i);
        }
        return bytes;
    }

    function getDataCapacityBytes(tableEntry) {
        return tableEntry[2] * tableEntry[3] + tableEntry[4] * tableEntry[5];
    }

    function selectVersion(byteLength, eccLevel) {
        const table = RS_BLOCKS[eccLevel];
        for (let v = 1; v <= 10; v++) {
            const countBits = v <= 9 ? 8 : 16;
            const totalDataBits = getDataCapacityBytes(table[v]) * 8;
            const neededBits = 4 + countBits + byteLength * 8;
            if (neededBits <= totalDataBits) {
                return v;
            }
        }
        throw new RangeError(
            `El contenido (${byteLength} bytes) excede la capacidad de QR Version 10 en nivel ${eccLevel}.`
        );
    }

    function pushBits(bitArray, value, length) {
        for (let i = length - 1; i >= 0; i--) {
            bitArray.push((value >>> i) & 1);
        }
    }

    function buildDataCodewords(bytes, version, tableEntry) {
        const capacityBytes = getDataCapacityBytes(tableEntry);
        const capacityBits = capacityBytes * 8;
        const bits = [];

        // Modo Byte (0100) + longitud de caracteres
        pushBits(bits, 0b0100, 4);
        pushBits(bits, bytes.length, version <= 9 ? 8 : 16);
        for (let i = 0; i < bytes.length; i++) {
            pushBits(bits, bytes[i], 8);
        }

        // Terminador (hasta 4 ceros)
        const remaining = capacityBits - bits.length;
        const terminatorLen = Math.min(4, Math.max(0, remaining));
        for (let i = 0; i < terminatorLen; i++) {
            bits.push(0);
        }

        // Alinear a byte
        while (bits.length % 8 !== 0) {
            bits.push(0);
        }

        // Convertir a bytes
        const codewords = new Uint8Array(capacityBytes);
        let cwIndex = 0;
        for (let i = 0; i < bits.length; i += 8) {
            let b = 0;
            for (let j = 0; j < 8; j++) {
                b = (b << 1) | bits[i + j];
            }
            codewords[cwIndex++] = b;
        }

        // Relleno alterno 0xEC / 0x11
        let padToggle = 0;
        while (cwIndex < capacityBytes) {
            codewords[cwIndex++] = padToggle === 0 ? 0xEC : 0x11;
            padToggle ^= 1;
        }

        return codewords;
    }

    function buildFinalBitStream(dataCodewords, version, tableEntry) {
        const ecPerBlock = tableEntry[1];
        const g1Blocks = tableEntry[2];
        const g1Data = tableEntry[3];
        const g2Blocks = tableEntry[4];
        const g2Data = tableEntry[5];

        const dataBlocks = [];
        const eccBlocks = [];
        let offset = 0;

        for (let i = 0; i < g1Blocks; i++) {
            const block = dataCodewords.slice(offset, offset + g1Data);
            offset += g1Data;
            dataBlocks.push(block);
            eccBlocks.push(computeRsEcc(block, ecPerBlock));
        }

        for (let i = 0; i < g2Blocks; i++) {
            const block = dataCodewords.slice(offset, offset + g2Data);
            offset += g2Data;
            dataBlocks.push(block);
            eccBlocks.push(computeRsEcc(block, ecPerBlock));
        }

        const interleaved = [];
        const maxDataLen = Math.max(g1Data, g2Data);
        for (let col = 0; col < maxDataLen; col++) {
            for (let b = 0; b < dataBlocks.length; b++) {
                if (col < dataBlocks[b].length) {
                    interleaved.push(dataBlocks[b][col]);
                }
            }
        }

        for (let col = 0; col < ecPerBlock; col++) {
            for (let b = 0; b < eccBlocks.length; b++) {
                interleaved.push(eccBlocks[b][col]);
            }
        }

        const finalBits = [];
        for (let i = 0; i < interleaved.length; i++) {
            pushBits(finalBits, interleaved[i], 8);
        }

        const remBits = REMAINDER_BITS[version] || 0;
        for (let i = 0; i < remBits; i++) {
            finalBits.push(0);
        }

        return finalBits;
    }

    function createEmptyMatrix(size) {
        const modules = new Array(size);
        const isFunction = new Array(size);
        for (let r = 0; r < size; r++) {
            modules[r] = new Array(size).fill(false);
            isFunction[r] = new Array(size).fill(false);
        }
        return { modules, isFunction };
    }

    function setFunctionModule(modules, isFunction, r, c, value) {
        modules[r][c] = Boolean(value);
        isFunction[r][c] = true;
    }

    function drawFinderPattern(modules, isFunction, size, topRow, leftCol) {
        for (let dr = -1; dr <= 7; dr++) {
            const r = topRow + dr;
            if (r < 0 || r >= size) continue;
            for (let dc = -1; dc <= 7; dc++) {
                const c = leftCol + dc;
                if (c < 0 || c >= size) continue;
                const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
                const isDark = inOuter && (
                    dr === 0 || dr === 6 ||
                    dc === 0 || dc === 6 ||
                    (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
                );
                setFunctionModule(modules, isFunction, r, c, isDark);
            }
        }
    }

    function drawAlignmentPattern(modules, isFunction, centerRow, centerCol) {
        for (let dr = -2; dr <= 2; dr++) {
            for (let dc = -2; dc <= 2; dc++) {
                const dist = Math.max(Math.abs(dr), Math.abs(dc));
                setFunctionModule(modules, isFunction, centerRow + dr, centerCol + dc, dist !== 1);
            }
        }
    }

    function reserveFormatArea(modules, isFunction, size) {
        for (let i = 0; i <= 8; i++) {
            if (i !== 6) {
                setFunctionModule(modules, isFunction, 8, i, false);
                setFunctionModule(modules, isFunction, i, 8, false);
            }
        }
        for (let i = 0; i < 8; i++) {
            setFunctionModule(modules, isFunction, 8, size - 1 - i, false);
            if (i < 7) {
                setFunctionModule(modules, isFunction, size - 1 - i, 8, false);
            }
        }
        // Dark module fijo en (4 * version + 9, 8) = (size - 8, 8)
        setFunctionModule(modules, isFunction, size - 8, 8, true);
    }

    function computeBch(value, poly, dataBitsLen, totalBitsLen) {
        const shift = totalBitsLen - dataBitsLen;
        let rem = value << shift;
        const polyTopBit = 1 << shift;
        for (let bit = totalBitsLen - 1; bit >= shift; bit--) {
            if (rem & (1 << bit)) {
                rem ^= poly << (bit - shift);
            }
        }
        // Verificación implícita: rem < polyTopBit
        void polyTopBit;
        return (value << shift) | rem;
    }

    function drawVersionInfo(modules, isFunction, version, size) {
        if (version < 7) return;
        const verBits = computeBch(version, 0x1F25, 6, 18);
        for (let i = 0; i < 18; i++) {
            const bit = Boolean((verBits >>> i) & 1);
            const a = Math.floor(i / 3);
            const b = size - 11 + (i % 3);
            setFunctionModule(modules, isFunction, a, b, bit);
            setFunctionModule(modules, isFunction, b, a, bit);
        }
    }

    function placeFunctionPatterns(version) {
        const size = 17 + 4 * version;
        const { modules, isFunction } = createEmptyMatrix(size);

        // Finders + separadores
        drawFinderPattern(modules, isFunction, size, 0, 0);
        drawFinderPattern(modules, isFunction, size, 0, size - 7);
        drawFinderPattern(modules, isFunction, size, size - 7, 0);

        // Timing patterns
        for (let i = 8; i < size - 8; i++) {
            const val = i % 2 === 0;
            setFunctionModule(modules, isFunction, 6, i, val);
            setFunctionModule(modules, isFunction, i, 6, val);
        }

        // Alignment patterns (omitir las 3 esquinas con finders)
        const pos = ALIGNMENT_POSITIONS[version];
        for (let i = 0; i < pos.length; i++) {
            for (let j = 0; j < pos.length; j++) {
                const r = pos[i];
                const c = pos[j];
                if (
                    (r <= 8 && c <= 8) ||
                    (r <= 8 && c >= size - 9) ||
                    (r >= size - 9 && c <= 8)
                ) {
                    continue;
                }
                drawAlignmentPattern(modules, isFunction, r, c);
            }
        }

        // Áreas reservadas de formato + dark module
        reserveFormatArea(modules, isFunction, size);

        // Información de versión (BCH 18 bits para V7+)
        drawVersionInfo(modules, isFunction, version, size);

        return { size, modules, isFunction };
    }

    function placeDataBits(modules, isFunction, size, bits) {
        let bitIdx = 0;
        let upward = true;
        for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
            if (rightCol === 6) {
                rightCol = 5;
            }
            for (let step = 0; step < size; step++) {
                const r = upward ? (size - 1 - step) : step;
                for (let offset = 0; offset < 2; offset++) {
                    const c = rightCol - offset;
                    if (!isFunction[r][c]) {
                        modules[r][c] = bitIdx < bits.length ? Boolean(bits[bitIdx++]) : false;
                    }
                }
            }
            upward = !upward;
        }
    }

    function isMasked(maskId, r, c) {
        switch (maskId) {
            case 0: return (r + c) % 2 === 0;
            case 1: return r % 2 === 0;
            case 2: return c % 3 === 0;
            case 3: return (r + c) % 3 === 0;
            case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
            case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
            case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
            case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
            default: return false;
        }
    }

    function drawFormatBits(modules, size, eccLevel, maskId) {
        const formatData = (ECC_INDICATOR[eccLevel] << 3) | maskId;
        const formatBits = computeBch(formatData, 0x537, 5, 15) ^ 0x5412;

        // Copia 1 alrededor del finder superior izquierdo
        for (let i = 0; i <= 5; i++) {
            modules[8][i] = Boolean((formatBits >>> (14 - i)) & 1);
        }
        modules[8][7] = Boolean((formatBits >>> 8) & 1);
        modules[8][8] = Boolean((formatBits >>> 7) & 1);
        modules[7][8] = Boolean((formatBits >>> 6) & 1);
        for (let i = 0; i <= 5; i++) {
            modules[5 - i][8] = Boolean((formatBits >>> (5 - i)) & 1);
        }

        // Copia 2: inferior-izquierdo (bits 14..8) y superior-derecho (bits 7..0)
        for (let i = 0; i < 7; i++) {
            modules[size - 1 - i][8] = Boolean((formatBits >>> (14 - i)) & 1);
        }
        for (let i = 0; i < 8; i++) {
            modules[8][size - 8 + i] = Boolean((formatBits >>> (7 - i)) & 1);
        }
    }

    function applyMask(baseModules, isFunction, size, eccLevel, maskId) {
        const mat = new Array(size);
        for (let r = 0; r < size; r++) {
            const row = new Array(size);
            for (let c = 0; c < size; c++) {
                const v = baseModules[r][c];
                row[c] = !isFunction[r][c] && isMasked(maskId, r, c) ? !v : v;
            }
            mat[r] = row;
        }
        drawFormatBits(mat, size, eccLevel, maskId);
        return mat;
    }

    function countFinderLikePatterns(line) {
        let count = 0;
        const n = line.length;
        for (let i = 0; i <= n - 11; i++) {
            const a = line[i] && !line[i + 1] && line[i + 2] && line[i + 3] && line[i + 4] &&
                !line[i + 5] && line[i + 6] && !line[i + 7] && !line[i + 8] && !line[i + 9] && !line[i + 10];
            const b = !line[i] && !line[i + 1] && !line[i + 2] && !line[i + 3] && line[i + 4] &&
                !line[i + 5] && line[i + 6] && line[i + 7] && line[i + 8] && !line[i + 9] && line[i + 10];
            if (a || b) count++;
        }
        return count;
    }

    function computePenalty(mat, size) {
        let penalty = 0;

        // N1: 5+ módulos consecutivos del mismo color en filas y columnas
        for (let r = 0; r < size; r++) {
            let runColor = mat[r][0];
            let runLen = 1;
            for (let c = 1; c < size; c++) {
                if (mat[r][c] === runColor) {
                    runLen++;
                } else {
                    if (runLen >= 5) penalty += 3 + (runLen - 5);
                    runColor = mat[r][c];
                    runLen = 1;
                }
            }
            if (runLen >= 5) penalty += 3 + (runLen - 5);
        }

        for (let c = 0; c < size; c++) {
            let runColor = mat[0][c];
            let runLen = 1;
            for (let r = 1; r < size; r++) {
                if (mat[r][c] === runColor) {
                    runLen++;
                } else {
                    if (runLen >= 5) penalty += 3 + (runLen - 5);
                    runColor = mat[r][c];
                    runLen = 1;
                }
            }
            if (runLen >= 5) penalty += 3 + (runLen - 5);
        }

        // N2: Bloques 2×2 del mismo color
        for (let r = 0; r < size - 1; r++) {
            for (let c = 0; c < size - 1; c++) {
                const color = mat[r][c];
                if (
                    mat[r][c + 1] === color &&
                    mat[r + 1][c] === color &&
                    mat[r + 1][c + 1] === color
                ) {
                    penalty += 3;
                }
            }
        }

        // N3: Patrón 1:1:3:1:1 + 4 claros
        const colLine = new Array(size);
        for (let r = 0; r < size; r++) {
            penalty += countFinderLikePatterns(mat[r]) * 40;
        }
        for (let c = 0; c < size; c++) {
            for (let r = 0; r < size; r++) {
                colLine[r] = mat[r][c];
            }
            penalty += countFinderLikePatterns(colLine) * 40;
        }

        // N4: Proporción de módulos oscuros respecto a 50%
        let darkCount = 0;
        for (let r = 0; r < size; r++) {
            for (let c = 0; c < size; c++) {
                if (mat[r][c]) darkCount++;
            }
        }
        const darkPercent = (darkCount * 100) / (size * size);
        const prev5 = Math.floor(darkPercent / 5) * 5;
        const next5 = prev5 + 5;
        const k = Math.min(Math.abs(prev5 - 50) / 5, Math.abs(next5 - 50) / 5);
        penalty += k * 10;

        return penalty;
    }

    function encodeMatrix(text, eccLevel) {
        const level = String(eccLevel || "M").toUpperCase();
        if (level !== "L" && level !== "M") {
            throw new RangeError(`Nivel ECC no soportado: ${level}. Usa 'L' o 'M'.`);
        }

        const bytes = encodeUtf8Bytes(String(text));
        const version = selectVersion(bytes.length, level);
        const tableEntry = RS_BLOCKS[level][version];
        const dataCodewords = buildDataCodewords(bytes, version, tableEntry);
        const finalBits = buildFinalBitStream(dataCodewords, version, tableEntry);

        const { size, modules: baseModules, isFunction } = placeFunctionPatterns(version);
        placeDataBits(baseModules, isFunction, size, finalBits);

        let bestMat = null;
        let bestPenalty = Infinity;
        for (let maskId = 0; maskId < 8; maskId++) {
            const candidate = applyMask(baseModules, isFunction, size, level, maskId);
            const penalty = computePenalty(candidate, size);
            if (penalty < bestPenalty) {
                bestPenalty = penalty;
                bestMat = candidate;
            }
        }

        return { size, modules: bestMat };
    }

    function buildSvgPathData(modules, size) {
        const parts = [];
        for (let r = 0; r < size; r++) {
            const row = modules[r];
            let c = 0;
            while (c < size) {
                if (!row[c]) {
                    c++;
                    continue;
                }
                const start = c;
                while (c < size && row[c]) {
                    c++;
                }
                const runLen = c - start;
                parts.push(`M${start} ${r}h${runLen}v1h-${runLen}z`);
            }
        }
        return parts.join("");
    }

    function escapeAttr(val) {
        return String(val)
            .replace(/&/g, "&amp;")
            .replace(/"/g, "&quot;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");
    }

    function toSvgElement(text, options) {
        const opts = options || {};
        const eccLevel = opts.eccLevel || "M";
        const quietZone = Number.isFinite(opts.quietZone) ? Math.max(0, opts.quietZone) : 4;
        const className = opts.className ? String(opts.className).trim() : "";
        const ariaLabel = opts.ariaLabel ? String(opts.ariaLabel) : "Código QR de la playlist de Spotify";

        const { size, modules } = encodeMatrix(text, eccLevel);
        const totalSize = size + quietZone * 2;
        const pathData = buildSvgPathData(modules, size);

        const ns = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(ns, "svg");
        svg.setAttribute("viewBox", `${-quietZone} ${-quietZone} ${totalSize} ${totalSize}`);
        svg.setAttribute("shape-rendering", "crispEdges");
        svg.setAttribute("role", "img");
        svg.setAttribute("aria-label", ariaLabel);
        if (className) {
            svg.setAttribute("class", className);
        }

        const bg = document.createElementNS(ns, "rect");
        bg.setAttribute("x", String(-quietZone));
        bg.setAttribute("y", String(-quietZone));
        bg.setAttribute("width", String(totalSize));
        bg.setAttribute("height", String(totalSize));
        bg.setAttribute("fill", "#ffffff");

        const path = document.createElementNS(ns, "path");
        path.setAttribute("d", pathData);
        path.setAttribute("fill", "#000000");

        svg.appendChild(bg);
        svg.appendChild(path);
        return svg;
    }

    function toSvgMarkup(text, options) {
        const opts = options || {};
        const eccLevel = opts.eccLevel || "M";
        const quietZone = Number.isFinite(opts.quietZone) ? Math.max(0, opts.quietZone) : 4;
        const className = opts.className ? String(opts.className).trim() : "";
        const ariaLabel = opts.ariaLabel ? String(opts.ariaLabel) : "Código QR de la playlist de Spotify";

        const { size, modules } = encodeMatrix(text, eccLevel);
        const totalSize = size + quietZone * 2;
        const pathData = buildSvgPathData(modules, size);
        const clsAttr = className ? ` class="${escapeAttr(className)}"` : "";

        return `<svg${clsAttr} viewBox="${-quietZone} ${-quietZone} ${totalSize} ${totalSize}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" role="img" aria-label="${escapeAttr(ariaLabel)}"><rect x="${-quietZone}" y="${-quietZone}" width="${totalSize}" height="${totalSize}" fill="#ffffff"/><path d="${pathData}" fill="#000000"/></svg>`;
    }

    const api = {
        encodeMatrix,
        toSvgElement,
        toSvgMarkup
    };

    globalScope.BingoQR = api;
    if (typeof module !== "undefined" && module.exports) {
        module.exports = api;
    }
})(typeof window !== "undefined" ? window : globalThis);
