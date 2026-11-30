/* LDD English — vocabulary pronunciation router v3
   Primary: Cloudflare Workers AI / whisper-large-v3-turbo.
   Fallback: free browser SpeechRecognition when Cloudflare quota/capacity/network/ASR fails.
   Applies to:
   - word lookup pronunciation gate
   - weekly vocabulary pronunciation step
   - Kid flashcards
   - THCS/THPT flashcards
   Keeps the false-0 protection from v2 and never touches speaking-practice uploads. */
(function () {
    'use strict';

    if (window.__lddPronunciationFixV3) return;
    window.__lddPronunciationFixV3 = true;

    const nativeFetch = window.fetch.bind(window);
    const ENDPOINT_URL = 'https://ywqbaksmmtvwbojcgsdd.supabase.co/functions/v1/cloudflare-pronounce-score';
    const ENDPOINT_MARKER = '/functions/v1/cloudflare-pronounce-score';
    const AZURE_ENDPOINT_URL = 'https://ywqbaksmmtvwbojcgsdd.supabase.co/functions/v1/azure-pronounce-sentence';
    const REPORTED_WORDS_CACHE_KEY = 'ldd-azure-reported-words-v1';
    const REPORTED_WORDS_CACHE_MS = 60 * 1000;
    const PROGRESS_MARKER = '/rest/v1/vocab_word_progress';
    const SUPABASE_REF = 'ywqbaksmmtvwbojcgsdd';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl3cWJha3NtbXR2d2JvamNnc2RkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIxNjc3NTAsImV4cCI6MjA5Nzc0Mzc1MH0.vhgt7cB6w2elm-MXY57U_wJtYkJQHDFAEsJwAArOjhQ';
    const RETRY_WINDOW_MS = 10000;
    const RECORD_MIN_MS = 1050;
    const RECORD_MAX_MS = 3800;
    const RECORD_SILENCE_MS = 760;
    const PASS_SCORE = 60;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

    const NO_SPEECH_MESSAGE = '🎤 Chưa nghe rõ giọng nói — hãy nói gần micro hơn và đọc lại.';
    const UNCERTAIN_MESSAGE = '🎤 Máy nghe chưa chắc từ bạn vừa đọc — hãy đọc lại rõ hơn. Lượt này không tính điểm.';
    const TEMP_MESSAGE = '⚠️ Chưa chấm được phát âm lúc này — hãy thử lại. Lượt này không tính điểm.';

    let retryUntil = 0;
    let lastRetryMessage = '';
    let lastRetryCode = '';
    let blockedFalseZeroWrites = 0;
    let fallbackUses = 0;
    let activeGateRecorder = null;
    let activeGateStream = null;
    let activeGateSpeech = null;
    let activeGateController = null;
    let gateSequence = 0;
    let cloudCooldownUntil = 0;
    let legacySpeechSession = null;
    let azureReportedWords = null;
    let azureReportedWordsLoadedAt = 0;
    let azureReportedWordsLoading = null;

    function delay(ms) {
        return new Promise(function (resolve) { setTimeout(resolve, ms); });
    }

    function retryActive() {
        return Date.now() < retryUntil;
    }

    function markRetryable(code, message) {
        retryUntil = Date.now() + RETRY_WINDOW_MS;
        lastRetryCode = String(code || 'RETRY');
        lastRetryMessage = message || (lastRetryCode === 'UNCERTAIN_SPEECH' ? UNCERTAIN_MESSAGE : NO_SPEECH_MESSAGE);
        queueMicrotask(rewriteStatusIfNeeded);
    }

    function clearRetryable() {
        retryUntil = 0;
        lastRetryCode = '';
        lastRetryMessage = '';
    }

    function normalizeWord(s) {
        return String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]/g, '');
    }

    function levenshtein(a, b) {
        a = String(a || '');
        b = String(b || '');
        if (!a.length) return b.length;
        if (!b.length) return a.length;
        const row = new Array(b.length + 1);
        for (let j = 0; j <= b.length; j++) row[j] = j;
        for (let i = 1; i <= a.length; i++) {
            let prev = row[0];
            row[0] = i;
            for (let j = 1; j <= b.length; j++) {
                const old = row[j];
                row[j] = a[i - 1] === b[j - 1]
                    ? prev
                    : 1 + Math.min(prev, row[j], row[j - 1]);
                prev = old;
            }
        }
        return row[b.length];
    }

    function pairScore(a, b) {
        if (!a || !b) return 0;
        const maxLen = Math.max(a.length, b.length);
        return Math.round(Math.max(0, 1 - levenshtein(a, b) / maxLen) * 100);
    }

    function bestSpeechScore(target, transcript) {
        const goal = normalizeWord(target);
        if (!goal) return 0;
        const raw = String(transcript || '').trim();
        const candidates = raw.split(/\s+/).map(normalizeWord).filter(Boolean);
        const whole = normalizeWord(raw);
        if (whole) candidates.push(whole);
        let best = 0;
        Array.from(new Set(candidates)).forEach(function (candidate) {
            best = Math.max(best, pairScore(goal, candidate));
        });
        return best;
    }

    function browserIsMatch(transcript, target) {
        const goal = normalizeWord(target);
        if (!goal) return false;
        const score = bestSpeechScore(target, transcript);
        const threshold = goal.length <= 4 ? 80 : (goal.length <= 7 ? 72 : 65);
        return score >= threshold;
    }

    function base64ToArrayBuffer(base64) {
        const clean = String(base64 || '').replace(/^data:[^,]+,/, '');
        const binary = atob(clean);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        return bytes.buffer;
    }

    async function isClearlySilent(base64) {
        if (!base64 || base64.length < 200) return true;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        let ctx = null;
        try {
            ctx = new AudioCtx();
            const buffer = await ctx.decodeAudioData(base64ToArrayBuffer(base64).slice(0));
            if (!buffer || !buffer.length || !buffer.numberOfChannels) return true;
            const sampleRate = buffer.sampleRate || 44100;
            const frameSize = Math.max(64, Math.round(sampleRate * 0.02));
            let peak = 0;
            let maxFrameRms = 0;
            for (let start = 0; start < buffer.length; start += frameSize) {
                const end = Math.min(buffer.length, start + frameSize);
                let sumSq = 0;
                let count = 0;
                for (let i = start; i < end; i += 2) {
                    let sample = 0;
                    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
                        sample = Math.max(sample, Math.abs(buffer.getChannelData(ch)[i] || 0));
                    }
                    peak = Math.max(peak, sample);
                    sumSq += sample * sample;
                    count++;
                }
                if (count) maxFrameRms = Math.max(maxFrameRms, Math.sqrt(sumSq / count));
            }
            return maxFrameRms < 0.0045 && peak < 0.02;
        } catch (_) {
            return false;
        } finally {
            if (ctx) {
                try { await ctx.close(); } catch (_) {}
            }
        }
    }

    function requestUrl(input) {
        if (typeof input === 'string') return input;
        return input && typeof input.url === 'string' ? input.url : '';
    }

    function requestMethod(input, init) {
        return String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    }

    function parseJsonBody(init) {
        try {
            if (!init || typeof init.body !== 'string') return null;
            return JSON.parse(init.body);
        } catch (_) {
            return null;
        }
    }

    function parsePronunciationBody(init) {
        const body = parseJsonBody(init);
        if (!body || typeof body.audio !== 'string') return null;
        return body;
    }

    function jsonResponse(body, status, extraHeaders) {
        return new Response(JSON.stringify(body), {
            status: status,
            headers: Object.assign({ 'Content-Type': 'application/json' }, extraHeaders || {})
        });
    }

    function localNoSpeechResponse() {
        return jsonResponse({
            error: 'Không nghe thấy giọng nói. Hãy nói gần micro hơn và đọc lại.',
            code: 'NO_SPEECH',
            retryable: true,
            local: true
        }, 422);
    }

    function suppressedProgressResponse() {
        return new Response('[]', {
            status: 200,
            headers: {
                'Content-Type': 'application/json',
                'X-LDD-Pronunciation-Suppressed': 'false-zero'
            }
        });
    }

    function containsZeroPronScore(value) {
        if (Array.isArray(value)) return value.some(containsZeroPronScore);
        if (!value || typeof value !== 'object') return false;
        return Object.prototype.hasOwnProperty.call(value, 'pron_score') && Number(value.pron_score) === 0;
    }

    function shouldSuppressFalseZero(input, init) {
        if (!retryActive()) return false;
        const url = requestUrl(input);
        if (!url.includes(PROGRESS_MARKER)) return false;
        const method = requestMethod(input, init);
        if (!['POST', 'PATCH', 'PUT'].includes(method)) return false;
        return containsZeroPronScore(parseJsonBody(init));
    }

    function extractTokenFromValue(value) {
        if (!value) return '';
        try {
            const parsed = typeof value === 'string' ? JSON.parse(value) : value;
            if (parsed && typeof parsed.access_token === 'string') return parsed.access_token;
            if (parsed && parsed.currentSession && typeof parsed.currentSession.access_token === 'string') return parsed.currentSession.access_token;
            if (parsed && parsed.session && typeof parsed.session.access_token === 'string') return parsed.session.access_token;
        } catch (_) {}
        return '';
    }

    function getAccessToken() {
        const preferredKey = 'sb-' + SUPABASE_REF + '-auth-token';
        const stores = [window.localStorage, window.sessionStorage];
        for (const store of stores) {
            try {
                const direct = extractTokenFromValue(store.getItem(preferredKey));
                if (direct) return direct;
                for (let i = 0; i < store.length; i++) {
                    const key = store.key(i) || '';
                    if (!key.includes(SUPABASE_REF) || !key.includes('auth')) continue;
                    const token = extractTokenFromValue(store.getItem(key));
                    if (token) return token;
                }
            } catch (_) {}
        }
        return '';
    }

    function startSpeechSession() {
        if (!SR) return null;
        let recognition;
        try { recognition = new SR(); } catch (_) { return null; }
        let latest = '';
        let settled = false;
        let resolvePromise;
        const promise = new Promise(function (resolve) { resolvePromise = resolve; });
        function finish(value) {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            resolvePromise(String(value || latest || '').trim());
        }
        recognition.lang = 'en-US';
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.maxAlternatives = 3;
        recognition.onresult = function (event) {
            let heard = '';
            for (let i = event.resultIndex || 0; i < event.results.length; i++) {
                if (event.results[i] && event.results[i][0]) heard += ' ' + (event.results[i][0].transcript || '');
            }
            if (heard.trim()) latest = heard.trim();
            const last = event.results[event.results.length - 1];
            if (last && last.isFinal) finish(latest);
        };
        recognition.onerror = function () { finish(latest); };
        recognition.onend = function () { finish(latest); };
        const timer = setTimeout(function () {
            try { recognition.stop(); } catch (_) {}
            finish(latest);
        }, 4500);
        try {
            recognition.start();
        } catch (_) {
            clearTimeout(timer);
            return null;
        }
        return {
            recognition: recognition,
            promise: promise,
            getTranscript: function () { return latest; },
            stop: function () {
                try { recognition.stop(); } catch (_) {}
                finish(latest);
            },
            abort: function () {
                try { recognition.abort(); } catch (_) {}
                finish(latest);
            }
        };
    }

    async function waitSpeechTranscript(session, timeoutMs) {
        if (!session) return '';
        const current = String(session.getTranscript ? session.getTranscript() : '').trim();
        if (current) return current;
        const result = await Promise.race([
            session.promise.catch(function () { return ''; }),
            delay(timeoutMs || 900).then(function () { return ''; })
        ]);
        return String(result || (session.getTranscript ? session.getTranscript() : '') || '').trim();
    }

    function shouldFallbackStatus(status, data) {
        const code = String(data && data.code || '');
        if (status === 408 || status === 422 || status === 429 || status >= 500) return true;
        return ['NO_SPEECH', 'UNCERTAIN_SPEECH', 'CF_NEURONS_EXHAUSTED', 'CF_CAPACITY', 'CF_AI_ERROR', 'CF_FREE_BUDGET_GUARD'].includes(code);
    }

    async function synthesizeSpeechFallback(targetWord, session, reason) {
        const transcript = await waitSpeechTranscript(session, 1000);
        if (!transcript) return null;
        const score = bestSpeechScore(targetWord, transcript);
        fallbackUses++;
        console.info('[LDD pronunciation] Browser SpeechRecognition fallback:', reason || 'cloud-error', 'heard=', transcript, 'score=', score);
        return jsonResponse({
            score: score,
            transcript: transcript,
            fallback: 'browser_speech_recognition',
            scoring: 'web-speech-fallback-v1'
        }, 200, { 'X-LDD-Pronunciation-Fallback': 'browser-speech' });
    }

    document.addEventListener('click', function (event) {
        const target = event.target && event.target.closest ? event.target.closest('#word-lookup-mic-btn, .vocab-weekly-pron-mic-btn') : null;
        if (!target) return;
        if (legacySpeechSession && legacySpeechSession.abort) legacySpeechSession.abort();
        legacySpeechSession = startSpeechSession();
    }, true);

    window.fetch = async function lddPronunciationFetch(input, init) {
        const url = requestUrl(input);

        // Đồng bộ ngay cache của bộ định tuyến sau khi RPC báo cáo thành công.
        // Nếu không, cache 60 giây có thể khiến chính học viên vừa báo cáo vẫn bị gửi qua Whisper.
        const isReportRpc = url.includes('/rest/v1/rpc/report_whisper_word');
        const isTeacherSetRpc = url.includes('/rest/v1/rpc/teacher_set_whisper_word');
        if (isReportRpc || isTeacherSetRpc) {
            const rpcBody = parseJsonBody(init);
            const response = await nativeFetch(input, init);
            if (response.ok && rpcBody && rpcBody.p_word) {
                const norm = normalizeWord(rpcBody.p_word);
                if (norm) {
                    const words = azureReportedWords || readCachedAzureReportedWords() || new Set();
                    if (isReportRpc || rpcBody.p_action === 'add') words.add(norm);
                    else if (rpcBody.p_action === 'remove') words.delete(norm);
                    azureReportedWords = words;
                    azureReportedWordsLoadedAt = Date.now();
                    try {
                        window.localStorage.setItem(REPORTED_WORDS_CACHE_KEY, JSON.stringify({
                            at: azureReportedWordsLoadedAt,
                            words: Array.from(words)
                        }));
                    } catch (_) {}
                }
            }
            return response;
        }

        if (shouldSuppressFalseZero(input, init)) {
            blockedFalseZeroWrites++;
            console.info('[LDD pronunciation] Blocked false pron_score=0 after', lastRetryCode || 'retryable error');
            queueMicrotask(rewriteStatusIfNeeded);
            return suppressedProgressResponse();
        }

        if (!url.includes(ENDPOINT_MARKER)) return nativeFetch(input, init);

        const body = parsePronunciationBody(init);
        if (body) {
            let azureRoute = false;
            try {
                azureRoute = await isAzureReportedWord(body.word);
            } catch (error) {
                markRetryable('AZURE_WORD_LIST_UNAVAILABLE', TEMP_MESSAGE);
                return jsonResponse({
                    error: 'Chưa tải được danh sách từ báo cáo để chọn bộ chấm phát âm. Vui lòng thử lại.',
                    code: 'AZURE_WORD_LIST_UNAVAILABLE',
                    retryable: true,
                    no_whisper_fallback: true
                }, 503);
            }
            if (azureRoute) {
                if (legacySpeechSession && legacySpeechSession.abort) legacySpeechSession.abort();
                legacySpeechSession = null;
                return azureResponseForReportedWord(body, init && init.signal);
            }
            try {
                if (await isClearlySilent(body.audio)) {
                    markRetryable('NO_SPEECH', NO_SPEECH_MESSAGE);
                    return localNoSpeechResponse();
                }
            } catch (_) {}
        }

        let response;
        try {
            response = await nativeFetch(input, init);
        } catch (err) {
            const fallback = body ? await synthesizeSpeechFallback(body.word, legacySpeechSession, 'network') : null;
            if (fallback) {
                clearRetryable();
                legacySpeechSession = null;
                return fallback;
            }
            markRetryable('NETWORK_ERROR', TEMP_MESSAGE);
            throw err;
        }

        if (response.ok) {
            clearRetryable();
            if (legacySpeechSession && legacySpeechSession.abort) legacySpeechSession.abort();
            legacySpeechSession = null;
            return response;
        }

        let data = null;
        try { data = await response.clone().json(); } catch (_) {}

        if (body && shouldFallbackStatus(response.status, data)) {
            const fallback = await synthesizeSpeechFallback(body.word, legacySpeechSession, (data && data.code) || ('http-' + response.status));
            if (fallback) {
                clearRetryable();
                legacySpeechSession = null;
                return fallback;
            }
        }

        if (data && data.retryable === true) {
            const code = String(data.code || 'RETRY');
            const message = code === 'UNCERTAIN_SPEECH' ? UNCERTAIN_MESSAGE : (code === 'NO_SPEECH' ? NO_SPEECH_MESSAGE : TEMP_MESSAGE);
            markRetryable(code, message);
        } else {
            markRetryable('SCORING_ERROR', TEMP_MESSAGE);
        }
        return response;
    };

    function chooseMimeType() {
        if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return '';
        const options = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
        for (const type of options) if (MediaRecorder.isTypeSupported(type)) return type;
        return '';
    }

    function blobToDataUrl(blob) {
        return new Promise(function (resolve, reject) {
            const reader = new FileReader();
            reader.onload = function () { resolve(String(reader.result || '')); };
            reader.onerror = function () { reject(reader.error || new Error('read-error')); };
            reader.readAsDataURL(blob);
        });
    }

    function readCachedAzureReportedWords() {
        try {
            const cached = JSON.parse(window.localStorage.getItem(REPORTED_WORDS_CACHE_KEY) || 'null');
            if (!cached || !Array.isArray(cached.words) || !Number.isFinite(cached.at) ||
                Date.now() - cached.at > 10 * 60 * 1000) return null;
            return new Set(cached.words.map(normalizeWord).filter(Boolean));
        } catch (_) {
            return null;
        }
    }

    async function loadAzureReportedWords(force) {
        if (!force && azureReportedWords && Date.now() - azureReportedWordsLoadedAt < REPORTED_WORDS_CACHE_MS) {
            return azureReportedWords;
        }
        if (azureReportedWordsLoading) return azureReportedWordsLoading;

        azureReportedWordsLoading = (async function () {
            const cached = azureReportedWords || readCachedAzureReportedWords();
            const token = getAccessToken();
            if (!token) {
                if (cached) return cached;
                throw Object.assign(new Error('Vui lòng đăng nhập lại để tải danh sách từ báo cáo.'), { code: 'AUTH', status: 401 });
            }
            const url = 'https://' + SUPABASE_REF + '.supabase.co/rest/v1/whisper_word_exclusions?select=word_norm&active=eq.true&limit=500';
            try {
                const response = await nativeFetch(url, {
                    method: 'GET',
                    headers: {
                        'Authorization': 'Bearer ' + token,
                        'apikey': SUPABASE_ANON_KEY
                    },
                    cache: 'no-store'
                });
                if (!response.ok) throw Object.assign(new Error('Không tải được danh sách từ báo cáo.'), {
                    code: 'AZURE_WORD_LIST_UNAVAILABLE', status: response.status
                });
                const rows = await response.json();
                if (!Array.isArray(rows)) throw new Error('Danh sách từ báo cáo không hợp lệ.');
                const words = new Set(rows.map(function (row) { return normalizeWord(row && row.word_norm); }).filter(Boolean));
                azureReportedWords = words;
                azureReportedWordsLoadedAt = Date.now();
                try {
                    window.localStorage.setItem(REPORTED_WORDS_CACHE_KEY, JSON.stringify({
                        at: azureReportedWordsLoadedAt,
                        words: Array.from(words)
                    }));
                } catch (_) {}
                return words;
            } catch (error) {
                if (cached) {
                    azureReportedWords = cached;
                    azureReportedWordsLoadedAt = Date.now();
                    return cached;
                }
                throw error;
            }
        })();

        try {
            return await azureReportedWordsLoading;
        } finally {
            azureReportedWordsLoading = null;
        }
    }

    async function isAzureReportedWord(word) {
        const target = String(word || '').trim();
        // Azure's single-word route accepts one lexical token; phrases remain on the existing route.
        if (!/^[A-Za-z0-9]+(?:['’][A-Za-z]+)*$/.test(target)) return false;
        const words = await loadAzureReportedWords(false);
        return words.has(normalizeWord(target));
    }

    function dataUrlToBlob(value, mimeType) {
        if (value instanceof Blob) return value;
        const raw = String(value || '');
        const match = raw.match(/^data:([^;,]+)?(;base64)?,([\s\S]*)$/i);
        let bytes;
        let type = mimeType || 'audio/webm';
        if (match) {
            type = match[1] || type;
            if (match[2]) {
                const binary = atob(match[3]);
                bytes = new Uint8Array(binary.length);
                for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
            } else {
                bytes = new TextEncoder().encode(decodeURIComponent(match[3]));
            }
        } else {
            const binary = atob(raw.replace(/\s/g, ''));
            bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
        }
        return new Blob([bytes], { type: type });
    }

    async function encodeAzureWavBase64(blob) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) throw Object.assign(new Error('Trình duyệt không hỗ trợ xử lý âm thanh để chấm Azure.'), {
            code: 'AUDIO_CONVERSION_UNSUPPORTED', status: 503
        });
        let context = null;
        try {
            context = new AudioCtx();
            const source = await context.decodeAudioData((await blob.arrayBuffer()).slice(0));
            if (!source || !source.length || !source.numberOfChannels) {
                throw Object.assign(new Error('Không đọc được đoạn ghi âm.'), { code: 'INVALID_AUDIO', status: 422 });
            }
            const inputLength = source.length;
            const channels = [];
            for (let ch = 0; ch < source.numberOfChannels; ch++) channels.push(source.getChannelData(ch));
            const mono = new Float32Array(inputLength);
            for (let i = 0; i < inputLength; i++) {
                let sum = 0;
                for (let ch = 0; ch < channels.length; ch++) sum += channels[ch][i] || 0;
                mono[i] = sum / channels.length;
            }

            const targetRate = 16000;
            const outputLength = Math.max(1, Math.floor(inputLength * targetRate / source.sampleRate));
            const pcmBytes = new Uint8Array(outputLength * 2);
            const pcmView = new DataView(pcmBytes.buffer);
            let sumSquares = 0;
            let peak = 0;
            const ratio = source.sampleRate / targetRate;
            for (let i = 0; i < outputLength; i++) {
                const position = i * ratio;
                const left = Math.min(inputLength - 1, Math.floor(position));
                const right = Math.min(inputLength - 1, left + 1);
                const fraction = position - left;
                const sample = mono[left] * (1 - fraction) + mono[right] * fraction;
                const clipped = Math.max(-1, Math.min(1, sample));
                peak = Math.max(peak, Math.abs(clipped));
                sumSquares += clipped * clipped;
                pcmView.setInt16(i * 2, clipped < 0 ? clipped * 32768 : clipped * 32767, true);
            }
            const rms = Math.sqrt(sumSquares / outputLength);
            const seconds = outputLength / targetRate;
            if (seconds < 0.35 || seconds > 25) {
                throw Object.assign(new Error('Thời lượng ghi âm không hợp lệ.'), { code: 'INVALID_AUDIO', status: 422 });
            }
            if (rms < 0.0045 && peak < 0.02) {
                throw Object.assign(new Error('Không nghe thấy giọng nói. Hãy đọc lại gần micro hơn.'), {
                    code: 'NO_SPEECH', status: 422, retryable: true
                });
            }

            const wav = new Uint8Array(44 + pcmBytes.length);
            const view = new DataView(wav.buffer);
            function writeAscii(offset, value) {
                for (let i = 0; i < value.length; i++) wav[offset + i] = value.charCodeAt(i);
            }
            writeAscii(0, 'RIFF');
            view.setUint32(4, 36 + pcmBytes.length, true);
            writeAscii(8, 'WAVE');
            writeAscii(12, 'fmt ');
            view.setUint32(16, 16, true);
            view.setUint16(20, 1, true);
            view.setUint16(22, 1, true);
            view.setUint32(24, targetRate, true);
            view.setUint32(28, targetRate * 2, true);
            view.setUint16(32, 2, true);
            view.setUint16(34, 16, true);
            writeAscii(36, 'data');
            view.setUint32(40, pcmBytes.length, true);
            wav.set(pcmBytes, 44);

            let binary = '';
            const chunkSize = 0x8000;
            for (let i = 0; i < wav.length; i += chunkSize) {
                binary += String.fromCharCode.apply(null, wav.subarray(i, Math.min(i + chunkSize, wav.length)));
            }
            return btoa(binary);
        } catch (error) {
            if (error && error.code) throw error;
            throw Object.assign(new Error('Không thể chuyển ghi âm sang định dạng Azure.'), {
                code: 'AUDIO_CONVERSION_FAILED', status: 422
            });
        } finally {
            if (context) {
                try { await context.close(); } catch (_) {}
            }
        }
    }

    async function callAzureReportedWord(targetWord, audioInput, signal, mimeType) {
        const token = getAccessToken();
        if (!token) throw Object.assign(new Error('Vui lòng đăng nhập lại.'), { status: 401, code: 'AUTH' });
        const blob = dataUrlToBlob(audioInput, mimeType);
        const audio = await encodeAzureWavBase64(blob);
        let response;
        try {
            response = await nativeFetch(AZURE_ENDPOINT_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + token,
                    'apikey': SUPABASE_ANON_KEY
                },
                body: JSON.stringify({ word: targetWord, audio: audio, mode: 'word' }),
                signal: signal
            });
        } catch (error) {
            throw Object.assign(new Error(error && error.message || 'Không kết nối được Azure.'), {
                code: 'AZURE_NETWORK_ERROR', status: 503, retryable: true
            });
        }
        const data = await response.json().catch(function () { return {}; });
        if (!response.ok || data.error || data.code) {
            throw Object.assign(new Error(data.error || data.message || 'Azure chưa chấm được từ này.'), {
                status: response.status,
                code: data.code || 'AZURE_ERROR',
                retryable: data.retryable === true,
                provider: 'azure'
            });
        }
        return data;
    }

    async function azureResponseForReportedWord(body, signal) {
        try {
            const result = await callAzureReportedWord(body.word, body.audio, signal, body.mimeType);
            clearRetryable();
            if (legacySpeechSession && legacySpeechSession.abort) legacySpeechSession.abort();
            legacySpeechSession = null;
            const rawScore = Number(result.pronunciation_score ?? result.score) || 0;
            return jsonResponse(Object.assign({}, result, {
                provider: 'azure-pronunciation-assessment',
                raw_score: rawScore,
                // Legacy vocabulary screens use score >= 60 as their pass gate.
                // Keep Azure's stricter accepted decision authoritative.
                score: result.accepted === true ? 100 : Math.min(59, Math.max(0, Math.round(rawScore)))
            }), 200, { 'X-LDD-Pronunciation-Provider': 'azure' });
        } catch (error) {
            const code = String(error && error.code || 'AZURE_ERROR');
            const status = Number(error && error.status) || 503;
            const message = code === 'NO_SPEECH' ? NO_SPEECH_MESSAGE : TEMP_MESSAGE;
            markRetryable(code, message);
            if (legacySpeechSession && legacySpeechSession.abort) legacySpeechSession.abort();
            legacySpeechSession = null;
            return jsonResponse({
                error: error && error.message || 'Azure chưa chấm được từ này.',
                code: code,
                retryable: true,
                provider: 'azure',
                no_whisper_fallback: true
            }, status, { 'X-LDD-Pronunciation-Provider': 'azure' });
        }
    }

    async function recordGateClip(isCancelled) {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
            throw Object.assign(new Error('unsupported'), { code: 'unsupported' });
        }
        let stream;
        try {
            stream = await navigator.mediaDevices.getUserMedia({
                audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
            });
        } catch (err) {
            const name = String(err && err.name || '');
            const code = name === 'NotAllowedError' || name === 'SecurityError' ? 'denied'
                : (name === 'NotFoundError' ? 'no-mic' : 'error');
            throw Object.assign(err || new Error(code), { code: code });
        }
        if (isCancelled && isCancelled()) {
            stream.getTracks().forEach(function (t) { try { t.stop(); } catch (_) {} });
            throw Object.assign(new Error('cancelled'), { code: 'cancelled' });
        }

        activeGateStream = stream;
        let recorder = null;
        let audioContext = null;
        let analyser = null;
        let interval = null;
        let hardTimer = null;
        try {
            const mimeType = chooseMimeType();
            recorder = mimeType ? new MediaRecorder(stream, { mimeType: mimeType }) : new MediaRecorder(stream);
            activeGateRecorder = recorder;
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) {
                try {
                    audioContext = new AudioCtx();
                    const source = audioContext.createMediaStreamSource(stream);
                    analyser = audioContext.createAnalyser();
                    analyser.fftSize = 1024;
                    source.connect(analyser);
                    if (audioContext.state === 'suspended') audioContext.resume().catch(function () {});
                } catch (_) {
                    analyser = null; // The recorder still works without WebAudio/VAD.
                }
            }
            const chunks = [];
            const started = Date.now();
            return await new Promise(function (resolve, reject) {
                let settled = false;
                let voiceFrames = 0;
                let lastVoiceAt = 0;
                function stopRecording() {
                    try { if (recorder.state !== 'inactive') recorder.stop(); } catch (_) {}
                }
                recorder.ondataavailable = function (event) {
                    if (event.data && event.data.size) chunks.push(event.data);
                };
                recorder.onerror = function () {
                    if (settled) return;
                    settled = true;
                    stopRecording();
                    reject(Object.assign(new Error('record-error'), { code: 'error' }));
                };
                recorder.onstop = function () {
                    if (settled) return;
                    settled = true;
                    const type = recorder.mimeType || mimeType || (chunks[0] && chunks[0].type) || 'audio/webm';
                    const blob = new Blob(chunks, { type: type });
                    if (!blob.size) reject(Object.assign(new Error('no-speech'), { code: 'no-speech' }));
                    else resolve({ blob: blob, mimeType: type });
                };
                try { recorder.start(); }
                catch (err) { settled = true; reject(err); return; }
                // Single-word flashcards: stop after the learner finishes speaking.
                // Fall back to a bounded clip on browsers without WebAudio.
                hardTimer = setTimeout(stopRecording, RECORD_MAX_MS);
                if (analyser) {
                    const samples = new Float32Array(analyser.fftSize);
                    const bytes = new Uint8Array(analyser.fftSize);
                    interval = setInterval(function () {
                        if (recorder.state !== 'recording') return;
                        const now = Date.now();
                        try {
                            let rms = 0, peak = 0;
                            if (analyser.getFloatTimeDomainData) {
                                analyser.getFloatTimeDomainData(samples);
                                for (let i = 0; i < samples.length; i += 4) {
                                    const value = Math.abs(samples[i]);
                                    rms += value * value;
                                    peak = Math.max(peak, value);
                                }
                            } else {
                                analyser.getByteTimeDomainData(bytes);
                                for (let i = 0; i < bytes.length; i += 4) {
                                    const value = Math.abs((bytes[i] - 128) / 128);
                                    rms += value * value;
                                    peak = Math.max(peak, value);
                                }
                            }
                            rms = Math.sqrt(rms / (samples.length / 4));
                            if (rms > 0.008 || peak > 0.035) {
                                voiceFrames++;
                                lastVoiceAt = now;
                            }
                            if (voiceFrames >= 2 && now - started >= RECORD_MIN_MS &&
                                now - lastVoiceAt >= RECORD_SILENCE_MS) stopRecording();
                        } catch (_) { /* use the hard timeout */ }
                    }, 75);
                }
            });
        } finally {
            if (interval) clearInterval(interval);
            if (hardTimer) clearTimeout(hardTimer);
            if (audioContext) { try { await audioContext.close(); } catch (_) {} }
            stream.getTracks().forEach(function (t) { try { t.stop(); } catch (_) {} });
            if (activeGateStream === stream) activeGateStream = null;
            if (activeGateRecorder === recorder) activeGateRecorder = null;
        }
    }

    async function callCloudflareDirect(targetWord, clip, signal) {
        const token = getAccessToken();
        if (!token) throw Object.assign(new Error('Vui lòng đăng nhập lại.'), { status: 401, code: 'AUTH' });
        const audio = await blobToDataUrl(clip.blob);
        if (await isClearlySilent(audio)) {
            throw Object.assign(new Error('no-speech'), { status: 422, code: 'NO_SPEECH', retryable: true });
        }
        let response;
        try {
            response = await nativeFetch(ENDPOINT_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + token,
                    'apikey': SUPABASE_ANON_KEY
                },
                body: JSON.stringify({ word: targetWord, audio: audio, mimeType: clip.mimeType, fast_word: true }),
                signal: signal
            });
        } catch (err) {
            throw Object.assign(new Error(err && err.message || 'network'), { code: 'NETWORK', status: 0 });
        }
        const data = await response.json().catch(function () { return {}; });
        if (!response.ok || data.error) {
            throw Object.assign(new Error(data.error || ('Cloudflare pronunciation HTTP ' + response.status)), {
                status: response.status,
                code: data.code || 'CF_ERROR',
                retryable: data.retryable === true
            });
        }
        return data;
    }

    function stopGate() {
        gateSequence++;
        if (activeGateController) {
            try { activeGateController.abort(); } catch (_) {}
            activeGateController = null;
        }
        if (activeGateSpeech && activeGateSpeech.abort) activeGateSpeech.abort();
        activeGateSpeech = null;
        if (activeGateRecorder) {
            try { if (activeGateRecorder.state !== 'inactive') activeGateRecorder.stop(); } catch (_) {}
            activeGateRecorder = null;
        }
        if (activeGateStream) {
            activeGateStream.getTracks().forEach(function (t) { try { t.stop(); } catch (_) {} });
            activeGateStream = null;
        }
    }

    async function finishGateFromSpeech(targetWord, callbacks, speechSession, errorCode) {
        const transcript = await waitSpeechTranscript(speechSession, 4100);
        if (!transcript) {
            callbacks.onError && callbacks.onError(errorCode || 'no-speech');
            return;
        }
        fallbackUses++;
        if (browserIsMatch(transcript, targetWord)) callbacks.onMatch && callbacks.onMatch(transcript);
        else callbacks.onMismatch && callbacks.onMismatch(transcript);
    }

    async function gateListen(targetWord, callbacks) {
        callbacks = callbacks || {};
        stopGate();
        const currentSequence = gateSequence;
        const isCurrent = function () { return currentSequence === gateSequence; };
        let azureRoute = false;
        try {
            azureRoute = await isAzureReportedWord(targetWord);
        } catch (_) {
            if (isCurrent()) callbacks.onError && callbacks.onError('error');
            if (isCurrent()) callbacks.onEnd && callbacks.onEnd();
            return;
        }
        const canCloud = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
        if ((!canCloud && !SR) || (azureRoute && !canCloud)) {
            callbacks.onError && callbacks.onError('unsupported');
            callbacks.onEnd && callbacks.onEnd();
            return;
        }

        // When the cloud service is temporarily down, use browser ASR only for
        // ordinary Whisper words. Reported words must stay on Azure.
        if (!canCloud || (!azureRoute && SR && Date.now() < cloudCooldownUntil)) {
            const speechOnly = startSpeechSession();
            activeGateSpeech = speechOnly;
            try {
                if (speechOnly) {
                    const transcript = await waitSpeechTranscript(speechOnly, 4100);
                    if (!isCurrent()) return;
                    if (!transcript) callbacks.onError && callbacks.onError('no-speech');
                    else if (browserIsMatch(transcript, targetWord)) callbacks.onMatch && callbacks.onMatch(transcript);
                    else callbacks.onMismatch && callbacks.onMismatch(transcript);
                } else if (isCurrent()) callbacks.onError && callbacks.onError('error');
            } finally {
                if (speechOnly && speechOnly.abort) speechOnly.abort();
                if (activeGateSpeech === speechOnly) activeGateSpeech = null;
                if (isCurrent()) callbacks.onEnd && callbacks.onEnd();
            }
            return;
        }

        try {
            try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (_) {}
            const clip = await recordGateClip(function () { return !isCurrent(); });
            if (!isCurrent()) return;
            const controller = new AbortController();
            activeGateController = controller;
            const timeout = setTimeout(function () { controller.abort(); }, 11500);
            let result;
            try {
                result = azureRoute
                    ? await callAzureReportedWord(targetWord, clip.blob, controller.signal, clip.mimeType)
                    : await callCloudflareDirect(targetWord, clip, controller.signal);
            } finally {
                clearTimeout(timeout);
                if (activeGateController === controller) activeGateController = null;
            }
            if (!isCurrent()) return;
            cloudCooldownUntil = 0;
            if (azureRoute && legacySpeechSession && legacySpeechSession.abort) legacySpeechSession.abort();
            if (azureRoute) legacySpeechSession = null;
            const score = Math.max(0, Math.min(100, Math.round(Number(result.score) || 0)));
            const heard = String(result.transcript || '');
            const passed = azureRoute ? result.accepted === true : score >= PASS_SCORE;
            if (passed) callbacks.onMatch && callbacks.onMatch(heard);
            else callbacks.onMismatch && callbacks.onMismatch(heard);
        } catch (err) {
            if (!isCurrent()) return;
            if (azureRoute && legacySpeechSession && legacySpeechSession.abort) legacySpeechSession.abort();
            if (azureRoute) legacySpeechSession = null;
            const status = Number(err && err.status || 0);
            const code = String(err && err.code || '');
            if (code === 'cancelled') return;
            if (!azureRoute && SR && (status === 408 || status === 429 || status >= 500 ||
                       code === 'NETWORK' || (err && err.name === 'AbortError'))) {
                cloudCooldownUntil = Date.now() + 20000;
            }
            // Transient network faults should never disable pronunciation for an
            // entire Unit. The student can retry or use the browser fallback.
            const errorCode = ['denied', 'no-mic', 'unsupported'].includes(code) ? code
                : (code === 'NO_SPEECH' || code === 'no-speech' ? 'no-speech' : 'error');
            callbacks.onError && callbacks.onError(errorCode);
        } finally {
            if (isCurrent()) callbacks.onEnd && callbacks.onEnd();
        }
    }

    window.pronounceGate = {
        supported: !!((navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder) || SR),
        primary: 'azure-for-reported-words-cloudflare-whisper-otherwise',
        fallback: SR ? 'browser-speech-recognition-for-nonreported-words' : null,
        listen: function (targetWord, callbacks) { gateListen(targetWord, callbacks); },
        stop: stopGate,
        isMatch: browserIsMatch
    };

    function rewriteStatusIfNeeded() {
        if (!retryActive()) return;
        const message = lastRetryMessage || TEMP_MESSAGE;
        const nodes = document.querySelectorAll('.word-lookup-pronounce-status, .vocab-weekly-pron-status');
        nodes.forEach(function (el) {
            const text = String(el.textContent || '');
            const looksLikeLegacyFailure =
                text.includes('Có lỗi khi chấm phát âm') ||
                text.includes('Không thể chấm phát âm lúc này') ||
                text.includes('bỏ qua, sẽ tính lại') ||
                /(^|\s)0\s*%/.test(text) ||
                /(^|\s)0\s*\/\s*100/.test(text) ||
                /(^|\s)0\s*điểm/i.test(text);
            if (looksLikeLegacyFailure) {
                el.textContent = message;
                el.classList.add('word-lookup-pronounce-wrong');
            }
        });
    }

    const observer = new MutationObserver(rewriteStatusIfNeeded);
    observer.observe(document.documentElement, { childList: true, characterData: true, subtree: true });

    window.LDDPronunciationFix = {
        version: '3.0',
        endpoint: ENDPOINT_MARKER,
        primary: 'azure-for-reported-words-cloudflare-whisper-otherwise',
        fallback: SR ? 'browser-speech-recognition-for-nonreported-words' : null,
        passScore: PASS_SCORE,
        isRetryActive: retryActive,
        getLastRetryCode: function () { return lastRetryCode; },
        getBlockedFalseZeroWrites: function () { return blockedFalseZeroWrites; },
        getFallbackUses: function () { return fallbackUses; },
        markReportedWord: function (word) {
            const norm = normalizeWord(word);
            if (!norm) return false;
            const words = azureReportedWords || readCachedAzureReportedWords() || new Set();
            words.add(norm);
            azureReportedWords = words;
            azureReportedWordsLoadedAt = Date.now();
            try {
                window.localStorage.setItem(REPORTED_WORDS_CACHE_KEY, JSON.stringify({
                    at: azureReportedWordsLoadedAt,
                    words: Array.from(words)
                }));
            } catch (_) {}
            return true;
        }
    };
})();
