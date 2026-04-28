document.addEventListener('DOMContentLoaded', () => {
    const codeInput = document.getElementById('code-input');
    const visualizeBtn = document.getElementById('visualize-btn');
    const graphContainer = document.getElementById('graph-container');
    const tableBody = document.getElementById('table-body');

    visualizeBtn.addEventListener('click', () => {
        const code = codeInput.value.trim();
        if (!code) return;
        
        try {
            // Parse ALL JavaScript code into an AST using Esprima library
            const ast = esprima.parseScript(code, { loc: true, range: true });
            renderUniversalVisualization(ast, code);
        } catch (e) {
            showErrorState(e.message);
        }
    });

    function renderUniversalVisualization(ast, fullCode) {
        graphContainer.innerHTML = '';
        tableBody.innerHTML = '';

        let tableStr = '';
        let stepCounter = 1;
        // Adjusted the container to allow scrolling for large trees
        let graphHtml = '<div class="visualization-flow" style="align-items: flex-start; width: 100%; margin: 0 auto;">';

        // Evaluate the code to get a final output
        let finalResult;
        let execSuccess = false;
        try {
            // Using eval to run the actual code
            finalResult = eval(fullCode);
            execSuccess = true;
        } catch(e) {
            // Fallback for execution error (e.g. unsupported syntax like using 'let' multiple times without clearing scope)
            finalResult = "Error: " + e.message;
        }

        // Recursive walker to build UI for any code!
        function walk(node, depth = 0) {
            if (!node) return;

            let action = '';
            let reason = '';
            let icon = '⚙️';

            switch (node.type) {
                case 'VariableDeclaration':
                    const vars = node.declarations.map(d => {
                        let initStr = 'undefined';
                        if (d.init) {
                            initStr = fullCode.substring(d.init.range[0], d.init.range[1]);
                            if (initStr.length > 25) initStr = initStr.substring(0, 25) + '...';
                        }
                        return `${d.id.name} = ${initStr}`;
                    }).join(', ');
                    action = `Declare Variables`;
                    reason = `System allocates memory and binds variables: <code class="badge">${vars}</code>`;
                    icon = '📦';
                    break;
                case 'FunctionDeclaration':
                    action = `Define Function: <code>${node.id.name}</code>`;
                    reason = `Registers function into scope mapping parameters (${node.params.map(p=>p.name).join(', ')}) to memory.`;
                    icon = '🛠️';
                    break;
                case 'IfStatement':
                    const cond = fullCode.substring(node.test.range[0], node.test.range[1]);
                    action = `Condition Switch (If)`;
                    reason = `Evaluates condition <code class="badge">${cond}</code> to decide execution branching.`;
                    icon = '🔀';
                    break;
                case 'ForStatement':
                case 'WhileStatement':
                    action = `Initiate Loop`;
                    reason = `Repeats the nested logic flow while the condition evaluates to true.`;
                    icon = '🔄';
                    break;
                case 'ExpressionStatement':
                    if (node.expression.type === 'CallExpression') {
                        const callName = fullCode.substring(node.expression.callee.range[0], node.expression.callee.range[1]);
                        action = `Invoke <code>${callName}()</code>`;
                        reason = `Transfers execution flow to the function payload.`;
                        icon = '▶️';
                    } else if (node.expression.type === 'AssignmentExpression') {
                        const left = fullCode.substring(node.expression.left.range[0], node.expression.left.range[1]);
                        const right = fullCode.substring(node.expression.right.range[0], node.expression.right.range[1]);
                        action = `Update <code>${left}</code>`;
                        reason = `Overwrites the existing value with: ${right}`;
                        icon = '✍️';
                    } else {
                        action = `Evaluate Expression`;
                        reason = `Computes the state of the raw statement.`;
                        icon = '🔍';
                    }
                    break;
                case 'ReturnStatement':
                    action = `Return Statement`;
                    reason = `Halt execution, popping stack and yielding computed value back to parent.`;
                    icon = '📤';
                    break;
            }

            if (action) {
                const animDelay = Math.min(0.05 * stepCounter, 1.5);
                
                // Add reasoning to table
                tableStr += `
                    <tr class="fade-in" style="animation-delay: ${animDelay}s">
                        <td><strong>${stepCounter}</strong></td>
                        <td>${icon} ${action}</td>
                        <td style="color: var(--text-muted)">${reason}</td>
                        <td><span class="badge">Line ${node.loc.start.line}</span></td>
                    </tr>
                `;

                // Add block to visual graph
                const margin = depth * 24;
                
                if (stepCounter > 1) {
                    graphHtml += `
                        <div class="connector-line zoom-in" style="margin-left: max(20px, ${margin + 40}px); height: 16px; margin-top: -8px; margin-bottom: -4px; opacity: 0.3;"></div>
                    `;
                }

                graphHtml += `
                    <div class="call-node pop-in" style="display: block; width: calc(100% - ${margin}px); max-width: 500px; margin-left: ${margin}px; margin-bottom: 8px; animation-delay: ${animDelay}s; padding: 12px 16px;">
                        <div style="opacity: 0.5; font-size: 10px; margin-bottom: 6px; text-transform: uppercase;">Line ${node.loc.start.line}</div>
                        <strong>${icon} ${action}</strong>
                    </div>
                `;
                
                stepCounter++;
            }

            // Traverse nested children in the AST recursively
            for (let key in node) {
                if (node[key] && typeof node[key] === 'object') {
                    if (Array.isArray(node[key])) {
                        node[key].forEach(child => walk(child, depth + 1));
                    } else {
                        if (key !== 'loc' && key !== 'range') {
                            walk(node[key], depth + 1);
                        }
                    }
                }
            }
        }

        // Kickoff generating the tree!
        walk(ast);
        
        // Append Output Node matching the picture exact design style at the very end
        if (finalResult !== undefined) {
             const stringified = typeof finalResult === 'object' ? JSON.stringify(finalResult) : finalResult;
             graphHtml += `
                 <div class="connector-line slide-down-fade" style="margin-left: 40px; height: 30px; margin-top: 0; margin-bottom: 0;"></div>
                 <div class="node-result pop-in" style="animation-delay: ${Math.min(0.05 * stepCounter, 1.5)}s; margin-left: 0; align-self: flex-start; display: inline-block;">
                     <div class="node-header fade-in-delay-2" style="background: var(--primary)">
                          Result Output
                     </div>
                     <div class="node-body" style="padding: 16px 20px;">
                         <div class="var-box fade-in-delay-1" style="min-width: 120px;">
                             <div class="var-name">Returned Evaluated</div>
                             <div class="var-value" style="color: var(--primary); font-weight: 700; padding-top: 5px;">${stringified}</div>
                         </div>
                     </div>
                 </div>
             `;
        }

        graphHtml += '</div>';

        graphContainer.innerHTML = graphHtml;
        tableBody.innerHTML = tableStr || `<tr><td colspan="4">No executable or recognizable JS AST found.</td></tr>`;
    }

    function showErrorState(errorMsg) {
        graphContainer.innerHTML = `
            <div class="error-msg pop-in" style="background: rgba(239,68,68,0.1); border: 1px solid rgba(239,68,68,0.3); padding: 16px; border-radius: 8px; color: #fca5a5; max-width: 400px; text-align: center;">
                <strong>⚠️ Syntax Error in Code</strong><br><br>
                ${errorMsg}
            </div>
        `;
        tableBody.innerHTML = `
            <tr>
                <td colspan="4" style="text-align: center; color: #ef4444;">Failed to build Abstract Syntax Tree. Please check your syntax.</td>
            </tr>
        `;
    }
    
    // Automatically trigger visualizer once on loud
    setTimeout(() => visualizeBtn.click(), 500);
});
