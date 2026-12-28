const firebaseConfig = { databaseURL: "https://wayki-cacl2.firebaseio.com" };
firebase.initializeApp(firebaseConfig);
const database = firebase.database();

const TARGET_SCORE = 7;

// Claves de persistencia en localStorage
const STORAGE_KEYS = {
    skin: '9gemas_selected_skin',
    tcgMode: '9gemas_tcg_mode',
    tcgSubmode: '9gemas_tcg_submode',
    aiTcgMode: '9gemas_ai_tcg_mode',
    toroidalOpt: '9gemas_opt_toroidal',
    diagonalOpt: '9gemas_opt_diagonal',
    onboardingDone: '9gemas_onboarding_done'
};

// Fuente única desde tcg-powers.js con respaldo seguro
const ACTIVE_TCG_GEM_TYPES_LIST = (typeof TCG_GEM_TYPES_LIST !== 'undefined') ? TCG_GEM_TYPES_LIST : [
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

const ACTIVE_TCG_CATALOG_VERSION = (typeof TCG_CATALOG_VERSION !== 'undefined') ? TCG_CATALOG_VERSION : 'default-v1';

// Diccionario detallado de poderes TCG para visualización en mano, tablero y modal
const TCG_POWER_METADATA = {
    'rojo': {
        shortName: 'Rubí',
        icon: '🔴',
        desc: 'Permanente (si se cumple la condición): otorga +1⚡ la primera vez que ataques con éxito en cada turno.'
    },
    'azul': {
        shortName: 'Zafiro',
        icon: '🔵',
        desc: 'Permanente (si se cumple la condición): otorga +1⚡ la primera vez que robes una carta en cada turno.'
    },
    'amarillo': {
        shortName: 'Topacio',
        icon: '🟡',
        desc: 'Permanente (si se cumple la condición): otorga +1⚡ la primera vez que recuperes cartas del descarte en cada turno.'
    },
    'verde': {
        shortName: 'Esmeralda',
        icon: '🟢',
        desc: 'Al desplegarse (si se cumple la condición): recupera hasta 2 cartas del descarte al mazo, roba 1 carta y descarta 1 al azar de la mano rival.'
    },
    'naranja': {
        shortName: 'Ámbar',
        icon: '🟠',
        desc: 'Permanente (si se cumple la condición): tu energía máxima pasa a ser 4⚡ en lugar de 3⚡ mientras se mantenga.'
    },
    'violeta': {
        shortName: 'Amatista',
        icon: '🟣',
        desc: 'Al desplegarse (si se cumple la condición): otorga +1⚡ inmediato (o +2⚡ si la condición es Amatista).'
    },
    'blanco': {
        shortName: 'Diamante',
        icon: '⚪',
        desc: 'Al desplegarse (si se cumple la condición): vuelve a esta carta invulnerable a ataques hasta el inicio de tu próximo turno.'
    },
    'negro': {
        shortName: 'Ónix',
        icon: '⚫',
        desc: 'Permanente (si se cumple la condición): otorga +1⚡ la primera vez que descartes una carta al rival en cada turno.'
    },
    'marron': {
        shortName: 'Cuarzo',
        icon: '🟤',
        desc: 'Permanente (si se cumple la condición): iguala todos los lados de tus cartas al mayor valor propio de cada una.'
    },
    'jump_reveal_gem': {
        shortName: 'Explorador',
        icon: '🧭',
        desc: 'Sin condición. Al jugarse, si la gema indicada está libre en el tablero, salta a ella y la revela si estaba oculta.'
    },
    'refund_energy_1': {
        shortName: 'Chispa',
        icon: '⚡',
        desc: 'Al desplegarse: si ya controlás la gema indicada al jugarla, recuperás 1⚡.'
    },
    'discount_energy_1': {
        shortName: 'Filo',
        icon: '🗡️',
        desc: 'Al desplegarse: cuesta 1⚡ menos (1⚡ total) si ya controlás la gema indicada.'
    }
};

function getTCGGemMeta(gemId) {
    return TCG_POWER_METADATA[gemId] || { shortName: gemId || 'Sin poder', icon: '✨', desc: 'Sin poder especial.' };
}

function getCardTCGShortPillHTML(card) {
    if (!card || !card.powerEffect || card.powerEffect === 'none') return '';
    const effMeta = getTCGGemMeta(card.powerEffect);
    if (card.powerEffect === 'jump_reveal_gem' || card.powerEffect === 'refund_energy_1' || card.powerEffect === 'discount_energy_1') {
        const targetMeta = card.targetGemId ? getTCGGemMeta(card.targetGemId) : null;
        return targetMeta ? `${effMeta.icon} ${effMeta.shortName} (${targetMeta.icon})` : `${effMeta.icon} ${effMeta.shortName}`;
    }
    const hasCond = card.powerCondition && card.powerCondition !== 'none';
    const condLabel = hasCond ? getTCGGemMeta(card.powerCondition).icon : '✨';
    const effLabel = card.powerEffect === 'blanco'
        ? '🛡️ Invuln.'
        : `${effMeta.icon} ${effMeta.shortName}`;
    return `${condLabel} => ${effLabel}`;
}

function getRequiredGemIdForSelectedCard(card) {
    if (!card || !card.powerEffect || card.powerEffect === 'none') return null;
    if (card.powerEffect === 'jump_reveal_gem') return null;
    if (card.powerEffect === 'refund_energy_1' || card.powerEffect === 'discount_energy_1') {
        return (card.powerCondition && card.powerCondition !== 'none') ? card.powerCondition : card.targetGemId;
    }
    if (card.powerCondition && card.powerCondition !== 'none') {
        return card.powerCondition;
    }
    return null;
}

function isBoardCellMatchingSelectedCardCondition(cell, selectedHandCard, activePlayer) {
    if (!cell || !cell.gemRevealed || !selectedHandCard) return false;
    if (cell.owner !== activePlayer) return false;
    const reqGemId = getRequiredGemIdForSelectedCard(selectedHandCard);
    if (!reqGemId) return false;
    if (reqGemId === 'any') return true;
    return cell.gemRevealed.id === reqGemId;
}

function applyConditionGlowStyle(div, isCondMatch) {
    if (!div) return;
    if (isCondMatch) {
        div.style.borderColor = '#facc15';
        div.style.boxShadow = '0 0 0 2px rgba(250, 204, 21, 0.95), 0 0 14px rgba(250, 204, 21, 0.75)';
    } else {
        div.style.borderColor = '';
        div.style.boxShadow = '';
    }
}

// --- SUBMODO PUENTE DE CONDICIONES ---
let bridgeConditionActive = false;
let bridgeConditionGemId = null;

function isConditionBridgeSubmodeEnabled() {
    if (!isTCGModeEnabled()) return false;
    const sel = document.getElementById('select-tcg-submode');
    const raw = sel ? sel.value : localStorage.getItem(STORAGE_KEYS.tcgSubmode);
    return raw === 'bridge' || raw === 'condition_bridge';
}

function getEffectiveConditionBridgeGemId(player = turn) {
    if (!isConditionBridgeSubmodeEnabled()) return null;
    if (bridgeConditionActive && bridgeConditionGemId) return bridgeConditionGemId;

    const activePlayer = (gameMode === 'online' && myRole) ? myRole : player;
    const hand = hands[activePlayer] || [];
    if (selectedHandIndex !== null && hand[selectedHandIndex]) {
        const req = getRequiredGemIdForSelectedCard(hand[selectedHandIndex]);
        if (req && req !== 'any') return req;
    }

    const controlledOnBoard = board.find(c => c && c.owner === activePlayer && c.gemRevealed && c.gemRevealed.id);
    if (controlledOnBoard) return controlledOnBoard.gemRevealed.id;

    return null;
}

function syncConditionBridgeState(player = turn) {
    if (!isConditionBridgeSubmodeEnabled()) {
        bridgeConditionActive = false;
        bridgeConditionGemId = null;
        return;
    }
    const bridgeGem = getEffectiveConditionBridgeGemId(player);
    bridgeConditionGemId = bridgeGem;
    bridgeConditionActive = Boolean(bridgeGem);
}

function isCardBridgeEligible(card, player) {
    if (!isConditionBridgeSubmodeEnabled() || !card) return false;
    if (isCardTCGConditionMetNow(card, player)) return true;
    const reqGem = getRequiredGemIdForSelectedCard(card);
    if (!reqGem) return false;
    if (!bridgeConditionActive || !bridgeConditionGemId) return false;
    return reqGem === 'any' || reqGem === bridgeConditionGemId;
}

function applyBridgeGlowStyle(div, isBridgeMatch) {
    if (!div) return;
    if (isBridgeMatch) {
        div.style.borderColor = '#facc15';
        div.style.boxShadow = '0 0 0 2px rgba(250, 204, 21, 0.95), 0 0 14px rgba(250, 204, 21, 0.78)';
    }
}

function isCardTCGConditionMetNow(card, player) {
    if (!card || !card.powerEffect || card.powerEffect === 'none') return false;
    if (card.powerEffect === 'jump_reveal_gem') return true;
    if (typeof evaluateTCGCondition === 'function') {
        const condToCheck = (card.powerEffect === 'refund_energy_1' || card.powerEffect === 'discount_energy_1')
            ? (card.powerCondition || card.targetGemId)
            : card.powerCondition;
        return evaluateTCGCondition(condToCheck, player, { board, decks, hands, discards });
    }
    if (!card.powerCondition || card.powerCondition === 'none' || card.powerCondition === 'any') return true;
    return hasPlayerControlledGem(player, card.powerCondition);
}

function getSelectedCardStatusTag(card, player) {
    if (!card || !card.powerEffect || card.powerEffect === 'none') return '';
    const playCost = getCardPlayEnergyCost(card, player);
    const baseCost = typeof card.energyCost === 'number' ? card.energyCost : 2;
    const hasDiscount = playCost < baseCost;
    const condMet = isCardTCGConditionMetNow(card, player);
    const bridgeMet = isCardBridgeEligible(card, player);

    if (hasDiscount) return ' • 🔥 Activa';
    if (condMet || bridgeMet) return ' • ⚡ Lista';
    return '';
}

function getShieldExpirationInfo(card, fallbackPlayer) {
    if (!card) return null;

    if (card.diamondTempShield) {
        const expOwner = card.diamondShieldOwner || card.owner || fallbackPlayer;
        const ownerName = expOwner === 'red' ? 'Rojo' : (expOwner === 'blue' ? 'Azul' : 'su dueño');
        const shortTag = expOwner === 'red' ? 'R' : (expOwner === 'blue' ? 'A' : '1T');
        return {
            type: 'temp_shield',
            shortTag,
            ownerName,
            pillText: `💠 Invulnerable: vence al inicio del próximo turno de ${ownerName}`,
            detailText: `⏳ Estado de escudo: Invulnerabilidad temporal activa. Vence automáticamente al iniciar el próximo turno de ${ownerName}.`
        };
    }

    if (card.quartzAuraTempBuff && card.quartzAuraTempBuff > 0) {
        const expOwner = card.quartzAuraOwner || card.owner || fallbackPlayer;
        const ownerName = expOwner === 'red' ? 'Rojo' : (expOwner === 'blue' ? 'Azul' : 'su dueño');
        return {
            type: 'temp_buff',
            ownerName,
            pillText: `🟤 Aura +${card.quartzAuraTempBuff}: vence al inicio del próximo turno de ${ownerName}`,
            detailText: `⏳ Estado temporal: +${card.quartzAuraTempBuff} en todos los lados. Vence al iniciar el próximo turno de ${ownerName}.`
        };
    }

    if (card.isProtected || (card.gemRevealed && card.gemRevealed.protected)) {
        return {
            type: 'perm_shield',
            pillText: '🛡️ Protegida por Diamante (permanente en esta casilla)',
            detailText: '🛡️ Estado de escudo: Protegida contra ataques mientras permanezca sobre Diamante.'
        };
    }

    return null;
}

function showCardTCGDetails(card, locationType, player, boardIdx) {
    if (!card) return;
    playSound('click');
    triggerVibrate(20);

    const hasPower = card.powerEffect && card.powerEffect !== 'none';
    const effMeta = getTCGGemMeta(card.powerEffect);
    const condMeta = (card.powerCondition && card.powerCondition !== 'none') ? getTCGGemMeta(card.powerCondition) : null;
    const targetGemMeta = card.targetGemId ? getTCGGemMeta(card.targetGemId) : null;
    const shieldInfo = locationType === 'board' ? getShieldExpirationInfo(card, player) : null;

    const badgeEl = document.getElementById('tcg-modal-badge');
    const ownerEl = document.getElementById('tcg-modal-owner');
    const previewEl = document.getElementById('tcg-modal-card-preview');
    const topEl = document.getElementById('tcg-pv-top');
    const bottomEl = document.getElementById('tcg-pv-bottom');
    const leftEl = document.getElementById('tcg-pv-left');
    const rightEl = document.getElementById('tcg-pv-right');
    const gemIconEl = document.getElementById('tcg-pv-gem-icon');
    const baseEl = document.getElementById('tcg-pv-base');
    const titleEl = document.getElementById('tcg-modal-title');
    const statusPillEl = document.getElementById('tcg-modal-status-pill');
    const condEl = document.getElementById('tcg-modal-cond');
    const descEl = document.getElementById('tcg-modal-desc');

    if (badgeEl) badgeEl.innerText = locationType === 'board' ? '⚔️ Carta en Tablero' : '🎴 Carta en Mano';
    if (ownerEl) {
        ownerEl.innerText = player === 'red' ? '🔴 Jugador Rojo' : (gameMode === 'ai' ? '🤖 IA (Azul)' : '🔵 Jugador Azul');
    }

    if (previewEl) {
        previewEl.className = `tcg-preview-card ${player === 'blue' ? 'blue' : 'red'}`;
    }

    const displayVals = (locationType === 'board' && typeof boardIdx === 'number' && board[boardIdx])
        ? getEffectiveCardValues(boardIdx)
        : card;

    if (topEl) {
        topEl.innerText = displayVals.top;
        topEl.classList.toggle('weak', card.specialDir === 'top');
    }
    if (bottomEl) {
        bottomEl.innerText = displayVals.bottom;
        bottomEl.classList.toggle('weak', card.specialDir === 'bottom');
    }
    if (leftEl) {
        leftEl.innerText = displayVals.left;
        leftEl.classList.toggle('weak', card.specialDir === 'left');
    }
    if (rightEl) {
        rightEl.innerText = displayVals.right;
        rightEl.classList.toggle('weak', card.specialDir === 'right');
    }

    if (gemIconEl) {
        const isClassic = document.body.classList.contains('skin-classic');
        const iconId = (card.powerEffect === 'jump_reveal_gem' || card.powerEffect === 'refund_energy_1' || card.powerEffect === 'discount_energy_1')
            ? (card.targetGemId || (card.gemRevealed ? card.gemRevealed.id : null))
            : (hasPower ? card.powerEffect : (card.gemRevealed ? card.gemRevealed.id : null));
        if (iconId) {
            gemIconEl.innerHTML = isClassic
                ? `<span style="font-size: 1.8rem;">${GEM_CLASSIC_ICONS[iconId] || '💎'}</span>`
                : (GEM_SVGS[iconId] || '');
        } else {
            gemIconEl.innerHTML = `<span style="font-size: 1.5rem;">💎</span>`;
        }
    }

    if (baseEl) baseEl.innerText = `Base ${card.val || Math.max(card.top, card.bottom, card.left, card.right)}`;

    if (!hasPower) {
        if (titleEl) titleEl.innerText = 'Carta Estándar';
        if (statusPillEl) {
            if (shieldInfo) {
                statusPillEl.innerText = shieldInfo.pillText;
                statusPillEl.classList.remove('inactive');
            } else {
                statusPillEl.innerText = '⚡ Sin poder TCG asignado';
                statusPillEl.classList.add('inactive');
            }
        }
        if (condEl) condEl.innerText = 'Ninguna';
        if (descEl) {
            const baseDesc = 'Esta carta pertenece al mazo estándar y combate únicamente con sus valores numéricos.';
            descEl.innerText = shieldInfo ? `${baseDesc}\n\n${shieldInfo.detailText}` : baseDesc;
        }
    } else if (card.powerEffect === 'jump_reveal_gem') {
        const gName = targetGemMeta ? `${targetGemMeta.icon} ${targetGemMeta.shortName}` : 'gema objetivo';
        if (titleEl) titleEl.innerText = `Explorador de ${targetGemMeta ? targetGemMeta.shortName : 'Gema'}`;
        if (condEl) condEl.innerText = '✨ Sin condición (salto al desplegar)';
        if (statusPillEl) {
            if (locationType === 'board' && shieldInfo) {
                statusPillEl.innerText = shieldInfo.pillText;
                statusPillEl.classList.remove('inactive');
            } else {
                statusPillEl.innerText = locationType === 'hand'
                    ? `🧭 Salta a ${gName} si está libre al jugar`
                    : '🧭 Carta Explorador desplegada';
                statusPillEl.classList.toggle('inactive', locationType === 'board');
            }
        }
        if (descEl) {
            const baseDesc = `Sin condición. Al jugar, si ${gName} está libre en el tablero, salta a ella y la revela si estaba oculta.`;
            descEl.innerText = shieldInfo ? `${baseDesc}\n\n${shieldInfo.detailText}` : baseDesc;
        }
    } else if (card.powerEffect === 'refund_energy_1') {
        const reqMeta = condMeta || targetGemMeta;
        const gName = reqMeta ? `${reqMeta.icon} ${reqMeta.shortName}` : 'la gema indicada';
        if (titleEl) titleEl.innerText = `Chispa de ${reqMeta ? reqMeta.shortName : 'Gema'}`;
        if (condEl) condEl.innerText = reqMeta ? `${reqMeta.icon} Controlar ${reqMeta.shortName}` : 'Gema indicada';
        if (statusPillEl) {
            if (locationType === 'board' && shieldInfo) {
                statusPillEl.innerText = shieldInfo.pillText;
                statusPillEl.classList.remove('inactive');
            } else {
                const ready = isCardTCGConditionMetNow(card, player) || isCardBridgeEligible(card, player);
                statusPillEl.innerText = locationType === 'hand'
                    ? (ready ? '✅ Condición cumplida: recuperás +1⚡ al jugar' : `🔒 Requiere controlar ${gName} al jugar`)
                    : '⚡ Carta Chispa desplegada';
                statusPillEl.classList.toggle('inactive', locationType === 'board' || !ready);
            }
        }
        if (descEl) {
            const baseDesc = `Cuesta 1⚡. Si ya controlás ${gName} al jugarla, recuperás 1⚡.`;
            descEl.innerText = shieldInfo ? `${baseDesc}\n\n${shieldInfo.detailText}` : baseDesc;
        }
    } else if (card.powerEffect === 'discount_energy_1') {
        const reqMeta = condMeta || targetGemMeta;
        const gName = reqMeta ? `${reqMeta.icon} ${reqMeta.shortName}` : 'la gema indicada';
        if (titleEl) titleEl.innerText = `Filo de ${reqMeta ? reqMeta.shortName : 'Gema'}`;
        if (condEl) condEl.innerText = reqMeta ? `${reqMeta.icon} Controlar ${reqMeta.shortName}` : 'Gema indicada';
        if (statusPillEl) {
            if (locationType === 'board' && shieldInfo) {
                statusPillEl.innerText = shieldInfo.pillText;
                statusPillEl.classList.remove('inactive');
            } else {
                const ready = isCardTCGConditionMetNow(card, player) || isCardBridgeEligible(card, player);
                statusPillEl.innerText = locationType === 'hand'
                    ? (ready ? '✅ Descuento activo: cuesta 1⚡ en vez de 2⚡' : `🔒 Requiere controlar ${gName} para descuento`)
                    : '🗡️ Carta Filo desplegada';
                statusPillEl.classList.toggle('inactive', locationType === 'board' || !ready);
            }
        }
        if (descEl) {
            const baseDesc = `Cuesta 1⚡ menos (1⚡ total) si ya controlás ${gName}.`;
            descEl.innerText = shieldInfo ? `${baseDesc}\n\n${shieldInfo.detailText}` : baseDesc;
        }
    } else {
        const effTitleLabel = card.powerEffect === 'blanco' ? '🛡️ Invuln.' : `${effMeta.icon} ${effMeta.shortName}`;
        if (titleEl) titleEl.innerText = `Poder: ${effTitleLabel}`;

        let descText = effMeta.desc;
        if (card.powerEffect === 'violeta' && card.powerCondition === 'violeta') {
            descText = 'Al desplegarse otorga +2⚡ inmediatos si se cumple la condición de Amatista.';
        } else if (card.powerEffect === 'marron' && card.powerCondition === 'marron') {
            descText = 'Al desplegarse otorga +1 en todos los lados a esta carta y a tus cartas adyacentes hasta el inicio de tu próximo turno.';
        } else if (card.powerEffect === 'marron') {
            descText = 'Permanente (mientras se cumpla la condición): iguala todos los lados de tus cartas al mayor valor propio de cada una.';
        }

        if (condEl) {
            condEl.innerText = condMeta ? `${condMeta.icon} Controlar ${condMeta.shortName}` : '✨ Sin condición (siempre activa)';
        }

        if (statusPillEl) {
            if (locationType === 'hand') {
                const ready = isCardTCGConditionMetNow(card, player) || isCardBridgeEligible(card, player);
                statusPillEl.innerText = ready
                    ? '✅ Condición cumplida: se activará al desplegar'
                    : `🔒 Requiere cumplir condición (${condMeta ? condMeta.shortName : 'gema'})`;
                statusPillEl.classList.toggle('inactive', !ready);
            } else if (shieldInfo && (shieldInfo.type === 'temp_shield' || shieldInfo.type === 'temp_buff')) {
                statusPillEl.innerText = shieldInfo.pillText;
                statusPillEl.classList.remove('inactive');
            } else {
                const hasOngoingEffect = Boolean(
                    card.hasTCGRubyEffect ||
                    card.hasTCGZafiroEffect ||
                    card.hasTCGTopacioEffect ||
                    card.hasTCGOnixEffect ||
                    card.hasTCGAmberEffect ||
                    card.hasTCGQuartzEffect ||
                    card.diamondTempShield
                );
                if (hasOngoingEffect) {
                    statusPillEl.innerText = '🔥 Efecto activo en el tablero';
                    statusPillEl.classList.remove('inactive');
                } else if (shieldInfo) {
                    statusPillEl.innerText = shieldInfo.pillText;
                    statusPillEl.classList.remove('inactive');
                } else {
                    statusPillEl.innerText = '🎴 Carta TCG desplegada';
                    statusPillEl.classList.add('inactive');
                }
            }
        }

        if (descEl) {
            descEl.innerText = shieldInfo ? `${descText}\n\n${shieldInfo.detailText}` : descText;
        }
    }

    const modal = document.getElementById('card-tcg-modal');
    if (modal) modal.style.display = 'flex';
}

function closeCardTCGModal() {
    playSound('click');
    const modal = document.getElementById('card-tcg-modal');
    if (modal) modal.style.display = 'none';
}

let audioCtx = null;
function getAudioContext() {
    if (!audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) audioCtx = new AudioContext();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    return audioCtx;
}

function isSoundEnabled() {
    const chk = document.getElementById('check-sound');
    return chk ? chk.checked : true;
}

function isHapticEnabled() {
    const chk = document.getElementById('check-haptic');
    return chk ? chk.checked : false;
}

function isTCGModeEnabled() {
    const chk = document.getElementById('check-tcg-mode');
    return chk ? chk.checked : false;
}

function isAITCGModeEnabled() {
    const chk = document.getElementById('check-ai-tcg-mode');
    return chk ? chk.checked : false;
}

function getTCGSubmode() {
    const sel = document.getElementById('select-tcg-submode');
    const raw = sel ? sel.value : localStorage.getItem(STORAGE_KEYS.tcgSubmode);
    if (raw === 'custom') return 'custom';
    if (raw === 'bridge' || raw === 'condition_bridge') return 'bridge';
    return 'preset';
}

function getTCGSaveStorageKey(player, submode = getTCGSubmode()) {
    if (submode === 'custom') return `9gemas_tcg_deck_custom_${player}`;
    if (submode === 'bridge') return `9gemas_tcg_deck_bridge_${player}`;
    return `9gemas_tcg_deck_preset_${player}`;
}

function isToroidalOptionEnabled() {
    const chk = document.getElementById('check-opt-toroidal');
    if (chk) return chk.checked;
    return localStorage.getItem(STORAGE_KEYS.toroidalOpt) === 'true';
}

function isDiagonalOptionEnabled() {
    const chk = document.getElementById('check-opt-diagonal');
    if (chk) return chk.checked;
    return localStorage.getItem(STORAGE_KEYS.diagonalOpt) === 'true';
}

let prevToroidalBeforeTutorial = false;
let prevDiagonalBeforeTutorial = false;

function enableSpecialAttackModesForTutorial() {
    const chkTor = document.getElementById('check-opt-toroidal');
    const chkDiag = document.getElementById('check-opt-diagonal');
    prevToroidalBeforeTutorial = chkTor
        ? Boolean(chkTor.checked)
        : localStorage.getItem(STORAGE_KEYS.toroidalOpt) === 'true';
    prevDiagonalBeforeTutorial = chkDiag
        ? Boolean(chkDiag.checked)
        : localStorage.getItem(STORAGE_KEYS.diagonalOpt) === 'true';

    localStorage.setItem(STORAGE_KEYS.toroidalOpt, 'true');
    localStorage.setItem(STORAGE_KEYS.diagonalOpt, 'true');
    if (chkTor) chkTor.checked = true;
    if (chkDiag) chkDiag.checked = true;
}

function restoreSpecialAttackModesAfterTutorial() {
    const torVal = Boolean(prevToroidalBeforeTutorial);
    const diagVal = Boolean(prevDiagonalBeforeTutorial);

    localStorage.setItem(STORAGE_KEYS.toroidalOpt, String(torVal));
    localStorage.setItem(STORAGE_KEYS.diagonalOpt, String(diagVal));

    const chkTor = document.getElementById('check-opt-toroidal');
    const chkDiag = document.getElementById('check-opt-diagonal');
    if (chkTor) chkTor.checked = torVal;
    if (chkDiag) chkDiag.checked = diagVal;

    if (!torVal) isMapamundiActive = false;
    if (!diagVal) isDiagonalActive = false;
}

function isTutorialSpecialModeLocked() {
    return isTutorialSession && turn === 'red' && tutorialTurnCount <= 2;
}

function advanceTutorialOnSpecialActivation(activatedMode) {
    if (!isTutorialSession || turn !== 'red' || tutorialTurnCount < 3) return;
    if (activatedMode === 'toroidal' && tutorialStep === 8) {
        tutorialStep = 9;
    } else if (activatedMode === 'diagonal' && tutorialStep === 9) {
        tutorialStep = 10;
        tutorialTurn3DoneWaitingNextTurn = true;
    }
}

function triggerVibrate(pattern) {
    if (!isHapticEnabled()) return;
    try {
        if (navigator.vibrate) {
            navigator.vibrate(pattern);
        }
    } catch (e) {}
}

function playSound(type) {
    if (!isSoundEnabled()) return;
    try {
        const ctx = getAudioContext();
        if (!ctx) return;
        const now = ctx.currentTime;

        if (type === 'click') {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(400, now);
            osc.frequency.exponentialRampToValueAtTime(150, now + 0.05);
            gain.gain.setValueAtTime(0.15, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.05);
            osc.connect(gain); gain.connect(ctx.destination);
            osc.start(now); osc.stop(now + 0.05);
        } else if (type === 'fly') {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(200, now);
            osc.frequency.linearRampToValueAtTime(600, now + 0.15);
            gain.gain.setValueAtTime(0.1, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.15);
            osc.connect(gain); gain.connect(ctx.destination);
            osc.start(now); osc.stop(now + 0.15);
        } else if (type === 'hit') {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(120, now);
            osc.frequency.exponentialRampToValueAtTime(40, now + 0.12);
            gain.gain.setValueAtTime(0.25, now);
            gain.gain.linearRampToValueAtTime(0.01, now + 0.12);
            osc.connect(gain); gain.connect(ctx.destination);
            osc.start(now); osc.stop(now + 0.12);
        } else if (type === 'win') {
            const notes = [261.63, 329.63, 392.00, 523.25];
            notes.forEach((freq, idx) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now + idx * 0.1);
                gain.gain.setValueAtTime(0.2, now + idx * 0.1);
                gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.3);
                osc.connect(gain); gain.connect(ctx.destination);
                osc.start(now + idx * 0.1);
                osc.stop(now + idx * 0.1 + 0.3);
            });
        }
    } catch (e) { console.error(e); }
}

const GEM_SVGS = {
    'rojo': `<svg class="gem-svg" viewBox="0 0 24 24"><path fill="#ffe4e6" d="M12 2L6 8h12l-6-6z"/><path fill="#f43f5e" d="M2 8l10 14L6 8H2z"/><path fill="#e11d48" d="M22 8l-10 14 6-14h4z"/><path fill="#ffffff" opacity="0.8" d="M12 2l6 6H6l6-6z"/><path fill="#be123c" d="M6 8l6 14 6-14H6z"/></svg>`,
    'azul': `<svg class="gem-svg" viewBox="0 0 24 24"><path fill="#e0f2fe" d="M12 2L5 8h14l-7-6z"/><path fill="#38bdf8" d="M1 8l11 14L5 8H1z"/><path fill="#0284c7" d="M23 8l-11 14 6-14h5z"/><path fill="#ffffff" opacity="0.85" d="M12 2l7 6H5l7-6z"/><path fill="#0369a1" d="M5 8l7 14 7-14H5z"/></svg>`,
    'amarillo': `<svg class="gem-svg" viewBox="0 0 24 24"><path fill="#fef08a" d="M12 2l9 4v12l-9 4-9-4V6l9-4zm0 2.8L5 7.5v9l7 3.1 7-3.1v-9l-7-2.7z"/><path fill="#ca8a04" d="M3 6l9 14V7.5z"/><path fill="#fde047" d="M12 2v5.5h9z"/></svg>`,
    'verde': `<svg class="gem-svg" viewBox="0 0 24 24"><path fill="#dcfce7" d="M5 3h14l4 6-11 13L1 9l4-6zm7 2.2L4 9h16l-8-3.8z"/><path fill="#15803d" d="M1 9l11 13V9H1z"/><path fill="#4ade80" d="M12 3v6h8z"/></svg>`,
    'naranja': `<svg class="gem-svg" viewBox="0 0 24 24"><path fill="#ffedd5" d="M12 2L3 8l9 14 9-14-9-6zm0 3.5l5.5 3.7H6.5L12 5.5z"/><path fill="#ea580c" d="M3 8l9 14V9.2z"/><path fill="#f97316" d="M12 2v7.2h6.5z"/></svg>`,
    'violeta': `<svg class="gem-svg" viewBox="0 0 24 24"><path fill="#f3e8ff" d="M12 2l8 5-3 13H7L4 7l8-5zm0 3L6 8h12l-6-3z"/><path fill="#6b21a8" d="M4 7l3 13 5-12z"/><path fill="#c084fc" d="M12 2v8h8z"/></svg>`,
    'blanco': `<svg class="gem-svg" viewBox="0 0 24 24"><path fill="#ffffff" d="M12 2L2 9l10 13L22 9 12 2zm0 2.5l6.5 5H5.5L12 4.5z"/><path fill="#94a3b8" d="M2 9l10 13V9.5z"/><path fill="#f8fafc" d="M12 2v7.5h6.5z"/></svg>`,
    'negro': `<svg class="gem-svg" viewBox="0 0 24 24"><path fill="#475569" d="M12 2L2 9l10 13L22 9 12 2zm0 2.5l6.5 5H5.5L12 4.5z"/><path fill="#000000" d="M2 9l10 13V9.5z"/><path fill="#0f172a" d="M12 2v7.5h6.5z"/><path fill="#94a3b8" opacity="0.6" d="M12 4.5l6.5 4.5H12z"/></svg>`,
    'marron': `<svg class="gem-svg" viewBox="0 0 24 24"><path fill="#fed7aa" d="M6 2h12l5 6-11 14L1 8l5-6zm6 2.5L3.8 8h16.4L12 4.5z"/><path fill="#1c0a00" d="M1 8l11 14V8H1z"/><path fill="#582307" d="M12 2v6h8.2z"/></svg>`
};

const HIDDEN_GEM_MYSTERY_SVG = `<svg class="gem-svg hidden-gem-icon" viewBox="0 0 24 24"><path fill="#7dd3fc" opacity="0.5" d="M12 2L3 8l9 14 9-14-9-6z"/><path fill="#bae6fd" opacity="0.4" d="M12 2l9 6H3l9-6z"/><path fill="#0284c7" opacity="0.55" d="M3 8l9 14V8H3z"/></svg>`;

const GEM_CLASSIC_ICONS = {
    'rojo': '🔴', 'azul': '🔵', 'amarillo': '🟡',
    'verde': '🟢', 'naranja': '🟠', 'violeta': '🟣',
    'blanco': '⚪', 'negro': '⚫', 'marron': '🟤'
};

const GEM_TYPES = [
    { id: 'rojo', name: 'Rubí', pts: 1, type: 'primary', desc: '+1⚡ al atacar' },
    { id: 'azul', name: 'Zafiro', pts: 1, type: 'primary', desc: '+1⚡ al robar' },
    { id: 'amarillo', name: 'Topacio', pts: 1, type: 'primary', desc: '+1⚡ al recup.' },
    { id: 'verde', name: 'Esmeralda', pts: 1, type: 'secondary', desc: 'Recupera y roba' },
    { id: 'naranja', name: 'Ámbar', pts: 1, type: 'secondary', desc: 'Max 4⚡ energía' },
    { id: 'violeta', name: 'Amatista', pts: 2, type: 'secondary', desc: '+1⚡ jugar/0⚡ ver' },
    { id: 'blanco', name: 'Diamante', pts: 0, protected: true, type: 'special', desc: 'Protegida/x2 stats' },
    { id: 'negro', name: 'Ónix', pts: 1, type: 'special', desc: '+1⚡ descartar' },
    { id: 'marron', name: 'Cuarzo', pts: 1, type: 'special', desc: 'Iguala al mayor' }
];

const GEM_TRIO_COMBOS = [
    { name: 'Trío Primario', gems: ['rojo', 'azul', 'amarillo'], pts: 1 },
    { name: 'Trío Cálido', gems: ['rojo', 'amarillo', 'naranja'], pts: 1 },
    { name: 'Trío Gélido', gems: ['azul', 'verde', 'violeta'], pts: 1 },
    { name: 'Trío Secundario', gems: ['verde', 'naranja', 'violeta'], pts: 1 },
    { name: 'Trío Místico', gems: ['blanco', 'negro', 'marron'], pts: 2 }
];

let gameMode = 'online';
let aiDifficulty = 'normal';
let myRole = null;
let currentRoomCode = null;
let roomRef = null;
let isSyncing = false;

let board = Array(9).fill(null);
let newlyDeployedCellIndex = null;
let revealedBoardGems = Array(9).fill(false);
let gems = [];
let turn = 'red';
let lastTurnNotified = null;

let currentEnergy = 3;
let previousEnergy = 3;
let maxEnergy = 3;

let isMapamundiActive = false;
let isDiagonalActive = false;

let usedRedEnergyBonusThisTurn = false;
let usedBlueEnergyBonusThisTurn = false;
let usedYellowEnergyBonusThisTurn = false;
let usedBlackEnergyBonusThisTurn = false;

let isInspectMode = false;
let actionLogHistory = [];

let selectedCard = null;
let selectedHandIndex = null;
let selectedBoardIndex = null;
let hands = { red: [], blue: [] };
let decks = { red: [], blue: [] };
let discards = { red: [], blue: [] };
let revealOpponentHand = { red: false, blue: false };

let newlyDrawnCardIndex = { red: null, blue: null };
let discardingCardInfo = { player: null, cardIndex: null };

let lastComboSignatures = { red: "", blue: "" };
let comboFlashTriggers = { red: true, blue: true };

let isTutorialSession = false;
let tutorialStep = 0;
let tutorialTurnCount = 1;
let didStepTwoAttack = false;
let tutorialTurn2DoneWaitingNextTurn = false;
let tutorialTurn3DoneWaitingNextTurn = false;
let coachmarkSequenceTimer = null;

function isDemoRegressionActive() {
    return Boolean(window.DemoRegression && typeof window.DemoRegression.isActive === 'function' && window.DemoRegression.isActive());
}

window.syncDemoStateToEngine = function (demoState) {
    if (!demoState) return;

    gameMode = demoState.gameMode || 'demo';
    board = (demoState.board || Array(9).fill(null)).map(c =>
        c ? { ...c, gemRevealed: c.gemRevealed ? { ...c.gemRevealed } : null } : null
    );
    revealedBoardGems = Array.isArray(demoState.revealedBoardGems)
        ? demoState.revealedBoardGems.slice()
        : Array(9).fill(false);
    gems = (Array.isArray(demoState.gems) && demoState.gems.length === 9)
        ? demoState.gems.map(g => ({ ...g }))
        : gems;

    turn = demoState.turn || 'red';
    if (typeof demoState.currentEnergy === 'number') {
        if (demoState.currentEnergy > currentEnergy && typeof spawnEnergyParticles === 'function') {
            spawnEnergyParticles();
        }
        previousEnergy = currentEnergy;
        currentEnergy = demoState.currentEnergy;
    }
    if (typeof demoState.maxEnergy === 'number') {
        maxEnergy = demoState.maxEnergy;
    }

    if (typeof demoState.isMapamundiActive === 'boolean') isMapamundiActive = demoState.isMapamundiActive;
    if (typeof demoState.isDiagonalActive === 'boolean') isDiagonalActive = demoState.isDiagonalActive;
    if (typeof demoState.usedRedEnergyBonusThisTurn === 'boolean') usedRedEnergyBonusThisTurn = demoState.usedRedEnergyBonusThisTurn;
    if (typeof demoState.usedBlueEnergyBonusThisTurn === 'boolean') usedBlueEnergyBonusThisTurn = demoState.usedBlueEnergyBonusThisTurn;
    if (typeof demoState.usedYellowEnergyBonusThisTurn === 'boolean') usedYellowEnergyBonusThisTurn = demoState.usedYellowEnergyBonusThisTurn;
    if (typeof demoState.usedBlackEnergyBonusThisTurn === 'boolean') usedBlackEnergyBonusThisTurn = demoState.usedBlackEnergyBonusThisTurn;

    hands = {
        red: (demoState.hands && Array.isArray(demoState.hands.red)) ? demoState.hands.red.map(c => ({ ...c })) : [],
        blue: (demoState.hands && Array.isArray(demoState.hands.blue)) ? demoState.hands.blue.map(c => ({ ...c })) : []
    };
    decks = {
        red: (demoState.decks && Array.isArray(demoState.decks.red)) ? demoState.decks.red.map(c => ({ ...c })) : [],
        blue: (demoState.decks && Array.isArray(demoState.decks.blue)) ? demoState.decks.blue.map(c => ({ ...c })) : []
    };
    discards = {
        red: (demoState.discards && Array.isArray(demoState.discards.red)) ? demoState.discards.red.map(c => ({ ...c })) : [],
        blue: (demoState.discards && Array.isArray(demoState.discards.blue)) ? demoState.discards.blue.map(c => ({ ...c })) : []
    };

    if (Array.isArray(demoState.logHistory)) {
        actionLogHistory = demoState.logHistory.slice(0, 15);
    }

    if (typeof syncPermanentBoardEffects === 'function') {
        syncPermanentBoardEffects();
    }

    if (demoState.lastLog) {
        if (!Array.isArray(demoState.logHistory) && actionLogHistory[0] !== demoState.lastLog) {
            actionLogHistory.unshift(demoState.lastLog);
            if (actionLogHistory.length > 15) actionLogHistory.pop();
        }
        const logEl = document.getElementById('log-message');
        if (logEl) logEl.innerText = demoState.lastLog;
    }

    const btnClaim = document.getElementById('btn-claim-victory');
    if (btnClaim) btnClaim.classList.add('hidden');
    const analysisBar = document.getElementById('analysis-bar');
    if (analysisBar) analysisBar.style.display = 'none';

    render();
};

function isOnboardingDismissed() {
    return !isTutorialSession && localStorage.getItem(STORAGE_KEYS.onboardingDone) === 'true';
}

function isTutorialSideActionLocked() {
    if (!isTutorialSession || turn !== 'red') return false;
    if (tutorialStep === 0 || tutorialStep === 1 || tutorialStep === 2 || tutorialStep === 3) return true;
    return false;
}

function finishTutorialSessionWithNotice() {
    isTutorialSession = false;
    tutorialStep = 0;
    tutorialTurnCount = 1;
    didStepTwoAttack = false;
    tutorialTurn2DoneWaitingNextTurn = false;
    tutorialTurn3DoneWaitingNextTurn = false;
    localStorage.setItem(STORAGE_KEYS.onboardingDone, 'true');

    restoreSpecialAttackModesAfterTutorial();
    clearCoachmarkHighlights();

    const bubble = document.getElementById('coachmark-bubble');
    if (bubble) bubble.classList.add('hidden');

    const finishMsg = "✅ ¡Tutorial completado! Podés volver a iniciarlo cuando quieras desde Configuración (⚙️).";
    actionLogHistory.unshift(finishMsg);
    if (actionLogHistory.length > 15) actionLogHistory.pop();
    const logEl = document.getElementById('log-message');
    if (logEl) logEl.innerText = finishMsg;
    const statusEl = document.getElementById('room-status');
    if (statusEl && gameMode === 'ai') {
        statusEl.innerText = `${getAIStatusLabel()}. Sos ROJO • Tutorial listo en ⚙️.`;
    }
    render();
}

function skipOnboardingCoachmarks() {
    playSound('click');
    finishTutorialSessionWithNotice();
}

function advanceTutorialStepManual() {
    playSound('click');
    triggerVibrate(20);
    if (!isTutorialSession) return;
    if (tutorialStep === 2) {
        tutorialStep = 3;
        renderCoachmarks();
    } else if (tutorialStep >= 4 && tutorialStep <= 6) {
        tutorialStep += 1;
        renderCoachmarks();
    } else if (tutorialStep === 7) {
        tutorialTurn2DoneWaitingNextTurn = true;
        renderCoachmarks();
    } else if (tutorialStep === 8) {
        tutorialStep = 9;
        renderCoachmarks();
    } else if (tutorialStep === 9) {
        tutorialStep = 10;
        tutorialTurn3DoneWaitingNextTurn = true;
        renderCoachmarks();
    } else if (tutorialStep === 10) {
        tutorialStep = 11;
        renderCoachmarks();
    } else if (tutorialStep === 11) {
        tutorialStep = 12;
        renderCoachmarks();
    } else if (tutorialStep === 12) {
        tutorialStep = 13;
        renderCoachmarks();
    } else if (tutorialStep >= 13) {
        finishTutorialSessionWithNotice();
    }
}

function resetOnboardingCoachmarks() {
    playSound('click');
    triggerVibrate(25);
    if (isDemoRegressionActive() && window.DemoRegression && typeof window.DemoRegression.stop === 'function') {
        window.DemoRegression.stop();
    }
    localStorage.removeItem(STORAGE_KEYS.onboardingDone);
    enableSpecialAttackModesForTutorial();
    isTutorialSession = true;
    tutorialStep = 0;
    tutorialTurnCount = 1;
    didStepTwoAttack = false;
    tutorialTurn2DoneWaitingNextTurn = false;
    tutorialTurn3DoneWaitingNextTurn = false;
    gameMode = 'ai';
    aiDifficulty = 'easy';
    myRole = 'red';
    lastTurnNotified = null;
    actionLogHistory = [];

    const btnOnline = document.getElementById('btn-mode-online');
    const btnAi = document.getElementById('btn-mode-ai');
    if (btnOnline) btnOnline.classList.remove('active');
    if (btnAi) btnAi.classList.add('active');
    const onlineCtrl = document.getElementById('online-controls');
    const aiCtrl = document.getElementById('ai-controls');
    if (onlineCtrl) onlineCtrl.classList.add('hidden');
    if (aiCtrl) aiCtrl.classList.remove('hidden');

    const statusEl = document.getElementById('room-status');
    if (statusEl) statusEl.innerText = `🎓 Modo Tutorial activo vs IA (Sos ROJO).`;

    const tutState = createTutorialGameState();
    applyGameState(tutState);
}

function clearCoachmarkHighlights() {
    if (coachmarkSequenceTimer) {
        clearTimeout(coachmarkSequenceTimer);
        coachmarkSequenceTimer = null;
    }
    document.querySelectorAll('.coachmark-highlight, .coachmark-highlight-pass').forEach(el => {
        el.classList.remove('coachmark-highlight');
        el.classList.remove('coachmark-highlight-pass');
    });
}

function startSequentialCoachmarkHighlight(selectors, stepDelayMs = 480) {
    clearCoachmarkHighlights();
    if (!Array.isArray(selectors) || selectors.length === 0) return;

    const validEls = selectors
        .map(sel => document.querySelector(sel))
        .filter(Boolean);
    if (validEls.length === 0) return;

    if (validEls.length === 1) {
        validEls[0].classList.add('coachmark-highlight');
        return;
    }

    let currentIdx = 0;
    const stepHighlight = () => {
        validEls.forEach(el => el.classList.remove('coachmark-highlight'));
        validEls[currentIdx].classList.add('coachmark-highlight');
        currentIdx = (currentIdx + 1) % validEls.length;
        coachmarkSequenceTimer = setTimeout(stepHighlight, stepDelayMs);
    };

    stepHighlight();
}

function scrollDownToTarget(el) {
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function ensureAtLeastOneGemVisibleForTutorial() {
    const hasRevealedGem = board.some((c, idx) => (c && c.gemRevealed) || revealedBoardGems[idx]);
    if (!hasRevealedGem) {
        const targetIdx = board.findIndex(c => c !== null) >= 0 ? board.findIndex(c => c !== null) : 4;
        const g = gems[targetIdx] || GEM_TYPES[0];
        revealedBoardGems[targetIdx] = true;
        if (board[targetIdx] && !board[targetIdx].gemRevealed) {
            board[targetIdx].gemRevealed = g;
        }
    }
}

function hasAnyAttackableEnemyForPlayer(player) {
    const directions = ['top', 'bottom', 'left', 'right', 'top-left', 'top-right', 'bottom-left', 'bottom-right'];
    const realMapamundi = isMapamundiActive;
    const realDiagonal = isDiagonalActive;
    isMapamundiActive = isToroidalOptionEnabled();
    isDiagonalActive = isDiagonalOptionEnabled();

    let found = false;
    for (let idx = 0; idx < 9; idx++) {
        const cell = board[idx];
        if (!cell || cell.owner !== player) continue;
        for (const dir of directions) {
            const targetInfo = getAttackTarget(idx, dir);
            if (!targetInfo || targetInfo.targetIdx === null) continue;
            const defender = board[targetInfo.targetIdx];
            if (defender && defender.owner !== player && !defender.isProtected) {
                found = true;
                break;
            }
        }
        if (found) break;
    }

    isMapamundiActive = realMapamundi;
    isDiagonalActive = realDiagonal;
    return found;
}

function hasOrthogonalAttackableEnemyForPlayer(player) {
    const orthoDirs = ['top', 'bottom', 'left', 'right'];
    for (let idx = 0; idx < 9; idx++) {
        const cell = board[idx];
        if (!cell || cell.owner !== player) continue;
        const row = Math.floor(idx / 3);
        const col = idx % 3;
        for (const dir of orthoDirs) {
            let tRow = row;
            let tCol = col;
            if (dir === 'top') tRow -= 1;
            else if (dir === 'bottom') tRow += 1;
            else if (dir === 'left') tCol -= 1;
            else if (dir === 'right') tCol += 1;
            if (tRow < 0 || tRow > 2 || tCol < 0 || tCol > 2) continue;
            const tIdx = tRow * 3 + tCol;
            const defender = board[tIdx];
            if (defender && defender.owner !== player && !defender.isProtected) {
                return true;
            }
        }
    }
    return false;
}

function renderCoachmarks() {
    const bubble = document.getElementById('coachmark-bubble');
    const badgeEl = document.getElementById('coachmark-step-badge');
    const textEl = document.getElementById('coachmark-text');
    const nextBtn = document.getElementById('btn-next-coachmark');
    clearCoachmarkHighlights();

    if (!bubble || !badgeEl || !textEl) return;
    if (nextBtn) nextBtn.classList.add('hidden');

    if (isDemoRegressionActive() || isOnboardingDismissed()) {
        bubble.classList.add('hidden');
        return;
    }

    const activePlayer = gameMode === 'ai' ? 'red' : (myRole || 'red');
    const isHumanTurn = (gameMode === 'ai' && turn === 'red') || (gameMode === 'online' && myRole && turn === myRole);

    if (!isHumanTurn) {
        bubble.classList.add('hidden');
        return;
    }

    const hasOwnedCardOnBoard = board.some(c => c !== null && c.owner === activePlayer);
    const hasEmptyCell = board.some(c => c === null);
    const hasHandCards = hands[activePlayer] && hands[activePlayer].length > 0;
    const hasEnemyOnBoard = board.some(c => c !== null && c.owner !== activePlayer && !c.isProtected);
    const canAttackNow = currentEnergy >= 1 && hasOwnedCardOnBoard && hasEnemyOnBoard && hasAnyAttackableEnemyForPlayer(activePlayer);

    if (isTutorialSession) {
        if ((tutorialTurn2DoneWaitingNextTurn && tutorialTurnCount === 2) ||
            (tutorialTurn3DoneWaitingNextTurn && tutorialTurnCount === 3)) {
            bubble.classList.add('hidden');
            return;
        }

        if (tutorialStep === 0 && currentEnergy >= 2 && hasHandCards && hasEmptyCell) {
            badgeEl.innerText = 'Tutorial 1/4 • Jugar Carta';
            textEl.innerText = 'Elegí una carta de tu mano y tocá una casilla vacía ortogonal junto a la carta Azul del centro para jugarla (2⚡).';
            bubble.classList.remove('hidden');
            const handEl = document.getElementById(`hand-${activePlayer}`);
            if (handEl) handEl.classList.add('coachmark-highlight');
            return;
        }

        if (tutorialStep === 1 && currentEnergy >= 1 && hasOwnedCardOnBoard && hasOrthogonalAttackableEnemyForPlayer(activePlayer)) {
            badgeEl.innerText = 'Tutorial 2/4 • Atacar Rival';
            textEl.innerText = 'Tocá tu carta Roja en el tablero y elegí la dirección hacia la carta Azul para atacarla (1⚡). Si tu número supera al suyo, la enviás al descarte y avanzás a su casilla.';
            bubble.classList.remove('hidden');
            const gridEl = document.getElementById('dynamic-grid');
            if (gridEl) gridEl.classList.add('coachmark-highlight');
            return;
        }

        if (tutorialStep === 2) {
            badgeEl.innerText = 'Tutorial 3/4 • Puntaje y Combos';
            textEl.innerText = didStepTwoAttack
                ? 'Gemas y tríos suman hacia la meta (7 pts). Mirá el marcador arriba y tocá "Siguiente".'
                : 'Sin rival ortogonal al lado ahora. Para atacar (1⚡), tocá tu carta y elegí dirección si tu número supera al rival. Mirá puntaje/tríos arriba y tocá "Siguiente".';
            bubble.classList.remove('hidden');
            if (nextBtn) nextBtn.classList.remove('hidden');
            const scoreboardEl = document.querySelector('.scoreboard');
            if (scoreboardEl) {
                scoreboardEl.classList.add('coachmark-highlight');
                scoreboardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
            return;
        }

        if (tutorialStep === 3) {
            badgeEl.innerText = 'Tutorial 4/4 • Pasar Turno';
            textEl.innerText = 'Tocá PASAR ⏭️ (resaltado en cian) para ceder el turno y ver las acciones laterales en el próximo turno.';
            bubble.classList.remove('hidden');
            const btnPass = document.getElementById('btn-pass-turn');
            if (btnPass && !btnPass.classList.contains('hidden')) {
                btnPass.classList.add('coachmark-highlight-pass');
                btnPass.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
            return;
        }

        if (tutorialStep === 4 && tutorialTurnCount === 2) {
            badgeEl.innerText = 'Turno 2 • Acción 1/4: Robar 1';
            textEl.innerText = 'Robar 1 (1⚡) está dentro de tu Mazo: toma 1 carta y la suma a tu Mano. Mirá cómo se iluminan en secuencia y tocá "Siguiente".';
            bubble.classList.remove('hidden');
            if (nextBtn) nextBtn.classList.remove('hidden');
            startSequentialCoachmarkHighlight([`#pile-deck-${activePlayer}`, `#hand-${activePlayer}`], 480);
            scrollDownToTarget(document.getElementById(`pile-deck-${activePlayer}`) || bubble);
            return;
        }

        if (tutorialStep === 5 && tutorialTurnCount === 2) {
            const hasDiscardCards = discards[activePlayer] && discards[activePlayer].length > 0;
            badgeEl.innerText = 'Turno 2 • Acción 2/4: Recup. 2';
            textEl.innerText = hasDiscardCards
                ? 'Recup. 2 (1⚡) está dentro de tu Descarte y mueve cartas hacia tu Mazo. Mirá el orden iluminado y tocá "Siguiente".'
                : 'Recup. 2 (1⚡) está en tu Descarte y mueve cartas al Mazo (ahora no tenés descartes). Tocá "Siguiente".';
            bubble.classList.remove('hidden');
            if (nextBtn) nextBtn.classList.remove('hidden');
            startSequentialCoachmarkHighlight([`#pile-discard-${activePlayer}`, `#pile-deck-${activePlayer}`], 480);
            scrollDownToTarget(document.getElementById(`pile-discard-${activePlayer}`) || bubble);
            return;
        }

        if (tutorialStep === 6 && tutorialTurnCount === 2) {
            const oppPlayer = activePlayer === 'red' ? 'blue' : 'red';
            badgeEl.innerText = 'Turno 2 • Acción 3/4: Descartar Rival';
            textEl.innerText = 'Descartar Rival (1⚡) saca 1 carta de la Mano rival y la envía al Descarte rival. Mirá la secuencia y tocá "Siguiente".';
            bubble.classList.remove('hidden');
            if (nextBtn) nextBtn.classList.remove('hidden');
            startSequentialCoachmarkHighlight(['#btn-action-discard-opp', `#hand-${oppPlayer}`, `#pile-discard-${oppPlayer}`], 480);
            scrollDownToTarget(document.getElementById('btn-action-discard-opp') || bubble);
            return;
        }

        if (tutorialStep === 7 && tutorialTurnCount === 2) {
            const vCost = hasPlayerControlledGem(activePlayer, 'violeta') ? 0 : 1;
            badgeEl.innerText = 'Turno 2 • Acción 4/4: Ver Gema';
            textEl.innerText = `Ver Gema (${vCost}⚡) revela una gema en el Campo antes de jugar. Tocá "Siguiente" y pasá al Turno 3 para probar los modos especiales.`;
            bubble.classList.remove('hidden');
            if (nextBtn) nextBtn.classList.remove('hidden');
            startSequentialCoachmarkHighlight(['#btn-action-inspect', '#dynamic-grid'], 520);
            scrollDownToTarget(document.getElementById('btn-action-inspect') || bubble);
            return;
        }

        if (tutorialStep === 8 && tutorialTurnCount === 3) {
            const toroidalOn = isToroidalOptionEnabled();
            badgeEl.innerText = 'Turno 3 • Modo 1/2: Borde Opuesto';
            textEl.innerText = toroidalOn
                ? 'Atq. borde opuesto (1⚡ en el turno) permite atacar atravesando los bordes del tablero (efecto espejo 5x5). Activalo o tocá "Siguiente".'
                : 'Atq. borde opuesto está "Off en ⚙️": si querés probar ataques que cruzan los bordes (1⚡ en el turno), activalo en ⚙️. Tocá "Siguiente".';
            bubble.classList.remove('hidden');
            if (nextBtn) nextBtn.classList.remove('hidden');
            const btnMap = document.getElementById('btn-action-mapamundi');
            if (btnMap) {
                btnMap.classList.add('coachmark-highlight');
                scrollDownToTarget(btnMap);
            }
            return;
        }

        if (tutorialStep === 9 && tutorialTurnCount === 3) {
            const diagonalOn = isDiagonalOptionEnabled();
            badgeEl.innerText = 'Turno 3 • Modo 2/2: Atq. Diagonal';
            textEl.innerText = diagonalOn
                ? 'Atq. Diagonal (1⚡ en el turno) habilita ataques en las 4 esquinas y muestra los valores diagonales en las celdas. Activalo o tocá "Siguiente" para pasar al Turno 4.'
                : 'Atq. Diagonal está "Off en ⚙️": si querés atacar en diagonal (1⚡ en el turno), activalo en ⚙️. Tocá "Siguiente" para avanzar.';
            bubble.classList.remove('hidden');
            if (nextBtn) nextBtn.classList.remove('hidden');
            const btnDiag = document.getElementById('btn-action-diagonal');
            if (btnDiag) {
                btnDiag.classList.add('coachmark-highlight');
                scrollDownToTarget(btnDiag);
            }
            return;
        }

        if (tutorialStep === 10 && tutorialTurnCount >= 4) {
            badgeEl.innerText = 'Turno 4 • Gemas 1/2: Descripción Corta';
            textEl.innerText = 'En cada gema revelada ves su descripción corta (puntos, bono de energía o efecto rápido). Mirá el tablero y tocá "Siguiente" para ver la ampliación.';
            bubble.classList.remove('hidden');
            if (nextBtn) nextBtn.classList.remove('hidden');
            const gridEl = document.getElementById('dynamic-grid');
            if (gridEl) {
                gridEl.classList.add('coachmark-highlight');
                scrollDownToTarget(gridEl);
            }
            return;
        }

        if (tutorialStep === 11 && tutorialTurnCount >= 4) {
            badgeEl.innerText = 'Turno 4 • Gemas 2/2: Ampliación (ℹ️)';
            textEl.innerText = 'Tocá el ícono ℹ️ de una gema para abrir su ficha ampliada (puntos, estado de control y detalle). Luego tocá "Siguiente" para seguir.';
            bubble.classList.remove('hidden');
            if (nextBtn) nextBtn.classList.remove('hidden');
            const gemInfoBtn = document.querySelector('#dynamic-grid .gem-info-btn');
            if (gemInfoBtn) {
                gemInfoBtn.classList.add('coachmark-highlight');
                scrollDownToTarget(gemInfoBtn);
            } else {
                const gridEl = document.getElementById('dynamic-grid');
                if (gridEl) {
                    gridEl.classList.add('coachmark-highlight');
                    scrollDownToTarget(gridEl);
                }
            }
            return;
        }

        if (tutorialStep === 12 && tutorialTurnCount >= 4) {
            badgeEl.innerText = 'Extras • Historial de Jugadas';
            textEl.innerText = 'Tocá el registro de acciones para desplegar el historial de jugadas y repasar qué pasó en los últimos turnos. Tocá "Siguiente" para continuar.';
            bubble.classList.remove('hidden');
            if (nextBtn) nextBtn.classList.remove('hidden');
            const logContainerEl = document.getElementById('log-container');
            if (logContainerEl) {
                logContainerEl.classList.add('coachmark-highlight');
                scrollDownToTarget(logContainerEl);
            }
            return;
        }

        if (tutorialStep === 13 && tutorialTurnCount >= 4) {
            badgeEl.innerText = 'Extras • Mazo TCG y Rejugabilidad';
            textEl.innerText = 'Si activás el modo TCG y su ℹ️ en cartas/tablero, ves condición y efecto de cada carta. Tocá "Siguiente" para finalizar (podés reabrir el tutorial desde ⚙️).';
            bubble.classList.remove('hidden');
            if (nextBtn) nextBtn.classList.remove('hidden');
            const tcgTarget = document.querySelector('.hand-card-info-btn, .card-tcg-info-btn, #tcg-mode-badge, #btn-settings');
            if (tcgTarget) {
                tcgTarget.classList.add('coachmark-highlight');
                scrollDownToTarget(tcgTarget);
            }
            return;
        }

        bubble.classList.add('hidden');
        return;
    }

    if (currentEnergy >= 2 && hasHandCards && hasEmptyCell) {
        badgeEl.innerText = 'Guía 1/3 • Jugar Carta';
        textEl.innerText = 'Elegí una carta de tu mano y tocá una casilla vacía para jugarla (cuesta 2⚡).';
        bubble.classList.remove('hidden');
        const handEl = document.getElementById(`hand-${activePlayer}`);
        if (handEl) handEl.classList.add('coachmark-highlight');
        return;
    }

    if (canAttackNow) {
        badgeEl.innerText = 'Guía 2/3 • Atacar';
        textEl.innerText = 'Tocá tu carta en el tablero y elegí una dirección para atacar si superás al rival (cuesta 1⚡).';
        bubble.classList.remove('hidden');
        const gridEl = document.getElementById('dynamic-grid');
        if (gridEl) gridEl.classList.add('coachmark-highlight');
        return;
    }

    if (hasOwnedCardOnBoard || currentEnergy < 2) {
        badgeEl.innerText = 'Guía 3/3 • Puntaje y Turno';
        textEl.innerText = 'Sumá puntos controlando gemas y tríos hasta llegar a la meta, y pasá el turno cuando termines.';
        bubble.classList.remove('hidden');
        const btnPass = document.getElementById('btn-pass-turn');
        if (btnPass && !btnPass.classList.contains('hidden')) {
            btnPass.classList.add('coachmark-highlight-pass');
        }
        return;
    }

    bubble.classList.add('hidden');
}

function createTutorialGameState() {
    const baseState = createInitialGameState();
    const tutorialGems = [...GEM_TYPES];
    const centerGem = tutorialGems[4];

    const newBoard = Array(9).fill(null);
    newBoard[4] = {
        val: 3,
        top: 3,
        right: 3,
        bottom: 3,
        left: 3,
        specialDir: 'top',
        powerCondition: 'none',
        powerEffect: 'none',
        owner: 'blue',
        gemRevealed: centerGem,
        isProtected: false
    };

    const newRevealed = Array(9).fill(false);
    newRevealed[4] = true;

    const redHand = [...baseState.hands.red];
    if (!redHand.some(c => Math.max(c.top, c.bottom, c.left, c.right) >= 6)) {
        redHand[0] = {
            val: 7,
            top: 7,
            right: 7,
            bottom: 7,
            left: 2,
            specialDir: 'left',
            powerCondition: 'none',
            powerEffect: 'none'
        };
    }

    const redDiscards = baseState.discards.red && baseState.discards.red.length > 0
        ? baseState.discards.red
        : [{
            val: 5,
            top: 5,
            right: 5,
            bottom: 5,
            left: 1,
            specialDir: 'left',
            powerCondition: 'none',
            powerEffect: 'none'
        }];

    return {
        ...baseState,
        board: newBoard,
        revealedBoardGems: newRevealed,
        gems: tutorialGems,
        turn: 'red',
        currentEnergy: 3,
        maxEnergy: 3,
        hands: {
            red: redHand,
            blue: baseState.hands.blue
        },
        discards: {
            red: redDiscards,
            blue: baseState.discards.blue
        },
        lastLog: '🎓 Tutorial iniciado: jugá una carta al lado de la carta Azul del centro (2⚡) y luego atacala (1⚡).'
    };
}

function getDiamondTempShieldBadgeHTML(cell) {
    if (!cell || !cell.diamondTempShield) return '';
    const info = getShieldExpirationInfo(cell, cell.owner);
    const ownerName = info ? info.ownerName : (cell.owner === 'red' ? 'Rojo' : 'Azul');
    const shortTag = info ? info.shortTag : (cell.owner === 'red' ? 'R' : 'A');
    return `<div class="diamond-temp-shield-badge" title="Escudo temporal de Diamante: vence al inicio del próximo turno de ${ownerName}">💠 1T (${shortTag})</div>`;
}

function getAIStatusLabel() {
    const diffNames = { easy: 'Fácil', normal: 'Normal', hard: 'Avanzado' };
    const tcgLabel = isAITCGModeEnabled() ? ' • 🎴 Mazo con Poderes TCG' : ' • ⚡ Mazo Estándar (Sin Poderes)';
    return `🤖 IA (${diffNames[aiDifficulty] || 'Normal'})${tcgLabel}`;
}

function initGameApp() {
    initSettingsManager();

    const urlParams = new URLSearchParams(window.location.search);
    const roomParam = urlParams.get('sala');

    if (!roomParam && localStorage.getItem(STORAGE_KEYS.onboardingDone) !== 'true') {
        enableSpecialAttackModesForTutorial();
        isTutorialSession = true;
        tutorialStep = 0;
        tutorialTurnCount = 1;
        didStepTwoAttack = false;
        tutorialTurn2DoneWaitingNextTurn = false;
        tutorialTurn3DoneWaitingNextTurn = false;
        gameMode = 'ai';
        aiDifficulty = 'easy';
        myRole = 'red';
        const btnOnline = document.getElementById('btn-mode-online');
        const btnAi = document.getElementById('btn-mode-ai');
        if (btnOnline) btnOnline.classList.remove('active');
        if (btnAi) btnAi.classList.add('active');
        const onlineCtrl = document.getElementById('online-controls');
        const aiCtrl = document.getElementById('ai-controls');
        if (onlineCtrl) onlineCtrl.classList.add('hidden');
        if (aiCtrl) aiCtrl.classList.remove('hidden');
        const statusEl = document.getElementById('room-status');
        if (statusEl) statusEl.innerText = `🎓 Modo Tutorial activo vs IA (Sos ROJO).`;

        applyGameState(createTutorialGameState());
        return;
    }

    const initialState = createInitialGameState();
    applyGameState(initialState);

    if (roomParam) {
        switchGameMode('online');
        const roomInput = document.getElementById('room-code-input');
        if (roomInput) roomInput.value = roomParam;
        joinRoomAuto(roomParam);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGameApp);
} else {
    initGameApp();
}


function toggleLogExpand() {
    playSound('click');
    triggerVibrate(20);
    const container = document.getElementById('log-container');
    if (container) container.classList.toggle('expanded');
}

const TCG_DEEF_SLOTS = [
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

const REQUIRED_MINOR_COUNTS = { 0: 1, 1: 2, 2: 2, 3: 2, 4: 2 };

function updateMinorCounterLive() {
    const counterEl = document.getElementById('tcg-minor-counter');
    if (!counterEl) return;

    const counts = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 };
    for (let idx = 0; idx < TCG_DEEF_SLOTS.length; idx++) {
        const sel = document.getElementById(`tcg-minor-${idx}`);
        if (!sel) continue;
        const val = parseInt(sel.value, 10);
        if (counts[val] !== undefined) counts[val]++;
    }

    let allValid = true;
    const pills = [0, 1, 2, 3, 4].map((v) => {
        const current = counts[v];
        const target = REQUIRED_MINOR_COUNTS[v];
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
            <button type="button" id="btn-autocomplete-minors" style="padding: 3px 7px; font-size: 0.56rem; font-weight: bold; background: rgba(56, 189, 248, 0.18); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.5); border-radius: 5px; cursor: pointer;">
                🎲 Autocompletar válido
            </button>
        </div>
        <div style="display: flex; flex-wrap: wrap; gap: 4px; font-size: 0.56rem;">${pills}</div>
    `;

    const btnAuto = document.getElementById('btn-autocomplete-minors');
    if (btnAuto) {
        btnAuto.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            autocompleteValidMinors();
        };
    }
}

function autocompleteValidMinors() {
    playSound('click');
    triggerVibrate(25);
    const validPool = shuffle([0, 1, 1, 2, 2, 3, 3, 4, 4]);
    for (let idx = 0; idx < TCG_DEEF_SLOTS.length; idx++) {
        const sel = document.getElementById(`tcg-minor-${idx}`);
        if (sel && validPool[idx] !== undefined) {
            sel.value = String(validPool[idx]);
        }
    }
    updateMinorCounterLive();
}

function buildDefaultTCGDeckForSubmode(submode) {
    const usedPresetIds = new Set();
    return TCG_DEEF_SLOTS.map((slot) => {
        if (submode === 'preset' && typeof getPresetOptionsForValue === 'function') {
            const pool = getPresetOptionsForValue(slot.val);
            const unused = pool.find(opt => !usedPresetIds.has(opt.id)) || pool[0];
            if (unused) {
                usedPresetIds.add(unused.id);
                return {
                    val: slot.val,
                    minorVal: 2,
                    specialDir: 'top',
                    presetId: unused.id,
                    energyCost: unused.energyCost,
                    powerCondition: unused.powerCondition,
                    powerEffect: unused.powerEffect,
                    targetGemId: unused.targetGemId || null
                };
            }
        }
        return {
            val: slot.val,
            minorVal: 2,
            specialDir: 'top',
            powerCondition: 'none',
            powerEffect: 'rojo',
            energyCost: 2
        };
    });
}

function initSettingsManager() {
    const DEFAULT_SKIN = 'modern';

    const btnSettings = document.getElementById('btn-settings');
    const modalSettings = document.getElementById('modal-settings');
    const btnCloseSettings = document.getElementById('btn-close-settings');
    const selectSkin = document.getElementById('select-skin');
    const checkHaptic = document.getElementById('check-haptic');
    const checkTcgMode = document.getElementById('check-tcg-mode');
    const selectTcgSubmode = document.getElementById('select-tcg-submode');
    const checkAiTcgMode = document.getElementById('check-ai-tcg-mode');
    const checkToroidalOpt = document.getElementById('check-opt-toroidal');
    const checkDiagonalOpt = document.getElementById('check-opt-diagonal');
    const btnResetCoachmarks = document.getElementById('btn-reset-coachmarks');
    const tcgBuilderContainer = document.getElementById('tcg-builder-container');
    const btnOpenTcgBuilder = document.getElementById('btn-open-tcg-builder');

    if (checkTcgMode) {
        checkTcgMode.checked = localStorage.getItem(STORAGE_KEYS.tcgMode) === 'true';
        if (tcgBuilderContainer) tcgBuilderContainer.classList.toggle('hidden', !checkTcgMode.checked);
    }

    if (selectTcgSubmode) {
        const savedSubmode = localStorage.getItem(STORAGE_KEYS.tcgSubmode) || 'preset';
        selectTcgSubmode.value = (savedSubmode === 'custom' || savedSubmode === 'bridge' || savedSubmode === 'condition_bridge')
            ? savedSubmode
            : 'preset';
        selectTcgSubmode.addEventListener('change', () => {
            playSound('click');
            localStorage.setItem(STORAGE_KEYS.tcgSubmode, selectTcgSubmode.value);
            syncConditionBridgeState(turn);
            render();
        });
    }

    if (checkAiTcgMode) {
        checkAiTcgMode.checked = localStorage.getItem(STORAGE_KEYS.aiTcgMode) === 'true';
    }

    if (checkToroidalOpt) {
        checkToroidalOpt.checked = localStorage.getItem(STORAGE_KEYS.toroidalOpt) === 'true';
        checkToroidalOpt.addEventListener('change', () => {
            playSound('click');
            localStorage.setItem(STORAGE_KEYS.toroidalOpt, checkToroidalOpt.checked);
            if (!checkToroidalOpt.checked) isMapamundiActive = false;
            render();
        });
    }

    if (checkDiagonalOpt) {
        checkDiagonalOpt.checked = localStorage.getItem(STORAGE_KEYS.diagonalOpt) === 'true';
        checkDiagonalOpt.addEventListener('change', () => {
            playSound('click');
            localStorage.setItem(STORAGE_KEYS.diagonalOpt, checkDiagonalOpt.checked);
            if (!checkDiagonalOpt.checked) isDiagonalActive = false;
            render();
        });
    }

    if (checkAiTcgMode) {
        checkAiTcgMode.addEventListener('change', () => {
            playSound('click');
            localStorage.setItem(STORAGE_KEYS.aiTcgMode, checkAiTcgMode.checked);
            const statusEl = document.getElementById('room-status');
            if (gameMode === 'ai' && statusEl) {
                statusEl.innerText = `${getAIStatusLabel()}. Sos ROJO.`;
            }
            render();
        });
    }

    if (checkTcgMode) {
        checkTcgMode.addEventListener('change', () => {
            playSound('click');
            if (tcgBuilderContainer) tcgBuilderContainer.classList.toggle('hidden', !checkTcgMode.checked);
            localStorage.setItem(STORAGE_KEYS.tcgMode, checkTcgMode.checked);
            syncConditionBridgeState(turn);
            render();
        });
    }

    if (btnOpenTcgBuilder) {
        btnOpenTcgBuilder.addEventListener('click', () => {
            playSound('click');
            openTCGBuilderModal();
        });
    }

    if (btnResetCoachmarks) {
        btnResetCoachmarks.addEventListener('click', () => {
            resetOnboardingCoachmarks();
            if (modalSettings) modalSettings.style.display = 'none';
        });
    }

    if (checkHaptic && localStorage.getItem('9gemas_haptic_set') === null) {
        checkHaptic.checked = false;
    } else if (checkHaptic) {
        checkHaptic.checked = localStorage.getItem('9gemas_haptic_val') === 'true';
    }

    function applySkin(skinName) {
        const classesToRemove = [];
        document.body.classList.forEach(className => {
            if (className.startsWith('skin-')) classesToRemove.push(className);
        });
        classesToRemove.forEach(cls => document.body.classList.remove(cls));
        document.body.classList.add(`skin-${skinName}`);
    }

    function loadSavedSkin() {
        const savedSkin = localStorage.getItem(STORAGE_KEYS.skin) || DEFAULT_SKIN;
        applySkin(savedSkin);
        if (selectSkin) selectSkin.value = savedSkin;
    }

    function saveSkinPreference() {
        playSound('click');
        triggerVibrate(30);
        if (!selectSkin) return;
        const chosenSkin = selectSkin.value;
        localStorage.setItem(STORAGE_KEYS.skin, chosenSkin);
        applySkin(chosenSkin);

        if (checkToroidalOpt) {
            localStorage.setItem(STORAGE_KEYS.toroidalOpt, checkToroidalOpt.checked);
            if (!checkToroidalOpt.checked) isMapamundiActive = false;
        }
        if (checkDiagonalOpt) {
            localStorage.setItem(STORAGE_KEYS.diagonalOpt, checkDiagonalOpt.checked);
            if (!checkDiagonalOpt.checked) isDiagonalActive = false;
        }
        if (checkTcgMode) {
            localStorage.setItem(STORAGE_KEYS.tcgMode, checkTcgMode.checked);
        }
        if (selectTcgSubmode) {
            localStorage.setItem(STORAGE_KEYS.tcgSubmode, selectTcgSubmode.value);
        }
        if (checkAiTcgMode) {
            localStorage.setItem(STORAGE_KEYS.aiTcgMode, checkAiTcgMode.checked);
        }

        if (checkHaptic) {
            localStorage.setItem('9gemas_haptic_set', 'true');
            localStorage.setItem('9gemas_haptic_val', checkHaptic.checked);
        }

        if (modalSettings) modalSettings.style.display = 'none';
        render();
    }

    if (btnSettings && modalSettings) {
        btnSettings.addEventListener('click', () => { playSound('click'); triggerVibrate(20); modalSettings.style.display = 'flex'; });
    }
    if (btnCloseSettings) {
        btnCloseSettings.addEventListener('click', saveSkinPreference);
    }
    if (modalSettings) {
        modalSettings.addEventListener('click', (e) => {
            if (e.target === modalSettings) modalSettings.style.display = 'none';
        });
    }

    loadSavedSkin();
}

function openTCGBuilderModal() {
    const container = document.getElementById('tcg-slots-container');
    if (!container) return;
    container.innerHTML = '';

    const submode = getTCGSubmode();
    const titleEl = document.getElementById('tcg-builder-title');
    const subEl = document.getElementById('tcg-builder-subtitle');

    if (titleEl) {
        titleEl.innerText = submode === 'preset'
            ? 'Mazo TCG Preasignado'
            : (submode === 'bridge' ? 'Mazo TCG • Puente de Condiciones' : 'Constructor de Mazo TCG Custom');
    }
    if (subEl) {
        subEl.innerText = submode === 'preset'
            ? 'Sin repetir carta: elegí carta preasignada, valor flojo (0-4) y dirección débil.'
            : 'Configura valor flojo, dirección débil, condición y efecto para cada carta.';
    }

    const counterBox = document.createElement('div');
    counterBox.id = 'tcg-minor-counter';
    counterBox.style.cssText = 'background: rgba(15, 23, 42, 0.75); border: 1px solid #334155; border-radius: 7px; padding: 6px 8px; margin-bottom: 8px;';
    container.appendChild(counterBox);

    const savedDeck = getSavedCustomTCGDeck('red', submode);

    TCG_DEEF_SLOTS.forEach((slot, idx) => {
        const currentVal = savedDeck[idx] || { minorVal: 2, specialDir: 'top', powerCondition: 'none', powerEffect: 'rojo' };
        const div = document.createElement('div');
        div.className = 'tcg-card-row';
        div.style.cssText = "flex-direction: column; align-items: stretch; gap: 4px; margin-bottom: 8px;";

        const minorAndDirHtml = `
            <div style="display: flex; justify-content: space-between; align-items: center;">
                <span><b>${slot.label}</b> (Base: ${slot.val})</span>
                <div style="display: flex; gap: 4px;">
                    <select id="tcg-minor-${idx}" title="Valor Flojo (0-4)">
                        <option value="0" ${currentVal.minorVal === 0 ? 'selected' : ''}>0</option>
                        <option value="1" ${currentVal.minorVal === 1 ? 'selected' : ''}>1</option>
                        <option value="2" ${currentVal.minorVal === 2 ? 'selected' : ''}>2</option>
                        <option value="3" ${currentVal.minorVal === 3 ? 'selected' : ''}>3</option>
                        <option value="4" ${currentVal.minorVal === 4 ? 'selected' : ''}>4</option>
                    </select>
                    <select id="tcg-dir-${idx}" title="Dirección Débil">
                        <option value="top" ${currentVal.specialDir === 'top' ? 'selected' : ''}>⬆️ Arriba</option>
                        <option value="bottom" ${currentVal.specialDir === 'bottom' ? 'selected' : ''}>⬇️ Abajo</option>
                        <option value="left" ${currentVal.specialDir === 'left' ? 'selected' : ''}>⬅️ Izquierda</option>
                        <option value="right" ${currentVal.specialDir === 'right' ? 'selected' : ''}>➡️ Derecha</option>
                    </select>
                </div>
            </div>
        `;

        if (submode === 'preset') {
            const options = (typeof getPresetOptionsForValue === 'function')
                ? getPresetOptionsForValue(slot.val)
                : [];
            const chosenPreset = (typeof resolvePresetCardConfig === 'function')
                ? resolvePresetCardConfig(slot.val, currentVal.presetId)
                : { id: 'default', name: 'Carta Preasignada', energyCost: 2, desc: '' };

            const presetOptionsHtml = options.map(opt =>
                `<option value="${opt.id}" ${chosenPreset.id === opt.id ? 'selected' : ''}>${opt.name} (${opt.energyCost}⚡)</option>`
            ).join('');

            div.innerHTML = `
                ${minorAndDirHtml}
                <select id="tcg-preset-${idx}" style="width: 100%; font-size: 0.62rem; padding: 3px; background: #0f172a; color: #38bdf8; border: 1px solid #334155; border-radius: 4px;">
                    ${presetOptionsHtml}
                </select>
                <div style="font-size: 0.56rem; color: #cbd5e1; line-height: 1.25; padding: 2px 4px; background: rgba(15,23,42,0.5); border-radius: 4px;">
                    ${chosenPreset.desc || ''}
                </div>
            `;
            container.appendChild(div);

            const presetSelect = div.querySelector(`#tcg-preset-${idx}`);
            if (presetSelect) {
                presetSelect.addEventListener('change', (e) => {
                    const nextPreset = (typeof resolvePresetCardConfig === 'function')
                        ? resolvePresetCardConfig(slot.val, e.target.value)
                        : chosenPreset;
                    const descBox = div.lastElementChild;
                    if (descBox) descBox.innerText = nextPreset.desc || '';
                });
            }
        } else {
            const conditionOptionsHtml = `<option value="none" ${currentVal.powerCondition === 'none' ? 'selected' : ''}>Sin Condición</option>` +
                ACTIVE_TCG_GEM_TYPES_LIST.map(g => `<option value="${g.id}" ${currentVal.powerCondition === g.id ? 'selected' : ''}>Controlar: ${g.name}</option>`).join('');

            const effectOptionsHtml = ACTIVE_TCG_GEM_TYPES_LIST.map(g => `<option value="${g.id}" ${currentVal.powerEffect === g.id ? 'selected' : ''}>Efecto: ${g.name}</option>`).join('');

            div.innerHTML = `
                ${minorAndDirHtml}
                <div style="display: flex; gap: 4px;">
                    <select id="tcg-cond-${idx}" style="flex: 1; font-size: 0.6rem; padding: 3px; background: #0f172a; color: #38bdf8; border: 1px solid #334155; border-radius: 4px;">
                        ${conditionOptionsHtml}
                    </select>
                    <select id="tcg-eff-${idx}" style="flex: 1; font-size: 0.6rem; padding: 3px; background: #0f172a; color: #fbbf24; border: 1px solid #334155; border-radius: 4px;">
                        ${effectOptionsHtml}
                    </select>
                </div>
            `;
            container.appendChild(div);
        }

        const minorSelect = div.querySelector(`#tcg-minor-${idx}`);
        if (minorSelect) {
            minorSelect.addEventListener('change', () => {
                playSound('click');
                updateMinorCounterLive();
            });
        }
    });

    updateMinorCounterLive();

    const modalBuilder = document.getElementById('modal-tcg-builder');
    if (modalBuilder) modalBuilder.style.display = 'flex';
}

function getSavedCustomTCGDeck(player, submode = getTCGSubmode()) {
    const key = getTCGSaveStorageKey(player, submode);
    const raw = localStorage.getItem(key);

    if (raw) {
        try {
            const parsed = JSON.parse(raw);
            if (parsed && !Array.isArray(parsed) && Array.isArray(parsed.slots)) {
                const versionMatches = parsed.version === ACTIVE_TCG_CATALOG_VERSION;
                const validCount = parsed.slots.length === TCG_DEEF_SLOTS.length;
                const allPresetsValid = submode !== 'preset' || parsed.slots.every((item, idx) => {
                    const expectedVal = TCG_DEEF_SLOTS[idx].val;
                    return typeof isValidPresetIdForValue === 'function'
                        ? isValidPresetIdForValue(expectedVal, item && item.presetId)
                        : Boolean(item && item.presetId);
                });

                if (versionMatches && validCount && allPresetsValid) {
                    return parsed.slots.map((item, idx) => {
                        const slotVal = TCG_DEEF_SLOTS[idx].val;
                        if (submode === 'preset' && typeof resolvePresetCardConfig === 'function') {
                            const fresh = resolvePresetCardConfig(slotVal, item.presetId);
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
                            ...item,
                            val: slotVal
                        };
                    });
                }
            }
        } catch (e) {}

        localStorage.removeItem(key);
    }

    const freshDeck = buildDefaultTCGDeckForSubmode(submode);
    localStorage.setItem(key, JSON.stringify({
        version: ACTIVE_TCG_CATALOG_VERSION,
        slots: freshDeck
    }));
    return freshDeck;
}

function saveCustomTCGDeck() {
    playSound('click');
    triggerVibrate(30);

    const submode = getTCGSubmode();
    const customDeck = [];
    const counts = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 };
    const seenPresetIds = new Set();

    for (let idx = 0; idx < TCG_DEEF_SLOTS.length; idx++) {
        const slot = TCG_DEEF_SLOTS[idx];
        const minorVal = parseInt(document.getElementById(`tcg-minor-${idx}`).value, 10);
        const specialDir = document.getElementById(`tcg-dir-${idx}`).value;

        if (counts[minorVal] !== undefined) {
            counts[minorVal]++;
        }

        if (submode === 'preset') {
            const presetEl = document.getElementById(`tcg-preset-${idx}`);
            const presetId = presetEl ? presetEl.value : undefined;
            const preset = (typeof resolvePresetCardConfig === 'function')
                ? resolvePresetCardConfig(slot.val, presetId)
                : { id: presetId, energyCost: 2, powerCondition: 'none', powerEffect: 'rojo' };

            if (seenPresetIds.has(preset.id)) {
                triggerVibrate([40, 40]);
                alert(`⚠️ Carta repetida en el mazo:\n"${preset.name}" ya está asignada en otro slot.\nNo se pueden repetir cartas en el mazo.`);
                return;
            }
            seenPresetIds.add(preset.id);

            customDeck.push({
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
            const powerCondition = document.getElementById(`tcg-cond-${idx}`).value;
            const powerEffect = document.getElementById(`tcg-eff-${idx}`).value;
            const customKey = `${slot.val}_${minorVal}_${specialDir}_${powerCondition}_${powerEffect}`;
            if (seenPresetIds.has(customKey)) {
                triggerVibrate([40, 40]);
                alert(`⚠️ Carta repetida en el mazo:\nTenés dos cartas idénticas (mismo valor, flojo, dirección, condición y efecto).`);
                return;
            }
            seenPresetIds.add(customKey);

            customDeck.push({
                val: slot.val,
                minorVal,
                specialDir,
                powerCondition,
                powerEffect,
                energyCost: 2
            });
        }
    }

    if (counts[0] !== 1 || counts[1] !== 2 || counts[2] !== 2 || counts[3] !== 2 || counts[4] !== 2) {
        triggerVibrate([40, 40]);
        alert(`⚠️ Mazo inválido:\nDebes elegir exactamente:\n- Un (1) '0'\n- Dos (2) '1'\n- Dos (2) '2'\n- Dos (3) '3'\n- Dos (4) '4'\n\nRevisa los valores seleccionados.`);
        return;
    }

    localStorage.setItem(getTCGSaveStorageKey('red', submode), JSON.stringify({
        version: ACTIVE_TCG_CATALOG_VERSION,
        slots: customDeck
    }));
    const modalBuilder = document.getElementById('modal-tcg-builder');
    if (modalBuilder) modalBuilder.style.display = 'none';
    alert(submode === 'preset' ? "¡Mazo TCG Preasignado guardado con éxito!" : "¡Mazo TCG custom guardado con éxito!");
}

function showGemDetails(gemObj, isControlled, owner) {
    if (!gemObj) return;
    playSound('click');
    triggerVibrate(20);
    const isClassic = document.body.classList.contains('skin-classic');
    const iconContainer = document.getElementById('modal-gem-icon');

    if (iconContainer) {
        iconContainer.innerHTML = isClassic
            ? `<span style="font-size: 2.8rem;">${GEM_CLASSIC_ICONS[gemObj.id] || '💎'}</span>`
            : (GEM_SVGS[gemObj.id] || '');
    }

    const titleEl = document.getElementById('modal-gem-title');
    if (titleEl) titleEl.innerText = `${gemObj.protected ? '🛡️ ' : ''}${gemObj.name}`;

    const statusText = isControlled
        ? (owner === 'red' ? '🔴 Controlada por Jugador Rojo' : '🔵 Controlada por Jugador Azul')
        : '💎 Gema en el Tablero';
    const ptsEl = document.getElementById('modal-gem-pts');
    if (ptsEl) ptsEl.innerText = `Puntos: ${gemObj.pts} | ${statusText}`;

    const descEl = document.getElementById('modal-gem-desc');
    if (descEl) descEl.innerText = gemObj.desc;

    const modalGem = document.getElementById('gem-info-modal');
    if (modalGem) modalGem.style.display = 'flex';
}

function closeGemInfoModal() {
    playSound('click');
    const modalGem = document.getElementById('gem-info-modal');
    if (modalGem) modalGem.style.display = 'none';
}

function switchGameMode(mode) {
    playSound('click');
    triggerVibrate(25);
    if (mode !== 'demo' && isDemoRegressionActive() && window.DemoRegression && typeof window.DemoRegression.stop === 'function') {
        window.DemoRegression.stop();
    }
    gameMode = mode;
    const btnOnline = document.getElementById('btn-mode-online');
    const btnAi = document.getElementById('btn-mode-ai');
    if (btnOnline) btnOnline.classList.toggle('active', mode === 'online');
    if (btnAi) btnAi.classList.toggle('active', mode === 'ai');

    const onlineCtrl = document.getElementById('online-controls');
    const aiCtrl = document.getElementById('ai-controls');
    const btnShare = document.getElementById('btn-share-link');
    if (onlineCtrl) onlineCtrl.classList.toggle('hidden', mode !== 'online');
    if (aiCtrl) aiCtrl.classList.toggle('hidden', mode !== 'ai');
    if (btnShare) btnShare.classList.add('hidden');

    const statusEl = document.getElementById('room-status');
    if (statusEl) {
        statusEl.innerText = mode === 'ai'
            ? `${getAIStatusLabel()}. Elegí dificultad e iniciá.`
            : "Crea una sala o únete con un código.";
    }
    render();
}

function shuffle(array) {
    const arr = Array.isArray(array) ? array.slice() : [];
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

function generateBalancedDeck() {
    const globals = [5, 5, 6, 6, 7, 7, 8, 8, 9];
    const minors = shuffle([0, 1, 1, 2, 2, 3, 3, 4, 4]);
    const directions = ['top', 'right', 'bottom', 'left'];

    return globals.map((majorVal, idx) => {
        const specialDir = directions[Math.floor(Math.random() * directions.length)];
        const card = {
            val: majorVal, top: majorVal, right: majorVal, bottom: majorVal, left: majorVal,
            specialDir, powerCondition: 'none', powerEffect: 'none'
        };
        card[specialDir] = minors[idx];
        return card;
    });
}

function generateAITCGDeckConfig() {
    const baseDeck = generateBalancedDeck();
    const effectPool = ['rojo', 'azul', 'amarillo', 'verde', 'naranja', 'violeta', 'blanco', 'negro', 'marron'];
    const conditionPool = aiDifficulty === 'easy'
        ? ['none', 'none', 'rojo', 'azul']
        : ['none', 'rojo', 'azul', 'amarillo', 'verde', 'naranja', 'violeta'];

    return baseDeck.map((card, idx) => {
        const powerEffect = effectPool[idx % effectPool.length];
        const powerCondition = aiDifficulty === 'hard'
            ? conditionPool[(idx + 2) % conditionPool.length]
            : (idx % 2 === 0 ? 'none' : conditionPool[idx % conditionPool.length]);

        return {
            val: card.val,
            minorVal: card[card.specialDir],
            specialDir: card.specialDir,
            powerCondition,
            powerEffect,
            energyCost: 2
        };
    });
}

function getCardPlayEnergyCost(card, player = turn) {
    if (!card) return 2;
    if (typeof getEffectiveCardEnergyCost === 'function') {
        return getEffectiveCardEnergyCost(card, player, { board, decks, hands, discards });
    }
    return typeof card.energyCost === 'number' ? card.energyCost : 2;
}

function generateTCGDeckForPlayer(player) {
    const rawSubmode = player === 'blue' && gameMode === 'ai' ? 'custom' : getTCGSubmode();
    const lookupSubmode = rawSubmode === 'bridge' ? 'preset' : rawSubmode;
    const customConfig = (player === 'blue' && gameMode === 'ai')
        ? generateAITCGDeckConfig()
        : getSavedCustomTCGDeck(player, lookupSubmode);

    return customConfig.map((item, idx) => {
        const slotVal = item.val || (TCG_DEEF_SLOTS[idx] ? TCG_DEEF_SLOTS[idx].val : 6);
        const minorVal = typeof item.minorVal === 'number' ? item.minorVal : 2;
        const specialDir = item.specialDir || 'top';

        let resolved = {
            powerCondition: item.powerCondition || 'none',
            powerEffect: item.powerEffect || 'rojo',
            energyCost: typeof item.energyCost === 'number' ? item.energyCost : 2,
            targetGemId: item.targetGemId || null
        };

        if (lookupSubmode === 'preset' && typeof resolvePresetCardConfig === 'function') {
            const freshPreset = resolvePresetCardConfig(slotVal, item.presetId);
            resolved = {
                powerCondition: freshPreset.powerCondition,
                powerEffect: freshPreset.powerEffect,
                energyCost: freshPreset.energyCost,
                targetGemId: freshPreset.targetGemId || null
            };
        }

        const card = {
            val: slotVal,
            top: slotVal, right: slotVal, bottom: slotVal, left: slotVal,
            specialDir,
            powerCondition: resolved.powerCondition,
            powerEffect: resolved.powerEffect,
            energyCost: resolved.energyCost,
            targetGemId: resolved.targetGemId
        };
        card[specialDir] = minorVal;
        return card;
    });
}

function canPlayerUseTCG(player) {
    return (player === 'blue' && gameMode === 'ai') ? isAITCGModeEnabled() : isTCGModeEnabled();
}

function triggerTCGPower(playedCard, currentBoard, player, energyNow, playerDecks, playerHands, playerDiscards, boardIdx) {
    if (!canPlayerUseTCG(player)) return { logText: '', energyDelta: 0, finalBoardIndex: boardIdx };
    if (!playedCard || !playedCard.powerEffect || playedCard.powerEffect === 'none') {
        return { logText: '', energyDelta: 0, finalBoardIndex: boardIdx };
    }
    if (typeof resolveTCGCardPower === 'function') {
        return resolveTCGCardPower(
            playedCard,
            currentBoard,
            player,
            energyNow,
            playerDecks,
            playerHands,
            playerDiscards,
            boardIdx,
            {
                gems,
                revealedBoardGems,
                onCardMoved: (newIdx) => {
                    newlyDeployedCellIndex = newIdx;
                }
            }
        );
    }
    return { logText: '', energyDelta: 0, finalBoardIndex: boardIdx };
}

function applyGemDeployEffect(gem, player, boardIdx) {
    if (!gem) return { logText: '', energyDelta: 0 };

    const condMet = typeof evaluateTCGCondition === 'function'
        ? evaluateTCGCondition('none', player, { board, decks, hands, discards })
        : true;

    if (!condMet) return { logText: '', energyDelta: 0 };

    if (gem.id === 'violeta') {
        return { logText: ` 🟣 [+1⚡ Amatista]`, energyDelta: 1 };
    }

    if (gem.id === 'verde') {
        for (let i = 0; i < 2; i++) {
            if (discards[player] && discards[player].length > 0) {
                decks[player].push(discards[player].pop());
            }
        }
        if (decks[player] && decks[player].length > 0) {
            hands[player].push(decks[player].pop());
        }
        const opponent = player === 'red' ? 'blue' : 'red';
        if (hands[opponent] && hands[opponent].length > 0) {
            const rIdx = Math.floor(Math.random() * hands[opponent].length);
            discards[opponent].push(hands[opponent].splice(rIdx, 1)[0]);
        }
        return { logText: ` 🟢 [Esmeralda: Recup/Robo/Desc]`, energyDelta: 0 };
    }

    return { logText: '', energyDelta: 0 };
}

function syncPermanentBoardEffects() {
    if (typeof refreshPermanentBoardPowers === 'function') {
        refreshPermanentBoardPowers(board, { decks, hands, discards });
    }
    maxEnergy = getMaxEnergyForPlayer(turn);
}

function splitTCGDeck(fullDeck) {
    const fives = fullDeck.filter(c => c.val === 5);
    const sixes = fullDeck.filter(c => c.val === 6);
    const sevens = shuffle(fullDeck.filter(c => c.val === 7));
    const eights = fullDeck.filter(c => c.val === 8);
    const nines = fullDeck.filter(c => c.val === 9);

    const handSevens = sevens.slice(0, 1);
    const deckSevens = sevens.slice(1);

    const hand = [...fives, ...sixes, ...handSevens].sort((a, b) => a.val - b.val);
    const deck = [...deckSevens, ...eights, ...nines];

    return {
        hand: hand,
        deck: shuffle(deck)
    };
}

function startAIGame() {
    playSound('click');
    triggerVibrate(40);
    if (isDemoRegressionActive() && window.DemoRegression && typeof window.DemoRegression.stop === 'function') {
        window.DemoRegression.stop();
    }
    gameMode = 'ai';
    const diffSelect = document.getElementById('ai-difficulty');
    aiDifficulty = diffSelect ? diffSelect.value : 'normal';
    myRole = 'red';
    lastTurnNotified = null;
    actionLogHistory = [];

    if (!isTutorialSession && localStorage.getItem(STORAGE_KEYS.onboardingDone) !== 'true') {
        enableSpecialAttackModesForTutorial();
        isTutorialSession = true;
        tutorialStep = 0;
        tutorialTurnCount = 1;
        didStepTwoAttack = false;
        tutorialTurn2DoneWaitingNextTurn = false;
        tutorialTurn3DoneWaitingNextTurn = false;
        const tutState = createTutorialGameState();
        applyGameState(tutState);
        const statusEl = document.getElementById('room-status');
        if (statusEl) statusEl.innerText = `🎓 Modo Tutorial activo vs IA (Sos ROJO).`;
        const modalSettings = document.getElementById('modal-settings');
        if (modalSettings) modalSettings.style.display = 'none';
        return;
    }

    const initialState = createInitialGameState();
    applyGameState(initialState);

    const statusEl = document.getElementById('room-status');
    if (statusEl) statusEl.innerText = `${getAIStatusLabel()}. Sos ROJO.`;

    const startLog = isAITCGModeEnabled()
        ? `Partida vs IA con Mazo TCG iniciada. ¡Tu turno!`
        : `Partida contra IA (sin poderes TCG) iniciada. ¡Tu turno!`;
    syncGameState(startLog);

    const modalSettings = document.getElementById('modal-settings');
    if (modalSettings) modalSettings.style.display = 'none';
}

function createRoom() {
    playSound('click');
    triggerVibrate(40);
    if (isDemoRegressionActive() && window.DemoRegression && typeof window.DemoRegression.stop === 'function') {
        window.DemoRegression.stop();
    }
    gameMode = 'online';
    isTutorialSession = false;
    tutorialStep = 0;
    tutorialTurnCount = 1;
    didStepTwoAttack = false;
    tutorialTurn2DoneWaitingNextTurn = false;
    tutorialTurn3DoneWaitingNextTurn = false;
    const code = Math.random().toString(36).substring(2, 6).toUpperCase();
    myRole = 'red';
    currentRoomCode = code;
    lastTurnNotified = null;
    actionLogHistory = [];
    const roomInput = document.getElementById('room-code-input');
    if (roomInput) roomInput.value = code;
    const statusEl = document.getElementById('room-status');
    if (statusEl) statusEl.innerText = `Sala: ${code} (Sos ROJO).`;
    const btnShare = document.getElementById('btn-share-link');
    if (btnShare) btnShare.classList.remove('hidden');

    roomRef = database.ref('rooms/' + code);
    const initialState = createInitialGameState();
    roomRef.set(initialState);
    listenRoomState();
    render();

    const modalSettings = document.getElementById('modal-settings');
    if (modalSettings) modalSettings.style.display = 'none';
}

function shareRoomLink() {
    playSound('click');
    if (!currentRoomCode) return;
    const baseUrl = window.location.href.split('?')[0];
    const inviteUrl = `${baseUrl}?sala=${currentRoomCode}`;
    if (navigator.clipboard) {
        navigator.clipboard.writeText(inviteUrl).then(() => {
            alert("¡Enlace copiado al portapapeles!");
        }).catch(() => { prompt("Copiá este enlace:", inviteUrl); });
    } else { prompt("Copiá este enlace:", inviteUrl); }
}

function joinRoom() {
    playSound('click');
    triggerVibrate(40);
    if (isDemoRegressionActive() && window.DemoRegression && typeof window.DemoRegression.stop === 'function') {
        window.DemoRegression.stop();
    }
    gameMode = 'online';
    isTutorialSession = false;
    tutorialStep = 0;
    tutorialTurnCount = 1;
    didStepTwoAttack = false;
    tutorialTurn2DoneWaitingNextTurn = false;
    tutorialTurn3DoneWaitingNextTurn = false;
    const code = document.getElementById('room-code-input').value.trim().toUpperCase();
    if (code.length !== 4) return alert("Ingresá un código válido de 4 letras.");
    myRole = 'blue';
    currentRoomCode = code;
    lastTurnNotified = null;
    actionLogHistory = [];
    const statusEl = document.getElementById('room-status');
    if (statusEl) statusEl.innerText = `Sala: ${code} (Sos AZUL).`;
    roomRef = database.ref('rooms/' + code);
    listenRoomState();
    render();

    const modalSettings = document.getElementById('modal-settings');
    if (modalSettings) modalSettings.style.display = 'none';
}

function joinRoomAuto(code) {
    isTutorialSession = false;
    tutorialStep = 0;
    tutorialTurnCount = 1;
    didStepTwoAttack = false;
    tutorialTurn2DoneWaitingNextTurn = false;
    tutorialTurn3DoneWaitingNextTurn = false;
    myRole = 'blue';
    currentRoomCode = code;
    lastTurnNotified = null;
    actionLogHistory = [];
    const statusEl = document.getElementById('room-status');
    if (statusEl) statusEl.innerText = `Sala: ${code} (Sos AZUL).`;
    roomRef = database.ref('rooms/' + code);

    roomRef.once('value').then((snapshot) => {
        const data = snapshot.val();
        if (data) applyGameState(data);
        listenRoomState();
    });
}

function createInitialGameState() {
    const shuffledGemTypes = shuffle(GEM_TYPES);
    const isPlayerTCG = isTCGModeEnabled();
    const isBlueTCG = gameMode === 'ai' ? isAITCGModeEnabled() : isPlayerTCG;

    let handRed, fullDeckRed, handBlue, fullDeckBlue;

    if (isPlayerTCG) {
        const redCustomDeck = generateTCGDeckForPlayer('red');
        const splitRed = splitTCGDeck(redCustomDeck);
        handRed = splitRed.hand;
        fullDeckRed = splitRed.deck;
    } else {
        fullDeckRed = generateBalancedDeck();
        handRed = fullDeckRed.splice(0, 5);
    }

    if (isBlueTCG) {
        const blueCustomDeck = generateTCGDeckForPlayer('blue');
        const splitBlue = splitTCGDeck(blueCustomDeck);
        handBlue = splitBlue.hand;
        fullDeckBlue = splitBlue.deck;
    } else {
        fullDeckBlue = generateBalancedDeck();
        handBlue = fullDeckBlue.splice(0, 5);
    }

    newlyDrawnCardIndex = { red: null, blue: null };
    discardingCardInfo = { player: null, cardIndex: null };
    newlyDeployedCellIndex = null;
    lastTurnNotified = null;
    isMapamundiActive = false;
    isDiagonalActive = false;
    bridgeConditionActive = false;
    bridgeConditionGemId = null;
    revealOpponentHand = { red: false, blue: false };

    let initialLog = "Configura tu partida en el menú ⚙️.";
    if (gameMode === 'ai') {
        initialLog = isBlueTCG
            ? "Modo IA con Mazo TCG Activo."
            : "Modo IA Estándar (sin poderes TCG).";
    } else if (isPlayerTCG) {
        const sub = getTCGSubmode();
        const subLabel = sub === 'bridge' ? 'Puente de Condiciones' : (sub === 'custom' ? 'Custom' : 'Preasignado');
        initialLog = `Modo TCG (${subLabel}) Activo. ¡Mazo cargado!`;
    }

    return {
        board: Array(9).fill(null),
        revealedBoardGems: Array(9).fill(false),
        gems: shuffledGemTypes,
        turn: 'red',
        currentEnergy: 3,
        maxEnergy: 3,
        isMapamundiActive: false,
        isDiagonalActive: false,
        usedRedEnergyBonusThisTurn: false,
        usedBlueEnergyBonusThisTurn: false,
        usedYellowEnergyBonusThisTurn: false,
        usedBlackEnergyBonusThisTurn: false,
        hands: { red: handRed, blue: handBlue },
        decks: { red: fullDeckRed, blue: fullDeckBlue },
        discards: { red: [], blue: [] },
        revealOpponentHand: { red: false, blue: false },
        lastLog: initialLog,
        logHistory: []
    };
}

function triggerIncomingAttackAnimation(prevBoard, nextBoard, prevTurn, incomingLog) {
    if (!Array.isArray(prevBoard) || !Array.isArray(nextBoard)) return;
    const logStr = String(incomingLog || '');
    const isAttackLog = logStr.includes('Ataque exitoso') || logStr.includes('atacó y capturó') || logStr.includes('⚔️');
    if (!isAttackLog) return;

    let toIdx = -1;
    let fromIdx = -1;

    for (let i = 0; i < 9; i++) {
        const before = prevBoard[i];
        const after = nextBoard[i];
        if (before && !after) {
            fromIdx = i;
        }
        if (after && (!before || before.owner !== after.owner || before.val !== after.val)) {
            toIdx = i;
        }
    }

    if (toIdx === -1) return;

    const gridEl = document.getElementById('dynamic-grid');
    if (!gridEl) return;

    const toroidalVisual = isToroidalOptionEnabled() && isMapamundiActive;
    const toVisualIdx = toroidalVisual
        ? (Math.floor(toIdx / 3) + 1) * 5 + ((toIdx % 3) + 1)
        : toIdx;
    const targetNode = gridEl.children ? gridEl.children[toVisualIdx] : null;

    const runImpactFX = () => {
        playSound('hit');
        triggerVibrate(60);
        const gameContainer = document.getElementById('game-container');
        if (gameContainer) {
            gameContainer.classList.remove('screen-shake');
            void gameContainer.offsetWidth;
            gameContainer.classList.add('screen-shake');
            setTimeout(() => gameContainer.classList.remove('screen-shake'), 300);
        }
        if (targetNode) {
            targetNode.classList.remove('anim-target-hit');
            void targetNode.offsetWidth;
            targetNode.classList.add('anim-target-hit');
            setTimeout(() => targetNode.classList.remove('anim-target-hit'), 350);
            spawnConquestParticles(targetNode, prevTurn || 'blue');
        }
    };

    if (fromIdx !== -1 && targetNode) {
        const fromVisualIdx = toroidalVisual
            ? (Math.floor(fromIdx / 3) + 1) * 5 + ((fromIdx % 3) + 1)
            : fromIdx;
        const attackerNode = gridEl.children ? gridEl.children[fromVisualIdx] : null;

        if (attackerNode) {
            playSound('fly');
            const attackerRect = attackerNode.getBoundingClientRect();
            const targetRect = targetNode.getBoundingClientRect();
            const gridRect = gridEl.getBoundingClientRect();

            const proj = document.createElement('div');
            proj.className = `flying-projectile card-${prevTurn || 'blue'}`;
            proj.innerHTML = `<span style="font-size: 0.9rem; font-weight: 900; color: white;">⚔️</span>`;
            proj.style.left = `${attackerRect.left - gridRect.left}px`;
            proj.style.top = `${attackerRect.top - gridRect.top}px`;
            proj.style.transform = `translate(0, 0) scale(1)`;
            gridEl.appendChild(proj);

            const dx = targetRect.left - attackerRect.left;
            const dy = targetRect.top - attackerRect.top;

            void proj.offsetWidth;
            proj.style.transform = `translate(${dx}px, ${dy}px) scale(1.1)`;

            setTimeout(() => {
                proj.remove();
                runImpactFX();
            }, 350);
            return;
        }
    }

    runImpactFX();
}

function applyGameState(data) {
    const prevBoardSnapshot = Array.isArray(board) ? board.map(c => c ? { ...c } : null) : [];
    const prevTurnSnapshot = turn;

    board = (data.board || Array(9).fill(false)).map(item => item === false ? null : item);
    revealedBoardGems = data.revealedBoardGems || Array(9).fill(false);
    gems = (data.gems && data.gems.length === 9) ? data.gems : shuffle(GEM_TYPES);
    turn = data.turn || 'red';

    const newEnergy = data.currentEnergy !== undefined ? data.currentEnergy : 3;
    if (newEnergy > currentEnergy) spawnEnergyParticles();
    previousEnergy = currentEnergy;
    currentEnergy = newEnergy;

    maxEnergy = data.maxEnergy !== undefined ? data.maxEnergy : 3;
    isMapamundiActive = isToroidalOptionEnabled() ? (data.isMapamundiActive || false) : false;
    isDiagonalActive = isDiagonalOptionEnabled() ? (data.isDiagonalActive || false) : false;
    usedRedEnergyBonusThisTurn = data.usedRedEnergyBonusThisTurn || false;
    usedBlueEnergyBonusThisTurn = data.usedBlueEnergyBonusThisTurn || false;
    usedYellowEnergyBonusThisTurn = data.usedYellowEnergyBonusThisTurn || false;
    usedBlackEnergyBonusThisTurn = data.usedBlackEnergyBonusThisTurn || false;

    hands = data.hands || { red: [], blue: [] };
    decks = data.decks || { red: [], blue: [] };
    discards = data.discards || { red: [], blue: [] };
    revealOpponentHand = data.revealOpponentHand || { red: false, blue: false };
    actionLogHistory = data.logHistory || [];

    if (!hands.red) hands.red = []; if (!hands.blue) hands.blue = [];
    if (!decks.red) decks.red = []; if (!decks.blue) decks.blue = [];
    if (!discards.red) discards.red = []; if (!discards.blue) discards.blue = [];

    syncPermanentBoardEffects();

    const logEl = document.getElementById('log-message');
    if (data.lastLog && logEl) {
        logEl.innerText = data.lastLog;
    }
    render();
    triggerIncomingAttackAnimation(prevBoardSnapshot, board, prevTurnSnapshot, data.lastLog);
    checkGameOver();
}

function listenRoomState() {
    if (!roomRef || gameMode !== 'online') return;
    roomRef.on('value', (snapshot) => {
        if (isSyncing || isDemoRegressionActive()) return;
        const data = snapshot.val();
        if (!data) return;
        applyGameState(data);
    });
}

function syncGameState(logText) {
    syncPermanentBoardEffects();

    if (logText) {
        actionLogHistory.unshift(logText);
        if (actionLogHistory.length > 15) actionLogHistory.pop();
    }
    const logEl = document.getElementById('log-message');
    if (logEl) logEl.innerText = logText || "";
    render();

    if (isDemoRegressionActive()) {
        return;
    }

    checkGameOver();

    if (gameMode === 'ai') {
        if (turn === 'blue') setTimeout(executeAITurn, 700);
        return;
    }

    if (!roomRef) return;
    isSyncing = true;
    const boardToSync = board.map(item => item === null ? false : item);

    roomRef.update({
        board: boardToSync,
        revealedBoardGems: revealedBoardGems,
        gems: gems,
        turn: turn,
        currentEnergy: currentEnergy,
        maxEnergy: maxEnergy,
        isMapamundiActive: isMapamundiActive,
        isDiagonalActive: isDiagonalActive,
        usedRedEnergyBonusThisTurn: usedRedEnergyBonusThisTurn,
        usedBlueEnergyBonusThisTurn: usedBlueEnergyBonusThisTurn,
        usedYellowEnergyBonusThisTurn: usedYellowEnergyBonusThisTurn,
        usedBlackEnergyBonusThisTurn: usedBlackEnergyBonusThisTurn,
        hands: hands, decks: decks, discards: discards,
        revealOpponentHand: revealOpponentHand,
        lastLog: logText, logHistory: actionLogHistory
    }).then(() => {
        setTimeout(() => { isSyncing = false; }, 150);
    }).catch(() => { isSyncing = false; });
}

function isMyTurn() {
    if (isDemoRegressionActive()) return false;
    if (gameMode === 'ai') return turn === 'red';
    if (!myRole) { alert("Primero crea o únete a una sala en el menú de configuración (⚙️)."); return false; }
    if (turn !== myRole) {
        const logEl = document.getElementById('log-message');
        if (logEl) logEl.innerText = "⚠️ Es el turno de tu rival.";
        return false;
    }
    return true;
}

function getMaxEnergyForPlayer(player) {
    const controlledNaranja = board.some(c => c !== null && c.owner === player && c.gemRevealed && c.gemRevealed.id === 'naranja');
    const hasAmberCardEffect = board.some(c => c !== null && c.owner === player && c.hasTCGAmberEffect);
    return (controlledNaranja || hasAmberCardEffect) ? 4 : 3;
}

function hasPlayerControlledGem(player, gemId) {
    return board.some(c => c !== null && c.owner === player && c.gemRevealed && c.gemRevealed.id === gemId);
}

function spawnEnergyParticles() {
    const energyBadge = document.getElementById('energy-badge');
    if (!energyBadge) return;
    energyBadge.classList.remove('energy-pulse');
    void energyBadge.offsetWidth;
    energyBadge.classList.add('energy-pulse');

    const rect = energyBadge.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    for (let i = 0; i < 8; i++) {
        const particle = document.createElement('div');
        particle.className = 'energy-particle';
        const angle = Math.random() * Math.PI * 2;
        const distance = 20 + Math.random() * 20;
        particle.style.left = `${centerX}px`;
        particle.style.top = `${centerY}px`;
        particle.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
        particle.style.setProperty('--dy', `${Math.sin(angle) * distance}px`);
        document.body.appendChild(particle);
        setTimeout(() => particle.remove(), 600);
    }
}

function spawnConquestParticles(node, playerColor) {
    const wrapper = document.getElementById('board-wrapper');
    if (!node || !wrapper) return;
    const rect = node.getBoundingClientRect();
    const boardRect = wrapper.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2 - boardRect.left;
    const centerY = rect.top + rect.height / 2 - boardRect.top;

    const ring = document.createElement('div');
    ring.className = `conquest-ring ${playerColor}`;
    ring.style.left = `${centerX}px`;
    ring.style.top = `${centerY}px`;
    wrapper.appendChild(ring);
    setTimeout(() => ring.remove(), 500);

    for (let i = 0; i < 16; i++) {
        const spark = document.createElement('div');
        spark.className = `conquest-spark ${playerColor}`;
        const angle = Math.random() * Math.PI * 2;
        const distance = 25 + Math.random() * 45;
        spark.style.left = `${centerX}px`;
        spark.style.top = `${centerY}px`;
        spark.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
        spark.style.setProperty('--dy', `${Math.sin(angle) * distance}px`);
        wrapper.appendChild(spark);
        setTimeout(() => spark.remove(), 600);
    }
}

function startTurn(player) {
    if (isTutorialSession && player === 'red') {
        tutorialTurnCount += 1;
        tutorialTurn2DoneWaitingNextTurn = false;
        tutorialTurn3DoneWaitingNextTurn = false;
        if (tutorialTurnCount === 2) {
            tutorialStep = 4;
            if (!discards.red || discards.red.length === 0) {
                discards.red = [{
                    val: 5,
                    top: 5,
                    right: 5,
                    bottom: 5,
                    left: 1,
                    specialDir: 'left',
                    powerCondition: 'none',
                    powerEffect: 'none'
                }];
            }
            if (!decks.red || decks.red.length === 0) {
                decks.red = [{
                    val: 6,
                    top: 6,
                    right: 6,
                    bottom: 6,
                    left: 2,
                    specialDir: 'top',
                    powerCondition: 'none',
                    powerEffect: 'none'
                }];
            }
        } else if (tutorialTurnCount === 3) {
            enableSpecialAttackModesForTutorial();
            tutorialStep = 8;
        } else if (tutorialTurnCount >= 4) {
            tutorialStep = 10;
            ensureAtLeastOneGemVisibleForTutorial();
        }
    }

    turn = player;
    syncPermanentBoardEffects();
    maxEnergy = getMaxEnergyForPlayer(player);
    if (maxEnergy > currentEnergy) spawnEnergyParticles();
    currentEnergy = maxEnergy;

    board.forEach(c => {
        if (c) {
            if (c.quartzAuraOwner === player) {
                c.quartzAuraTempBuff = 0;
                c.quartzAuraOwner = null;
            }
            if (c.diamondTempShield && c.diamondShieldOwner === player) {
                c.diamondTempShield = false;
                c.diamondShieldOwner = null;
                c.isProtected = (c.gemRevealed && c.gemRevealed.protected) || false;
            }
        }
    });

    isMapamundiActive = false;
    isDiagonalActive = false;
    bridgeConditionActive = false;
    bridgeConditionGemId = null;
    usedRedEnergyBonusThisTurn = false;
    usedBlueEnergyBonusThisTurn = false;
    usedYellowEnergyBonusThisTurn = false;
    usedBlackEnergyBonusThisTurn = false;

    isInspectMode = false;
    selectedCard = null; selectedHandIndex = null; selectedBoardIndex = null;
    const atkPanel = document.getElementById('attack-panel');
    if (atkPanel) atkPanel.classList.add('hidden');

    comboFlashTriggers.red = true;
    comboFlashTriggers.blue = true;

    const log = `Turno de ${turn === 'red' ? 'Rojo' : 'Azul'}. Energía: ${currentEnergy}⚡.`;
    syncGameState(log);
}

function endTurnManual() {
    playSound('click');
    triggerVibrate(20);
    if (!isMyTurn()) return;
    const nextTurn = turn === 'red' ? 'blue' : 'red';
    startTurn(nextTurn);
}

function actionActivateMapamundi() {
    playSound('click');
    triggerVibrate(30);
    if (!isMyTurn()) return;
    if (isTutorialSpecialModeLocked()) return;
    if (!isToroidalOptionEnabled()) {
        const logEl = document.getElementById('log-message');
        if (logEl) logEl.innerText = "🔒 Activá 'Ataque por Borde Opuesto' en ⚙️ para usarlo.";
        return;
    }
    if (isMapamundiActive) return;
    if (currentEnergy < 1) {
        triggerVibrate([30, 30]);
        const logEl = document.getElementById('log-message');
        if (logEl) logEl.innerText = "⚡ Necesitás 1⚡ para activar Atq. borde opuesto.";
        return;
    }

    currentEnergy -= 1;
    isMapamundiActive = true;
    advanceTutorialOnSpecialActivation('toroidal');
    spawnEnergyParticles();

    syncGameState(`🌍 ¡Atq. borde opuesto Activado! Los ataques atraviesan los bordes (-1⚡).`);
    const gridEl = document.getElementById('dynamic-grid');
    if (gridEl) gridEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function toggleDiagonal() {
    playSound('click');
    triggerVibrate(30);
    if (!isMyTurn()) return;
    if (isTutorialSpecialModeLocked()) return;
    if (!isDiagonalOptionEnabled()) {
        const logEl = document.getElementById('log-message');
        if (logEl) logEl.innerText = "🔒 Activá 'Ataque Diagonal' en ⚙️ para usarlo.";
        return;
    }
    if (isDiagonalActive) return;
    if (currentEnergy < 1) {
        triggerVibrate([30, 30]);
        const logEl = document.getElementById('log-message');
        if (logEl) logEl.innerText = "⚡ Necesitás 1⚡ para activar Atq. Diagonal.";
        return;
    }

    currentEnergy -= 1;
    isDiagonalActive = true;
    advanceTutorialOnSpecialActivation('diagonal');
    spawnEnergyParticles();

    syncGameState(`❖ ¡Ataque Diagonal Activado! Esquinas visibles (-1⚡).`);
    const gridEl = document.getElementById('dynamic-grid');
    if (gridEl) gridEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function getAttackTarget(idx, dir) {
    const row = Math.floor(idx / 3);
    const col = idx % 3;

    let targetRow = row;
    let targetCol = col;
    let oppSide = '';

    const toroidalAllowed = isToroidalOptionEnabled() && isMapamundiActive;
    const diagonalAllowed = isDiagonalOptionEnabled() && isDiagonalActive;

    if (dir === 'top') {
        targetRow = row - 1; oppSide = 'bottom';
        if (targetRow < 0) { if (!toroidalAllowed) return null; targetRow = 2; }
    } else if (dir === 'bottom') {
        targetRow = row + 1; oppSide = 'top';
        if (targetRow > 2) { if (!toroidalAllowed) return null; targetRow = 0; }
    } else if (dir === 'left') {
        targetCol = col - 1; oppSide = 'right';
        if (targetCol < 0) { if (!toroidalAllowed) return null; targetCol = 2; }
    } else if (dir === 'right') {
        targetCol = col + 1; oppSide = 'left';
        if (targetCol > 2) { if (!toroidalAllowed) return null; targetCol = 0; }
    } else if (dir === 'top-left') {
        if (!diagonalAllowed) return null;
        targetRow = row - 1; targetCol = col - 1; oppSide = 'bottom-right';
        if (targetRow < 0 || targetCol < 0) {
            if (!toroidalAllowed) return null;
            if (targetRow < 0) targetRow = 2;
            if (targetCol < 0) targetCol = 2;
        }
    } else if (dir === 'top-right') {
        if (!diagonalAllowed) return null;
        targetRow = row - 1; targetCol = col + 1; oppSide = 'bottom-left';
        if (targetRow < 0 || targetCol > 2) {
            if (!toroidalAllowed) return null;
            if (targetRow < 0) targetRow = 2;
            if (targetCol > 2) targetCol = 0;
        }
    } else if (dir === 'bottom-left') {
        if (!diagonalAllowed) return null;
        targetRow = row + 1; targetCol = col - 1; oppSide = 'top-right';
        if (targetRow > 2 || targetCol < 0) {
            if (!toroidalAllowed) return null;
            if (targetRow > 2) targetRow = 0;
            if (targetCol < 0) targetCol = 2;
        }
    } else if (dir === 'bottom-right') {
        if (!diagonalAllowed) return null;
        targetRow = row + 1; targetCol = col + 1; oppSide = 'top-left';
        if (targetRow > 2 || targetCol > 2) {
            if (!toroidalAllowed) return null;
            if (targetRow > 2) targetRow = 0;
            if (targetCol > 2) targetCol = 0;
        }
    }

    const targetIdx = targetRow * 3 + targetCol;
    return { targetIdx, oppSide };
}

function checkIfAnyAttackPossible() {
    const directions = ['top', 'bottom', 'left', 'right', 'top-left', 'top-right', 'bottom-left', 'bottom-right'];
    const realMapamundiState = isMapamundiActive;
    const realDiagonalState = isDiagonalActive;

    isMapamundiActive = isToroidalOptionEnabled();
    isDiagonalActive = isDiagonalOptionEnabled();

    let attackFound = false;

    for (let idx = 0; idx < 9; idx++) {
        const cell = board[idx];
        if (!cell) continue;

        const attVals = getEffectiveCardValues(idx);

        for (const dir of directions) {
            const targetInfo = getAttackTarget(idx, dir);
            if (targetInfo && targetInfo.targetIdx !== null) {
                const targetIdx = targetInfo.targetIdx;
                const defender = board[targetIdx];

                if (defender && defender.owner !== cell.owner && !defender.isProtected) {
                    const defVals = getEffectiveCardValues(targetIdx);
                    if (attVals[dir] > defVals[targetInfo.oppSide]) {
                        attackFound = true;
                        break;
                    }
                }
            }
        }
        if (attackFound) break;
    }

    isMapamundiActive = realMapamundiState;
    isDiagonalActive = realDiagonalState;
    return attackFound;
}

function triggerVictoryModal(title, detail) {
    playSound('win');
    triggerVibrate([80, 50, 80]);
    const winText = document.getElementById('winner-text');
    const winDetail = document.getElementById('winner-detail');
    const winModal = document.getElementById('game-over-modal');
    if (winText) winText.innerText = title;
    if (winDetail) winDetail.innerText = detail;
    if (winModal) winModal.style.display = 'flex';

    const particlesContainer = document.getElementById('victory-particles-container');
    if (particlesContainer) {
        particlesContainer.innerHTML = '';
        for (let i = 0; i < 22; i++) {
            const p = document.createElement('div');
            p.className = 'victory-particle';
            p.style.left = `${Math.random() * 100}%`;
            p.style.top = `${50 + Math.random() * 50}%`;
            p.style.animationDelay = `${Math.random() * 1.5}s`;
            p.style.animationDuration = `${0.9 + Math.random() * 1.1}s`;
            particlesContainer.appendChild(p);
        }
    }
}

function claimVictory() {
    playSound('click');
    triggerVibrate(40);
    const redTotal = getPlayerTotalScore('red');
    const blueTotal = getPlayerTotalScore('blue');

    const title = "👑 ¡Victoria por Bloqueo Táctico!";
    const winnerText = redTotal > blueTotal ? "Jugador Rojo" : (blueTotal > redTotal ? "Jugador Azul" : "Empate");
    const detail = redTotal === blueTotal
        ? `¡Empate técnico!\n(Rojo: ${redTotal} - Azul: ${blueTotal} puntos)`
        : `¡Victoria de ${winnerText} por superioridad táctica!\n(Rojo: ${redTotal} - Azul: ${blueTotal} puntos)`;

    triggerVictoryModal(title, detail);
}

function inspectBoardAfterVictory() {
    playSound('click');
    triggerVibrate(20);
    const winModal = document.getElementById('game-over-modal');
    if (winModal) winModal.style.display = 'none';
    const logEl = document.getElementById('log-message');
    if (logEl) logEl.innerText = "🔍 Modo Análisis: Analizando tablero final.";

    let analysisBar = document.getElementById('analysis-bar');
    if (!analysisBar) {
        analysisBar = document.createElement('div');
        analysisBar.id = 'analysis-bar';
        analysisBar.style.cssText = "background: rgba(14, 165, 233, 0.2); border: 1px solid #38bdf8; padding: 6px; border-radius: 8px; text-align: center; margin-bottom: 6px; display: flex; justify-content: space-between; align-items: center;";
        analysisBar.innerHTML = `
            <span style="font-size: 0.6rem; color: #38bdf8; font-weight: bold;">🔍 Modo Análisis Activo</span>
            <button onclick="resetGame()" class="btn-pass" style="padding: 3px 8px; font-size: 0.55rem;">Reiniciar Partida</button>
        `;
        const boardWrapper = document.getElementById('board-wrapper');
        if (boardWrapper && boardWrapper.parentNode) {
            boardWrapper.parentNode.insertBefore(analysisBar, boardWrapper);
        }
    } else {
        analysisBar.style.display = 'flex';
    }
}

function executeAITurn() {
    if (isDemoRegressionActive()) return;
    if (turn !== 'blue' || gameMode !== 'ai') return;

    const isBoardFull = board.every(c => c !== null);
    if (isBoardFull && !checkIfAnyAttackPossible()) {
        claimVictory();
        return;
    }

    if (aiDifficulty === 'easy') {
        if (currentEnergy >= 2 && hands.blue.length > 0) {
            const emptyCells = board.map((c, i) => c === null ? i : null).filter(i => i !== null);
            if (emptyCells.length > 0) {
                const targetCell = emptyCells[Math.floor(Math.random() * emptyCells.length)];
                const cardIdx = Math.floor(Math.random() * hands.blue.length);
                aiPlayCard(cardIdx, targetCell);
                return;
            }
        }
        startTurn('red');
        return;
    }

    let bestAttack = findBestAIAttack();
    if (bestAttack) { aiExecuteAttack(bestAttack); return; }

    if (aiDifficulty === 'hard' && isToroidalOptionEnabled() && !isMapamundiActive && currentEnergy >= 2) {
        isMapamundiActive = true;
        currentEnergy -= 1;
        bestAttack = findBestAIAttack();
        if (bestAttack) { aiExecuteAttack(bestAttack); return; }
        currentEnergy += 1;
        isMapamundiActive = false;
    }

    if (currentEnergy >= 2 && hands.blue.length > 0) {
        const emptyCells = board.map((c, i) => c === null ? i : null).filter(i => i !== null);
        if (emptyCells.length > 0) {
            let bestPlacement = findBestAICardPlacement();
            if (!bestPlacement) {
                const randomCell = emptyCells[Math.floor(Math.random() * emptyCells.length)];
                bestPlacement = { handIndex: 0, boardIndex: randomCell };
            }
            aiPlayCard(bestPlacement.handIndex, bestPlacement.boardIndex);
            return;
        }
    }

    if (currentEnergy >= 1) {
        if (decks.blue.length > 0 && hands.blue.length < 5) { actionDrawCard(); return; }
        if (discards.blue.length > 0) { actionRecoverDiscard(); return; }
    }

    startTurn('red');
}

window.executeAITurn = executeAITurn;

function findBestAIAttack() {
    if (currentEnergy < 1) return null;
    const possibleAttacks = [];
    const directions = ['top', 'bottom', 'left', 'right', 'top-left', 'top-right', 'bottom-left', 'bottom-right'];

    board.forEach((cell, idx) => {
        if (cell && cell.owner === 'blue') {
            directions.forEach(dir => {
                const targetInfo = getAttackTarget(idx, dir);
                if (targetInfo) {
                    const targetIdx = targetInfo.targetIdx;
                    if (targetIdx !== null && board[targetIdx] && board[targetIdx].owner === 'red' && !board[targetIdx].isProtected) {
                        const attVals = getEffectiveCardValues(idx);
                        const defVals = getEffectiveCardValues(targetIdx);

                        if (attVals[dir] > defVals[targetInfo.oppSide]) {
                            let priority = 10;
                            const gemTarget = gems[targetIdx];
                            if (aiDifficulty === 'hard' && gemTarget) {
                                if (gemTarget.id === 'violeta' || gemTarget.id === 'naranja') priority += 20;
                                if (gemTarget.pts >= 2) priority += 15;
                            }
                            possibleAttacks.push({ from: idx, dir: dir, priority: priority });
                        }
                    }
                }
            });
        }
    });

    if (possibleAttacks.length === 0) return null;
    possibleAttacks.sort((a, b) => b.priority - a.priority);
    return possibleAttacks[0];
}

function findBestAICardPlacement() {
    const emptyCells = board.map((c, i) => c === null ? i : null).filter(i => i !== null);
    if (emptyCells.length === 0) return null;

    let bestChoice = null; let maxScore = -999;
    hands.blue.forEach((card, hIdx) => {
        emptyCells.forEach(bIdx => {
            let score = card.top + card.bottom + card.left + card.right;
            const gem = gems[bIdx];
            if (isAITCGModeEnabled() && card.powerEffect && card.powerEffect !== 'none') score += 6;
            if (aiDifficulty === 'hard' && gem) {
                if (gem.id === 'violeta') score += 15;
                if (gem.id === 'naranja') score += 10;
                if (gem.id === 'blanco') score += 8;
            }
            if (score > maxScore) { maxScore = score; bestChoice = { handIndex: hIdx, boardIndex: bIdx }; }
        });
    });

    return bestChoice;
}

function aiPlayCard(handIdx, boardIdx) {
    playSound('fly');
    triggerVibrate(35);
    const card = hands.blue[handIdx];
    const baseCost = typeof card.energyCost === 'number' ? card.energyCost : 2;
    const playCost = getCardPlayEnergyCost(card, 'blue');
    currentEnergy -= playCost;
    const gem = gems[boardIdx] || GEM_TYPES[0];
    revealedBoardGems[boardIdx] = true;

    const playedCard = {
        val: card.val,
        top: card.top, right: card.right, bottom: card.bottom, left: card.left,
        specialDir: card.specialDir,
        powerCondition: card.powerCondition,
        powerEffect: card.powerEffect,
        energyCost: baseCost,
        targetGemId: card.targetGemId || null,
        owner: 'blue', gemRevealed: gem, isProtected: gem.protected || false
    };

    board[boardIdx] = playedCard;
    hands.blue.splice(handIdx, 1);
    newlyDrawnCardIndex.blue = null;
    newlyDeployedCellIndex = boardIdx;

    const discountNote = playCost < baseCost ? ` 🗡️ [Filo: -1⚡]` : '';
    let logText = `🤖 IA jugó en ${gem.name}! (-${playCost}⚡)${discountNote}`;

    const tcgRes = triggerTCGPower(playedCard, board, 'blue', currentEnergy, decks, hands, discards, boardIdx);
    const activeBoardIdx = typeof tcgRes.finalBoardIndex === 'number' ? tcgRes.finalBoardIndex : boardIdx;
    const activeGem = (board[activeBoardIdx] && board[activeBoardIdx].gemRevealed) || gem;

    if (tcgRes.logText) logText += tcgRes.logText;
    if (tcgRes.energyDelta) {
        currentEnergy += tcgRes.energyDelta;
        spawnEnergyParticles();
    }

    const gemDeployRes = applyGemDeployEffect(activeGem, 'blue', activeBoardIdx);
    if (gemDeployRes.logText) logText += gemDeployRes.logText;
    if (gemDeployRes.energyDelta) {
        currentEnergy += gemDeployRes.energyDelta;
        spawnEnergyParticles();
    }

    syncPermanentBoardEffects();

    syncGameState(logText);
}

function aiExecuteAttack(attackData) {
    selectedBoardIndex = attackData.from;
    executeAttack(attackData.dir);
}

function selectHandCard(player, index) {
    playSound('click');
    triggerVibrate(20);
    if (!isMyTurn()) return;
    const candidateCard = hands[player][index];
    const playCost = getCardPlayEnergyCost(candidateCard, player);
    if (currentEnergy < playCost) {
        triggerVibrate([30, 30]);
        return;
    }
    isInspectMode = false;
    selectedCard = candidateCard;
    selectedHandIndex = index;
    selectedBoardIndex = null;
    const atkPanel = document.getElementById('attack-panel');
    if (atkPanel) atkPanel.classList.add('hidden');
    const statusTag = getSelectedCardStatusTag(candidateCard, player);
    const logEl = document.getElementById('log-message');
    if (logEl) logEl.innerText = `Tocá casilla vacía para JUGAR la carta (${playCost}⚡)${statusTag}.`;
    render();
}

function toggleInspectMode() {
    playSound('click');
    triggerVibrate(20);
    if (!isMyTurn()) return;
    if (isTutorialSideActionLocked()) return;
    const controlsViolet = hasPlayerControlledGem(turn, 'violeta');
    const inspectCost = controlsViolet ? 0 : 1;

    if (currentEnergy < inspectCost) {
        triggerVibrate([30, 30]);
        return;
    }
    isInspectMode = !isInspectMode;
    selectedCard = null; selectedHandIndex = null; selectedBoardIndex = null;
    const atkPanel = document.getElementById('attack-panel');
    if (atkPanel) atkPanel.classList.add('hidden');
    const logEl = document.getElementById('log-message');
    if (logEl) logEl.innerText = isInspectMode ? `👁️ Inspección activa (${inspectCost}⚡). Tocá casilla vacía.` : "Inspección cancelada.";
    render();
}

function handleBoardClick(index) {
    if (!isMyTurn()) return;

    if (isInspectMode && !isTutorialSideActionLocked()) {
        if (board[index] === null) {
            if (revealedBoardGems[index]) return;
            const controlsViolet = hasPlayerControlledGem(turn, 'violeta');
            const inspectCost = controlsViolet ? 0 : 1;

            if (currentEnergy < inspectCost) {
                triggerVibrate([30, 30]);
                return;
            }

            currentEnergy -= inspectCost;
            revealedBoardGems[index] = true;
            isInspectMode = false;
            if (isTutorialSession && turn === 'red' && tutorialStep === 7) {
                tutorialTurn2DoneWaitingNextTurn = true;
            }
            triggerVibrate(30);

            const gName = gems[index] ? gems[index].name : "Gema";
            const logText = `👁️ ${turn === 'red' ? 'Rojo' : 'Azul'} reveló ${gName}!`;
            syncGameState(logText);
            return;
        }
    }

    if (selectedCard !== null && board[index] === null) {
        const playCost = getCardPlayEnergyCost(selectedCard, turn);
        if (currentEnergy < playCost) {
            triggerVibrate([30, 30]);
            return;
        }
        playSound('fly');
        playCard(index);
        return;
    }

    if (board[index] !== null && board[index].owner === turn) {
        if (currentEnergy < 1) {
            triggerVibrate([30, 30]);
            return;
        }
        playSound('click');
        triggerVibrate(25);
        selectedBoardIndex = index;
        selectedCard = null; selectedHandIndex = null;
        const atkPanel = document.getElementById('attack-panel');
        if (atkPanel) atkPanel.classList.remove('hidden');
        const logEl = document.getElementById('log-message');
        if (logEl) logEl.innerText = "Elegí dirección para ATACAR (1⚡).";
        render();
    }
}

function cancelAttack() {
    playSound('click');
    triggerVibrate(15);
    selectedBoardIndex = null;
    const atkPanel = document.getElementById('attack-panel');
    if (atkPanel) atkPanel.classList.add('hidden');
    const logEl = document.getElementById('log-message');
    if (logEl) logEl.innerText = "Ataque cancelado.";
    render();
}

function playCard(index) {
    const baseCost = typeof selectedCard.energyCost === 'number' ? selectedCard.energyCost : 2;
    const playCost = getCardPlayEnergyCost(selectedCard, turn);
    if (currentEnergy < playCost) {
        triggerVibrate([30, 30]);
        return;
    }

    currentEnergy -= playCost;
    const gem = gems[index] || GEM_TYPES[0];
    revealedBoardGems[index] = true;

    const playedCard = {
        val: selectedCard.val,
        top: selectedCard.top, right: selectedCard.right, bottom: selectedCard.bottom, left: selectedCard.left,
        specialDir: selectedCard.specialDir,
        powerCondition: selectedCard.powerCondition,
        powerEffect: selectedCard.powerEffect,
        energyCost: baseCost,
        targetGemId: selectedCard.targetGemId || null,
        owner: turn, gemRevealed: gem,
        isProtected: gem.protected || false
    };

    board[index] = playedCard;
    hands[turn].splice(selectedHandIndex, 1);
    newlyDrawnCardIndex[turn] = null;
    newlyDeployedCellIndex = index;
    if (isTutorialSession && turn === 'red' && tutorialStep === 0) {
        tutorialStep = hasOrthogonalAttackableEnemyForPlayer('red') ? 1 : 2;
    }
    triggerVibrate(35);

    const discountNote = playCost < baseCost ? ` 🗡️ [Filo: -1⚡]` : '';
    let logText = `${turn === 'red' ? 'Rojo' : 'Azul'} jugó en ${gem.name}! (-${playCost}⚡)${discountNote}`;

    const tcgRes = triggerTCGPower(playedCard, board, turn, currentEnergy, decks, hands, discards, index);
    const activeBoardIdx = typeof tcgRes.finalBoardIndex === 'number' ? tcgRes.finalBoardIndex : index;
    const activeGem = (board[activeBoardIdx] && board[activeBoardIdx].gemRevealed) || gem;

    if (tcgRes.logText) logText += tcgRes.logText;
    if (tcgRes.energyDelta) {
        currentEnergy += tcgRes.energyDelta;
        spawnEnergyParticles();
    }

    const gemDeployRes = applyGemDeployEffect(activeGem, turn, activeBoardIdx);
    if (gemDeployRes.logText) logText += gemDeployRes.logText;
    if (gemDeployRes.energyDelta) {
        currentEnergy += gemDeployRes.energyDelta;
        spawnEnergyParticles();
    }

    syncPermanentBoardEffects();

    selectedCard = null; selectedHandIndex = null;
    syncGameState(logText);
}

function actionDrawCardForPlayer(player = turn) {
    if (isDemoRegressionActive()) return;
    if (gameMode === 'ai' && player !== 'red' && turn !== 'blue') return;
    if (gameMode === 'online' && myRole && player !== myRole) return;
    if (player !== turn && !isMyTurn()) return;
    actionDrawCard();
}

function actionRecoverDiscardForPlayer(player = turn) {
    if (isDemoRegressionActive()) return;
    if (gameMode === 'ai' && player !== 'red' && turn !== 'blue') return;
    if (gameMode === 'online' && myRole && player !== myRole) return;
    if (player !== turn && !isMyTurn()) return;
    actionRecoverDiscard();
}

function actionDrawCard() {
    playSound('click');
    if (isTutorialSideActionLocked()) return;
    if (currentEnergy < 1 || !decks[turn] || decks[turn].length === 0) {
        triggerVibrate([30, 30]);
        return;
    }
    triggerVibrate(25);
    currentEnergy -= 1;
    hands[turn].push(decks[turn].pop());
    newlyDrawnCardIndex[turn] = hands[turn].length - 1;
    if (isTutorialSession && turn === 'red' && tutorialStep === 4) {
        tutorialStep = 5;
    }

    let logText = `${turn === 'red' ? 'Rojo' : 'Azul'} robó 1 carta (-1⚡).`;

    const controlledGemIds = board.filter(c => c !== null && c.owner === turn && c.gemRevealed).map(c => c.gemRevealed.id);
    const hasZafiroCardEffect = board.some(c => c !== null && c.owner === turn && c.hasTCGZafiroEffect);

    if ((controlledGemIds.includes('azul') || hasZafiroCardEffect) && !usedBlueEnergyBonusThisTurn) {
        usedBlueEnergyBonusThisTurn = true;
        currentEnergy += 1;
        spawnEnergyParticles();
        logText += ` 🔵 [+1⚡ Bonus Zafiro]`;
    }

    syncGameState(logText);
}

function actionRecoverDiscard() {
    playSound('click');
    if (isTutorialSideActionLocked()) return;
    if (currentEnergy < 1 || !discards[turn] || discards[turn].length === 0) {
        triggerVibrate([30, 30]);
        return;
    }
    triggerVibrate(25);
    currentEnergy -= 1;
    for (let i = 0; i < 2; i++) {
        if (discards[turn].length > 0) decks[turn].push(discards[turn].pop());
    }
    if (isTutorialSession && turn === 'red' && tutorialStep === 5) {
        tutorialStep = 6;
    }

    let logText = `${turn === 'red' ? 'Rojo' : 'Azul'} recuperó cartas al mazo (-1⚡).`;
    const controlledGemIds = board.filter(c => c !== null && c.owner === turn && c.gemRevealed).map(c => c.gemRevealed.id);
    const hasTopacioCardEffect = board.some(c => c !== null && c.owner === turn && c.hasTCGTopacioEffect);

    if ((controlledGemIds.includes('amarillo') || hasTopacioCardEffect) && !usedYellowEnergyBonusThisTurn) {
        usedYellowEnergyBonusThisTurn = true;
        currentEnergy += 1;
        spawnEnergyParticles();
        logText += ` 🟡 [+1⚡ Bonus Topacio]`;
    }

    syncGameState(logText);
}

function actionDiscardOpponent() {
    playSound('click');
    if (isTutorialSideActionLocked()) return;
    if (currentEnergy < 1) {
        triggerVibrate([30, 30]);
        return;
    }
    const opponent = turn === 'red' ? 'blue' : 'red';
    if (!hands[opponent] || hands[opponent].length === 0) return;

    triggerVibrate(30);
    currentEnergy -= 1;
    const randomIdx = Math.floor(Math.random() * hands[opponent].length);
    if (isTutorialSession && turn === 'red' && tutorialStep === 6) {
        tutorialStep = 7;
    }

    discardingCardInfo = { player: opponent, cardIndex: randomIdx };

    let logText = `${turn === 'red' ? 'Rojo' : 'Azul'} descartó 1 carta al rival (-1⚡).`;
    const controlledGemIds = board.filter(c => c !== null && c.owner === turn && c.gemRevealed).map(c => c.gemRevealed.id);
    const hasOnixCardEffect = board.some(c => c !== null && c.owner === turn && c.hasTCGOnixEffect);

    if ((controlledGemIds.includes('negro') || hasOnixCardEffect) && !usedBlackEnergyBonusThisTurn) {
        usedBlackEnergyBonusThisTurn = true;
        currentEnergy += 1;
        spawnEnergyParticles();
        logText += ` 🖤 [+1⚡ Bonus Ónix]`;
    }

    render();

    setTimeout(() => {
        const discarded = hands[opponent].splice(randomIdx, 1)[0];
        discards[opponent].push(discarded);
        discardingCardInfo = { player: null, cardIndex: null };
        syncGameState(logText);
    }, 300);
}

function getEffectiveCardValues(boardIndex) {
    const card = board[boardIndex];
    if (!card) return null;

    const owner = card.owner;
    const ownerGemIds = board.filter(c => c !== null && c.owner === owner && c.gemRevealed).map(c => c.gemRevealed.id);
    const hasMarron = ownerGemIds.includes('marron');
    const hasAnyQuartzCardEffect = board.some(c => c !== null && c.owner === owner && c.hasTCGQuartzEffect);
    const cardGemId = card.gemRevealed ? card.gemRevealed.id : null;

    const values = {
        top: card.top, right: card.right, bottom: card.bottom, left: card.left,
        'top-left': (card.top + card.left) / 2,
        'top-right': (card.top + card.right) / 2,
        'bottom-left': (card.bottom + card.left) / 2,
        'bottom-right': (card.bottom + card.right) / 2
    };
    const boosted = { top: false, right: false, bottom: false, left: false };

    if (hasMarron || hasAnyQuartzCardEffect) {
        const currentMax = Math.max(card.top, card.right, card.bottom, card.left);
        ['top', 'right', 'bottom', 'left'].forEach(dir => {
            if (card[dir] < currentMax) boosted[dir] = true;
            values[dir] = currentMax;
        });
    }

    if (card.quartzAuraTempBuff && card.quartzAuraTempBuff > 0) {
        ['top', 'right', 'bottom', 'left'].forEach(dir => {
            values[dir] += card.quartzAuraTempBuff;
            boosted[dir] = true;
        });
    }

    values['top-left'] = (values.top + values.left) / 2;
    values['top-right'] = (values.top + values.right) / 2;
    values['bottom-left'] = (values.bottom + values.left) / 2;
    values['bottom-right'] = (values.bottom + values.right) / 2;

    if (cardGemId === 'blanco') {
        ['top', 'right', 'bottom', 'left', 'top-left', 'top-right', 'bottom-left', 'bottom-right'].forEach(dir => {
            values[dir] *= 2;
        });
    }
    return { ...values, boosted };
}

function executeAttack(dir) {
    if (selectedBoardIndex === null || currentEnergy < 1) {
        triggerVibrate([30, 30]);
        return;
    }

    const idx = selectedBoardIndex;
    const targetInfo = getAttackTarget(idx, dir);

    if (!targetInfo || targetInfo.targetIdx === null) return;
    const targetIdx = targetInfo.targetIdx;
    const oppSide = targetInfo.oppSide;

    if (board[targetIdx] === null) return;
    const defender = board[targetIdx];
    if (defender.owner === turn || defender.isProtected) return;

    const atkPanel = document.getElementById('attack-panel');
    if (atkPanel) atkPanel.classList.add('hidden');
    playSound('fly');

    const gridEl = document.getElementById('dynamic-grid');
    if (!gridEl) {
        processAttackLogic(idx, targetIdx, dir, oppSide);
        return;
    }
    const gridNodes = gridEl.children;

    const toroidalVisual = isToroidalOptionEnabled() && isMapamundiActive;
    let attackerVisualIdx = idx;
    let targetVisualIdx = targetIdx;
    if (toroidalVisual) {
        const rFrom = Math.floor(idx / 3) + 1;
        const cFrom = (idx % 3) + 1;
        attackerVisualIdx = rFrom * 5 + cFrom;

        const rTo = Math.floor(targetIdx / 3) + 1;
        const cTo = (targetIdx % 3) + 1;
        targetVisualIdx = rTo * 5 + cTo;
    }

    const attackerNode = gridNodes[attackerVisualIdx];
    const targetNode = gridNodes[targetVisualIdx];

    if (attackerNode && targetNode) {
        const attackerRect = attackerNode.getBoundingClientRect();
        const targetRect = targetNode.getBoundingClientRect();
        const gridRect = gridEl.getBoundingClientRect();

        const proj = document.createElement('div');
        proj.className = `flying-projectile card-${turn}`;
        proj.innerHTML = `<span style="font-size: 0.9rem; font-weight: 900; color: white;">⚔️</span>`;
        proj.style.left = `${attackerRect.left - gridRect.left}px`;
        proj.style.top = `${attackerRect.top - gridRect.top}px`;
        proj.style.transform = `translate(0, 0) scale(1)`;
        gridEl.appendChild(proj);

        const dx = (targetRect.left - attackerRect.left);
        const dy = (targetRect.top - attackerRect.top);

        void proj.offsetWidth;
        proj.style.transform = `translate(${dx}px, ${dy}px) scale(1.1)`;

        setTimeout(() => {
            proj.remove();
            processAttackLogic(idx, targetIdx, dir, oppSide);
        }, 400);
    } else {
        processAttackLogic(idx, targetIdx, dir, oppSide);
    }
}

function processAttackLogic(idx, targetIdx, dir, oppSide) {
    currentEnergy -= 1;
    const attacker = board[idx];
    const defender = board[targetIdx];
    const attVals = getEffectiveCardValues(idx);
    const defVals = getEffectiveCardValues(targetIdx);

    const isSuccess = attVals[dir] > defVals[oppSide];
    let logText = "";

    const gridEl = document.getElementById('dynamic-grid');
    const toroidalVisual = isToroidalOptionEnabled() && isMapamundiActive;
    const targetVisualIdx = toroidalVisual
        ? (Math.floor(targetIdx / 3) + 1) * 5 + ((targetIdx % 3) + 1)
        : targetIdx;
    const targetNode = (gridEl && gridEl.children) ? gridEl.children[targetVisualIdx] : null;

    if (isSuccess && attacker && defender) {
        playSound('hit');
        triggerVibrate(60);
        const gameContainer = document.getElementById('game-container');
        if (gameContainer) {
            gameContainer.classList.remove('screen-shake');
            void gameContainer.offsetWidth;
            gameContainer.classList.add('screen-shake');
            setTimeout(() => gameContainer.classList.remove('screen-shake'), 300);
        }

        if (targetNode) {
            targetNode.classList.remove('anim-target-hit');
            void targetNode.offsetWidth;
            targetNode.classList.add('anim-target-hit');
            setTimeout(() => targetNode.classList.remove('anim-target-hit'), 350);
            spawnConquestParticles(targetNode, turn);
        }

        const oldOwner = defender.owner;
        const discardedCard = {
            val: defender.val,
            top: defender.top,
            right: defender.right,
            bottom: defender.bottom,
            left: defender.left,
            specialDir: defender.specialDir,
            powerCondition: defender.powerCondition,
            powerEffect: defender.powerEffect,
            energyCost: defender.energyCost,
            targetGemId: defender.targetGemId || null
        };

        if (!discards[oldOwner]) discards[oldOwner] = [];
        discards[oldOwner].push(discardedCard);

        const destGem = gems[targetIdx] || defender.gemRevealed || GEM_TYPES[0];
        revealedBoardGems[idx] = true;
        revealedBoardGems[targetIdx] = true;

        const movingCard = {
            ...attacker,
            gemRevealed: destGem,
            isProtected: Boolean((destGem && destGem.protected) || attacker.diamondTempShield)
        };

        board[targetIdx] = movingCard;
        board[idx] = null;
        newlyDeployedCellIndex = targetIdx;

        logText = `⚔️ ¡Ataque exitoso! ${turn === 'red' ? 'Rojo' : 'Azul'} envió al descarte la carta de ${oldOwner === 'red' ? 'Rojo' : 'Azul'} y avanzó a ${destGem.name} (${attVals[dir]} vs ${defVals[oppSide]}).`;

        if (isTutorialSession && turn === 'red' && tutorialStep === 1) {
            didStepTwoAttack = true;
            tutorialStep = 2;
        }

        const controlledGemIds = board.filter(c => c !== null && c.owner === turn && c.gemRevealed).map(c => c.gemRevealed.id);
        const hasRubyCardEffect = board.some(c => c !== null && c.owner === turn && c.hasTCGRubyEffect);

        if ((controlledGemIds.includes('rojo') || hasRubyCardEffect) && !usedRedEnergyBonusThisTurn) {
            usedRedEnergyBonusThisTurn = true;
            currentEnergy += 1;
            spawnEnergyParticles();
            logText += ` 🔴 [+1⚡ Bonus Rubí]`;
        }
    } else {
        playSound('click');
        triggerVibrate(25);
        logText = `🛡️ Defensa exitosa: ${attVals[dir]} vs ${defVals[oppSide]}.`;
        if (isTutorialSession && turn === 'red' && tutorialStep === 1) {
            tutorialStep = 2;
        }
    }

    syncPermanentBoardEffects();

    selectedBoardIndex = null;
    const atkPanel = document.getElementById('attack-panel');
    if (atkPanel) atkPanel.classList.add('hidden');
    syncGameState(logText);
}

function getGemTrioCombosForPlayer(player) {
    const controlledGemIndicesById = {};

    board.forEach((cell, cellIdx) => {
        if (cell && cell.owner === player && cell.gemRevealed && cell.gemRevealed.id) {
            const gemId = cell.gemRevealed.id;
            if (!controlledGemIndicesById[gemId]) {
                controlledGemIndicesById[gemId] = [];
            }
            controlledGemIndicesById[gemId].push(cellIdx);
        }
    });

    const combos = [];
    GEM_TRIO_COMBOS.forEach((trio) => {
        const hasAll = trio.gems.every(gId => controlledGemIndicesById[gId] && controlledGemIndicesById[gId].length > 0);
        if (hasAll) {
            const cells = trio.gems.flatMap(gId => controlledGemIndicesById[gId]);
            combos.push({
                name: `${trio.name} (+${trio.pts})`,
                pts: trio.pts,
                cells
            });
        }
    });

    return combos;
}

function getPlayerTotalScore(player) {
    const gemPts = board.reduce((acc, cell) => {
        if (cell && cell.owner === player && cell.gemRevealed) {
            return acc + (cell.gemRevealed.pts || 0);
        }
        return acc;
    }, 0);

    const combos = getGemTrioCombosForPlayer(player);
    const comboPts = combos.reduce((acc, c) => acc + c.pts, 0);

    return gemPts + comboPts;
}

function checkGameOver() {
    if (isDemoRegressionActive()) {
        const btnClaimDemo = document.getElementById('btn-claim-victory');
        if (btnClaimDemo) btnClaimDemo.classList.add('hidden');
        return;
    }

    const redTotal = getPlayerTotalScore('red');
    const blueTotal = getPlayerTotalScore('blue');
    const isBoardFull = board.every(c => c !== null);
    const anyAttackPossible = checkIfAnyAttackPossible();

    const btnClaim = document.getElementById('btn-claim-victory');
    if (btnClaim) {
        if (isBoardFull && !anyAttackPossible) {
            btnClaim.classList.remove('hidden');
        } else {
            btnClaim.classList.add('hidden');
        }
    }

    const winModal = document.getElementById('game-over-modal');
    if (winModal && winModal.style.display === 'flex') return;

    if (redTotal >= TARGET_SCORE || blueTotal >= TARGET_SCORE) {
        if (redTotal > blueTotal) {
            triggerVictoryModal("🏆 ¡Victoria del Jugador Rojo!", `Alcanzó ${redTotal} puntos (Meta: ${TARGET_SCORE}) frente a los ${blueTotal} del rival.`);
        } else if (blueTotal > redTotal) {
            triggerVictoryModal("🏆 ¡Victoria del Jugador Azul!", `Alcanzó ${blueTotal} puntos (Meta: ${TARGET_SCORE}) frente a los ${redTotal} del rival.`);
        } else {
            triggerVictoryModal("🤝 ¡Empate Épico!", `Ambos alcanzaron ${redTotal} puntos simultáneamente.`);
        }
        return;
    }

    if (isBoardFull && !anyAttackPossible && gameMode === 'ai') {
        claimVictory();
    }
}

function resetGame() {
    playSound('click');
    triggerVibrate(40);
    const winModal = document.getElementById('game-over-modal');
    if (winModal) winModal.style.display = 'none';
    const analysisBar = document.getElementById('analysis-bar');
    if (analysisBar) analysisBar.style.display = 'none';
    lastTurnNotified = null;

    if (isDemoRegressionActive() && window.DemoRegression && typeof window.DemoRegression.stop === 'function') {
        window.DemoRegression.stop();
        return;
    }

    if (isTutorialSession) {
        enableSpecialAttackModesForTutorial();
        tutorialStep = 0;
        tutorialTurnCount = 1;
        didStepTwoAttack = false;
        tutorialTurn2DoneWaitingNextTurn = false;
        tutorialTurn3DoneWaitingNextTurn = false;
        applyGameState(createTutorialGameState());
        return;
    }

    const initialState = createInitialGameState();
    applyGameState(initialState);
    if (gameMode === 'online' && roomRef) {
        roomRef.set(initialState);
    } else if (gameMode === 'ai') {
        syncGameState(`Nueva partida vs IA (${aiDifficulty}). ¡Tu turno!`);
    }
}

function renderPlayerPiles(player, isHumanTurnForPlayer) {
    const discardBox = document.getElementById(`pile-discard-${player}`);
    const deckBox = document.getElementById(`pile-deck-${player}`);
    if (!discardBox || !deckBox) return;

    const discardCount = (discards[player] && discards[player].length) || 0;
    const deckCount = (decks[player] && decks[player].length) || 0;
    const sideLocked = isTutorialSession && player === 'red' && isTutorialSideActionLocked();

    const controlledGemIds = board
        .filter(c => c !== null && c.owner === player && c.gemRevealed)
        .map(c => c.gemRevealed.id);

    const hasZafiroBonus = player === turn &&
        (controlledGemIds.includes('azul') || board.some(c => c !== null && c.owner === player && c.hasTCGZafiroEffect)) &&
        !usedBlueEnergyBonusThisTurn;

    const hasTopacioBonus = player === turn &&
        (controlledGemIds.includes('amarillo') || board.some(c => c !== null && c.owner === player && c.hasTCGTopacioEffect)) &&
        !usedYellowEnergyBonusThisTurn;

    discardBox.classList.toggle('empty-pile', discardCount === 0);
    deckBox.classList.toggle('empty-pile', deckCount === 0);

    const canRecover = isHumanTurnForPlayer && currentEnergy >= 1 && discardCount > 0 && !sideLocked;
    const canDraw = isHumanTurnForPlayer && currentEnergy >= 1 && deckCount > 0 && !sideLocked;

    const recoverBtnId = (gameMode === 'ai' && player === 'red') || (gameMode === 'online' && player === myRole)
        ? ' id="btn-action-recover"'
        : '';
    const drawBtnId = (gameMode === 'ai' && player === 'red') || (gameMode === 'online' && player === myRole)
        ? ' id="btn-action-draw"'
        : '';

    const recoverBonusTag = hasTopacioBonus ? `<span class="pile-bonus-tag">⚡+1</span>` : '';
    const drawBonusTag = hasZafiroBonus ? `<span class="pile-bonus-tag">⚡+1</span>` : '';

    discardBox.innerHTML = `
        <div class="pile-header-row">
            <span>Desc.</span>
            <span id="discard-count-${player}" class="count">${discardCount}</span>
            ${recoverBonusTag}
        </div>
        <button type="button"${recoverBtnId} data-pile-player="${player}" data-pile-action="recover" class="pile-action-btn recover-btn" ${!canRecover ? 'disabled' : ''} title="Recuperar hasta 2 cartas del descarte al mazo (1⚡)">↩ 1⚡</button>
    `;

    deckBox.innerHTML = `
        <div class="pile-header-row">
            <span>Mazo</span>
            <span id="deck-count-${player}" class="count">${deckCount}</span>
            ${drawBonusTag}
        </div>
        <button type="button"${drawBtnId} data-pile-player="${player}" data-pile-action="draw" class="pile-action-btn draw-btn" ${!canDraw ? 'disabled' : ''} title="Robar 1 carta del mazo a la mano (1⚡)">+1 1⚡</button>
    `;

    const recoverBtn = discardBox.querySelector('.pile-action-btn.recover-btn');
    if (recoverBtn) {
        recoverBtn.onclick = (e) => {
            e.stopPropagation();
            actionRecoverDiscardForPlayer(player);
        };
    }

    const drawBtn = deckBox.querySelector('.pile-action-btn.draw-btn');
    if (drawBtn) {
        drawBtn.onclick = (e) => {
            e.stopPropagation();
            actionDrawCardForPlayer(player);
        };
    }
}

function render() {
    if (!Array.isArray(board) || board.length !== 9) {
        board = Array(9).fill(null);
    } else {
        board = board.map(item => (item && item !== false && typeof item === 'object') ? item : null);
    }
    if (!Array.isArray(revealedBoardGems) || revealedBoardGems.length !== 9) {
        revealedBoardGems = Array(9).fill(false);
    }
    if (!Array.isArray(gems) || gems.length !== 9) {
        gems = shuffle(GEM_TYPES);
    }
    syncPermanentBoardEffects();
    syncConditionBridgeState(turn);

    const turnInd = document.getElementById('turn-indicator');
    const energyBadge = document.getElementById('energy-badge');
    const scoreRedEl = document.getElementById('score-red');
    const scoreBlueEl = document.getElementById('score-blue');
    const progRed = document.getElementById('progress-red');
    const progBlue = document.getElementById('progress-blue');
    const tcgBadge = document.getElementById('tcg-mode-badge');

    if (tcgBadge) {
        const isTCG = isTCGModeEnabled();
        const submode = getTCGSubmode();
        const isAiTCG = gameMode === 'ai' && isAITCGModeEnabled();
        if (isTCG) {
            if (submode === 'bridge') tcgBadge.innerText = 'TCG • PUENTE';
            else if (submode === 'custom') tcgBadge.innerText = 'TCG • CUSTOM';
            else tcgBadge.innerText = 'TCG • PREASIGNADO';
            tcgBadge.style.color = '#fbbf24';
            tcgBadge.style.borderColor = 'rgba(251, 191, 36, 0.5)';
            tcgBadge.style.background = 'rgba(251, 191, 36, 0.15)';
        } else if (isAiTCG) {
            tcgBadge.innerText = 'IA TCG';
            tcgBadge.style.color = '#38bdf8';
            tcgBadge.style.borderColor = 'rgba(56, 189, 248, 0.5)';
            tcgBadge.style.background = 'rgba(56, 189, 248, 0.15)';
        } else {
            tcgBadge.innerText = 'NORMAL';
            tcgBadge.style.color = '#94a3b8';
            tcgBadge.style.borderColor = 'rgba(255, 255, 255, 0.2)';
            tcgBadge.style.background = 'rgba(0, 0, 0, 0.3)';
        }
    }

    if (turnInd) {
        let turnText = `Turno: ${turn === 'red' ? 'Rojo' : 'Azul'}`;
        if (gameMode === 'online' && myRole) {
            turnText += (turn === myRole ? " (Tu turno)" : " (Rival)");
        } else if (gameMode === 'ai') {
            turnText += (turn === 'red' ? " (Vos)" : " (IA)");
        } else if (gameMode === 'demo') {
            turnText += " (Demo IA vs IA)";
        }
        turnInd.innerText = turnText;
        turnInd.style.color = turn === 'red' ? '#f43f5e' : '#38bdf8';
    }

    if (energyBadge) {
        energyBadge.innerText = `⚡ ${currentEnergy} / ${maxEnergy} ENERGÍA`;
    }

    if (lastTurnNotified !== null && lastTurnNotified !== turn) {
        const banner = document.createElement('div');
        banner.className = 'turn-banner';
        banner.style.color = turn === 'red' ? '#f43f5e' : '#38bdf8';
        banner.style.borderColor = turn === 'red' ? '#f43f5e' : '#38bdf8';
        banner.innerText = `⚔️ TURNO DE ${turn === 'red' ? 'ROJO' : 'AZUL'}`;
        const container = document.getElementById('game-container');
        if (container) {
            container.appendChild(banner);
            setTimeout(() => banner.remove(), 1200);
        }
    }
    lastTurnNotified = turn;

    const redTotal = getPlayerTotalScore('red');
    const blueTotal = getPlayerTotalScore('blue');
    if (scoreRedEl) scoreRedEl.innerText = `${redTotal} / ${TARGET_SCORE}`;
    if (scoreBlueEl) scoreBlueEl.innerText = `${blueTotal} / ${TARGET_SCORE}`;

    if (progRed) progRed.style.width = `${Math.min(100, (redTotal / TARGET_SCORE) * 100)}%`;
    if (progBlue) progBlue.style.width = `${Math.min(100, (blueTotal / TARGET_SCORE) * 100)}%`;

    const redCombos = getGemTrioCombosForPlayer('red');
    const blueCombos = getGemTrioCombosForPlayer('blue');

    const redComboSig = redCombos.map(c => c.name).sort().join(',');
    const blueComboSig = blueCombos.map(c => c.name).sort().join(',');

    const shouldFlashRed = redComboSig !== "" && (redComboSig !== lastComboSignatures.red || comboFlashTriggers.red);
    const shouldFlashBlue = blueComboSig !== "" && (blueComboSig !== lastComboSignatures.blue || comboFlashTriggers.blue);

    if (shouldFlashRed) { comboFlashTriggers.red = false; }
    if (shouldFlashBlue) { comboFlashTriggers.blue = false; }

    lastComboSignatures.red = redComboSig;
    lastComboSignatures.blue = blueComboSig;

    const totalComboPts = redCombos.reduce((s, c) => s + c.pts, 0) + blueCombos.reduce((s, c) => s + c.pts, 0);
    const comboTotalPtsEl = document.getElementById('combo-total-pts');
    if (comboTotalPtsEl) comboTotalPtsEl.innerText = `+${totalComboPts} pts`;

    const comboListStr = [];
    if (redCombos.length > 0) comboListStr.push(`<b style="color:#f43f5e">Rojo:</b> ${redCombos.map(c => c.name).join(', ')}`);
    if (blueCombos.length > 0) comboListStr.push(`<b style="color:#38bdf8">Azul:</b> ${blueCombos.map(c => c.name).join(', ')}`);
    const comboListEl = document.getElementById('combo-list-text');
    if (comboListEl) comboListEl.innerHTML = comboListStr.length > 0 ? comboListStr.join(" &nbsp;|&nbsp; ") : "Ninguno";

    renderDynamicGrid(shouldFlashRed ? redCombos : [], shouldFlashBlue ? blueCombos : []);

    const demoRunning = isDemoRegressionActive();
    const isHumanTurnForRed = !demoRunning && ((gameMode === 'ai' && turn === 'red') || (gameMode === 'online' && myRole === 'red' && turn === 'red'));
    const isHumanTurnForBlue = !demoRunning && ((gameMode === 'online' && myRole === 'blue' && turn === 'blue') || (gameMode === 'ai' && turn === 'blue'));
    const isHumanTurnForAny = isHumanTurnForRed || (gameMode === 'online' && myRole === 'blue' && turn === 'blue');
    const sideActionLocked = isTutorialSideActionLocked();

    const btnDiscard = document.getElementById('btn-action-discard-opp');
    const btnInspect = document.getElementById('btn-action-inspect');
    const inspectCostLabel = document.getElementById('inspect-cost-label');
    const btnMapamundi = document.getElementById('btn-action-mapamundi');
    const btnDiagonal = document.getElementById('btn-action-diagonal');

    const controlsViolet = hasPlayerControlledGem(turn, 'violeta');
    const inspectCost = controlsViolet ? 0 : 1;

    if (inspectCostLabel) inspectCostLabel.innerText = `(${inspectCost}⚡)`;
    if (btnInspect) {
        btnInspect.disabled = !isHumanTurnForAny || currentEnergy < inspectCost || sideActionLocked;
    }

    const oppTurn = turn === 'red' ? 'blue' : 'red';
    if (btnDiscard) {
        btnDiscard.disabled = !isHumanTurnForAny || currentEnergy < 1 || !hands[oppTurn] || hands[oppTurn].length === 0 || sideActionLocked;
    }

    const toroidalEnabled = isToroidalOptionEnabled();
    const diagonalEnabled = isDiagonalOptionEnabled();
    const specialLockedInTut = isTutorialSpecialModeLocked();

    if (btnMapamundi) {
        btnMapamundi.classList.toggle('mapamundi-btn-active', toroidalEnabled && isMapamundiActive);
        btnMapamundi.classList.toggle('special-mode-locked', !toroidalEnabled || specialLockedInTut);
        btnMapamundi.disabled = !toroidalEnabled || specialLockedInTut || !isHumanTurnForAny || isMapamundiActive || currentEnergy < 1;
        btnMapamundi.innerHTML = `🌍 Borde opuesto (1⚡) <span class="special-mode-tag ${!toroidalEnabled ? '' : (isMapamundiActive ? 'active' : '')}">${!toroidalEnabled ? 'Off en ⚙️' : (isMapamundiActive ? 'On en turno' : 'Off')}</span>`;
    }

    if (btnDiagonal) {
        btnDiagonal.classList.toggle('mapamundi-btn-active', diagonalEnabled && isDiagonalActive);
        btnDiagonal.classList.toggle('special-mode-locked', !diagonalEnabled || specialLockedInTut);
        btnDiagonal.disabled = !diagonalEnabled || specialLockedInTut || !isHumanTurnForAny || isDiagonalActive || currentEnergy < 1;
        btnDiagonal.innerHTML = `❖ Atq. Diagonal (1⚡) <span class="special-mode-tag ${!diagonalEnabled ? '' : (isDiagonalActive ? 'active' : '')}">${!diagonalEnabled ? 'Off en ⚙️' : (isDiagonalActive ? 'On en turno' : 'Off')}</span>`;
    }

    const indInspect = document.getElementById('indicator-inspect');
    if (indInspect) {
        if (controlsViolet && isHumanTurnForAny) {
            indInspect.classList.remove('hidden');
            indInspect.innerText = "🟣 0⚡";
            indInspect.style.background = "#8b5cf6";
            indInspect.style.color = "#ffffff";
        } else {
            indInspect.classList.add('hidden');
        }
    }

    const controlledGemIds = board.filter(c => c !== null && c.owner === turn && c.gemRevealed).map(c => c.gemRevealed.id);
    const hasRubyCardEffect = board.some(c => c !== null && c.owner === turn && c.hasTCGRubyEffect);
    const hasOnixCardEffect = board.some(c => c !== null && c.owner === turn && c.hasTCGOnixEffect);

    const indAttack = document.getElementById('indicator-attack');
    if (indAttack) {
        if ((controlledGemIds.includes('rojo') || hasRubyCardEffect) && !usedRedEnergyBonusThisTurn) {
            indAttack.classList.remove('hidden'); indAttack.innerText = "⚡+1";
        } else { indAttack.classList.add('hidden'); }
    }

    const indDiscard = document.getElementById('indicator-discard');
    if (indDiscard) {
        if ((controlledGemIds.includes('negro') || hasOnixCardEffect) && !usedBlackEnergyBonusThisTurn) {
            indDiscard.classList.remove('hidden'); indDiscard.innerText = "⚡+1";
        } else { indDiscard.classList.add('hidden'); }
    }

    const btnPass = document.getElementById('btn-pass-turn');
    if (btnPass) {
        btnPass.disabled = !isHumanTurnForAny;
        btnPass.style.opacity = isHumanTurnForAny ? '1' : '0.4';
    }

    renderPlayerPiles('red', isHumanTurnForRed);
    renderPlayerPiles('blue', isHumanTurnForBlue);

    renderHand('red');
    renderHand('blue');

    const logHistoryEl = document.getElementById('log-history');
    if (logHistoryEl) {
        logHistoryEl.innerHTML = actionLogHistory.slice(1).map(item => `<div class="log-history-item">${item}</div>`).join('');
    }

    renderCoachmarks();
}

function renderDynamicGrid(redCombos, blueCombos) {
    const wrapper = document.getElementById('board-wrapper');
    const grid = document.getElementById('dynamic-grid');
    if (!grid) return;

    const toroidalActive = isToroidalOptionEnabled() && isMapamundiActive;
    const diagonalActive = isDiagonalOptionEnabled() && isDiagonalActive;

    grid.className = 'dynamic-grid';
    if (toroidalActive) {
        grid.classList.add('mode-5x5');
        if (wrapper) wrapper.classList.add('mapamundi-active');
    } else {
        grid.classList.add('mode-3x3');
        if (wrapper) wrapper.classList.remove('mapamundi-active');
    }
    if (wrapper) wrapper.classList.toggle('diagonal-active', diagonalActive);
    grid.classList.toggle('diagonal-active', diagonalActive);

    const activePlayerForCond = (gameMode === 'online' && myRole) ? myRole : turn;
    const activeSelectedHandCard = (selectedCard && selectedHandIndex !== null && hands[activePlayerForCond])
        ? hands[activePlayerForCond][selectedHandIndex]
        : null;
    const bridgeGemId = getEffectiveConditionBridgeGemId(activePlayerForCond);

    grid.innerHTML = '';
    const isClassic = document.body.classList.contains('skin-classic');
    const atkPanel = document.getElementById('attack-panel');

    const litStarsByCell = {};
    const flashCellIndices = new Set();
    [...redCombos, ...blueCombos].forEach(c => {
        c.cells.forEach(cellIdx => {
            flashCellIndices.add(cellIdx);
            if (!litStarsByCell[cellIdx]) litStarsByCell[cellIdx] = new Set();
            litStarsByCell[cellIdx].add("star-top-1");
            litStarsByCell[cellIdx].add("star-top-2");
        });
    });

    const totalCells = toroidalActive ? 25 : 9;

    for (let vIdx = 0; vIdx < totalCells; vIdx++) {
        const div = document.createElement('div');
        div.className = 'cell-dynamic';

        let coreIdx = vIdx;
        let isMirror = false;

        if (toroidalActive) {
            const r5 = Math.floor(vIdx / 5);
            const c5 = vIdx % 5;
            const r3 = (r5 === 0) ? 2 : ((r5 === 4) ? 0 : r5 - 1);
            const c3 = (c5 === 0) ? 2 : ((c5 === 4) ? 0 : c5 - 1);
            coreIdx = r3 * 3 + c3;
            isMirror = (r5 === 0 || r5 === 4 || c5 === 0 || c5 === 4);
        }

        div.dataset.coreIdx = String(coreIdx);
        div.dataset.vIdx = String(vIdx);
        div.dataset.isMirror = isMirror ? '1' : '0';
        const cell = (board[coreIdx] && board[coreIdx] !== false && typeof board[coreIdx] === 'object') ? board[coreIdx] : null;
        const gemObj = gems[coreIdx];

        try {
        if (isMirror) {
            div.classList.add('mirror-edge-cell');
            if (cell) {
                div.classList.add(`card-${cell.owner}`);
                const eff = getEffectiveCardValues(coreIdx);
                const tempShieldBadge = getDiamondTempShieldBadgeHTML(cell);
                const tcgShort = getCardTCGShortPillHTML(cell);

                const valTopClass = `card-val ${eff.boosted && eff.boosted.top ? 'boosted' : ''}`;
                const valBottomClass = `card-val ${eff.boosted && eff.boosted.bottom ? 'boosted' : ''}`;
                const valLeftClass = `card-val ${eff.boosted && eff.boosted.left ? 'boosted' : ''}`;
                const valRightClass = `card-val ${eff.boosted && eff.boosted.right ? 'boosted' : ''}`;

                const diagHtml = diagonalActive ? `
                    <div class="val-wrapper val-top-left" style="top:3px; left:3px; font-size:0.42rem; color:#fde047;">${eff['top-left'].toFixed(1)}</div>
                    <div class="val-wrapper val-top-right" style="top:3px; right:3px; font-size:0.42rem; color:#fde047;">${eff['top-right'].toFixed(1)}</div>
                    <div class="val-wrapper val-bottom-left" style="bottom:3px; left:3px; font-size:0.42rem; color:#fde047;">${eff['bottom-left'].toFixed(1)}</div>
                    <div class="val-wrapper val-bottom-right" style="bottom:3px; right:3px; font-size:0.42rem; color:#fde047;">${eff['bottom-right'].toFixed(1)}</div>
                ` : '';

                div.innerHTML = `
                    <div class="val-wrapper val-top"><span class="${valTopClass}">${eff.top}</span></div>
                    <div class="val-wrapper val-bottom"><span class="${valBottomClass}">${eff.bottom}</span></div>
                    <div class="val-wrapper val-left"><span class="${valLeftClass}">${eff.left}</span></div>
                    <div class="val-wrapper val-right"><span class="${valRightClass}">${eff.right}</span></div>
                    ${diagHtml}
                    <div class="cell-content">
                        <span class="mirror-label">ESPEJO</span>
                        ${tcgShort ? `<span class="board-tcg-pill" style="font-size:0.42rem; padding:0 3px; margin-top:1px;">${tcgShort}</span>` : ''}
                    </div>
                    ${tempShieldBadge}
                `;
            } else {
                const isGemRevealed = revealedBoardGems[coreIdx];
                if (isGemRevealed && gemObj) {
                    const iconHtml = isClassic ? `<span style="font-size: 0.65rem;">${GEM_CLASSIC_ICONS[gemObj.id] || '💎'}</span>` : (GEM_SVGS[gemObj.id] || '');
                    div.innerHTML = `
                        <div class="cell-content">
                            <span class="mirror-label" style="margin-bottom:1px;">ESPEJO</span>
                            <div class="gem-pod" style="width:18px; height:18px; margin-bottom:1px;">${iconHtml}</div>
                            <span style="font-size: 0.44rem; font-weight: bold; color: #fbbf24; line-height: 1;">${gemObj.name}</span>
                        </div>
                    `;
                } else {
                    div.innerHTML = `
                        <div class="cell-content">
                            <span class="mirror-label">ESPEJO</span>
                        </div>
                    `;
                }
            }
            grid.appendChild(div);
            continue;
        }

        div.classList.add('core-cell');
        div.onclick = () => {
            if (dndSuppressNextClick) {
                dndSuppressNextClick = false;
                return;
            }
            handleBoardClick(coreIdx);
        };
        div.addEventListener('pointerdown', (e) => startBoardCellPointerDrag(e, coreIdx, div));

        if (flashCellIndices.has(coreIdx)) {
            div.classList.add('card-combo-flash');
        }

        const isInspectable = isInspectMode && cell === null && !revealedBoardGems[coreIdx];
        if (isInspectable) {
            div.classList.add('inspectable');
        }

        if (selectedBoardIndex === coreIdx && atkPanel && !atkPanel.classList.contains('hidden')) {
            div.classList.add('selected-attacker');
        }

        if (cell) {
            div.classList.add(`card-${cell.owner}`);
            if (newlyDeployedCellIndex === coreIdx) {
                div.classList.add('anim-card-deploy');
                newlyDeployedCellIndex = null;
            }

            const eff = getEffectiveCardValues(coreIdx);
            const isCondMatch = isBoardCellMatchingSelectedCardCondition(cell, activeSelectedHandCard, activePlayerForCond);
            const isBridgeCellMatch = Boolean(
                isConditionBridgeSubmodeEnabled() &&
                cell.gemRevealed &&
                bridgeGemId &&
                cell.gemRevealed.id === bridgeGemId
            );
            applyConditionGlowStyle(div, isCondMatch);
            applyBridgeGlowStyle(div, isBridgeCellMatch);
            const tempShieldBadge = getDiamondTempShieldBadgeHTML(cell);

            const stars = new Set(litStarsByCell[coreIdx] || []);
            if (eff && eff.boosted) {
                if (eff.boosted.top) {
                    stars.add("star-top-1");
                    stars.add("star-top-2");
                }
                if (eff.boosted.bottom) {
                    stars.add("star-bottom-1");
                    stars.add("star-bottom-2");
                }
                if (eff.boosted.left) {
                    stars.add("star-left-1");
                    stars.add("star-left-2");
                }
                if (eff.boosted.right) {
                    stars.add("star-right-1");
                    stars.add("star-right-2");
                }
            }

            const starHtml = [
                'star-top-1', 'star-top-2', 'star-bottom-1', 'star-bottom-2',
                'star-left-1', 'star-left-2', 'star-right-1', 'star-right-2'
            ].map(st => `<span class="card-line-star ${st} ${stars.has(st) ? 'lit' : ''}">⭐</span>`).join('');

            const valTopClass = `card-val ${eff.boosted && eff.boosted.top ? 'boosted' : ''}`;
            const valBottomClass = `card-val ${eff.boosted && eff.boosted.bottom ? 'boosted' : ''}`;
            const valLeftClass = `card-val ${eff.boosted && eff.boosted.left ? 'boosted' : ''}`;
            const valRightClass = `card-val ${eff.boosted && eff.boosted.right ? 'boosted' : ''}`;

            const diagHtml = diagonalActive ? `
                <div class="val-wrapper val-top-left" style="top:3px; left:4px; font-size:0.46rem; color:#fde047;">${eff['top-left'].toFixed(1)}</div>
                <div class="val-wrapper val-top-right" style="top:3px; right:4px; font-size:0.46rem; color:#fde047;">${eff['top-right'].toFixed(1)}</div>
                <div class="val-wrapper val-bottom-left" style="bottom:3px; left:4px; font-size:0.46rem; color:#fde047;">${eff['bottom-left'].toFixed(1)}</div>
                <div class="val-wrapper val-bottom-right" style="bottom:3px; right:4px; font-size:0.46rem; color:#fde047;">${eff['bottom-right'].toFixed(1)}</div>
            ` : '';

            const gem = cell.gemRevealed;
            const iconHtml = gem ? (isClassic ? `<span style="font-size: 1.4rem;">${GEM_CLASSIC_ICONS[gem.id] || '💎'}</span>` : (GEM_SVGS[gem.id] || '')) : '';
            const tcgShort = getCardTCGShortPillHTML(cell);

            div.innerHTML = `
                ${starHtml}
                <div class="val-wrapper val-top"><span class="${valTopClass}">${eff.top}</span></div>
                <div class="val-wrapper val-bottom"><span class="${valBottomClass}">${eff.bottom}</span></div>
                <div class="val-wrapper val-left"><span class="${valLeftClass}">${eff.left}</span></div>
                <div class="val-wrapper val-right"><span class="${valRightClass}">${eff.right}</span></div>
                ${diagHtml}
                <div class="cell-content">
                    <div class="gem-pod">
                        ${iconHtml}
                        ${gem ? `<button type="button" class="gem-info-btn" title="Info gema">ℹ️</button>` : ''}
                        <button type="button" class="card-tcg-info-btn" title="Ver poder TCG de la carta">🎴</button>
                    </div>
                    ${gem ? `<span style="font-size: 0.56rem; font-weight: bold; color: #fbbf24; line-height: 1.05; margin-top: 1px;">${gem.name}</span>` : ''}
                    ${gem ? `<span style="font-size: 0.45rem; color: #e2e8f0; line-height: 1.05; max-width: 96%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${gem.desc}</span>` : ''}
                    ${tcgShort ? `<span class="board-tcg-pill" title="Ver detalle del poder TCG">${tcgShort}</span>` : ''}
                </div>
                ${tempShieldBadge}
            `;

            const gemInfoBtn = div.querySelector('.gem-info-btn');
            if (gemInfoBtn && gem) {
                gemInfoBtn.onclick = (e) => {
                    e.stopPropagation();
                    showGemDetails(gem, true, cell.owner);
                };
            }

            const tcgInfoBtn = div.querySelector('.card-tcg-info-btn');
            if (tcgInfoBtn) {
                tcgInfoBtn.onclick = (e) => {
                    e.stopPropagation();
                    showCardTCGDetails(cell, 'board', cell.owner, coreIdx);
                };
            }

            const boardTcgPill = div.querySelector('.board-tcg-pill');
            if (boardTcgPill) {
                boardTcgPill.onclick = (e) => {
                    e.stopPropagation();
                    showCardTCGDetails(cell, 'board', cell.owner, coreIdx);
                };
            }
        } else {
            const isGemRevealed = revealedBoardGems[coreIdx];
            const isBridgeEmptyMatch = Boolean(
                isConditionBridgeSubmodeEnabled() &&
                isGemRevealed &&
                gemObj &&
                bridgeGemId &&
                gemObj.id === bridgeGemId
            );
            applyBridgeGlowStyle(div, isBridgeEmptyMatch);

            const diagHtml = diagonalActive ? `
                <div class="val-wrapper val-top-left" style="top:3px; left:4px; font-size:0.46rem; color:#94a3b8;">·</div>
                <div class="val-wrapper val-top-right" style="top:3px; right:4px; font-size:0.46rem; color:#94a3b8;">·</div>
                <div class="val-wrapper val-bottom-left" style="bottom:3px; left:4px; font-size:0.46rem; color:#94a3b8;">·</div>
                <div class="val-wrapper val-bottom-right" style="bottom:3px; right:4px; font-size:0.46rem; color:#94a3b8;">·</div>
            ` : '';

            if (isGemRevealed && gemObj) {
                const iconHtml = isClassic ? `<span style="font-size: 1.4rem;">${GEM_CLASSIC_ICONS[gemObj.id] || '💎'}</span>` : (GEM_SVGS[gemObj.id] || '');
                div.innerHTML = `
                    ${diagHtml}
                    <div class="cell-content">
                        <div class="gem-pod">
                            ${iconHtml}
                            <button type="button" class="gem-info-btn" title="Info gema">ℹ️</button>
                        </div>
                        <span style="font-size: 0.56rem; font-weight: bold; color: #fbbf24; line-height: 1.05; margin-top: 1px;">${gemObj.name}</span>
                        <span style="font-size: 0.45rem; color: #e2e8f0; line-height: 1.05; max-width: 96%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${gemObj.desc}</span>
                    </div>
                `;
                const gemInfoBtn = div.querySelector('.gem-info-btn');
                if (gemInfoBtn) {
                    gemInfoBtn.onclick = (e) => {
                        e.stopPropagation();
                        showGemDetails(gemObj, false, null);
                    };
                }
            } else {
                const hiddenGemIconHtml = isClassic
                    ? `<span class="hidden-gem-icon hidden-gem-classic" aria-hidden="true">💎</span>`
                    : HIDDEN_GEM_MYSTERY_SVG;
                div.innerHTML = `
                    ${diagHtml}
                    <div class="cell-content">
                        <div class="hidden-gem-stack" aria-hidden="true">
                            ${hiddenGemIconHtml}
                            <span class="hidden-gem-qmark">?</span>
                        </div>
                        <span style="font-size: 0.46rem; color: rgba(148, 163, 184, 0.72); font-weight: 700;">Oculta</span>
                    </div>
                `;
            }
        }

        } catch (cellErr) {
            console.warn('Error renderizando celda', coreIdx, cellErr);
            if (cell && cell.owner) {
                div.classList.add(`card-${cell.owner}`);
                div.innerHTML = `<div class="cell-content"><span style="font-size:0.75rem;font-weight:bold;">${cell.top ?? '?'}/${cell.right ?? '?'}/${cell.bottom ?? '?'}/${cell.left ?? '?'}</span></div>`;
            }
        }
        grid.appendChild(div);
    }

    if (atkPanel && !atkPanel.classList.contains('hidden') && selectedBoardIndex !== null) {
        updateAttackButtonsState(selectedBoardIndex);
    }
}

function updateAttackButtonsState(idx) {
    const directions = ['top', 'bottom', 'left', 'right', 'top-left', 'top-right', 'bottom-left', 'bottom-right'];
    const atkPanel = document.getElementById('attack-panel');
    if (!atkPanel) return;

    const buttons = atkPanel.querySelectorAll('.btn-attack');
    const diagonalAllowed = isDiagonalOptionEnabled() && isDiagonalActive;

    buttons.forEach(btn => {
        const title = btn.title || "";
        let mappedDir = null;
        if (title.includes("Arriba-Izquierda")) mappedDir = "top-left";
        else if (title.includes("Arriba-Derecha")) mappedDir = "top-right";
        else if (title.includes("Abajo-Izquierda")) mappedDir = "bottom-left";
        else if (title.includes("Abajo-Derecha")) mappedDir = "bottom-right";
        else if (title.includes("Arriba")) mappedDir = "top";
        else if (title.includes("Abajo")) mappedDir = "bottom";
        else if (title.includes("Izquierda")) mappedDir = "left";
        else if (title.includes("Derecha")) mappedDir = "right";

        if (!mappedDir) return;

        const isDiagBtn = mappedDir.includes('-');
        if (isDiagBtn) {
            btn.classList.toggle('diagonal-hidden', !diagonalAllowed);
            if (!diagonalAllowed) {
                btn.disabled = true;
                return;
            }
        } else {
            btn.classList.remove('diagonal-hidden');
        }

        const targetInfo = getAttackTarget(idx, mappedDir);
        const canAttackDir = Boolean(
            targetInfo &&
            targetInfo.targetIdx !== null &&
            board[targetInfo.targetIdx] &&
            board[targetInfo.targetIdx].owner !== turn &&
            !board[targetInfo.targetIdx].isProtected
        );

        btn.disabled = !canAttackDir;
    });
}

function renderHand(player) {
    const handEl = document.getElementById(`hand-${player}`);
    const labelEl = document.getElementById(`label-hand-${player}`);
    if (!handEl) return;

    if (labelEl) {
        const isTCGActive = canPlayerUseTCG(player);
        const bridgeActiveLabel = (isTCGActive && isConditionBridgeSubmodeEnabled() && bridgeConditionGemId)
            ? ` • 🔗 ${getTCGGemMeta(bridgeConditionGemId).shortName}`
            : '';
        const tcgTag = isTCGActive ? ` 🎴${bridgeActiveLabel}` : '';
        if (player === 'red') {
            labelEl.innerText = gameMode === 'ai' ? `Mano Jugador Rojo (Vos)${tcgTag}` : `Mano Jugador Rojo${tcgTag}`;
        } else {
            labelEl.innerText = gameMode === 'ai' ? `Mano IA (Azul)${tcgTag}` : `Mano Jugador Azul${tcgTag}`;
        }
    }

    if (hands && Array.isArray(hands[player])) {
        hands[player] = hands[player].filter(c => c && c !== false && typeof c === 'object');
    }
    handEl.innerHTML = '';
    const demoRunning = isDemoRegressionActive();
    const isHumanHand = !demoRunning && ((gameMode === 'online' && player === myRole) || (gameMode === 'ai' && player === 'red'));
    const isMyTurnNow = !demoRunning && ((gameMode === 'online' && turn === myRole) || (gameMode === 'ai' && turn === 'red'));
    const showTCGInfoOnCard = canPlayerUseTCG(player) || demoRunning;

    (hands[player] || []).forEach((card, idx) => {
        const div = document.createElement('div');
        try {
        div.className = `card-item ${player}`;

        if (newlyDrawnCardIndex[player] === idx) {
            div.classList.add('anim-card-draw');
            newlyDrawnCardIndex[player] = null;
        }

        if (discardingCardInfo.player === player && discardingCardInfo.cardIndex === idx) {
            div.classList.add('anim-card-discard');
        }

        const isCardRevealedByEffect = Boolean(
            card.revealedToOpponent ||
            (revealOpponentHand && revealOpponentHand[player]) ||
            demoRunning
        );

        if (!isHumanHand && !isCardRevealedByEffect) {
            div.classList.add('hidden-card');
            div.innerHTML = `<span style="display:flex;align-items:center;justify-content:center;width:100%;height:100%;font-size:0.75rem;color:#94a3b8;">?</span>`;
            handEl.appendChild(div);
            return;
        }

        const playCost = getCardPlayEnergyCost(card, player);
        if (isHumanHand && selectedHandIndex === idx && selectedCard !== null && isMyTurnNow) {
            div.classList.add('selected');
        } else if (!isHumanHand || !isMyTurnNow || currentEnergy < playCost) {
            div.classList.add('disabled-energy');
        }

        const hasTCG = showTCGInfoOnCard && card.powerEffect && card.powerEffect !== 'none';
        const bridgeMatch = hasTCG && isCardBridgeEligible(card, player);
        if (hasTCG || bridgeMatch) {
            div.classList.add('has-tcg-power');
        }
        if (bridgeMatch) {
            applyBridgeGlowStyle(div, true);
        }

        const effMeta = getTCGGemMeta(card.powerEffect);
        const condMeta = (card.powerCondition && card.powerCondition !== 'none') ? getTCGGemMeta(card.powerCondition) : null;
        const targetGemMeta = card.targetGemId ? getTCGGemMeta(card.targetGemId) : null;

        let tcgCenterHtml = '';
        if (hasTCG) {
            if (card.powerEffect === 'jump_reveal_gem' || card.powerEffect === 'refund_energy_1' || card.powerEffect === 'discount_energy_1') {
                const tIcon = targetGemMeta ? targetGemMeta.icon : '💎';
                tcgCenterHtml = `
                    <div class="hand-tcg-center">
                        <span class="hand-tcg-icons">${effMeta.icon}➜${tIcon}</span>
                    </div>
                `;
            } else {
                const cIcon = condMeta ? condMeta.icon : '✨';
                tcgCenterHtml = `
                    <div class="hand-tcg-center">
                        <span class="hand-tcg-icons">${cIcon}➜${effMeta.icon}</span>
                    </div>
                `;
            }
        }

        const topWeak = card.specialDir === 'top' ? 'weak-side' : '';
        const bottomWeak = card.specialDir === 'bottom' ? 'weak-side' : '';
        const leftWeak = card.specialDir === 'left' ? 'weak-side' : '';
        const rightWeak = card.specialDir === 'right' ? 'weak-side' : '';

        div.innerHTML = `
            <span class="card-energy-hint">${playCost}⚡</span>
            <span class="card-val-pos val-top ${topWeak}">${card.top}</span>
            <span class="card-val-pos val-bottom ${bottomWeak}">${card.bottom}</span>
            <span class="card-val-pos val-left ${leftWeak}">${card.left}</span>
            <span class="card-val-pos val-right ${rightWeak}">${card.right}</span>
            ${tcgCenterHtml}
            ${showTCGInfoOnCard ? `<button type="button" class="hand-card-info-btn" title="Ver detalle del poder TCG">ℹ️</button>` : ''}
        `;

        if (isHumanHand) {
            div.onclick = () => {
                if (dndSuppressNextClick) {
                    dndSuppressNextClick = false;
                    return;
                }
                selectHandCard(player, idx);
            };
            div.addEventListener('pointerdown', (e) => startHandCardPointerDrag(e, player, idx, div));
        }

        const infoBtn = div.querySelector('.hand-card-info-btn');
        if (infoBtn) {
            infoBtn.onclick = (e) => {
                e.stopPropagation();
                showCardTCGDetails(card, 'hand', player, null);
            };
        }

        } catch (cardErr) {
            console.warn('Error renderizando carta en mano', player, idx, cardErr);
            div.className = `card-item ${player}`;
            div.innerHTML = `<span style="font-size:0.65rem;font-weight:bold;">${(card && card.val) ? card.val : '?'}</span>`;
        }
        handEl.appendChild(div);
    });
}


// ============================================================================
// DRAG & DROP OPCIONAL (MANO -> TABLERO Y TABLERO -> ATAQUE DIRECCIONAL)
// Mantiene 100% intacto el flujo tradicional por toque/clic.
// ============================================================================
let dndState = null;
let dndSuppressNextClick = false;

function cleanupPointerDrag() {
    if (!dndState) return;
    if (dndState.sourceEl && dndState.pointerId !== undefined && typeof dndState.sourceEl.releasePointerCapture === 'function') {
        try {
            if (dndState.sourceEl.hasPointerCapture(dndState.pointerId)) {
                dndState.sourceEl.releasePointerCapture(dndState.pointerId);
            }
        } catch (_) {}
    }
    if (dndState.ghostEl && dndState.ghostEl.parentNode) {
        dndState.ghostEl.remove();
    }
    if (dndState.sourceEl) {
        dndState.sourceEl.classList.remove('dnd-dragging-source', 'dnd-dragging-attacker');
    }
    document.querySelectorAll(
        '.dnd-drop-valid, .dnd-drop-hover, .dnd-attack-target-valid, .dnd-attack-target-hover'
    ).forEach(el => {
        el.classList.remove(
            'dnd-drop-valid',
            'dnd-drop-hover',
            'dnd-attack-target-valid',
            'dnd-attack-target-hover'
        );
    });
    window.removeEventListener('pointermove', onPointerDragMove);
    window.removeEventListener('pointerup', onPointerDragEnd);
    window.removeEventListener('pointercancel', onPointerDragCancel);
    dndState = null;
}

function getValidAttackDirectionsMapForCell(fromIdx) {
    const dirMap = {};
    const directions = ['top', 'bottom', 'left', 'right', 'top-left', 'top-right', 'bottom-left', 'bottom-right'];
    directions.forEach(dir => {
        const info = getAttackTarget(fromIdx, dir);
        if (
            info &&
            info.targetIdx !== null &&
            board[info.targetIdx] &&
            board[info.targetIdx].owner !== turn &&
            !board[info.targetIdx].isProtected
        ) {
            dirMap[dir] = info.targetIdx;
        }
    });
    return dirMap;
}

const DRAG_THRESHOLD = 4; // píxeles para respuesta rápida en tablero/ataques
const HAND_DRAG_THRESHOLD = 14; // píxeles para sacar una carta de la mano sin cortar el scroll horizontal

function startHandCardPointerDrag(e, player, handIdx, cardEl) {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target && e.target.closest('.hand-card-info-btn')) return;
    if (isDemoRegressionActive()) return;

    const isHumanTurnNow = (gameMode === 'online' && turn === myRole && player === myRole) ||
                           (gameMode === 'ai' && turn === 'red' && player === 'red');
    if (!isHumanTurnNow) return;

    const card = hands[player] && hands[player][handIdx];
    if (!card) return;
    const playCost = getCardPlayEnergyCost(card, player);
    if (currentEnergy < playCost) return;

    cleanupPointerDrag();
    dndState = {
        mode: 'play-card',
        gestureState: 'pending', // 'pending' | 'scrolling' | 'dragging'
        player,
        handIdx,
        pointerId: e.pointerId,
        sourceEl: cardEl,
        startX: e.clientX,
        startY: e.clientY,
        active: false,
        ghostEl: null,
        hoveredCoreIdx: null
    };

    window.addEventListener('pointermove', onPointerDragMove, { passive: false });
    window.addEventListener('pointerup', onPointerDragEnd);
    window.addEventListener('pointercancel', onPointerDragCancel);
}

function startBoardCellPointerDrag(e, coreIdx, cellEl) {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target && e.target.closest('.gem-info-btn, .card-tcg-info-btn, .board-tcg-pill')) return;
    if (isDemoRegressionActive() || isInspectMode) return;

    const isHumanTurnNow = (gameMode === 'online' && turn === myRole) ||
                           (gameMode === 'ai' && turn === 'red');
    if (!isHumanTurnNow) return;

    const cell = board[coreIdx];
    if (!cell || cell.owner !== turn) return;
    if (currentEnergy < 1) return;

    const validDirMap = getValidAttackDirectionsMapForCell(coreIdx);
    if (Object.keys(validDirMap).length === 0) return;

    cleanupPointerDrag();
    dndState = {
        mode: 'attack-card',
        gestureState: 'pending', // 'pending' | 'dragging'
        fromIdx: coreIdx,
        validDirMap,
        pointerId: e.pointerId,
        sourceEl: cellEl,
        startX: e.clientX,
        startY: e.clientY,
        active: false,
        ghostEl: null,
        hoveredDir: null
    };

    window.addEventListener('pointermove', onPointerDragMove, { passive: false });
    window.addEventListener('pointerup', onPointerDragEnd);
    window.addEventListener('pointercancel', onPointerDragCancel);
}

function activatePointerDragVisuals(clientX, clientY) {
    if (!dndState || dndState.active) return;
    dndState.active = true;
    dndSuppressNextClick = true;

    if (dndState.mode === 'play-card') {
        dndState.sourceEl.classList.add('dnd-dragging-source');
        const ghost = dndState.sourceEl.cloneNode(true);
        ghost.classList.remove('selected', 'disabled-energy', 'dnd-dragging-source');
        ghost.classList.add('dnd-drag-ghost');
        ghost.style.width = `${dndState.sourceEl.offsetWidth || 48}px`;
        ghost.style.height = `${dndState.sourceEl.offsetHeight || 62}px`;
        ghost.style.left = `${clientX}px`;
        ghost.style.top = `${clientY}px`;
        document.body.appendChild(ghost);
        dndState.ghostEl = ghost;

        document.querySelectorAll('#dynamic-grid .core-cell').forEach(cellNode => {
            const cIdx = parseInt(cellNode.dataset.coreIdx, 10);
            if (!Number.isNaN(cIdx) && board[cIdx] === null) {
                cellNode.classList.add('dnd-drop-valid');
            }
        });
    } else if (dndState.mode === 'attack-card') {
        dndState.sourceEl.classList.add('dnd-dragging-attacker');
        const ghost = document.createElement('div');
        ghost.className = `flying-projectile card-${turn} dnd-drag-ghost`;
        ghost.style.width = '42px';
        ghost.style.height = '42px';
        ghost.innerHTML = `<span style="font-size: 1rem; font-weight: 900; color: #fde047;">⚔️</span>`;
        ghost.style.left = `${clientX}px`;
        ghost.style.top = `${clientY}px`;
        document.body.appendChild(ghost);
        dndState.ghostEl = ghost;

        const validTargetCoreSet = new Set(Object.values(dndState.validDirMap));
        document.querySelectorAll('#dynamic-grid .cell-dynamic').forEach(cellNode => {
            const cIdx = parseInt(cellNode.dataset.coreIdx, 10);
            if (!Number.isNaN(cIdx) && validTargetCoreSet.has(cIdx)) {
                cellNode.classList.add('dnd-attack-target-valid');
            }
        });
    }
}

function inferDirectionFromDragVector(dx, dy, validDirMap) {
    const dist = Math.hypot(dx, dy);
    if (dist < 16) return null;
    const angle = Math.atan2(dy, dx) * (180 / Math.PI);
    const diagonalAllowed = isDiagonalOptionEnabled() && isDiagonalActive;

    let candidateDir = null;
    if (diagonalAllowed) {
        if (angle >= -22.5 && angle < 22.5) candidateDir = 'right';
        else if (angle >= 22.5 && angle < 67.5) candidateDir = 'bottom-right';
        else if (angle >= 67.5 && angle < 112.5) candidateDir = 'bottom';
        else if (angle >= 112.5 && angle < 157.5) candidateDir = 'bottom-left';
        else if (angle >= 157.5 || angle < -157.5) candidateDir = 'left';
        else if (angle >= -157.5 && angle < -112.5) candidateDir = 'top-left';
        else if (angle >= -112.5 && angle < -67.5) candidateDir = 'top';
        else if (angle >= -67.5 && angle < -22.5) candidateDir = 'top-right';
    } else {
        if (Math.abs(dx) >= Math.abs(dy)) {
            candidateDir = dx > 0 ? 'right' : 'left';
        } else {
            candidateDir = dy > 0 ? 'bottom' : 'top';
        }
    }

    return (candidateDir && validDirMap[candidateDir] !== undefined) ? candidateDir : null;
}

function onPointerDragMove(e) {
    if (!dndState) return;
    if (dndState.pointerId !== undefined && e.pointerId !== dndState.pointerId) return;
    const dx = e.clientX - dndState.startX;
    const dy = e.clientY - dndState.startY;
    const dist = Math.hypot(dx, dy);

    if (dndState.mode === 'play-card') {
        if (dndState.gestureState === 'scrolling') return;
        if (dndState.gestureState === 'pending') {
            // Si desliza claramente horizontalmente, ceder al scroll horizontal de la mano de inmediato
            if (Math.abs(dx) > Math.abs(dy) * 1.15 && Math.abs(dx) >= 6) {
                dndState.gestureState = 'scrolling';
                cleanupPointerDrag();
                return;
            }
            if (dist < HAND_DRAG_THRESHOLD) return;
            // Si el movimiento va hacia arriba/fuera de la fila -> arrastrar carta al tablero
            if (dy < -5 && Math.abs(dy) >= Math.abs(dx) * 0.65) {
                dndState.gestureState = 'dragging';
                if (dndState.sourceEl && typeof dndState.sourceEl.setPointerCapture === 'function') {
                    try { dndState.sourceEl.setPointerCapture(e.pointerId); } catch (_) {}
                }
                activatePointerDragVisuals(e.clientX, e.clientY);
            } else {
                dndState.gestureState = 'scrolling';
                cleanupPointerDrag();
                return;
            }
        }
    } else if (dndState.mode === 'attack-card') {
        if (dndState.gestureState === 'pending') {
            if (dist < DRAG_THRESHOLD) return;
            dndState.gestureState = 'dragging';
            if (dndState.sourceEl && typeof dndState.sourceEl.setPointerCapture === 'function') {
                try { dndState.sourceEl.setPointerCapture(e.pointerId); } catch (_) {}
            }
            activatePointerDragVisuals(e.clientX, e.clientY);
        }
    } else if (!dndState.active) {
        if (dist < DRAG_THRESHOLD) return;
        activatePointerDragVisuals(e.clientX, e.clientY);
    }

    if (e.cancelable) e.preventDefault();

    if (dndState.ghostEl) {
        dndState.ghostEl.style.left = `${e.clientX}px`;
        dndState.ghostEl.style.top = `${e.clientY}px`;
    }

    const elemBelow = document.elementFromPoint(e.clientX, e.clientY);
    const cellBelow = elemBelow ? elemBelow.closest('#dynamic-grid .cell-dynamic') : null;

    if (dndState.mode === 'play-card') {
        document.querySelectorAll('#dynamic-grid .dnd-drop-hover').forEach(el => el.classList.remove('dnd-drop-hover'));
        dndState.hoveredCoreIdx = null;
        if (cellBelow && cellBelow.classList.contains('core-cell')) {
            const cIdx = parseInt(cellBelow.dataset.coreIdx, 10);
            if (!Number.isNaN(cIdx) && board[cIdx] === null) {
                cellBelow.classList.add('dnd-drop-hover');
                dndState.hoveredCoreIdx = cIdx;
            }
        }
    } else if (dndState.mode === 'attack-card') {
        document.querySelectorAll('#dynamic-grid .dnd-attack-target-hover').forEach(el => el.classList.remove('dnd-attack-target-hover'));
        dndState.hoveredDir = null;

        let matchedDir = null;
        if (cellBelow) {
            const cIdx = parseInt(cellBelow.dataset.coreIdx, 10);
            if (!Number.isNaN(cIdx)) {
                const vecDir = inferDirectionFromDragVector(dx, dy, dndState.validDirMap);
                if (vecDir && dndState.validDirMap[vecDir] === cIdx) {
                    matchedDir = vecDir;
                } else {
                    const entry = Object.entries(dndState.validDirMap).find(([, targetCore]) => targetCore === cIdx);
                    if (entry) matchedDir = entry[0];
                }
            }
        }

        if (!matchedDir) {
            matchedDir = inferDirectionFromDragVector(dx, dy, dndState.validDirMap);
        }

        if (matchedDir) {
            dndState.hoveredDir = matchedDir;
            const targetCore = dndState.validDirMap[matchedDir];
            document.querySelectorAll('#dynamic-grid .cell-dynamic').forEach(node => {
                if (parseInt(node.dataset.coreIdx, 10) === targetCore) {
                    node.classList.add('dnd-attack-target-hover');
                }
            });
        }
    }
}

function onPointerDragEnd(e) {
    if (!dndState) return;
    if (dndState.pointerId !== undefined && e.pointerId !== dndState.pointerId) return;
    const state = dndState;
    cleanupPointerDrag();

    if (!state.active) {
        dndSuppressNextClick = false;
        return;
    }

    setTimeout(() => { dndSuppressNextClick = false; }, 60);

    if (!isMyTurn()) return;

    if (state.mode === 'play-card') {
        const targetIdx = state.hoveredCoreIdx;
        if (targetIdx !== null && board[targetIdx] === null) {
            const card = hands[state.player] && hands[state.player][state.handIdx];
            if (!card) return;
            const playCost = getCardPlayEnergyCost(card, state.player);
            if (currentEnergy < playCost) return;

            isInspectMode = false;
            selectedCard = card;
            selectedHandIndex = state.handIdx;
            selectedBoardIndex = null;
            const atkPanel = document.getElementById('attack-panel');
            if (atkPanel) atkPanel.classList.add('hidden');
            playSound('fly');
            playCard(targetIdx);
        }
    } else if (state.mode === 'attack-card') {
        if (state.hoveredDir && currentEnergy >= 1) {
            selectedBoardIndex = state.fromIdx;
            selectedCard = null;
            selectedHandIndex = null;
            executeAttack(state.hoveredDir);
        }
    }
}

function onPointerDragCancel() {
    cleanupPointerDrag();
    setTimeout(() => { dndSuppressNextClick = false; }, 60);
}