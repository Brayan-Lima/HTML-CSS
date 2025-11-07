
  const interpreterState = {
  variables: {},
  lines: [],
  labels: {},
  i: 0,
  waitingForInput: false,
  currentInputVar: null,
  running: false,
  loopStack: [], // Inicializa a pilha para controle de loops
  connectedFunctions: {}, // Funções JS conectadas
  f: {}
};

  // Suporte ao comando `f.extern`
  interpreterState.f = {
    extern: (logicalName, connectedName) => {
      const func = interpreterState.connectedFunctions[connectedName];
      if (!func) throw new Error(`Função "${connectedName}" não conectada com #connect.`);
      return new Proxy({}, {
        get(_, prop) {
          return (...args) => {
            const result = func(...args);
            interpreterState.variables[prop] = result;
          };
        }
      });
    }
  };


  function writeToConsole(msg) {
    const consoleDiv = document.getElementById("iconsole");
    consoleDiv.innerHTML += msg + "<br>";
    consoleDiv.scrollTop = consoleDiv.scrollHeight;
  }

  function evaluateExpression(expr) {
    expr = expr.replace(/(\w+)\(#(\d+)\)/g, '$1[$2]');
    // Substitui "infinity" por "Infinity"
    expr = expr.replace(/\binfinity\b/gi, "Infinity");
    expr = expr.replace(/\bpi\b/gi, "Pi");
    return Function('variables', `with(variables) { return ${expr}; }`)(interpreterState.variables);
  }

  function interpret(code) {
  interpreterState.variables = {};
  interpreterState.lines = code.split("\n").map(l => l.trim()).filter(l => l);
  interpreterState.labels = {};
  interpreterState.i = 0;
  interpreterState.running = true;
  interpreterState.waitingForInput = false;
  interpreterState.currentInputVar = null;
  interpreterState.connectedFunctions = {}; // Reset ao iniciar


  // Primeiro, registre todos os rótulos
  for (let index = 0; index < interpreterState.lines.length; index++) {
    const line = interpreterState.lines[index];
    if (line.startsWith("$ ")) {
      const labelMatch = line.match(/^\$ (\w+);$/);
      if (labelMatch) {
        const labelName = labelMatch[1];
        interpreterState.labels[labelName] = index;
      } else {
        writeToConsole(`Erro: Formato inválido de rótulo na linha ${index + 1}.`);
        interpreterState.running = false;
        return;
      }
    } else if (line.startsWith("#connect ")) {
      const match = line.match(/#connect\s+"(.+?)";/);
      if (match) {
        const funcName = match[1];
        if (typeof window[funcName] === "function") {
          interpreterState.connectedFunctions[funcName] = window[funcName];
        } else {
          throw new Error(`Função "${funcName}" não encontrada no escopo global.`);
        }
      } else {
        throw new Error("Sintaxe inválida para #connect.");
      }
    }
  }

  processLines();
}

  async function processLines() {
  let lines = interpreterState.lines;
  let i = interpreterState.i;

  while (interpreterState.running && i < lines.length) {
    let line = lines[i];

    try {
      if (line.startsWith("var ") || line.startsWith("String ")) {
          let [_, name, value] = line.match(/(\w+)\s*=\s*(.+);/);
          // Verifique se a definição é um array
          if (value.startsWith("{") && value.endsWith("}")) {
              // Remove as chaves e separa os elementos por vírgula
              value = value.slice(1, -1).split(",").map(item => item.trim());
              interpreterState.variables[name] = value.map(v => isNaN(v) ? v : Number(v)); // Armazena como array
          } else {
              // Se não for um array, trata como uma variável normal
              interpreterState.variables[name] = isNaN(value) ? value.replace(/"/g, '') : Number(value);
          }
      }
      else if (line.startsWith("#connect ")) {
        const match = line.match(/#connect\s+"(.+?)";/);
        if (match) {
          const funcName = match[1];
          if (typeof window[funcName] === "function") {
            interpreterState.connectedFunctions[funcName] = window[funcName];
            writeToConsole(`Função conectada: "${funcName}"`);
          } else {
            throw new Error(`Função "${funcName}" não encontrada no escopo global.`);
          }
        } else {
          throw new Error("Sintaxe inválida para #connect.");
        }
      }
      else if (line.trim().startsWith("f.extern(")) {
  const match = line.match(/f\.extern\(\s*"([^"]+)"\s*,\s*"([^"]+)"\s*\)\s*\[\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*\]\s*;/);
  if (match) {
    const logicalName = match[1];
    const connectedName = match[2];
    const varName = match[3];

    const resultSetter = interpreterState.f.extern(logicalName, connectedName);
    resultSetter[varName](); // Chama a função conectada e define o valor na variável
    return;
  } else {
    throw new Error("Sintaxe inválida em f.extern.");
  }
}

      else if (line.startsWith("set[")) {
        // Captura a expressão para definir o valor de um array ou variável
        let match = line.match(/set\[(\w+)\]\(#(\d+)\s*,\s*(.+)\);/);
        if (match) {
          let varName = match[1];
          let index = parseInt(match[2], 10);
          let value = evaluateExpression(match[3]);

          if (Array.isArray(interpreterState.variables[varName])) {
            interpreterState.variables[varName][index] = value;
          } else {
            interpreterState.variables[varName] = value;
          }
        } else {
          throw new Error("Invalid syntax for 'set[varName](#index, value);'");
        }
      }
      else if (line.startsWith("get[")) {
        // Captura a expressão para obter o valor de um array ou variável
        let match = line.match(/get\[(\w+)\]\(#(\d+)\)\[(\w+)\];/);
        if (match) {
          let varName = match[1];
          let index = parseInt(match[2], 10);
          let outputVar = match[3];

          if (Array.isArray(interpreterState.variables[varName])) {
            interpreterState.variables[outputVar] = interpreterState.variables[varName][index];
          } else {
            interpreterState.variables[outputVar] = interpreterState.variables[varName];
          }
        } else {
          throw new Error("Invalid syntax for 'get[varName](#index)[outputVar];'");
        }
      }
      else if (line.startsWith("assert(")) {
        let [_, rejectedVal, varExpr] = line.match(/assert\((.+)\)\[(.+)\];/);
        let value = evaluateExpression(varExpr);
        if (value == evaluateExpression(rejectedVal)) {
          throw new Error("Assert fail in value: (" + value + ")");
        }
      }
      else if (line.startsWith("output(")) {
        let outputValue = line.match(/output\((.+)\);/)[1];
        writeToConsole(">> " + evaluateExpression(outputValue));
      }
      else if (line.startsWith("input[")) {
        let inputVar = line.match(/input\[(.+)\];/)[1];
        interpreterState.waitingForInput = true;
        interpreterState.currentInputVar = inputVar;
        interpreterState.i = i + 1;
      }
      else if (line.startsWith("waitForInput[")) {
        let inputVar = line.match(/input\[(.+)\];/)[1];
        interpreterState.waitingForInput = true;
        interpreterState.currentInputVar = inputVar;
        interpreterState.i = i + 1;
      }
      else if (line.trim().startsWith("if(")) {
        let condition = line.match(/if \((.+)\):/)[1];
        if (!evaluateExpression(condition)) {
         
          while (!lines[i].startsWith("endIf;")) i++;
        } else {
          while (!lines[i].startsWith("else:")) i++;
          if (line.startsWith("else:")) {
            while (!lines[i].startsWith("endIf;")) i++;
          }
        }
      } 
      else if (line.startsWith("try:")) {
        try {
          processLines(tryBlock);
        } catch (e) {
          // Busca por um bloco "catch (Exception e):"
          const catchIndex = tryBlock.findIndex(l => l.startsWith("catch (Exception "));
          if (catchIndex !== -1) {
            const catchBlock = tryBlock.slice(catchIndex + 1);
            interpreterState.variables["e"] = { message: e.message };
            processLines(catchBlock);
          } else {
            throw e;
          }
        }
        i += tryBlock.length + 1; // pula bloco inteiro
      }       
      else if (line.startsWith("replace(")) {
        let match = line.match(/replace\((.+)\)\[(.+)\];/);
        if (match) {
          let [, replaceNum, varName] = match;
          // Verifica se a variável existe no estado do interpretador
          if (interpreterState.variables.hasOwnProperty(varName)) {
            interpreterState.variables[varName].replace(/varName/gi, replaceNum);
          } else {
            throw new Error(`Variable '${varName}' not found.`);
          } 
        } else {
          throw new Error("Invalid syntax for 'replace(num2)[varName];'");
        }
      }
      else if (line.startsWith("getRandom(")) {
        let match = line.match(/getRandom\((\d+),\s*(\d+)\)\[(\w+)\];/);
        if (match) {
          let [, min, max, varName] = match;
          min = parseInt(min, 10);
          max = parseInt(max, 10);
          interpreterState.variables[varName] = Math.floor(Math.random() * (max - min + 1)) + min;
        } else {
          throw new Error("Invalid syntax for 'getRandom(min, max)[varName];'");
        }
      }     
      else if (line.startsWith("addOscilation.wave[")) {
        let match = line.match(/addOscilation.wave\((\d+),\s*(\d+),\s*(\d+)\)\[(.+)\];/);
        if (match) {
          let [, min, max, time, varName] = match;
          min = parseInt(min, 10);
          max = parseInt(max, 10);
          // Verifica se a variável existe no estado do interpretador
          if (interpreterState.variables.hasOwnProperty(varName)) {
            // Gera um número aleatório dentro do intervalo [min, max]
            let wave = (Math.floor(Math.random() * (max - min + 1)) + min);
            let waveLength;
            if (waveLength > max) {
              interpreterState.variables[varName] -= noise;
              waveLength -= noise;
            } else if (waveLength < min) {
              interpreterState.variables[varName] += noise;
              waveLength += noise;
            }
          } else {
            throw new Error(`Variable '${varName}' not found.`);
          } 
        } else {
          throw new Error("Invalid syntax for 'addNoise(min, max)[varName];'");
        }
      }
      else if (line.startsWith("addOscilation.squareWave[")) {
        let match = line.match(/addOscilation.squareWave\((\d+),\s*(\d+),\s*(\d+)\)\[(.+)\];/);
        if (match) {
          let [, min, max, time, varName] = match;
          min = parseInt(min, 10);
          max = parseInt(max, 10);
          // Verifica se a variável existe no estado do interpretador
          if (interpreterState.variables.hasOwnProperty(varName)) {
            // Gera um número aleatório dentro do intervalo [min, max]
            let wave = (Math.floor(Math.random() * (max - min + 1)) + min);
            let waveLength;
            if (waveLength > max) {
              interpreterState.variables[varName] -= noise;
              waveLength -= noise;
            } else if (waveLength < min) {
              interpreterState.variables[varName] += noise;
              waveLength += noise;
            }
          } else {
            throw new Error(`Variable '${varName}' not found.`);
          } 
        } else {
          throw new Error("Invalid syntax for 'addNoise(min, max)[varName];'");
        }
      }
      else if (line.startsWith("addOscilation.tringleWave[")) {
        let match = line.match(/addOscilation.tringleWave\((\d+),\s*(\d+),\s*(\d+)\)\[(.+)\];/);
        if (match) {
          let [, min, max, time, varName] = match;
          min = parseInt(min, 10);
          max = parseInt(max, 10);
          // Verifica se a variável existe no estado do interpretador
          if (interpreterState.variables.hasOwnProperty(varName)) {
            // Gera um número aleatório dentro do intervalo [min, max]
            let wave = (Math.floor(Math.random() * (max - min + 1)) + min);
            let waveLength;
            if (waveLength > max) {
              interpreterState.variables[varName] -= noise;
              waveLength -= noise;
            } else if (waveLength < min) {
              interpreterState.variables[varName] += noise;
              waveLength += noise;
            }
          } else {
            throw new Error(`Variable '${varName}' not found.`);
          } 
        } else {
          throw new Error("Invalid syntax for 'addNoise(min, max)[varName];'");
        }
      }
      else if (line.startsWith("addNoise(")) {
        let match = line.match(/addNoise\((\d+),\s*(\d+)\)\[(\w+)\];/);
        if (match) {
          let [, min, max, varName] = match;
          min = parseInt(min, 10);
          max = parseInt(max, 10);
        
          // Verifica se a variável existe no estado do interpretador
          if (interpreterState.variables.hasOwnProperty(varName)) {
            // Gera um número aleatório dentro do intervalo [min, max] e subtrai da variável
            let noise = (Math.floor(Math.random() * (max - min + 1)) + min);
            let random = (Math.floor(Math.random() * (2 - 0)) + 0);
            if (random === 0) {
              interpreterState.variables[varName] -= noise;
            } else if (random >= 1) {
              interpreterState.variables[varName] += noise;
            }
          } else {
            throw new Error(`Variable '${varName}' not found.`);
          } 
        } else {
        throw new Error("Invalid syntax for 'addNoise(min, max)[varName];'");
        }
      }
      else if (line.startsWith("add(")) {
        // Captura a expressão dentro dos parênteses e o nome da variável
        let [_, numberToAdd, varName] = line.match(/add\((.+)\)\[(.+)\];/);

        // Avalia o número a ser incrementado
        let evaluatedNumber = evaluateExpression(numberToAdd);

        // Se a variável não existir, a inicializa com o valor 0
        if (!(varName in interpreterState.variables)) {
          interpreterState.variables[varName] = 0;
        }

        // Soma o número à variável existente
        interpreterState.variables[varName] += evaluatedNumber;
      }
      else if (line.startsWith("remove(")) {
        // Captura a expressão dentro dos parênteses e o nome da variável
        let [_, numberToRemove, varName] = line.match(/remove\((.+)\)\[(.+)\];/);

        // Avalia o número a ser decrementado
        let evaluatedNumber = evaluateExpression(numberToRemove);

        // Se a variável não existir, a inicializa com o valor 0
        if (!(varName in interpreterState.variables)) {
          interpreterState.variables[varName] = 0;
        }

        // Decrementa o número à variável existente
        interpreterState.variables[varName] -= evaluatedNumber;
      } 
      else if (line.startsWith("quantity[")) {
        let match = line.match(/quantity\[(.+)\]\[(.+)\];/);
        if (match) {
            let arrayName = match[1];
            let varName = match[2];

            // Verifica se a variável é um array
            if (Array.isArray(interpreterState.variables[arrayName])) {
                let arrayLength = interpreterState.variables[arrayName].length; // Obtém o comprimento do array
                interpreterState.variables[varName] = arrayLength; // Atribui o comprimento à variável
            } else {
                throw new Error("'quantity[arrayName][varName]' only works with arrays.");
            }
        } else {
            throw new Error("Invalid syntax for 'quantity[arrayName][varName]'");
        }
      }
      else if (line.startsWith("quantiy.parts[")) {
        let match = line.match(/quantity.parts\[(.+)\]\[(.+)\];/);
        if (match) {
            let arrayName = match[1];
            let varName = match[2];
            
            let inputVarLength = interpreterState.variables[arrayName].length; // Obtém o comprimento da variável
            interpreterState.variables[varName] = arrayLength; // Atribui o comprimento à variável
          
        } else {
            throw new Error("Invalid syntax for 'quantity.parts[inputVarName][varName]'");
        }
      }
      else if (line.startsWith("runCalc(")) {
        let [_, expression, varName] = line.match(/runCalc\((.+)\)\[(.+)\];/);
        interpreterState.variables[varName] = evaluateExpression(expression);
      }
      else if (line.startsWith("main(")) {
        let loopCount = line.match(/main\((.+)\):/)[1];
        let count = evaluateExpression(loopCount);
        interpreterState.loopStack.push({ start: i, count, current: 0 });
      }
      else if (line.startsWith("endMain;")) {
        let loop = interpreterState.loopStack[interpreterState.loopStack.length - 1];
        loop.current++;
        if (loop.current < loop.count || loop.count === Infinity) {
          i = loop.start; // volta para o início do loop
        } else {
          interpreterState.loopStack.pop(); // sai do loop
        }
      } else
      if (line.startsWith("$ ")) {
        const nameMatch = line.match(/^\$(.*);$/);
          if (nameMatch) {
            const name = nameMatch[1];
            } else {
              writeToConsole("Erro: Invalid format in line.");
            } 
            interpreterState.labelLine = i;
          } else 
          if (line.startsWith("jump(")) {
        const jumpMatch = line.match(/jump\((\w+)\);/);
        if (jumpMatch) {
          const labelName = jumpMatch[1];
          if (interpreterState.labels.hasOwnProperty(labelName)) {
            i = interpreterState.labels[labelName];
            continue; // Continue para evitar o incremento de i no final do loop
          } else {
            writeToConsole(`Erro: Label '${labelName}' not found.`);
            interpreterState.running = false;
            break;
          }
        } else {
          writeToConsole(`Erro: Invalid format of jump command in line. ${i + 1}.`);
          interpreterState.running = false;
          break;
        }
      }
      else if (line.startsWith("end;")) {
        interpreterState.running = false;
      }
      // Tratamento de wait
      else if (line.startsWith("wait(")) {
        let [_, pauseTime] = line.match(/wait\((\d+)\);/);
        await new Promise(resolve => setTimeout(resolve, parseInt(pauseTime))); // Espera no pause
      } // Chamada de função conectada: nomeFuncao(args...);
      else {
        const callMatch = line.match(/^(\w+)\((.*?)\);$/);
        if (callMatch) {
          const funcName = callMatch[1];
          const argsString = callMatch[2];

          if (interpreterState.connectedFunctions[funcName]) {
            const args = argsString.split(",").map(arg => evaluateExpression(arg.trim()));
            interpreterState.connectedFunctions[funcName](...args);
          } else {
            throw new Error(`Função externa "${funcName}" não foi conectada com #connect.`);
          }
        } else {
          throw new Error(`Comando não reconhecido: ${line}`);
        }
      }
    } catch (err) {
      // Se ocorrer um erro, exibe a mensagem de erro no console
      writeToConsole("Erro durante a execução da linha: " + line + "<br>Erro: " + err.message);
      iconsole.style.color = '#be0e0e';  // Alterar a cor do console para vermelho em caso de erro
      interpreterState.running = false;  // Para a execução do código
      break; // Sai do loop para evitar novos erros
    }

    i++;
    // Permite que o navegador atualize a interface
    await new Promise(resolve => setTimeout(resolve, 0)); // Aguarda 0 ms antes de continuar a execução
  }

    interpreterState.i = i;
  }


  document.getElementById("bslForm").addEventListener("submit", function(e) {
    e.preventDefault(); // Evita que a página recarregue ao enviar o código
    document.getElementById("iconsole").innerHTML = "";
    let code = document.getElementById("bslCode").innerHTML;
    writeToConsole("Código BSL2 recebido:<br><pre>" + code + "</pre>");
    try {
      writeToConsole("<hr>");
      interpret(code);
      iconsole.style.color = '#0F0';
    } catch (err) {
      writeToConsole("Erro: " + err.message + "<hr>");
      iconsole.style.color = '#be0e0e';
    }
  });

  document.getElementById("inputForm").addEventListener("submit", function(e) {
    e.preventDefault(); // Evita que a página recarregue ao enviar o texto
    if (!interpreterState.waitingForInput) {
      writeToConsole("Erro: O código BSL não está lendo entradas no momento." + "<hr>");
      iconsole.style.color = '#be0e0e';
      return;
    }

    let input = document.getElementById("input").value;

    interpreterState.variables[interpreterState.currentInputVar] = isNaN(input) ? input : Number(input);

    interpreterState.running = true;
    interpreterState.waitingForInput = false;
    interpreterState.currentInputVar = null;

    processLines();
    iconsole.style.color = '#0F0';
  });
