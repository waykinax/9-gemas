(function (global) {
    'use strict';

    const DEMO_STORAGE_KEYS = {
        redDeck: '9gemas_demo_deck_red',
        blueDeck: '9gemas_demo_deck_blue'
    };

    const DEMO_SPEEDS = [0.25, 0.5, 1, 2, 4];
    const DEMO_FIXED_GEMS = [
        { id: 'rojo', name: 'Rubí', pts: 1, type: 'primary', desc: '+1⚡ al atacar' },
        { id: 'marron', name: 'Cuarzo', pts: 1, type: 'special', desc: 'Iguala al mayor' },
        { id: 'azul', name: 'Zafiro', pts: 1, type: 'primary', desc: '+1⚡ al robar' },
        { id: 'amarillo', name: 'Topacio', pts: 1, type: 'primary', desc: '+1⚡ al recup.' },
        { id: 'violeta', name: 'Amatista', pts: 2, type: 'secondary', desc: '+1⚡ jugar/0⚡ ver' },
        { id: 'naranja', name: 'Ámbar', pts: 1, type: 'secondary', desc: 'Max 4⚡ energía' },
        { id: 'blanco', name: 'Diamante', pts: 0, protected: true, type: 'special', desc: 'Protegida/x2 stats' },
        { id: 'negro', name: 'Ónix', pts: 1, type: 'special', desc: '+1⚡ descartar' },
        { id: 'verde', name: 'Esmeralda', pts: 1, type: 'secondary', desc: 'Recupera y roba' }
    ];

    const DEMO_SLOTS = [
        { val: 5, label: 'Valor 5 (#1)' },
        { val: 5, label: 'Valor 5 (#2)' },
        { val: 6, label: 'Valor 6 (#1)' },
        { val: 6, label: 'Valor 6 (#2)' },
        { val: 7, label: 'Valor 7 (#1)' },
        { val: 7, label: 'Valor 7 (#2)' },
        { val: 8, label: 'Valor 8 (#1)' },
        { val: 8, label: 'Valor 8 (#2)' },
        { val: 9, label: 'Valor 9 (#1)' }
    ];

    const DEMO_MINOR_COUNTS = { 0: 1, 1: 2, 2: 2, 3: 2, 4: 2 };
    const DEMO_MAX_STEPS = 28;

    let isDemoActive = false;
    let isDemoPaused = false;
    let isDemoStepAnimating = false;
    let demoSpeedIndex = 2; // 1x
    let demoStepIndex = 0;
    let demoIntervalId = null;
    let demoAnimTimers = [];
    let editingDemoPlayer = 'red';
    let savedNormalSnapshot = null;

    function cloneValue(obj) {
        return JSON.parse(JSON.stringify(obj));
    }

    function getCatalogVersion() {
        return (typeof TCG_CATALOG_VERSION !== 'undefined') ? TCG_CATALOG_VERSION : 'default-v1';
    }

    function getGemTypesList() {
        if (typeof ACTIVE_TCG_GEM_TYPES_LIST !== 'undefined' && Array.isArray(ACTIVE_TCG_GEM_TYPES_LIST)) {
            return ACTIVE_TCG_GEM_TYPES_LIST;
        }
        return [
            { id: 'rojo', name: 'Rubí (Rojo)', short: 'Rubí', icon: '🔴' },
            { id: 'azul', name: 'Zafiro (Azul)', short: 'Zafiro', icon: '🔵' },
            { id: 'amarillo', name: 'Topacio (Amarillo)', short: 'Topacio', icon: '🟡' },
            { id: 'verde', name: 'Esmeralda (Verde)', short: 'Esmeralda', icon: '🟢' },
            { id: 'naranja', name: 'Ámbar (Naranja)', short: 'Ámbar', icon: '🟠' },
            { id: 'violeta', name: 'Amatista (Violeta)', short: 'Amatista', icon: '🟣' },
            { id: 'blanco', name: 'Diamante (Blanco)', short: 'Diamante', icon: '⚪' },
            { id: 'negro', name: 'Ónix (Negro)', short: 'Ónix', icon: '⚫' },
            { id: 'marron', name: 'Cuarzo (Marrón)', short: 'Cuarzo', icon: '🟤' }
        ];
    }

    function formatSpeedLabel(speed) {
        return `${String(speed).replace('.', ',')}x`;
    }

    function getCurrentSpeed() {
        return DEMO_SPEEDS[demoSpeedIndex] || 1;
    }

    function getStepIntervalMs() {
        const baseMs = 1100;
        return Math.max(240, Math.round(baseMs / getCurrentSpeed()));
    }

    function getScaledAnimMs(baseMs) {
        const speed = getCurrentSpeed();
        return Math.max(90, Math.round(baseMs / Math.max(0.5, Math.min(2.5, speed))));
    }

    function scheduleDemoTimer(fn, delayMs) {
        const id = setTimeout(() => {
            demoAnimTimers = demoAnimTimers.filter(t => t !== id);
            fn();
        }, delayMs);
        demoAnimTimers.push(id);
        return id;
    }

    function clearDemoTimers() {
        demoAnimTimers.forEach(id => clearTimeout(id));
        demoAnimTimers = [];
        isDemoStepAnimating = false;
        document.querySelectorAll('.flying-projectile.demo-projectile').forEach(el => el.remove());
    }

    function clampDemoEnergy(value, maxVal) {
        const cap = (typeof maxVal === 'number' && !Number.isNaN(maxVal)) ? Math.max(0, maxVal) : 4;
        const num = (typeof value === 'number' && !Number.isNaN(value)) ? value : 0;
        return Math.max(0, Math.min(cap, num));
    }

    function setDemoEnergy(stateObj, nextEnergy, nextMaxEnergy) {
        if (!stateObj) return 0;
        if (typeof nextMaxEnergy === 'number' && !Number.isNaN(nextMaxEnergy)) {
            stateObj.maxEnergy = Math.max(1, nextMaxEnergy);
        }
        const maxCap = typeof stateObj.maxEnergy === 'number' ? stateObj.maxEnergy : 4;
        const clamped = clampDemoEnergy(nextEnergy, maxCap);
        stateObj.currentEnergy = clamped;
        stateObj.maxEnergy = maxCap;
        global.currentEnergy = clamped;
        global.maxEnergy = maxCap;
        return clamped;
    }

    function adjustDemoEnergy(stateObj, delta) {
        if (!stateObj) return 0;
        const base = typeof global.currentEnergy === 'number'
            ? global.currentEnergy
            : (typeof stateObj.currentEnergy === 'number' ? stateObj.currentEnergy : 0);
        const cap = typeof global.maxEnergy === 'number'
            ? global.maxEnergy
            : (typeof stateObj.maxEnergy === 'number' ? stateObj.maxEnergy : 4);
        stateObj.maxEnergy = cap;
        return setDemoEnergy(stateObj, base + (typeof delta === 'number' ? delta : 0), cap);
    }

    function clearDemoLoop() {
        if (demoIntervalId !== null) {
            clearInterval(demoIntervalId);
            demoIntervalId = null;
        }
        clearDemoTimers();
    }

    function startDemoLoop() {
        clearDemoLoop();
        if (!isDemoActive || isDemoPaused) return;
        demoIntervalId = setInterval(() => {
            if (!isDemoActive || isDemoPaused) {
                clearDemoLoop();
                return;
            }
            if (isDemoStepAnimating) return;
            try {
                executeDemoTurnStep();
            } catch (err) {
                isDemoStepAnimating = false;
                console.error('Error en paso de Demo IA vs IA:', err);
            }
        }, getStepIntervalMs());
    }

    function getDemoStorageKey(player) {
        return player === 'blue' ? DEMO_STORAGE_KEYS.blueDeck : DEMO_STORAGE_KEYS.redDeck;
    }

    function buildDefaultDemoDeckConfig(player, submode = 'preset') {
        const usedPresetIds = new Set();
        return DEMO_SLOTS.map((slot, idx) => {
            if (submode === 'preset' && typeof global.getPresetOptionsForValue === 'function') {
                const pool = global.getPresetOptionsForValue(slot.val) || [];
                const rotated = pool.length > 0
                    ? pool.map((_, i) => pool[(i + (player === 'blue' ? 1 : 0) + idx) % pool.length])
                    : [];
                const chosen = rotated.find(opt => !usedPresetIds.has(opt.id)) || pool[0];
                if (chosen) {
                    usedPresetIds.add(chosen.id);
                    return {
                        val: slot.val,
                        minorVal: idx % 5,
                        specialDir: ['top', 'right', 'bottom', 'left'][idx % 4],
                        presetId: chosen.id,
                        energyCost: chosen.energyCost,
                        powerCondition: chosen.powerCondition,
                        powerEffect: chosen.powerEffect,
                        targetGemId: chosen.targetGemId || null
                    };
                }
            }

            const gems = DEMO_FIXED_GEMS;
            const g = gems[(idx + (player === 'blue' ? 3 : 0)) % gems.length];
            const cond = idx % 2 === 0 ? 'none' : gems[(idx + 1) % gems.length].id;
            return {
                val: slot.val,
                minorVal: idx % 5,
                specialDir: ['top', 'right', 'bottom', 'left'][idx % 4],
                powerCondition: cond,
                powerEffect: g.id,
                energyCost: 2,
                targetGemId: null
            };
        });
    }

    function getDemoDeckConfig(player) {
        const key = getDemoStorageKey(player);
        const raw = localStorage.getItem(key);
        const fallbackSubmode = (typeof global.getTCGSubmode === 'function') ? global.getTCGSubmode() : 'preset';

        if (raw) {
            try {
                const parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.slots) && parsed.slots.length === DEMO_SLOTS.length) {
                    const mode = parsed.submode === 'custom' ? 'custom' : 'preset';
                    const validVersion = parsed.version === getCatalogVersion();
                    const presetsOk = mode !== 'preset' || parsed.slots.every((item, idx) => {
                        const expectedVal = DEMO_SLOTS[idx].val;
                        return typeof global.isValidPresetIdForValue === 'function'
                            ? global.isValidPresetIdForValue(expectedVal, item && item.presetId)
                            : Boolean(item && item.presetId);
                    });

                    if (validVersion && presetsOk) {
                        return {
                            submode: mode,
                            slots: parsed.slots.map((item, idx) => {
                                const slotVal = DEMO_SLOTS[idx].val;
                                if (mode === 'preset' && typeof global.resolvePresetCardConfig === 'function') {
                                    const fresh = global.resolvePresetCardConfig(slotVal, item.presetId);
                                    return {
                                        val: slotVal,
                                        minorVal: typeof item.minorVal === 'number' ? item.minorVal : 2,
                                        specialDir: item.specialDir || 'top',
                                        presetId: fresh.id,
                                        energyCost: fresh.energyCost,
                                        powerCondition: fresh.powerCondition,
                                        powerEffect: fresh.powerEffect,
                                        targetGemId: fresh.targetGemId || null
                                    };
                                }
                                return {
                                    val: slotVal,
                                    minorVal: typeof item.minorVal === 'number' ? item.minorVal : 2,
                                    specialDir: item.specialDir || 'top',
                                    powerCondition: item.powerCondition || 'none',
                                    powerEffect: item.powerEffect || 'rojo',
                                    energyCost: typeof item.energyCost === 'number' ? item.energyCost : 2,
                                    targetGemId: item.targetGemId || null
                                };
                            })
                        };
                    }
                }
            } catch (e) {}
        }

        const freshSlots = buildDefaultDemoDeckConfig(player, fallbackSubmode);
        const payload = {
            version: getCatalogVersion(),
            submode: fallbackSubmode,
            slots: freshSlots
        };
        localStorage.setItem(key, JSON.stringify(payload));
        return payload;
    }

    function makeCard(val, minorVal, specialDir, powerCondition = 'none', powerEffect = 'rojo', energyCost = 2, targetGemId = null) {
        const c = {
            val,
            top: val,
            right: val,
            bottom: val,
            left: val,
            specialDir,
            powerCondition,
            powerEffect,
            energyCost,
            targetGemId
        };
        c[specialDir] = minorVal;
        return c;
    }

    function materializeDemoCards(player) {
        const config = getDemoDeckConfig(player);
        return config.slots.map((item, idx) => {
            const slotVal = item.val || DEMO_SLOTS[idx].val;
            const minorVal = typeof item.minorVal === 'number' ? item.minorVal : 2;
            const specialDir = item.specialDir || 'top';

            let powerCondition = item.powerCondition || 'none';
            let powerEffect = item.powerEffect || 'rojo';
            let energyCost = typeof item.energyCost === 'number' ? item.energyCost : 2;
            let targetGemId = item.targetGemId || null;

            if (config.submode === 'preset' && typeof global.resolvePresetCardConfig === 'function') {
                const fresh = global.resolvePresetCardConfig(slotVal, item.presetId);
                powerCondition = fresh.powerCondition;
                powerEffect = fresh.powerEffect;
                energyCost = fresh.energyCost;
                targetGemId = fresh.targetGemId || null;
            }

            return makeCard(slotVal, minorVal, specialDir, powerCondition, powerEffect, energyCost, targetGemId);
        });
    }

    function createFixedDemoInitialState() {
        const redCards = materializeDemoCards('red');
        const blueCards = materializeDemoCards('blue');

        const redHand = redCards.slice(0, 5);
        const redDeck = redCards.slice(5);
        const blueHand = blueCards.slice(0, 5);
        const blueDeck = blueCards.slice(5);

        if (redHand.length === 0) redHand.push(makeCard(6, 1, 'left', 'none', 'marron', 2));
        if (blueHand.length === 0) blueHand.push(makeCard(5, 2, 'top', 'none', 'rojo', 2));
        if (redDeck.length === 0) redDeck.push(makeCard(8, 3, 'left', 'none', 'verde', 2));
        if (blueDeck.length === 0) blueDeck.push(makeCard(7, 2, 'right', 'none', 'amarillo', 2));

        const initialBoard = Array(9).fill(null);
        initialBoard[4] = {
            ...makeCard(4, 4, 'top', 'none', 'violeta', 2),
            owner: 'blue',
            gemRevealed: { ...DEMO_FIXED_GEMS[4] },
            isProtected: false
        };

        const initialRevealed = Array(9).fill(false);
        initialRevealed[4] = true;
        initialRevealed[1] = true;

        return {
            gameMode: 'demo',
            board: initialBoard,
            revealedBoardGems: initialRevealed,
            gems: DEMO_FIXED_GEMS.map(g => ({ ...g })),
            turn: 'red',
            currentEnergy: 4,
            maxEnergy: 4,
            hands: { red: redHand, blue: blueHand },
            decks: { red: redDeck, blue: blueDeck },
            discards: {
                red: [makeCard(5, 1, 'left', 'none', 'amarillo', 2)],
                blue: [makeCard(5, 2, 'right', 'none', 'rojo', 2)]
            },
            lastLog: '🧪 Demo Regresión IA vs IA iniciada.'
        };
    }

    function syncDemoGlobals(stateObj) {
        const maxCap = typeof stateObj.maxEnergy === 'number' ? stateObj.maxEnergy : 4;
        const curEnergy = clampDemoEnergy(stateObj.currentEnergy, maxCap);
        stateObj.maxEnergy = maxCap;
        stateObj.currentEnergy = curEnergy;
        stateObj.gameMode = 'demo';

        global.gameMode = 'demo';
        global.board = stateObj.board.map(c => c ? { ...c, gemRevealed: c.gemRevealed ? { ...c.gemRevealed } : null } : null);
        global.revealedBoardGems = stateObj.revealedBoardGems.slice();
        global.gems = stateObj.gems.map(g => ({ ...g }));
        global.turn = stateObj.turn || 'red';
        global.currentEnergy = curEnergy;
        global.maxEnergy = maxCap;
        global.hands = {
            red: (stateObj.hands && Array.isArray(stateObj.hands.red)) ? stateObj.hands.red.map(c => ({ ...c })) : [],
            blue: (stateObj.hands && Array.isArray(stateObj.hands.blue)) ? stateObj.hands.blue.map(c => ({ ...c })) : []
        };
        global.decks = {
            red: (stateObj.decks && Array.isArray(stateObj.decks.red)) ? stateObj.decks.red.map(c => ({ ...c })) : [],
            blue: (stateObj.decks && Array.isArray(stateObj.decks.blue)) ? stateObj.decks.blue.map(c => ({ ...c })) : []
        };
        global.discards = {
            red: (stateObj.discards && Array.isArray(stateObj.discards.red)) ? stateObj.discards.red.map(c => ({ ...c })) : [],
            blue: (stateObj.discards && Array.isArray(stateObj.discards.blue)) ? stateObj.discards.blue.map(c => ({ ...c })) : []
        };
        if (typeof global.refreshPermanentBoardPowers === 'function') {
            global.refreshPermanentBoardPowers(global.board, {
                decks: global.decks,
                hands: global.hands,
                discards: global.discards
            });
        }
    }

    function pullDemoGlobalsBack(stateObj) {
        stateObj.board = global.board.map(c => c ? { ...c, gemRevealed: c.gemRevealed ? { ...c.gemRevealed } : null } : null);
        stateObj.revealedBoardGems = global.revealedBoardGems.slice();
        stateObj.gems = global.gems.map(g => ({ ...g }));
        stateObj.turn = global.turn;
        const maxCap = typeof global.maxEnergy === 'number'
            ? global.maxEnergy
            : (typeof stateObj.maxEnergy === 'number' ? stateObj.maxEnergy : 4);
        stateObj.maxEnergy = maxCap;
        stateObj.currentEnergy = clampDemoEnergy(global.currentEnergy, maxCap);
        stateObj.hands = {
            red: (global.hands.red || []).map(c => ({ ...c })),
            blue: (global.hands.blue || []).map(c => ({ ...c }))
        };
        stateObj.decks = {
            red: (global.decks.red || []).map(c => ({ ...c })),
            blue: (global.decks.blue || []).map(c => ({ ...c }))
        };
        stateObj.discards = {
            red: (global.discards.red || []).map(c => ({ ...c })),
            blue: (global.discards.blue || []).map(c => ({ ...c }))
        };
    }

    function applyDemoStateToGame(stateObj, logMsg) {
        syncDemoGlobals(stateObj);
        global.selectedCard = null;
        global.selectedHandIndex = null;
        global.selectedBoardIndex = null;
        global.isInspectMode = false;

        const msg = logMsg || stateObj.lastLog || '';
        stateObj.lastLog = msg;
        stateObj.gameMode = 'demo';

        if (typeof global.syncDemoStateToEngine === 'function') {
            global.syncDemoStateToEngine({
                ...stateObj,
                gameMode: 'demo',
                lastLog: msg
            });
            return;
        }

        if (msg) {
            global.lastLog = msg;
            if (Array.isArray(global.actionLogHistory)) {
                global.actionLogHistory.unshift(msg);
                if (global.actionLogHistory.length > 15) global.actionLogHistory.pop();
            }
            const logEl = document.getElementById('log-message');
            if (logEl) logEl.innerText = msg;
        }

        if (typeof global.render === 'function') {
            global.render();
        }
    }

    function animateDemoCardDeploy(player, handIdx, targetCellIdx, onComplete) {
        const gridEl = document.getElementById('dynamic-grid');
        const handEl = document.getElementById(`hand-${player}`);
        const targetNode = (gridEl && gridEl.children) ? gridEl.children[targetCellIdx] : null;
        const sourceNode = (handEl && handEl.children && handIdx >= 0) ? handEl.children[handIdx] : null;

        if (!gridEl || !targetNode || !sourceNode) {
            onComplete();
            return;
        }

        isDemoStepAnimating = true;
        if (typeof global.playSound === 'function') global.playSound('fly');

        const srcRect = sourceNode.getBoundingClientRect();
        const dstRect = targetNode.getBoundingClientRect();
        const gridRect = gridEl.getBoundingClientRect();

        if (srcRect.width === 0 || dstRect.width === 0) {
            isDemoStepAnimating = false;
            onComplete();
            return;
        }

        const flightMs = getScaledAnimMs(280);
        const settleMs = getScaledAnimMs(120);

        const proj = document.createElement('div');
        proj.className = `flying-projectile demo-projectile card-${player}`;
        proj.style.width = `${Math.max(36, Math.round(dstRect.width * 0.72))}px`;
        proj.style.height = `${Math.max(44, Math.round(dstRect.height * 0.72))}px`;
        proj.style.transition = `transform ${flightMs}ms cubic-bezier(0.22, 1, 0.36, 1), opacity ${flightMs}ms ease`;
        proj.innerHTML = `<span style="font-size: 0.85rem; font-weight: 900; color: white;">🃏</span>`;
        proj.style.left = `${srcRect.left - gridRect.left}px`;
        proj.style.top = `${srcRect.top - gridRect.top}px`;
        proj.style.transform = `translate(0px, 0px) scale(0.92)`;
        gridEl.appendChild(proj);

        const dx = (dstRect.left - srcRect.left) + (dstRect.width - srcRect.width) * 0.14;
        const dy = (dstRect.top - srcRect.top) + (dstRect.height - srcRect.height) * 0.14;

        void proj.offsetWidth;
        proj.style.transform = `translate(${dx}px, ${dy}px) scale(1.04)`;

        scheduleDemoTimer(() => {
            proj.remove();
            if (!isDemoActive) {
                isDemoStepAnimating = false;
                return;
            }
            onComplete();
            const landedNode = (gridEl.children && gridEl.children[targetCellIdx]) ? gridEl.children[targetCellIdx] : targetNode;
            if (landedNode) {
                landedNode.classList.remove('anim-card-deploy');
                void landedNode.offsetWidth;
                landedNode.classList.add('anim-card-deploy');
            }
            scheduleDemoTimer(() => {
                isDemoStepAnimating = false;
            }, settleMs);
        }, flightMs);
    }

    function animateDemoAttack(player, fromIdx, targetIdx, onApplyCapture) {
        const gridEl = document.getElementById('dynamic-grid');
        const attackerNode = (gridEl && gridEl.children) ? gridEl.children[fromIdx] : null;
        const targetNode = (gridEl && gridEl.children) ? gridEl.children[targetIdx] : null;

        isDemoStepAnimating = true;

        const finishImpact = () => {
            if (!isDemoActive) {
                isDemoStepAnimating = false;
                return;
            }
            onApplyCapture();
            const postTargetNode = (gridEl && gridEl.children) ? gridEl.children[targetIdx] : targetNode;
            if (typeof global.playSound === 'function') global.playSound('hit');
            if (typeof global.triggerVibrate === 'function') global.triggerVibrate(50);

            const gameContainer = document.getElementById('game-container');
            if (gameContainer) {
                gameContainer.classList.remove('screen-shake');
                void gameContainer.offsetWidth;
                gameContainer.classList.add('screen-shake');
                scheduleDemoTimer(() => gameContainer.classList.remove('screen-shake'), getScaledAnimMs(280));
            }

            if (postTargetNode) {
                postTargetNode.classList.remove('anim-target-hit');
                void postTargetNode.offsetWidth;
                postTargetNode.classList.add('anim-target-hit');
                if (typeof global.spawnConquestParticles === 'function') {
                    global.spawnConquestParticles(postTargetNode, player);
                }
                scheduleDemoTimer(() => postTargetNode.classList.remove('anim-target-hit'), getScaledAnimMs(340));
            }

            scheduleDemoTimer(() => {
                isDemoStepAnimating = false;
            }, getScaledAnimMs(140));
        };

        if (!gridEl || !attackerNode || !targetNode) {
            finishImpact();
            return;
        }

        const attackerRect = attackerNode.getBoundingClientRect();
        const targetRect = targetNode.getBoundingClientRect();
        const gridRect = gridEl.getBoundingClientRect();

        if (attackerRect.width === 0 || targetRect.width === 0) {
            finishImpact();
            return;
        }

        const flightMs = getScaledAnimMs(320);
        if (typeof global.playSound === 'function') global.playSound('fly');

        const proj = document.createElement('div');
        proj.className = `flying-projectile demo-projectile card-${player}`;
        proj.style.transition = `transform ${flightMs}ms cubic-bezier(0.22, 1, 0.36, 1), opacity ${flightMs}ms ease`;
        proj.innerHTML = `<span style="font-size: 0.9rem; font-weight: 900; color: white;">⚔️</span>`;
        proj.style.left = `${attackerRect.left - gridRect.left}px`;
        proj.style.top = `${attackerRect.top - gridRect.top}px`;
        proj.style.transform = `translate(0, 0) scale(1)`;
        gridEl.appendChild(proj);

        const dx = targetRect.left - attackerRect.left;
        const dy = targetRect.top - attackerRect.top;

        void proj.offsetWidth;
        proj.style.transform = `translate(${dx}px, ${dy}px) scale(1.12)`;

        scheduleDemoTimer(() => {
            proj.remove();
            finishImpact();
        }, flightMs);
    }

    let currentDemoState = createFixedDemoInitialState();

    function pickEmptyCellPreferring(preferredIndices) {
        for (const idx of preferredIndices) {
            if (typeof idx === 'number' && idx >= 0 && idx < 9 && !currentDemoState.board[idx]) {
                return idx;
            }
        }
        const anyEmpty = currentDemoState.board.findIndex(c => c === null);
        return anyEmpty >= 0 ? anyEmpty : null;
    }

    function getCardCostForDemo(card, player) {
        const baseCost = typeof card.energyCost === 'number' ? card.energyCost : 2;
        const rawCost = (typeof global.getCardPlayEnergyCost === 'function')
            ? global.getCardPlayEnergyCost(card, player)
            : baseCost;
        return Math.max(0, typeof rawCost === 'number' && !Number.isNaN(rawCost) ? rawCost : baseCost);
    }

    function playDemoCard(player, preferredCellIdx, reasonLabel) {
        const hand = currentDemoState.hands[player];
        if (!Array.isArray(hand) || hand.length === 0) return false;

        const targetCell = pickEmptyCellPreferring([preferredCellIdx, 1, 3, 5, 7, 0, 2, 6, 8]);
        if (targetCell === null) return false;

        syncDemoGlobals(currentDemoState);

        let chosenIdx = hand.findIndex(c => currentDemoState.currentEnergy >= getCardCostForDemo(c, player));
        if (chosenIdx < 0) {
            return false;
        }

        const commitCardPlay = () => {
            if (!isDemoActive) return;
            syncDemoGlobals(currentDemoState);

            const activeHand = currentDemoState.hands[player];
            if (!Array.isArray(activeHand) || chosenIdx >= activeHand.length) return;
            const card = activeHand.splice(chosenIdx, 1)[0];
            if (!card) return;

            const rawCost = getCardCostForDemo(card, player);
            const spentEnergy = Math.min(currentDemoState.currentEnergy, rawCost);
            setDemoEnergy(currentDemoState, currentDemoState.currentEnergy - spentEnergy);

            const gem = currentDemoState.gems[targetCell] || DEMO_FIXED_GEMS[targetCell] || DEMO_FIXED_GEMS[0];
            currentDemoState.revealedBoardGems[targetCell] = true;

            const playedCard = {
                ...card,
                owner: player,
                gemRevealed: { ...gem },
                isProtected: Boolean(gem && gem.protected)
            };

            currentDemoState.board[targetCell] = playedCard;
            global.newlyDeployedCellIndex = targetCell;
            syncDemoGlobals(currentDemoState);

            let extraLog = '';
            if (typeof global.resolveTCGCardPower === 'function' && card.powerEffect && card.powerEffect !== 'none') {
                const tcgRes = global.resolveTCGCardPower(
                    global.board[targetCell],
                    global.board,
                    player,
                    global.currentEnergy,
                    global.decks,
                    global.hands,
                    global.discards,
                    targetCell,
                    {
                        gems: global.gems,
                        revealedBoardGems: global.revealedBoardGems,
                        onCardMoved: (newIdx) => {
                            global.newlyDeployedCellIndex = newIdx;
                        }
                    }
                );
                if (tcgRes && tcgRes.logText) extraLog += tcgRes.logText;
                if (tcgRes && typeof tcgRes.energyDelta === 'number') {
                    adjustDemoEnergy(currentDemoState, tcgRes.energyDelta);
                }
            }

            const finalIdx = (typeof global.newlyDeployedCellIndex === 'number' && global.board[global.newlyDeployedCellIndex])
                ? global.newlyDeployedCellIndex
                : targetCell;
            const landedGem = (global.board[finalIdx] && global.board[finalIdx].gemRevealed) || gem;

            if (typeof global.applyGemDeployEffect === 'function' && landedGem) {
                const gemRes = global.applyGemDeployEffect(landedGem, player, finalIdx);
                if (gemRes && gemRes.logText) extraLog += gemRes.logText;
                if (gemRes && typeof gemRes.energyDelta === 'number') {
                    adjustDemoEnergy(currentDemoState, gemRes.energyDelta);
                }
            }

            pullDemoGlobalsBack(currentDemoState);

            const actorName = player === 'red' ? 'IA Roja' : 'IA Azul';
            const msg = `🧪 [${reasonLabel}] ${actorName} jugó carta ${card.val} en ${landedGem.name} (-${spentEnergy}⚡).${extraLog}`;
            applyDemoStateToGame(currentDemoState, msg);
        };

        animateDemoCardDeploy(player, chosenIdx, targetCell, commitCardPlay);
        return true;
    }

    function attackInDemo(player, reasonLabel) {
        if (currentDemoState.currentEnergy < 1) return false;
        syncDemoGlobals(currentDemoState);

        const attackers = [];
        for (let i = 0; i < 9; i++) {
            if (currentDemoState.board[i] && currentDemoState.board[i].owner === player) attackers.push(i);
        }
        if (attackers.length === 0) return false;

        const dirs = [
            { name: 'top', dr: -1, dc: 0, opp: 'bottom' },
            { name: 'bottom', dr: 1, dc: 0, opp: 'top' },
            { name: 'left', dr: 0, dc: -1, opp: 'right' },
            { name: 'right', dr: 0, dc: 1, opp: 'left' }
        ];

        for (const aIdx of attackers) {
            const r = Math.floor(aIdx / 3);
            const c = aIdx % 3;
            const atkCard = currentDemoState.board[aIdx];
            const effAtk = (typeof global.getEffectiveCardValues === 'function') ? global.getEffectiveCardValues(aIdx) : null;

            for (const d of dirs) {
                const nr = r + d.dr;
                const nc = c + d.dc;
                if (nr < 0 || nr > 2 || nc < 0 || nc > 2) continue;
                const tIdx = nr * 3 + nc;
                const defCard = currentDemoState.board[tIdx];
                if (!defCard || defCard.owner === player || defCard.isProtected || defCard.diamondTempShield) continue;

                const effDef = (typeof global.getEffectiveCardValues === 'function') ? global.getEffectiveCardValues(tIdx) : null;
                const atkVal = effAtk && typeof effAtk[d.name] === 'number'
                    ? effAtk[d.name]
                    : (typeof atkCard[d.name] === 'number' ? atkCard[d.name] : atkCard.val);
                const defVal = effDef && typeof effDef[d.opp] === 'number'
                    ? effDef[d.opp]
                    : (typeof defCard[d.opp] === 'number' ? defCard[d.opp] : defCard.val);

                if (atkVal > defVal) {
                    const applyCapture = () => {
                        if (!isDemoActive) return;
                        const liveAtk = currentDemoState.board[aIdx];
                        const liveDef = currentDemoState.board[tIdx];
                        if (!liveAtk || !liveDef) return;

                        const oldOwner = liveDef.owner;
                        if (!currentDemoState.discards[oldOwner]) currentDemoState.discards[oldOwner] = [];
                        currentDemoState.discards[oldOwner].push({ ...liveDef });

                        const destGem = currentDemoState.gems[tIdx] || liveDef.gemRevealed || DEMO_FIXED_GEMS[tIdx];
                        currentDemoState.revealedBoardGems[aIdx] = true;
                        currentDemoState.revealedBoardGems[tIdx] = true;
                        currentDemoState.board[tIdx] = {
                            ...liveAtk,
                            owner: player,
                            gemRevealed: { ...destGem },
                            isProtected: Boolean((destGem && destGem.protected) || liveAtk.diamondTempShield)
                        };
                        currentDemoState.board[aIdx] = null;
                        adjustDemoEnergy(currentDemoState, -1);
                        global.newlyDeployedCellIndex = tIdx;

                        const actorName = player === 'red' ? 'IA Roja' : 'IA Azul';
                        const msg = `🧪 [${reasonLabel}] ${actorName} atacó y capturó (${atkVal} vs ${defVal}) en casilla ${tIdx + 1}.`;
                        applyDemoStateToGame(currentDemoState, msg);
                    };

                    animateDemoAttack(player, aIdx, tIdx, applyCapture);
                    return true;
                }
            }
        }
        return false;
    }

    function executeDemoTurnStep() {
        if (!isDemoActive || isDemoPaused || isDemoStepAnimating) return;

        const boardFull = currentDemoState.board.every(cell => cell !== null);
        const bothHandsEmpty = currentDemoState.hands.red.length === 0 && currentDemoState.hands.blue.length === 0;

        if (boardFull || bothHandsEmpty || demoStepIndex >= DEMO_MAX_STEPS) {
            demoStepIndex = 0;
            const modalGameOver = document.getElementById('game-over-modal');
            if (modalGameOver) modalGameOver.style.display = 'none';
            currentDemoState = createFixedDemoInitialState();
            applyDemoStateToGame(currentDemoState, currentDemoState.lastLog);
            return;
        }

        const isRedTurn = (demoStepIndex % 2 === 0);
        const actor = isRedTurn ? 'red' : 'blue';
        const actorName = isRedTurn ? 'IA Roja' : 'IA Azul';
        const stepNum = demoStepIndex + 1;
        demoStepIndex += 1;

        currentDemoState.turn = actor;
        setDemoEnergy(currentDemoState, 4, 4);

        if (stepNum > 2 && attackInDemo(actor, `Turno ${stepNum}`)) {
            return;
        }

        const preferredOrder = isRedTurn ? [1, 3, 5, 7, 0, 2, 6, 8] : [2, 6, 0, 8, 7, 5, 3, 1];
        if (playDemoCard(actor, preferredOrder[(stepNum - 1) % preferredOrder.length], `Turno ${stepNum}`)) {
            return;
        }

        if (currentDemoState.decks[actor] && currentDemoState.decks[actor].length > 0) {
            const drawn = currentDemoState.decks[actor].pop();
            currentDemoState.hands[actor].push(drawn);
            if (typeof global.playSound === 'function') global.playSound('click');
            const msg = `🧪 [Turno ${stepNum}] ${actorName} robó una carta del mazo.`;
            applyDemoStateToGame(currentDemoState, msg);
            return;
        }

        const msg = `🧪 [Turno ${stepNum}] ${actorName} pasó el turno.`;
        applyDemoStateToGame(currentDemoState, msg);
    }

    function getSettingsPauseButton() {
        const settingsModal = document.getElementById('modal-settings');
        if (settingsModal) {
            const match = settingsModal.querySelector('button[id*="pause"], button[data-action="demo-pause"]');
            if (match) return match;
        }
        return document.getElementById('btn-demo-pause-settings');
    }

    function updateDemoControlsUI() {
        const bar = document.getElementById('demo-regression-bar');
        const btnToggle = document.getElementById('btn-toggle-demo-regression');
        const btnPauseScreen = document.getElementById('btn-demo-pause');
        const btnPauseSettings = getSettingsPauseButton();
        const speedLabel = document.getElementById('demo-speed-value');
        const btnSlower = document.getElementById('btn-demo-slower');
        const btnFaster = document.getElementById('btn-demo-faster');

        if (bar) {
            bar.classList.toggle('hidden', !isDemoActive);
            bar.style.display = isDemoActive ? 'flex' : 'none';
        }

        if (btnToggle) {
            btnToggle.innerText = isDemoActive
                ? '⏹️ Detener Prueba IA vs IA (Demo)'
                : '🧪 Iniciar Prueba IA vs IA (Demo)';
        }

        const pauseText = isDemoPaused ? '▶️ Reanudar' : '⏸️ Pausar';
        if (btnPauseScreen) {
            btnPauseScreen.innerText = pauseText;
            btnPauseScreen.disabled = !isDemoActive;
        }
        if (btnPauseSettings && btnPauseSettings !== btnPauseScreen) {
            btnPauseSettings.innerText = pauseText;
            btnPauseSettings.disabled = !isDemoActive;
        }

        if (speedLabel) {
            const pauseSuffix = isDemoPaused ? ' • PAUSA' : '';
            speedLabel.innerText = `${formatSpeedLabel(getCurrentSpeed())}${pauseSuffix}`;
        }

        if (btnSlower) {
            btnSlower.disabled = !isDemoActive || demoSpeedIndex <= 0;
        }
        if (btnFaster) {
            btnFaster.disabled = !isDemoActive || demoSpeedIndex >= DEMO_SPEEDS.length - 1;
        }
    }

    function captureNormalSnapshot() {
        return {
            gameMode: global.gameMode || 'ai',
            myRole: global.myRole || 'red',
            board: cloneValue(global.board || Array(9).fill(null)),
            revealedBoardGems: cloneValue(global.revealedBoardGems || Array(9).fill(false)),
            gems: cloneValue(global.gems || []),
            turn: global.turn || 'red',
            currentEnergy: typeof global.currentEnergy === 'number' ? global.currentEnergy : 3,
            maxEnergy: typeof global.maxEnergy === 'number' ? global.maxEnergy : 3,
            hands: cloneValue(global.hands || { red: [], blue: [] }),
            decks: cloneValue(global.decks || { red: [], blue: [] }),
            discards: cloneValue(global.discards || { red: [], blue: [] }),
            actionLogHistory: cloneValue(global.actionLogHistory || [])
        };
    }

    function restoreNormalSnapshot(snap) {
        if (!snap) return;
        global.gameMode = snap.gameMode || 'ai';
        global.myRole = snap.myRole || 'red';
        global.board = cloneValue(snap.board);
        global.revealedBoardGems = cloneValue(snap.revealedBoardGems);
        if (Array.isArray(snap.gems) && snap.gems.length === 9) {
            global.gems = cloneValue(snap.gems);
        }
        global.turn = snap.turn || 'red';
        global.currentEnergy = typeof snap.currentEnergy === 'number' ? snap.currentEnergy : 3;
        global.maxEnergy = typeof snap.maxEnergy === 'number' ? snap.maxEnergy : 3;
        global.hands = cloneValue(snap.hands);
        global.decks = cloneValue(snap.decks);
        global.discards = cloneValue(snap.discards);
        global.actionLogHistory = cloneValue(snap.actionLogHistory);
        global.selectedCard = null;
        global.selectedHandIndex = null;
        global.selectedBoardIndex = null;
        global.isInspectMode = false;
        global.lastTurnNotified = null;

        const atkPanel = document.getElementById('attack-panel');
        if (atkPanel) atkPanel.classList.add('hidden');
        const winModal = document.getElementById('game-over-modal');
        if (winModal) winModal.style.display = 'none';

        if (typeof global.applyGameState === 'function') {
            global.applyGameState({
                ...snap,
                lastLog: '⏹️ Prueba de regresión IA vs IA detenida. Partida restaurada.'
            });
            return;
        }

        if (typeof global.render === 'function') {
            global.render();
        }
        if (global.gameMode === 'ai' && global.turn === 'blue' && typeof global.executeAITurn === 'function') {
            setTimeout(() => global.executeAITurn(), 450);
        }
    }

    function startDemoRegression() {
        if (typeof global.playSound === 'function') global.playSound('click');
        if (typeof global.triggerVibrate === 'function') global.triggerVibrate(35);

        if (!isDemoActive) {
            savedNormalSnapshot = captureNormalSnapshot();
        }

        clearDemoLoop();
        isDemoActive = true;
        isDemoPaused = false;
        demoStepIndex = 0;

        global.isTutorialSession = false;
        global.gameMode = 'demo';
        global.myRole = null;

        const modalGameOver = document.getElementById('game-over-modal');
        if (modalGameOver) modalGameOver.style.display = 'none';

        currentDemoState = createFixedDemoInitialState();

        const modalSettings = document.getElementById('modal-settings');
        if (modalSettings) modalSettings.style.display = 'none';

        updateDemoControlsUI();
        applyDemoStateToGame(currentDemoState, currentDemoState.lastLog);

        const boardWrapper = document.getElementById('board-wrapper');
        if (boardWrapper) {
            boardWrapper.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }

        startDemoLoop();
    }

    function stopDemoRegression(restoreSnapshot = true) {
        clearDemoLoop();
        const wasActive = isDemoActive;
        isDemoActive = false;
        isDemoPaused = false;
        demoStepIndex = 0;

        const snapToUse = savedNormalSnapshot;
        savedNormalSnapshot = null;

        if (wasActive && restoreSnapshot && snapToUse) {
            restoreNormalSnapshot(snapToUse);
        } else if (global.gameMode === 'demo') {
            global.gameMode = (snapToUse && snapToUse.gameMode) || 'ai';
            global.myRole = (snapToUse && snapToUse.myRole) || 'red';
            if (typeof global.render === 'function') global.render();
        }

        updateDemoControlsUI();
    }

    function toggleDemoRegression() {
        if (typeof global.playSound === 'function') global.playSound('click');
        if (isDemoActive) {
            stopDemoRegression(true);
        } else {
            startDemoRegression();
        }
    }

    function toggleDemoPause() {
        if (!isDemoActive) return;
        if (typeof global.playSound === 'function') global.playSound('click');
        isDemoPaused = !isDemoPaused;
        updateDemoControlsUI();
        if (isDemoPaused) {
            clearDemoLoop();
        } else {
            executeDemoTurnStep();
            startDemoLoop();
        }
    }

    function changeDemoSpeed(delta) {
        if (!isDemoActive) return;
        if (typeof global.playSound === 'function') global.playSound('click');
        const nextIdx = demoSpeedIndex + delta;
        if (nextIdx >= 0 && nextIdx < DEMO_SPEEDS.length) {
            demoSpeedIndex = nextIdx;
            updateDemoControlsUI();
            if (!isDemoPaused) {
                startDemoLoop();
            }
        }
    }

    function hookOtherGameModesToStopDemo() {
        const modeButtons = document.querySelectorAll(
            '#modal-settings button[onclick*="startAIGame"], #modal-settings button[onclick*="createRoom"], #modal-settings button[onclick*="joinRoom"], #modal-settings button[onclick*="switchGameMode"], #modal-settings button[onclick*="startTutorial"], #modal-settings button[onclick*="Coachmark"]'
        );
        modeButtons.forEach((btn) => {
            if (btn.dataset.demoStopHooked) return;
            btn.dataset.demoStopHooked = 'true';
            btn.addEventListener('click', () => {
                if (isDemoActive || demoIntervalId !== null) {
                    stopDemoRegression(false);
                }
            }, true);
        });
    }

    function showDemoDeckValidationMessage(message, isSuccess = false) {
        let feedbackEl = document.getElementById('demo-deck-feedback');
        if (!feedbackEl) {
            const modal = document.getElementById('modal-demo-decks');
            const container = document.getElementById('demo-deck-slots-container');
            if (modal && container && container.parentNode) {
                feedbackEl = document.createElement('div');
                feedbackEl.id = 'demo-deck-feedback';
                feedbackEl.style.cssText = 'margin: 6px 0; padding: 6px 8px; border-radius: 6px; font-size: 0.62rem; font-weight: bold;';
                container.parentNode.insertBefore(feedbackEl, container);
            } else {
                alert(message);
                return;
            }
        }

        feedbackEl.innerText = message;
        feedbackEl.style.display = 'block';
        feedbackEl.style.background = isSuccess ? 'rgba(34, 197, 94, 0.16)' : 'rgba(239, 68, 68, 0.16)';
        feedbackEl.style.border = isSuccess ? '1px solid rgba(34, 197, 94, 0.5)' : '1px solid rgba(239, 68, 68, 0.5)';
        feedbackEl.style.color = isSuccess ? '#4ade80' : '#f87171';
    }

    function updateDemoMinorCounter() {
        const counterEl = document.getElementById('demo-deck-minor-counter');
        if (!counterEl) return;

        const counts = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 };
        for (let idx = 0; idx < DEMO_SLOTS.length; idx++) {
            const sel = document.getElementById(`demo-minor-${idx}`);
            if (!sel) continue;
            const v = parseInt(sel.value, 10);
            if (counts[v] !== undefined) counts[v]++;
        }

        let allValid = true;
        const pills = [0, 1, 2, 3, 4].map((v) => {
            const current = counts[v];
            const target = DEMO_MINOR_COUNTS[v];
            const ok = current === target;
            if (!ok) allValid = false;
            const bg = ok ? 'rgba(34, 197, 94, 0.16)' : 'rgba(245, 158, 11, 0.14)';
            const border = ok ? 'rgba(34, 197, 94, 0.55)' : 'rgba(245, 158, 11, 0.45)';
            const color = ok ? '#4ade80' : '#fbbf24';
            return `<span style="padding: 2px 5px; border-radius: 5px; background: ${bg}; border: 1px solid ${border}; color: ${color}; font-weight: bold;">${v}: ${current}/${target}</span>`;
        }).join(' ');

        counterEl.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-bottom: 4px;">
                <span style="font-size: 0.58rem; color: ${allValid ? '#4ade80' : '#fbbf24'}; font-weight: bold;">
                    ${allValid ? '✅ Valores flojos listos para guardar' : '⚠️ Valores flojos requeridos (0×1, 1..4×2)'}
                </span>
                <button type="button" id="btn-demo-autocomplete-minors" style="padding: 3px 7px; font-size: 0.56rem; font-weight: bold; background: rgba(56, 189, 248, 0.18); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.5); border-radius: 5px; cursor: pointer;">
                    🎲 Autocompletar válido
                </button>
            </div>
            <div style="display: flex; flex-wrap: wrap; gap: 4px; font-size: 0.56rem;">${pills}</div>
        `;

        const btnAuto = document.getElementById('btn-demo-autocomplete-minors');
        if (btnAuto) {
            btnAuto.onclick = (e) => {
                e.preventDefault();
                e.stopPropagation();
                const pool = (typeof global.shuffle === 'function')
                    ? global.shuffle([0, 1, 1, 2, 2, 3, 3, 4, 4])
                    : [0, 1, 1, 2, 2, 3, 3, 4, 4];
                for (let i = 0; i < DEMO_SLOTS.length; i++) {
                    const sel = document.getElementById(`demo-minor-${i}`);
                    if (sel && pool[i] !== undefined) sel.value = String(pool[i]);
                }
                updateDemoMinorCounter();
            };
        }
    }

    function renderDemoDeckEditorSlots(player, submode) {
        const container = document.getElementById('demo-deck-slots-container');
        if (!container) return;
        container.innerHTML = '';

        const counterBox = document.createElement('div');
        counterBox.id = 'demo-deck-minor-counter';
        counterBox.style.cssText = 'background: rgba(15, 23, 42, 0.75); border: 1px solid #334155; border-radius: 7px; padding: 6px 8px; margin-bottom: 8px;';
        container.appendChild(counterBox);

        const deckData = getDemoDeckConfig(player);
        const slots = deckData.slots || buildDefaultDemoDeckConfig(player, submode);
        const gemList = getGemTypesList();

        DEMO_SLOTS.forEach((slot, idx) => {
            const currentVal = slots[idx] || { minorVal: 2, specialDir: 'top', powerCondition: 'none', powerEffect: 'rojo' };
            const row = document.createElement('div');
            row.className = 'tcg-card-row';
            row.style.cssText = 'flex-direction: column; align-items: stretch; gap: 4px; margin-bottom: 8px;';

            const topLine = `
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span><b>${slot.label}</b> (Base: ${slot.val})</span>
                    <div style="display: flex; gap: 4px;">
                        <select id="demo-minor-${idx}" title="Valor Flojo (0-4)">
                            ${[0, 1, 2, 3, 4].map(n => `<option value="${n}" ${currentVal.minorVal === n ? 'selected' : ''}>${n}</option>`).join('')}
                        </select>
                        <select id="demo-dir-${idx}" title="Dirección Débil">
                            <option value="top" ${currentVal.specialDir === 'top' ? 'selected' : ''}>⬆️ Arriba</option>
                            <option value="bottom" ${currentVal.specialDir === 'bottom' ? 'selected' : ''}>⬇️ Abajo</option>
                            <option value="left" ${currentVal.specialDir === 'left' ? 'selected' : ''}>⬅️ Izquierda</option>
                            <option value="right" ${currentVal.specialDir === 'right' ? 'selected' : ''}>➡️ Derecha</option>
                        </select>
                    </div>
                </div>
            `;

            if (submode === 'preset') {
                const options = (typeof global.getPresetOptionsForValue === 'function')
                    ? global.getPresetOptionsForValue(slot.val)
                    : [];
                const chosen = (typeof global.resolvePresetCardConfig === 'function')
                    ? global.resolvePresetCardConfig(slot.val, currentVal.presetId)
                    : { id: 'default', name: 'Carta Preasignada', energyCost: 2, desc: '' };

                const optsHtml = options.map(opt =>
                    `<option value="${opt.id}" ${chosen.id === opt.id ? 'selected' : ''}>${opt.name} (${opt.energyCost}⚡)</option>`
                ).join('');

                row.innerHTML = `
                    ${topLine}
                    <select id="demo-preset-${idx}" style="width: 100%; font-size: 0.62rem; padding: 3px; background: #0f172a; color: #38bdf8; border: 1px solid #334155; border-radius: 4px;">
                        ${optsHtml}
                    </select>
                    <div class="demo-preset-desc" style="font-size: 0.56rem; color: #cbd5e1; line-height: 1.25; padding: 2px 4px; background: rgba(15,23,42,0.5); border-radius: 4px;">
                        ${chosen.desc || ''}
                    </div>
                `;
                container.appendChild(row);

                const presetSel = row.querySelector(`#demo-preset-${idx}`);
                if (presetSel) {
                    presetSel.addEventListener('change', (e) => {
                        const next = (typeof global.resolvePresetCardConfig === 'function')
                            ? global.resolvePresetCardConfig(slot.val, e.target.value)
                            : chosen;
                        const descDiv = row.querySelector('.demo-preset-desc');
                        if (descDiv) descDiv.innerText = next.desc || '';
                    });
                }
            } else {
                const condHtml = `<option value="none" ${currentVal.powerCondition === 'none' ? 'selected' : ''}>Sin Condición</option>` +
                    gemList.map(g => `<option value="${g.id}" ${currentVal.powerCondition === g.id ? 'selected' : ''}>Controlar: ${g.name}</option>`).join('');
                const effHtml = gemList.map(g => `<option value="${g.id}" ${currentVal.powerEffect === g.id ? 'selected' : ''}>Efecto: ${g.name}</option>`).join('');

                row.innerHTML = `
                    ${topLine}
                    <div style="display: flex; gap: 4px;">
                        <select id="demo-cond-${idx}" style="flex: 1; font-size: 0.6rem; padding: 3px; background: #0f172a; color: #38bdf8; border: 1px solid #334155; border-radius: 4px;">
                            ${condHtml}
                        </select>
                        <select id="demo-eff-${idx}" style="flex: 1; font-size: 0.6rem; padding: 3px; background: #0f172a; color: #fbbf24; border: 1px solid #334155; border-radius: 4px;">
                            ${effHtml}
                        </select>
                    </div>
                `;
                container.appendChild(row);
            }

            const minorSel = row.querySelector(`#demo-minor-${idx}`);
            if (minorSel) {
                minorSel.addEventListener('change', () => {
                    if (typeof global.playSound === 'function') global.playSound('click');
                    updateDemoMinorCounter();
                });
            }
        });

        updateDemoMinorCounter();
    }

    function openDemoDecksModal(player = 'red') {
        if (typeof global.playSound === 'function') global.playSound('click');
        editingDemoPlayer = player === 'blue' ? 'blue' : 'red';

        const feedbackEl = document.getElementById('demo-deck-feedback');
        if (feedbackEl) feedbackEl.style.display = 'none';

        const tabRed = document.getElementById('btn-demo-tab-red');
        const tabBlue = document.getElementById('btn-demo-tab-blue');
        if (tabRed) tabRed.classList.toggle('active', editingDemoPlayer === 'red');
        if (tabBlue) tabBlue.classList.toggle('active', editingDemoPlayer === 'blue');

        const deckData = getDemoDeckConfig(editingDemoPlayer);
        const modeSelect = document.getElementById('select-demo-deck-submode');
        if (modeSelect) {
            modeSelect.value = deckData.submode === 'custom' ? 'custom' : 'preset';
        }

        renderDemoDeckEditorSlots(editingDemoPlayer, modeSelect ? modeSelect.value : deckData.submode);

        const modal = document.getElementById('modal-demo-decks');
        if (modal) modal.style.display = 'flex';
    }

    function saveDemoDeckConfig() {
        if (typeof global.playSound === 'function') global.playSound('click');
        const modeSelect = document.getElementById('select-demo-deck-submode');
        const submode = (modeSelect && modeSelect.value === 'custom') ? 'custom' : 'preset';

        const slots = [];
        const counts = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 };
        const seenIds = new Set();
        const actorLabel = editingDemoPlayer === 'red' ? 'Roja' : 'Azul';

        for (let idx = 0; idx < DEMO_SLOTS.length; idx++) {
            const slot = DEMO_SLOTS[idx];
            const minorVal = parseInt(document.getElementById(`demo-minor-${idx}`).value, 10);
            const specialDir = document.getElementById(`demo-dir-${idx}`).value;

            if (counts[minorVal] !== undefined) counts[minorVal]++;

            if (submode === 'preset') {
                const presetEl = document.getElementById(`demo-preset-${idx}`);
                const presetId = presetEl ? presetEl.value : undefined;
                const preset = (typeof global.resolvePresetCardConfig === 'function')
                    ? global.resolvePresetCardConfig(slot.val, presetId)
                    : { id: presetId, energyCost: 2, powerCondition: 'none', powerEffect: 'rojo' };

                if (seenIds.has(preset.id)) {
                    showDemoDeckValidationMessage(`⚠️ Carta repetida en mazo de IA ${actorLabel}: "${preset.name}" ya está asignada en otro slot.`);
                    return;
                }
                seenIds.add(preset.id);

                slots.push({
                    val: slot.val,
                    minorVal,
                    specialDir,
                    presetId: preset.id,
                    energyCost: preset.energyCost,
                    powerCondition: preset.powerCondition,
                    powerEffect: preset.powerEffect,
                    targetGemId: preset.targetGemId || null
                });
            } else {
                const powerCondition = document.getElementById(`demo-cond-${idx}`).value;
                const powerEffect = document.getElementById(`demo-eff-${idx}`).value;
                const uniqueKey = `${slot.val}_${minorVal}_${specialDir}_${powerCondition}_${powerEffect}`;
                if (seenIds.has(uniqueKey)) {
                    showDemoDeckValidationMessage(`⚠️ Carta repetida en mazo de IA ${actorLabel}.`);
                    return;
                }
                seenIds.add(uniqueKey);

                slots.push({
                    val: slot.val,
                    minorVal,
                    specialDir,
                    powerCondition,
                    powerEffect,
                    energyCost: 2,
                    targetGemId: null
                });
            }
        }

        if (counts[0] !== 1 || counts[1] !== 2 || counts[2] !== 2 || counts[3] !== 2 || counts[4] !== 2) {
            showDemoDeckValidationMessage(`⚠️ Mazo inválido: debés elegir un (1) '0' y dos (2) de cada valor '1', '2', '3' y '4'.`);
            return;
        }

        localStorage.setItem(getDemoStorageKey(editingDemoPlayer), JSON.stringify({
            version: getCatalogVersion(),
            submode,
            slots
        }));

        const modal = document.getElementById('modal-demo-decks');
        if (modal) modal.style.display = 'none';

        if (isDemoActive) {
            demoStepIndex = 0;
            currentDemoState = createFixedDemoInitialState();
            applyDemoStateToGame(currentDemoState, currentDemoState.lastLog);
            startDemoLoop();
        } else {
            showDemoDeckValidationMessage(`✅ Mazo de prueba para IA ${actorLabel} guardado.`, true);
        }
    }

    function initDemoRegressionUI() {
        hookOtherGameModesToStopDemo();

        const btnToggle = document.getElementById('btn-toggle-demo-regression');
        const btnEditDecks = document.getElementById('btn-open-demo-decks');
        const btnPause = document.getElementById('btn-demo-pause');
        const btnPauseSettings = getSettingsPauseButton();
        const btnSlower = document.getElementById('btn-demo-slower');
        const btnFaster = document.getElementById('btn-demo-faster');
        const tabRed = document.getElementById('btn-demo-tab-red');
        const tabBlue = document.getElementById('btn-demo-tab-blue');
        const modeSelect = document.getElementById('select-demo-deck-submode');
        const btnSaveDeck = document.getElementById('btn-save-demo-deck');
        const btnCloseDeck = document.getElementById('btn-close-demo-decks');
        const modalDecks = document.getElementById('modal-demo-decks');
        const btnSettings = document.getElementById('btn-settings');

        if (btnToggle) btnToggle.addEventListener('click', toggleDemoRegression);
        if (btnEditDecks) btnEditDecks.addEventListener('click', () => openDemoDecksModal('red'));
        if (btnPause) btnPause.addEventListener('click', toggleDemoPause);
        if (btnPauseSettings && btnPauseSettings !== btnPause && !btnPauseSettings.dataset.pauseBound) {
            btnPauseSettings.dataset.pauseBound = 'true';
            btnPauseSettings.addEventListener('click', toggleDemoPause);
        }
        if (btnSlower) btnSlower.addEventListener('click', () => changeDemoSpeed(-1));
        if (btnFaster) btnFaster.addEventListener('click', () => changeDemoSpeed(1));
        if (btnSettings) {
            btnSettings.addEventListener('click', () => {
                hookOtherGameModesToStopDemo();
                updateDemoControlsUI();
            });
        }

        if (tabRed) {
            tabRed.addEventListener('click', () => {
                editingDemoPlayer = 'red';
                tabRed.classList.add('active');
                if (tabBlue) tabBlue.classList.remove('active');
                const currentSubmode = modeSelect ? modeSelect.value : getDemoDeckConfig('red').submode;
                renderDemoDeckEditorSlots('red', currentSubmode);
            });
        }

        if (tabBlue) {
            tabBlue.addEventListener('click', () => {
                editingDemoPlayer = 'blue';
                tabBlue.classList.add('active');
                if (tabRed) tabRed.classList.remove('active');
                const currentSubmode = modeSelect ? modeSelect.value : getDemoDeckConfig('blue').submode;
                renderDemoDeckEditorSlots('blue', currentSubmode);
            });
        }

        if (modeSelect) {
            modeSelect.addEventListener('change', () => {
                if (typeof global.playSound === 'function') global.playSound('click');
                renderDemoDeckEditorSlots(editingDemoPlayer, modeSelect.value);
            });
        }

        if (btnSaveDeck) btnSaveDeck.addEventListener('click', saveDemoDeckConfig);
        if (btnCloseDeck) {
            btnCloseDeck.addEventListener('click', () => {
                if (typeof global.playSound === 'function') global.playSound('click');
                if (modalDecks) modalDecks.style.display = 'none';
            });
        }
        if (modalDecks) {
            modalDecks.addEventListener('click', (e) => {
                if (e.target === modalDecks) modalDecks.style.display = 'none';
            });
        }

        updateDemoControlsUI();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initDemoRegressionUI);
    } else {
        initDemoRegressionUI();
    }

    global.DemoRegression = {
        isActive: () => isDemoActive,
        isPaused: () => isDemoPaused,
        getSpeed: getCurrentSpeed,
        start: startDemoRegression,
        stop: () => stopDemoRegression(true),
        toggle: toggleDemoRegression,
        togglePause: toggleDemoPause,
        slower: () => changeDemoSpeed(-1),
        faster: () => changeDemoSpeed(1),
        openDecksModal: openDemoDecksModal
    };
})(window);