const STAT_KEYS = {
    'hp': 'PS',
    'atk': 'Ataque',
    'def': 'Defensa',
    'satk': 'Atq. Esp.',
    'sdef': 'Def. Esp.',
    'spd': 'Velocidad'
};
const POKEMON_NATURES = {
    'Neutral': { increase: null, decrease: null },
    'Firme (Adamant)': { increase: 'atk', decrease: 'satk' },
    'Osada (Bold)': { increase: 'def', decrease: 'atk' }
};

function getModifiedStat(baseStat, statKey, nature = POKEMON_NATURES.Neutral) {
    if (statKey === 'hp' || !nature) {
        return baseStat;
    }
    let multiplier = 1.0;
    if (nature.increase === statKey) {
        multiplier = 1.1;
    } else if (nature.decrease === statKey) {
        multiplier = 0.9;
    }
    return Math.floor(baseStat * multiplier);
}

function calculateTotalStats(dataArray) {
    const statKeys = ['hp', 'atk', 'def', 'satk', 'sdef', 'spd']; 
    dataArray.forEach(pokemon => {
        if (pokemon.stats) {
            let total = 0;
            statKeys.forEach(key => {
                total += (pokemon.stats[key] || 0); 
            });
            pokemon.stats.total = total;
        }
    });
}

let selectedPokemon = [];
const maxSelections = 20;
const POKEDEX_DETAIL_CONTAINER_ID = 'pokemonDetail';
let currentAudio = null;
const KANTO_MAX_ID = 151;

const getFileName = (name) => {
    return name.toLowerCase().replace(/[^a-z0-9-]/g, '');
};

const statBar = (value) => {
    const maxStatValue = 255; 
    const percentage = Math.min(100, (value / maxStatValue) * 100);
    return `<div class="stat-bar-container"><div class="stat-bar" style="width: ${percentage}%"></div></div>`;
}

function generateTypeTags(tipos, isDetail = false) {
    return tipos.map(type => {
        const className = isDetail ? 'detail-type-tag' : 'pokemon-type';
        
        const typeClass = type === 'Desconocido' ? 'Desconocido' : type;

        return `
            <span class="${className} ${typeClass}">
                ${type}
            </span>
        `;
    }).join('');
}

const relationBadges = (list) => {
    return list.map(item => {
        const typeName = item.toLowerCase().replace(/[\(x\d\.]+?\)/g, '').trim(); 
        
        return `
            <span class="relation-badge ${typeName}">
                ${item} 
            </span>
        `;
    }).join('');
}

function getAllPokemonData() {
    const kanto = typeof pokemonData !== 'undefined' ? pokemonData : [];
    const johto = typeof pokemonData_expansion !== 'undefined' ? pokemonData_expansion : []; 
    return [...kanto, ...johto];
}

function actualizarDescripcionesPorRegion(pokemonData) {
    pokemonData.forEach(pokemon => {
        let descripcionOriginal = pokemon.descrip || "";
        let nuevaInfo = "";
        
        if (pokemon.id <= 151) {
            nuevaInfo = " (Gen 1 Kanto)";
        } else {
            nuevaInfo = " (Gen 2 Johto)";
        }
        
        pokemon.descrip = descripcionOriginal.trim() + nuevaInfo;
    });

    console.log("¡Descripciones de Pokémon actualizadas con éxito!");
}

function playSound(pokemon) {
    if (currentAudio) {
        currentAudio.pause();
        currentAudio.currentTime = 0;
    }
    
    const formattedId = String(pokemon.number).padStart(3, '0'); 
    const audioFileName = `${formattedId} - ${pokemon.name}.wav`; 

    const audioPath = `sounds/${audioFileName}`;
    
    currentAudio = new Audio(audioPath);
    
    currentAudio.load(); 
    currentAudio.play().catch(error => {
        console.warn(`No se pudo reproducir el sonido para ${pokemon.name} (${audioFileName}). Asegúrate de que el archivo existe en la ruta 'sounds/'. Error:`, error);
    });
}

function createPokemonCard(pokemon) {
    const isSelected = selectedPokemon.includes(pokemon.id);
    
    const typeTagsHtml = generateTypeTags(pokemon.tipos, false);

    return `
        <article class="pokemon-card ${isSelected ? 'selected' : ''}" data-id="${pokemon.id}">
            <div class="pokemon-image">
                <img src="${pokemon.image}" alt="${pokemon.name}" onerror="this.src='placeholder.png'">
            </div>
            <div class="pokemon-info">
                <h2 class="pokemon-name">${pokemon.name}</h2>
                <span class="pokemon-id">#${pokemon.number}</span>
            </div>
            <div class="pokemon-details">
                ${typeTagsHtml}
            </div>
            <button class="pokedex-button select-button" data-id="${pokemon.id}">
                ${isSelected ? 'Deseleccionar' : 'Seleccionar'}
            </button>
        </article>
    `;
}

function createEggCard(eggData) {
    return `
        <article class="pokemon-card egg-card" data-id="${eggData.id}">
            <div class="pokemon-image">
                <img src="${eggData.image}" alt="${eggData.name}" style="filter: grayscale(100%);">
            </div>
            <div class="pokemon-info">
                <h2 class="pokemon-name">${eggData.name}</h2>
                <span class="pokemon-id">#${eggData.number}</span>
            </div>
            <div class="pokemon-details">
                ${generateTypeTags(['Desconocido'], false)}
            </div>
            <div style="text-align: center; color: #555; padding: 10px; font-size: 0.9em;">
                ¡Busca un número de Pokédex válido (1-151) para ver un Pokémon!
            </div>
        </article>
    `;
}

function createEvolutionSection(currentPokemon) {
    
    const allPokemon = getAllPokemonData();
    if (allPokemon.length === 0) return '';

    let chainBasePokemon = currentPokemon;
    let preEvoFound;

    do {
        preEvoFound = allPokemon.find(p => {
            const currentId = chainBasePokemon.id;
            const isDirectEvo = p.evolucion && (Number(p.evolucion.nextId) === currentId);
            const isMultiEvo = p.multiEvoluciones && p.multiEvoluciones.some(evo => {
                return Number(evo.nextId) === currentId;
            });
            return isDirectEvo || isMultiEvo;
        });

        if (preEvoFound) {
            chainBasePokemon = preEvoFound;
        }
    } while (preEvoFound);

    let pkmToBranchFrom = null;
    let tempPkm = chainBasePokemon;
    
    while(tempPkm) {
        if (Array.isArray(tempPkm.multiEvoluciones)) {
            pkmToBranchFrom = tempPkm;
            break;
        }
        const nextEvoId = tempPkm.evolucion ? Number(tempPkm.evolucion.nextId) : null;
        tempPkm = nextEvoId ? allPokemon.find(p => p.id === nextEvoId) : null;
    }


    let shouldDrawBranch = false;
    if (pkmToBranchFrom) {

        shouldDrawBranch = (currentPokemon.id === pkmToBranchFrom.id) || 
                           (currentPokemon.id === chainBasePokemon.id);
    }

    if (shouldDrawBranch) {
        
        const branchPkm = pkmToBranchFrom;
        const evolutionBlock = [];
        const basePkm = chainBasePokemon; 
        
        if (basePkm.id !== branchPkm.id) {
            
            evolutionBlock.push(
                createLinearEvolutionBlock(basePkm, allPokemon, branchPkm.id, true) 
            );
        }

        const branchContainerHtml = [];
        
        const spriteFileName = getFileName(branchPkm.name);
        branchContainerHtml.push(`
            <div class="evolution-form" data-id="${branchPkm.id}">
                <img src="img/mini/${spriteFileName}.png" alt="${branchPkm.name} Mini Sprite" class="evolution-mini-sprite" onerror="this.src='placeholder_mini.png'">
                <label>${branchPkm.name}</label>
            </div>
        `);

        branchPkm.multiEvoluciones.forEach(evo => {
            const nextPokemon = allPokemon.find(p => Number(p.id) === Number(evo.nextId));
            if (!nextPokemon) return; 

            let evolutionMethodHtml = getEvolutionMethodHtml(evo);

            branchContainerHtml.push(`
                <div class="evolution-arrow evolution-branch">
                    <span class="method">${evolutionMethodHtml}</span>
                    <div class="arrow">▶</div> 
                </div>
            `);

            const nextSpriteFileName = getFileName(nextPokemon.name);
            branchContainerHtml.push(`
                <div class="evolution-form" data-id="${nextPokemon.id}">
                    <img src="img/mini/${nextSpriteFileName}.png" alt="${nextPokemon.name} Mini Sprite" class="evolution-mini-sprite" onerror="this.src='placeholder_mini.png'">
                    <label>${nextPokemon.name}</label>
                </div>
            `);
        });
        
        evolutionBlock.push(branchContainerHtml.join(''));
        
        return `
            <div class="detail-section evolution-chain">
                <h2>Línea Evolutiva</h2>
                <div class="evolution-container evolution-container-branch">
                    ${evolutionBlock.join('')}
                </div>
            </div>
        `;
    }

    return createLinearEvolutionBlock(chainBasePokemon, allPokemon, null, false, currentPokemon);
}

function getEvolutionMethodHtml(evo) {
    let evolutionMethodHtml = '';
    
    if (evo.method === 'stone') {
        let stoneFileName;
        switch (evo.value) {
            case "Piedra Agua": stoneFileName = 'water-stone'; break;
            case "Piedra Trueno": stoneFileName = 'thunder-stone'; break;
            case "Piedra Fuego": stoneFileName = 'fire-stone'; break;
            case "Piedra Lunar": stoneFileName = 'moon-stone'; break;
            case "Piedra Hoja": stoneFileName = 'leaf-stone'; break;
            case "Piedra Solar": stoneFileName = 'sun-stone'; break;
            default: stoneFileName = getFileName(evo.value); 
        }
        
        evolutionMethodHtml = `
            <img src="img/evo-item/${stoneFileName}.png" 
                alt="${evo.value}" 
                class="evolution-stone-img"
                onerror="this.src='placeholder_item.png'">
            <span class="method-text">${evo.value}</span>
        `;
    } 
    else if (evo.method === 'trade' && evo.value) {
        const itemName = getFileName(evo.value); 
        
        evolutionMethodHtml = `
            <span class="method-text">Intercambio con:</span>
            <img src="img/evo-item/${itemName}.png" 
                alt="${evo.value}" 
                class="evolution-item-img" 
                onerror="this.src='placeholder_item.png'">
            <span class="method-text">${evo.value}</span>
        `;
    }
    else if (evo.method === 'trade' && !evo.value) {
        evolutionMethodHtml = `<span class="method-text">Intercambio</span>`;
    }
    else {
        evolutionMethodHtml = `<span class="method-text">${evo.value || 'Otro método'}</span>`;
    }
    return evolutionMethodHtml;
}

function createLinearEvolutionBlock(originalPkm, allPokemon, stopAtId = null, returnHtmlOnly = false, targetPkm = null) {
    let currentEvo = originalPkm;
    const linearEvolutionBlock = [];
    
    if (!returnHtmlOnly && currentEvo.multiEvoluciones) {
        stopAtId = null; 
    }

    while(currentEvo) {
        
        if (stopAtId !== null && currentEvo.id === stopAtId && returnHtmlOnly) {
             currentEvo = null; 
             break;
        }
        
        const spriteFileName = getFileName(currentEvo.name); 

        linearEvolutionBlock.push(`
            <div class="evolution-form" data-id="${currentEvo.id}">
                <img src="img/mini/${spriteFileName}.png" alt="${currentEvo.name} Mini Sprite" class="evolution-mini-sprite" onerror="this.src='placeholder_mini.png'">
                <label>${currentEvo.name}</label>
            </div>
        `);

        let nextEvoData = currentEvo.evolucion;
        
        if (!nextEvoData && targetPkm && currentEvo.multiEvoluciones) {
            nextEvoData = currentEvo.multiEvoluciones.find(evo => Number(evo.nextId) === targetPkm.id);
        }


        if (nextEvoData && nextEvoData.nextId) {
            let evolutionMethodHtml = getEvolutionMethodHtml(nextEvoData);

            linearEvolutionBlock.push(`
                <div class="evolution-arrow">
                    <span class="method">${evolutionMethodHtml}</span>
                    <div class="arrow">▶</div> 
                </div>
            `);

            currentEvo = allPokemon.find(p => Number(p.id) === Number(nextEvoData.nextId));
        } else {
            currentEvo = null; 
        }
    }

    if (linearEvolutionBlock.length === 0 && !returnHtmlOnly) return ''; 

    if (returnHtmlOnly) {
        return linearEvolutionBlock.join('');
    }
    
    return `
        <div class="detail-section evolution-chain">
            <h2>Línea Evolutiva</h2>
            <div class="evolution-container">
                ${linearEvolutionBlock.join('')}
            </div>
        </div>
    `;
}

function createDetailCard(pokemon, nature = POKEMON_NATURES.Neutral) {
    const genderMale = pokemon.genderRatio?.male || '—';
    const genderFemale = pokemon.genderRatio?.female || '—';
    const eggGroups = pokemon.eggGroups?.join(', ') || 'Desconocido';
    const hiddenAbility = pokemon.hab_oculta || 'Ninguna';
    
    let description = pokemon.descrip || 'Descripción no disponible.'; 

    let generacionTexto = "Desconocida";
    let cleanedDescription = description;
    
    if (description.includes("Gen 1")) {
        generacionTexto = "Gen 1 Kanto";
    } else if (description.includes("Gen 2")) {
        generacionTexto = "Gen 2 Johto";
    }
    
    cleanedDescription = cleanedDescription
        .replace(" (Gen 1 Kanto)", "")
        .replace(" (Gen 2 Johto)", "")
        .replace("Gen 1", "")
        .replace("Gen 2", "");

    description = cleanedDescription.trim() || 'Descripción no disponible.'; 

    const genderRatioHtml = (genderMale === '—' && genderFemale === '—') 
        ? '<div class="detail-stat"><span>Sin Género</span></div>'
        : `
        <div class="detail-stat">
            <label>GÉNERO ♂</label>
            <span style="color: blue;">${genderMale}</span>
        </div>
        <div class="detail-stat">
            <label>GÉNERO ♀</label>
            <span style="color: red;">${genderFemale}</span>
        </div>
        `;
        
    const generationHtml = `
        <div class="detail-stat">
            <label>GENERACIÓN</label>
            <span>${generacionTexto}</span>
        </div>
    `;

    const evolutionSection = createEvolutionSection(pokemon);
    
    const displayId = pokemon.id > KANTO_MAX_ID ? '???' : pokemon.number;

    const typeBadges = generateTypeTags(pokemon.tipos, true); 

    const stats = pokemon.stats;
    let natureLabel = '';

    if (stats) {
        const modHp = stats.hp; 
        const modAtk = getModifiedStat(stats.atk, 'atk', nature);
        const modDef = getModifiedStat(stats.def, 'def', nature);
        const modSAtk = getModifiedStat(stats.satk, 'satk', nature);
        const modSDef = getModifiedStat(stats.sdef, 'sdef', nature);
        const modSpd = getModifiedStat(stats.spd, 'spd', nature);

        if (nature && nature.increase && nature.decrease) {
            const increasedStatName = STAT_KEYS[nature.increase];
            const decreasedStatName = STAT_KEYS[nature.decrease];
            
            natureLabel = `
                <span class="nature-mod-label nature-increase" style="color: green; font-size: 0.8em; margin-left: 10px;">⬆️ ${increasedStatName}</span>
                <span class="nature-mod-label nature-decrease" style="color: red; font-size: 0.8em;">⬇️ ${decreasedStatName}</span>
            `;
        }
        
        const statsHtml = `
            <div class="info-group">
                <h3>Estadísticas Base (Total: ${pokemon.stats.total})</h3>
                <p style="text-align: center; margin-top: -10px;">
                    <label style="font-weight: bold;">Naturaleza:</label> <span>${Object.keys(POKEMON_NATURES).find(key => POKEMON_NATURES[key] === nature) || 'Neutral'}</span>
                    ${natureLabel}
                </p>
                <div class="stats-table">
                    <div class="stat-row"><span>PS</span><span>${modHp} ${statBar(modHp)}</span></div>
                    <div class="stat-row"><span>Ataque</span><span>${modAtk} ${statBar(modAtk)}</span></div>
                    <div class="stat-row"><span>Defensa</span><span>${modDef} ${statBar(modDef)}</span></div>
                    <div class="stat-row"><span>Atq. Esp.</span><span>${modSAtk} ${statBar(modSAtk)}</span></div>
                    <div class="stat-row"><span>Def. Esp.</span><span>${modSDef} ${statBar(modSDef)}</span></div>
                    <div class="stat-row"><span>Velocidad</span><span>${modSpd} ${statBar(modSpd)}</span></div>
                </div>
            </div>
        `;

        return `
            <div class="detail-card" data-id="${pokemon.id}">
                <div class="detail-header-grid">
                    <div class="detail-image-area">
                        <img src="${pokemon.image}" alt="${pokemon.name}" onerror="this.src='placeholder.png'">
                    </div>
                    
                    <div class="detail-data-area">
                        <div class="detail-name-id">
                            <span>•${displayId}</span> ${pokemon.name}
                            
                            <button class="pokedex-button play-cry-button" data-id="${pokemon.id}" title="Reproducir Grito">
                                🔊
                            </button>
                        </div>
                        
                        <p>${pokemon.categoria}</p>

                        <div class="detail-type-area">
                            ${typeBadges}
                        </div>

                        <div class="detail-stats-area">
                            <div class="detail-stat">
                                <label>ALTURA</label>
                                <span>${pokemon.altura}</span>
                            </div>
                            <div class="detail-stat">
                                <label>PESO</label>
                                <span>${pokemon.peso}</span>
                            </div>
                        </div>
                    </div>
                </div>
                
                <div class="detail-description">
                    ${description}
                </div>

                <div class="detail-stats-area detail-info-grid">
                    <div class="detail-stat">
                        <label>HABILIDAD</label>
                        <span>${pokemon.habilidad}</span>
                    </div>
                    <div class="detail-stat">
                        <label>HAB. OCULTA</label>
                        <span>${hiddenAbility}</span>
                    </div>
                    <div class="detail-stat">
                        <label>GRUPO HUEVO</label>
                        <span>${eggGroups}</span>
                    </div>
                    ${genderRatioHtml}
                    ${generationHtml} </div>
                
                ${statsHtml}
                
                <div class="info-group">
                    <h3>Afinidades de Tipo</h3>
                    <div class="relation-container">
                        <div class="relation-list">
                            <h4>Debilidades (Daño x2)</h4>
                            <div>${relationBadges(pokemon.debilidade || [])}</div>
                        </div>
                        <div class="relation-list">
                            <h4>Fortalezas (Daño x0.5)</h4>
                            <div>${relationBadges(pokemon.fortalezas || [])}</div>
                        </div>
                    </div>
                </div>

                <div class="info-group">
                    <h3>Ubicación en Kanto
                    <ul>
                        ${(pokemon.ubicacion || []).map(loc => `<li>${loc}</li>`).join('')}
                    </ul>
                </div>

                ${evolutionSection}
            </div>
        `;
    }

    return `
        <div class="detail-card" data-id="${pokemon.id}">
            <div class="detail-header-grid">
                <div class="detail-image-area">
                    <img src="${pokemon.image}" alt="${pokemon.name}" onerror="this.src='placeholder.png'">
                </div>
                
                <div class="detail-data-area">
                    <div class="detail-name-id">
                        <span>•${displayId}</span> ${pokemon.name}
                        
                        <button class="pokedex-button play-cry-button" data-id="${pokemon.id}" title="Reproducir Grito">
                            🔊
                        </button>
                    </div>
                    
                    <p>${pokemon.categoria}</p>

                    <div class="detail-type-area">
                        ${typeBadges}
                    </div>

                    <div class="detail-stats-area">
                        <div class="detail-stat">
                            <label>ALTURA</label>
                            <span>${pokemon.altura}</span>
                        </div>
                        <div class="detail-stat">
                            <label>PESO</label>
                            <span>${pokemon.peso}</span>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="detail-description">
                ${description}
            </div>

            <div class="detail-stats-area detail-info-grid">
                <div class="detail-stat">
                    <label>HABILIDAD</label>
                    <span>${pokemon.habilidad}</span>
                </div>
                <div class="detail-stat">
                    <label>HAB. OCULTA</label>
                    <span>${hiddenAbility}</span>
                </div>
                <div class="detail-stat">
                    <label>GRUPO HUEVO</label>
                    <span>${eggGroups}</span>
                </div>
                ${genderRatioHtml}
                ${generationHtml} </div>
            
            <p>No hay datos de estadísticas disponibles.</p> 
            
            <div class="info-group">
                <h3>Afinidades de Tipo</h3>
                <div class="relation-container">
                    <div class="relation-list">
                        <h4>Debilidades (Daño x2)</h4>
                        <div>${relationBadges(pokemon.debilidade || [])}</div>
                    </div>
                    <div class="relation-list">
                        <h4>Fortalezas (Daño x0.5)</h4>
                        <div>${relationBadges(pokemon.fortalezas || [])}</div>
                    </div>
                </div>
            </div>

            <div class="info-group">
                <h3>Ubicación en Kanto
                <ul>
                    ${(pokemon.ubicacion || []).map(loc => `<li>${loc}</li>`).join('')}
                </ul>
            </div>

            ${evolutionSection}
        </div>
    `;
}

function filterPokemon() { 
    const allPokemon = getAllPokemonData(); 

    if (allPokemon.length === 0) {
        console.error("Error: Los datos de Pokémon no están definidos.");
        return [];
    }
    
    const nameFilter = document.getElementById('nameFilter')?.value.toLowerCase() || ''; 
    const pokedexFilter = document.getElementById('pokedexFilter')?.value || '';
    const typeFilter = document.getElementById('typeFilter')?.value || '';

    if (pokedexFilter === '0' || pokedexFilter === '-0') {
        return [{ id: 0, name: 'Huevo Pokémon', number: '000', image: 'img/000.gif', tipos: ['Desconocido'], isEgg: true }];
    }
    
    const effectivePokedexFilter = parseInt(pokedexFilter) < 1 ? '' : pokedexFilter;

    return allPokemon.filter(pokemon => { 
        if (pokemon.id > KANTO_MAX_ID) {
             return false;
        }

        const matchesName = nameFilter === '' || pokemon.name.toLowerCase().includes(nameFilter);
        const matchesPokedex = effectivePokedexFilter === '' || pokemon.number.includes(effectivePokedexFilter);
        const matchesType = typeFilter === '' || pokemon.tipos.includes(typeFilter);
        
        return matchesName && matchesPokedex && matchesType;
    });
}

function updatePokemonList() { 
    const filteredPokemon = filterPokemon();
    const pokemonList = document.getElementById('pokemonList');
    
    if (pokemonList) {
        pokemonList.innerHTML = filteredPokemon.map(p => p.isEgg ? createEggCard(p) : createPokemonCard(p)).join('');
    } else {
        console.warn("Contenedor 'pokemonList' no encontrado.");
    }
    
    document.querySelectorAll('.pokedex-selection h2').forEach(h2 => {
        h2.textContent = `Pokémon Seleccionados (${selectedPokemon.length}/${maxSelections})`;
    });

    const selectedList = document.getElementById('selectedPokemonList');
    if (selectedList) {
        const allPokemon = getAllPokemonData(); 

        selectedList.innerHTML = selectedPokemon
            .map(id => {
                const pokemon = allPokemon.find(p => p.id === id);
                return pokemon ? createPokemonCard(pokemon) : '';
            })
            .join('');
    } else {
        console.warn("Contenedor 'selectedPokemonList' no encontrado.");
    }
}

function showPokemonDetail(pokemonId) { 
    const detailContainer = document.getElementById(POKEDEX_DETAIL_CONTAINER_ID);
    const listSection = document.getElementById('pokemonList');
    const filterSection = document.querySelector('.pokedex-filters');
    
    if (!detailContainer || !listSection || !filterSection) return;

    const allPokemon = getAllPokemonData();
    const pokemon = allPokemon?.find(p => p.id === pokemonId);

    if (pokemon) {
        listSection.style.display = 'none'; 
        filterSection.style.display = 'none';
        detailContainer.innerHTML = `
            <button id="backButton" class="pokedex-button back-to-grid-button">
                <span class="arrow">◄</span> Volver a la Lista
            </button>
            <div id="detailContentContainer">
                ${createDetailCard(pokemon)}
            </div>
            <div id="evolutionOnlyContainer"></div> 
        `;
        document.getElementById('backButton').addEventListener('click', goBackToGrid);

        detailContainer.style.display = 'block';
        const backButton = document.getElementById('backButton');
        if (backButton) {
            backButton.addEventListener('click', goBackToGrid);
        }

        const detailImageArea = detailContainer.querySelector('.detail-image-area');
        if (detailImageArea) {
             detailImageArea.className = `detail-image-area pkm-id-${String(pokemon.number).padStart(3, '0')}`;
        }

        window.scrollTo({ top: 0, behavior: 'smooth' });
        
    } else {

        detailContainer.style.display = 'none';
        detailContainer.innerHTML = '';
        listSection.style.display = 'grid';
        filterSection.style.display = 'flex';
    }
}

function goBackToGrid() {
    const detailSection = document.getElementById('pokemonDetail');
    const listSection = document.getElementById('pokemonList');
    const filterSection = document.querySelector('.pokedex-filters');
    
    if (detailSection) detailSection.style.display = 'none';
    if (listSection) listSection.style.display = 'grid';
    if (filterSection) filterSection.style.display = 'flex';
    
    updatePokemonList(); 
    
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function initializeFilterListeners() {
    const nameInput = document.getElementById('nameFilter');
    if (nameInput) {
        nameInput.addEventListener('input', function() {

            this.value = this.value.replace(/[^a-zA-Z\s]/g, ''); 
            updatePokemonList();
        });
    }
    
    const pokedexInput = document.getElementById('pokedexFilter');
    if (pokedexInput) {
        pokedexInput.addEventListener('input', function() {
            if (parseInt(this.value) < 0) {
                this.value = 0;
            }
            updatePokemonList();
        });

        pokedexInput.addEventListener('keydown', function(event) {
            if (event.key === '-' || event.key === 'e' || event.key === '+') {
                event.preventDefault();
            }
        });
    }

    document.getElementById('typeFilter')?.addEventListener('change', updatePokemonList);
}

function initializeListListeners() {
    const pokemonList = document.getElementById('pokemonList');
    const selectedPokemonList = document.getElementById('selectedPokemonList');
    const detailContainer = document.getElementById(POKEDEX_DETAIL_CONTAINER_ID);

    if (pokemonList) {
        pokemonList.addEventListener('click', handlePokemonListClick);
    }
    
    if (selectedPokemonList) {
        selectedPokemonList.addEventListener('click', handlePokemonListClick);
    }

    if (detailContainer) {
        detailContainer.addEventListener('click', handleDetailClick);
    }
}

function handlePokemonListClick(e) {
    const target = e.target;
    const pokemonCard = target.closest('.pokemon-card');

    if (!pokemonCard) return; 

    const pokemonId = parseInt(pokemonCard.dataset.id);

    if (pokemonId === 0) return;

    if (target.classList.contains('select-button')) {
        const isSelected = selectedPokemon.includes(pokemonId);

        if (isSelected) {
            selectedPokemon = selectedPokemon.filter(id => id !== pokemonId);
            const currentDetailCard = document.getElementById(POKEDEX_DETAIL_CONTAINER_ID)?.querySelector('.detail-card');
            const currentDetailId = currentDetailCard ? parseInt(currentDetailCard.dataset.id) : null;
            if (currentDetailId === pokemonId) {
                showPokemonDetail(null); 
            }
        } else if (selectedPokemon.length < maxSelections) {
            selectedPokemon.push(pokemonId);
            showPokemonDetail(pokemonId); 
        }
        updatePokemonList(); 
    } else {
        showPokemonDetail(pokemonId);
    }
}

function handleDetailClick(e) {
    const target = e.target;
    
    if (target.closest('.play-cry-button')) {
        const button = target.closest('.play-cry-button');
        const pokemonId = parseInt(button.dataset.id);

        const allPokemon = getAllPokemonData();
        const pokemon = allPokemon.find(p => p.id === pokemonId); 

        if (pokemon) {
            playSound(pokemon);
        }
        return; 
    }
    
    const evolutionForm = target.closest('.evolution-form');
    if (evolutionForm) {
        const newPokemonId = parseInt(evolutionForm.dataset.id);
        showPokemonDetail(newPokemonId);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (typeof pokemonData === 'undefined') { 
        console.error("Error: 'pokemonData' no está definida. Asegúrate de cargar tus datos de Pokémon.");
        const list = document.getElementById('pokemonList');
        if (list) list.innerHTML = '<p style="text-align: center;">Error: Datos de Pokémon no cargados.</p>';
        return;
    }

    calculateTotalStats(pokemonData);
    
    if (typeof pokemonData_expansion !== 'undefined') {
        calculateTotalStats(pokemonData_expansion);
    }
    
    actualizarDescripcionesPorRegion(pokemonData); 
    
    initializeFilterListeners();
    initializeListListeners();
    updatePokemonList();
    showPokemonDetail(null); 
});

const pokebolasContainer = document.getElementById('pokebolas-decoracion-container');
let lastScrollTop = 0;
let totalRotation = 0;
const rotationFactor = 0.2; 

const pokebolaPositions = [
    { id: 'p1', top: '5vh', left: '-2vw', size: '8vw' }, 
    { id: 'p2', top: '75vh', left: '-4vw', size: '10vw' }, 
    
    { id: 'p3', top: '35vh', right: '-3vw', size: '9vw' }, 
    { id: 'p4', top: '90vh', right: '-5vw', size: '11vw' } 
];

function setupPokebolas() {
    pokebolaPositions.forEach(pos => {
        const pokebola = document.createElement('div');
        pokebola.id = pos.id;
        pokebola.className = 'pokebola-decoration';
        
        if (pos.top) pokebola.style.top = pos.top;
        if (pos.bottom) pokebola.style.bottom = pos.bottom;
        if (pos.left) pokebola.style.left = pos.left;
        if (pos.right) pokebola.style.right = pos.right;
        
        pokebolasContainer.appendChild(pokebola);
    });
}

setupPokebolas();


window.addEventListener('scroll', () => {
    const currentScrollTop = window.scrollY || document.documentElement.scrollTop;
    
    const scrollDistance = Math.abs(currentScrollTop - lastScrollTop);
    
    if (scrollDistance > 0) {
        
        const isScrollingDown = currentScrollTop > lastScrollTop;
        
        const rotationAmount = scrollDistance * rotationFactor;

        if (isScrollingDown) {
            totalRotation += rotationAmount;
        } else {
            totalRotation -= rotationAmount;
        }
        
        const transformValue = `rotate(${totalRotation}deg)`;

        document.querySelectorAll('.pokebola-decoration').forEach(pokebola => {
            pokebola.style.transform = transformValue;
        });
    }

    lastScrollTop = currentScrollTop <= 0 ? 0 : currentScrollTop;
});
