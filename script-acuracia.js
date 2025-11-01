function parseJFlapXML(xmlString) {
  const typeMatch = /<type>([^<]+)<\/type>/.exec(xmlString);
  let type = typeMatch ? typeMatch[1] : null;
  if(type === 'turingbb') {
    type = 'turing';
  }

  const states = new Map();
  let initialState = null;
  const finalStates = new Set();

  const stateRegex = /<(state|block)\s+id="([^"]+)"[^>]*name="([^"]*)"[^>]*>([\s\S]*?)<\/(state|block)>/g;
  let match;

  while ((match = stateRegex.exec(xmlString)) !== null) {
    match.splice(1,1);
    const stateId = match[1];
    const stateName = match[2];
    const stateContent = match[3];

    const isInitial = stateContent.includes('<initial');
    const isFinal = stateContent.includes('<final');

    states.set(stateId, {
      name: stateName,
      isInitial: isInitial,
      isFinal: isFinal
    });

    if (isInitial) {
      initialState = stateId;
    }

    if (isFinal) {
      finalStates.add(stateId);
    }
  }

  const transitions = new Set();
  const transitionRegex = /<transition>([\s\S]*?)<\/transition>/g;

  while ((match = transitionRegex.exec(xmlString)) !== null) {
    const transContent = match[1];

    const fromMatch = /<from>([^<]+)<\/from>/.exec(transContent);
    const toMatch = /<to>([^<]+)<\/to>/.exec(transContent);

    if (fromMatch && toMatch) {
      const fromState = fromMatch[1];
      const toState = toMatch[1];

      let transitionKey = '';

      if (type === 'fa') {
        const readMatch = /<read>([^<]*)<\/read>/.exec(transContent);
        const read = readMatch ? readMatch[1] : '';
        transitionKey = `${fromState},${read},${toState}`;
      } else if (type === 'pda') {
        const readMatch = /<read>([^<]*)<\/read>/.exec(transContent);
        const popMatch = /<pop>([^<]*)<\/pop>/.exec(transContent);
        const pushMatch = /<push>([^<]*)<\/push>/.exec(transContent);

        const read = readMatch ? readMatch[1] : '';
        const pop = popMatch ? popMatch[1] : '';
        const push = pushMatch ? pushMatch[1] : '';

        transitionKey = `${fromState},${read},${pop},${push},${toState}`;
      } else if (type === 'turing') {
        const readMatch = /<read>([^<]*)<\/read>/.exec(transContent);
        const writeMatch = /<write>([^<]*)<\/write>/.exec(transContent);
        const moveMatch = /<move>([^<]*)<\/move>/.exec(transContent);

        const read = readMatch ? readMatch[1] : '';
        const write = writeMatch ? writeMatch[1] : '';
        const move = moveMatch ? moveMatch[1] : '';

        transitionKey = `${fromState},${read},${write},${move},${toState}`;
      }

      if (transitionKey) {
        transitions.add(transitionKey);
      }
    }
  }

  return {
    type: type,
    states: states,
    initialState: initialState,
    finalStates: finalStates,
    transitions: transitions,
    numStates: states.size
  };
}

function compareTransitions(trans1, trans2) {
  const set1 = new Set(trans1);
  const set2 = new Set(trans2);

  const matching = new Set([...set1].filter(x => set2.has(x)));
  const total = new Set([...set1, ...set2]);

  if (total.size === 0) {
    return 100.0;
  }

  return (matching.size / total.size) * 100;
}

function compareStates(states1, states2) {
  const names1 = new Set([...states1.values()].map(s => s.name));
  const names2 = new Set([...states2.values()].map(s => s.name));

  const matching = new Set([...names1].filter(x => names2.has(x)));
  const total = new Set([...names1, ...names2]);

  if (total.size === 0) {
    return 100.0;
  }

  return (matching.size / total.size) * 100;
}

function compareFinalStates(states1, finalSet1, states2, finalSet2) {
  const finalNames1 = new Set([...finalSet1].map(id => states1.get(id)?.name).filter(n => n));
  const finalNames2 = new Set([...finalSet2].map(id => states2.get(id)?.name).filter(n => n));

  const matching = new Set([...finalNames1].filter(x => finalNames2.has(x)));
  const total = new Set([...finalNames1, ...finalNames2]);

  if (total.size === 0) {
    return 100.0;
  }

  return (matching.size / total.size) * 100;
}

function compareInitialStates(states1, initial1, states2, initial2) {
  if (!initial1 && !initial2) {
    return 100.0;
  }

  if (!initial1 || !initial2) {
    return 0.0;
  }

  const name1 = states1.get(initial1)?.name;
  const name2 = states2.get(initial2)?.name;

  return name1 === name2 ? 100.0 : 0.0;
}

function calculateSimilarity(afd1, afd2) {
  const scores = {};
  
  const typeCorrect = afd1.type === afd2.type ? 100 : 0;
  scores.tipoAutomato = typeCorrect;
  
  const maxStates = Math.max(afd1.numStates, afd2.numStates);
  const minStates = Math.min(afd1.numStates, afd2.numStates);
  const statesSimilarity = maxStates > 0 ? (minStates / maxStates) * 100 : 100;
  scores.quantidadeEstados = statesSimilarity;
  
  const statesNameSimilarity = compareStates(afd1.states, afd2.states);
  scores.nomesEstados = statesNameSimilarity;
  
  const initialSimilarity = compareInitialStates(afd1.states, afd1.initialState, afd2.states, afd2.initialState);
  scores.estadoInicial = initialSimilarity;
  
  const maxFinal = Math.max(afd1.finalStates.size, afd2.finalStates.size);
  const minFinal = Math.min(afd1.finalStates.size, afd2.finalStates.size);
  const finalCountSimilarity = maxFinal > 0 ? (minFinal / maxFinal) * 100 : 100;
  scores.quantidadeEstadosFinais = finalCountSimilarity;
  
  const finalSimilarity = compareFinalStates(afd1.states, afd1.finalStates, afd2.states, afd2.finalStates);
  scores.estadosFinais = finalSimilarity;
  
  const transSimilarity = compareTransitions(afd1.transitions, afd2.transitions);
  scores.transicoes = transSimilarity;
  
  const maxTrans = Math.max(afd1.transitions.size, afd2.transitions.size);
  const minTrans = Math.min(afd1.transitions.size, afd2.transitions.size);
  const transCountSimilarity = maxTrans > 0 ? (minTrans / maxTrans) * 100 : 100;
  scores.numeroTransicoes = transCountSimilarity;
  
  const finalScore =
    scores.tipoAutomato * 0.10 +
    scores.quantidadeEstados * 0.05 +
    scores.nomesEstados * 0.05 +
    scores.estadoInicial * 0.10 +
    scores.quantidadeEstadosFinais * 0.10 +
    scores.estadosFinais * 0.10 +
    scores.transicoes * 0.40 +
    scores.numeroTransicoes * 0.10;
  
  scores.estados = scores.quantidadeEstados;

  return { finalScore, scores };
}

function compareAFDs(xmlString1, xmlString2) {
  const afd1 = parseJFlapXML(xmlString1);
  const afd2 = parseJFlapXML(xmlString2);

  const { finalScore, scores } = calculateSimilarity(afd1, afd2);

  return {
    similarity: finalScore,
    details: scores,
    afd1Info: {
      tipo: afd1.type,
      estados: afd1.numStates,
      estadosFinais: afd1.finalStates.size,
      transicoes: afd1.transitions.size
    },
    afd2Info: {
      tipo: afd2.type,
      estados: afd2.numStates,
      estadosFinais: afd2.finalStates.size,
      transicoes: afd2.transitions.size
    }
  };
}

function formatComparisonResult(result) {
  let output = 'Comparando autômatos...\n';
  output += '-'.repeat(60) + '\n\n';

  output += 'Autômato 1 (Gabarito):\n';
  output += `  - Tipo: ${result.afd1Info.tipo}\n`;
  output += `  - Estados: ${result.afd1Info.estados}\n`;
  output += `  - Estados finais: ${result.afd1Info.estadosFinais}\n`;
  output += `  - Transições: ${result.afd1Info.transicoes}\n\n`;

  output += 'Autômato 2 (Gerado):\n';
  output += `  - Tipo: ${result.afd2Info.tipo}\n`;
  output += `  - Estados: ${result.afd2Info.estados}\n`;
  output += `  - Estados finais: ${result.afd2Info.estadosFinais}\n`;
  output += `  - Transições: ${result.afd2Info.transicoes}\n\n`;

  output += '='.repeat(60) + '\n';
  output += 'RESULTADO DA COMPARAÇÃO:\n';
  output += '='.repeat(60) + '\n\n';
  output += 'Detalhamento:\n';
  output += `  - Tipo de autômato: ${result.details.tipoAutomato.toFixed(2)}%\n`;
  output += `  - Quantidade de estados: ${result.details.quantidadeEstados.toFixed(2)}%\n`;
  output += `  - Nomes dos estados: ${result.details.nomesEstados.toFixed(2)}%\n`;
  output += `  - Estado inicial: ${result.details.estadoInicial.toFixed(2)}%\n`;
  output += `  - Quantidade de estados finais: ${result.details.quantidadeEstadosFinais.toFixed(2)}%\n`;
  output += `  - Estados finais corretos: ${result.details.estadosFinais.toFixed(2)}%\n`;
  output += `  - Transições corretas: ${result.details.transicoes.toFixed(2)}%\n`;
  output += `  - Quantidade de transições: ${result.details.numeroTransicoes.toFixed(2)}%\n\n`;
  output += '='.repeat(60) + '\n';
  output += `SIMILARIDADE TOTAL: ${result.similarity.toFixed(2)}%\n`;
  output += '='.repeat(60);

  return output;
}

const xmlReferencia = $input.first().json.data;
const xmlGerado = $input.first().json.content.parts[0].text;
const resultado = compareAFDs(xmlReferencia, xmlGerado);

return {
  "lfa_name": $('Split Out').first().json.name,
  "enviar": $input.first().json.data,
  "retorno": $input.first().json.content.parts[0].text,
  "detailResult": formatComparisonResult(resultado),
  'result': resultado.similarity,
  'key_generate': 'GEMINI_2.5_PRO'
};

