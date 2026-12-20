/* TraceIt engine — a tiny Python-like interpreter that records every step.
   Language subset: x = expr | print(expr) | if/else | while | for i in range(a,b[,c])
   | lists (arr = [..], arr[i], arr[i] = v, len(arr)) | comments (#).
   run(src) -> { steps: [...], error: null|string }                                  */

function tokenizeLine(line){
  const t = []; let i = 0;
  const isDigit = c => c >= '0' && c <= '9';
  const isAlpha = c => /[A-Za-z_]/.test(c);
  while (i < line.length){
    const c = line[i];
    if (c === ' ' || c === '\t'){ i++; continue; }
    if (c === '#') break;
    if (isDigit(c)){ let s = i; while (i < line.length && (isDigit(line[i]) || line[i] === '.')) i++; t.push({k:'num', v:parseFloat(line.slice(s,i))}); continue; }
    if (isAlpha(c)){ let s = i; while (i < line.length && /[A-Za-z0-9_]/.test(line[i])) i++; t.push({k:'id', v:line.slice(s,i)}); continue; }
    if (c === '"' || c === "'"){ const q = c; let s = ++i; while (i < line.length && line[i] !== q) i++; t.push({k:'str', v:line.slice(s,i)}); i++; continue; }
    const two = line.slice(i, i+2);
    if (['==','!=','<=','>=','//'].includes(two)){ t.push({k:'op', v:two}); i += 2; continue; }
    if ('+-*/%<>()[],:='.includes(c)){ t.push({k:'op', v:c}); i++; continue; }
    throw new Error('Unknown character: ' + c);
  }
  return t;
}

/* --- expression parser (precedence climbing) --- */
function makeExprParser(tokens){
  let p = 0;
  const peek = () => tokens[p];
  const eat = (v) => { const t = tokens[p]; if (!t || t.v !== v || t.k === 'num' || t.k === 'str') throw new Error('Expected ' + v); p++; return t; };
  const isOp = (v) => { const t = peek(); return t && t.k === 'op' && t.v === v; };

  function parseOr(){ let l = parseAnd(); while (peek() && peek().k === 'id' && peek().v === 'or'){ p++; l = {t:'or', l, r:parseAnd()}; } return l; }
  function parseAnd(){ let l = parseNot(); while (peek() && peek().k === 'id' && peek().v === 'and'){ p++; l = {t:'and', l, r:parseNot()}; } return l; }
  function parseNot(){ if (peek() && peek().k === 'id' && peek().v === 'not'){ p++; return {t:'not', e:parseNot()}; } return parseCmp(); }
  function parseCmp(){
    let l = parseAdd();
    const ops = ['==','!=','<','>','<=','>='];
    while (peek() && peek().k === 'op' && ops.includes(peek().v)){ const op = tokens[p++].v; l = {t:'cmp', op, l, r:parseAdd()}; }
    return l;
  }
  function parseAdd(){
    let l = parseMul();
    while (peek() && peek().k === 'op' && (peek().v === '+' || peek().v === '-')){ const op = tokens[p++].v; l = {t:'bin', op, l, r:parseMul()}; }
    return l;
  }
  function parseMul(){
    let l = parseUnary();
    while (peek() && peek().k === 'op' && ['*','/','%','//'].includes(peek().v)){ const op = tokens[p++].v; l = {t:'bin', op, l, r:parseUnary()}; }
    return l;
  }
  function parseUnary(){
    if (peek() && peek().k === 'op' && peek().v === '-'){ p++; return {t:'neg', e:parseUnary()}; }
    return parseAtom();
  }
  function parseAtom(){
    const t = peek();
    if (!t) throw new Error('Unexpected end of line');
    if (t.k === 'num'){ p++; return {t:'num', v:t.v}; }
    if (t.k === 'str'){ p++; return {t:'str', v:t.v}; }
    if (t.k === 'id'){
      if (t.v === 'True' || t.v === 'False'){ p++; return {t:'bool', v:t.v === 'True'}; }
      if (t.v === 'len' && tokens[p+1] && tokens[p+1].v === '('){ p += 2; const e = parseOr(); eat(')'); return {t:'len', e}; }
      if (t.v === 'range' && tokens[p+1] && tokens[p+1].v === '('){
        p += 2; const args = [];
        if (!isOp(')')){ args.push(parseOr()); while (isOp(',')){ p++; args.push(parseOr()); } }
        eat(')'); return {t:'range', args};
      }
      p++;
      let node = {t:'var', name:t.v};
      while (isOp('[')){ p++; const idx = parseOr(); eat(']'); node = {t:'index', obj:node, idx}; }
      if (isOp('(')) throw new Error('Unknown function ' + t.v);
      return node;
    }
    if (t.k === 'op' && t.v === '('){ p++; const e = parseOr(); eat(')'); return e; }
    if (t.k === 'op' && t.v === '['){
      p++; const items = [];
      if (!isOp(']')){ items.push(parseOr()); while (isOp(',')){ p++; items.push(parseOr()); } }
      eat(']'); return {t:'list', items};
    }
    throw new Error('Unexpected token ' + JSON.stringify(t.v));
  }
  const node = parseOr();
  if (p !== tokens.length) throw new Error('Unexpected extra input near "' + String(tokens[p].v) + '"');
  return node;
}

/* --- statement parser with indentation --- */
function parseProgram(src){
  const raw = src.replace(/\r\n/g, '\n').split('\n');
  const lines = [];
  raw.forEach((text, i) => {
    if (!text.trim() || text.trim().startsWith('#')) return;
    const indent = text.length - text.replace(/^[ \t]+/, '').length;
    lines.push({ lineNo: i + 1, indent, text: text.trim() });
  });
  let pos = 0;
  function block(indent){
    const stmts = [];
    while (pos < lines.length && lines[pos].indent === indent){
      stmts.push(statement(lines[pos].indent));
    }
    if (pos < lines.length && lines[pos].indent > indent){
      throw new Error('This line is indented too far — it should line up with a block above it (line ' + lines[pos].lineNo + ')');
    }
    return stmts;
  }
  function childBlock(parentIndent, lineNo){
    if (pos < lines.length && lines[pos].indent > parentIndent){
      return block(lines[pos].indent);
    }
    throw new Error('Line ' + lineNo + ' needs an indented block under it (four spaces)');
  }
  function expectTrailing(tokList, delim, lineNo){
    const last = tokList[tokList.length - 1];
    if (!(last && last.k === 'op' && last.v === delim)){
      throw new Error('Missing "' + delim + '" on line ' + lineNo);
    }
  }
  function statement(indent){
    const L = lines[pos];
    const toks = tokenizeLine(L.text);
    // keyword forms
    if (toks[0] && toks[0].k === 'id' && toks[0].v === 'if'){
      expectTrailing(toks, ':', L.lineNo);
      const cond = makeExprParser(toks.slice(1, -1)); // strip trailing ':'
      pos++;
      const thenB = childBlock(indent, L.lineNo);
      let elseB = null;
      if (pos < lines.length && lines[pos].indent === indent && /^else\s*:?$/.test(lines[pos].text)){
        pos++; elseB = childBlock(indent, lines[pos-1].lineNo);
      }
      return {t:'if', cond, then:thenB, else:elseB, lineNo:L.lineNo};
    }
    if (toks[0] && toks[0].k === 'id' && toks[0].v === 'while'){
      expectTrailing(toks, ':', L.lineNo);
      const cond = makeExprParser(toks.slice(1, -1));
      pos++;
      return {t:'while', cond, body:childBlock(indent, L.lineNo), lineNo:L.lineNo};
    }
    if (toks[0] && toks[0].k === 'id' && toks[0].v === 'for'){
      // for NAME in expr :
      if (!(toks[1] && toks[1].k === 'id' && toks[2] && toks[2].v === 'in')) throw new Error('Use: for i in range(0, 5): on line ' + L.lineNo);
      expectTrailing(toks, ':', L.lineNo);
      const name = toks[1].v;
      const iter = makeExprParser(toks.slice(3, -1));
      pos++;
      return {t:'for', name, iter, body:childBlock(indent, L.lineNo), lineNo:L.lineNo};
    }
    if (toks[0] && toks[0].k === 'id' && toks[0].v === 'print'){
      const inner = toks.slice(1);
      if (!(inner[0] && inner[0].k === 'op' && inner[0].v === '(')) throw new Error('Use print(...) on line ' + L.lineNo);
      expectTrailing(inner, ')', L.lineNo);
      const expr = makeExprParser(inner.slice(1, -1));
      pos++;
      return {t:'print', expr, lineNo:L.lineNo};
    }
    if (toks[0] && toks[0].k === 'id' && toks[0].v === 'else'){
      throw new Error('else without if on line ' + L.lineNo);
    }
    // assignment: NAME [ [idx] ] = expr
    const eq = toks.findIndex(t => t.k === 'op' && t.v === '=');
    if (eq === -1) throw new Error('I could not read line ' + L.lineNo + ': ' + L.text);
    const targetToks = toks.slice(0, eq);
    const valueToks = toks.slice(eq + 1);
    if (!(targetToks[0] && targetToks[0].k === 'id')) throw new Error('Left of "=" must be a variable name, line ' + L.lineNo);
    let target;
    if (targetToks.length === 1){
      target = {kind:'var', name:targetToks[0].v};
    } else if (targetToks[1] && targetToks[1].k === 'op' && targetToks[1].v === '['){
      expectTrailing(targetToks, ']', L.lineNo);
      const idx = makeExprParser(targetToks.slice(2, -1));
      target = {kind:'index', name:targetToks[0].v, idx};
    } else {
      throw new Error('I could not read the left side of "=" on line ' + L.lineNo);
    }
    if (!valueToks.length) throw new Error('Nothing to assign on line ' + L.lineNo);
    const value = makeExprParser(valueToks);
    pos++;
    return {t:'assign', target, value, lineNo:L.lineNo};
  }
  const body = block(lines.length ? lines[0].indent : 0);
  if (pos < lines.length) throw new Error('Could not parse line ' + lines[pos].lineNo + ': ' + lines[pos].text);
  return body;
}

/* --- evaluator with step recording --- */
function fmt(v){
  if (typeof v === 'string') return '"' + v + '"';
  if (Array.isArray(v)) return '[' + v.map(fmt).join(', ') + ']';
  if (typeof v === 'boolean') return v ? 'True' : 'False';
  if (typeof v === 'number' && Number.isInteger(v)) return String(v);
  return String(v);
}
function cloneEnv(env){ const o = {}; for (const k in env){ o[k] = Array.isArray(env[k]) ? env[k].slice() : env[k]; } return o; }

function run(src, opts){
  opts = opts || {};
  const maxSteps = opts.maxSteps || 1200;
  const steps = [];
  let env = {};
  let output = [];
  let guard = 0;

  function record(node, action, changes){
    steps.push({ line: node ? node.lineNo : null, action, env: cloneEnv(env), output: output.slice(), changed: changes || [] });
  }

  let ast = null;

  function evalExpr(e){
    switch (e.t){
      case 'num': case 'str': case 'bool': return e.v;
      case 'list': return e.items.map(evalExpr);
      case 'var':
        if (!(e.name in env)) throw new Error('Variable "' + e.name + '" has no value yet');
        return env[e.name];
      case 'index': {
        const arr = evalExpr(e.obj), i = evalExpr(e.idx);
        if (typeof arr === 'string'){
          if (!Number.isInteger(i) || i < 0 || i >= arr.length) throw new Error('Position ' + i + ' is outside the text (it has positions 0 to ' + (arr.length-1) + ')');
          return arr[i];
        }
        if (!Array.isArray(arr)) throw new Error('That is not a list, so it has no [ ] positions');
        if (!Number.isInteger(i)) throw new Error('A list position must be a whole number');
        if (i < 0 || i >= arr.length) throw new Error('Position ' + i + ' is outside the list (it has positions 0 to ' + (arr.length-1) + ')');
        return arr[i];
      }
      case 'len': { const v = evalExpr(e.e); if (!Array.isArray(v) && typeof v !== 'string') throw new Error('len() needs a list or text'); return v.length; }
      case 'neg': return -evalExpr(e.e);
      case 'not': return !truthy(evalExpr(e.e));
      case 'and': return truthy(evalExpr(e.l)) && truthy(evalExpr(e.r));
      case 'or': return truthy(evalExpr(e.l)) || truthy(evalExpr(e.r));
      case 'cmp': {
        const a = evalExpr(e.l), b = evalExpr(e.r);
        switch (e.op){
          case '==': return a === b;
          case '!=': return a !== b;
          case '<': return a < b;
          case '>': return a > b;
          case '<=': return a <= b;
          case '>=': return a >= b;
        }
        break;
      }
      case 'bin': {
        const a = evalExpr(e.l), b = evalExpr(e.r);
        if ((e.op === '+' || e.op === '*') && typeof a === 'string') throw new Error('Text maths is not supported; use numbers');
        switch (e.op){
          case '+': return a + b;
          case '-': return a - b;
          case '*': return a * b;
          case '/': if (b === 0) throw new Error('Cannot divide by zero'); return a / b;
          case '//': if (b === 0) throw new Error('Cannot divide by zero'); return Math.floor(a / b);
          case '%': if (b === 0) throw new Error('Cannot divide by zero'); return ((a % b) + b) % b;
        }
        break;
      }
      case 'range': {
        const a = e.args.map(evalExpr);
        if (a.length === 1) return { kind:'range', from:0, to:a[0], step:1 };
        if (a.length === 2) return { kind:'range', from:a[0], to:a[1], step:1 };
        if (a.length === 3) return { kind:'range', from:a[0], to:a[1], step:a[2] };
        throw new Error('range() takes 1 to 3 numbers');
      }
    }
    throw new Error('I do not know how to work this out');
  }
  function truthy(v){ if (Array.isArray(v)) return v.length > 0; return !!v; }

  function exec(stmts){
    for (const s of stmts){
      guard++;
      if (guard > maxSteps) throw new Error('Stopped after ' + maxSteps + ' steps — is a loop missing its ending?');
      switch (s.t){
        case 'assign': {
          const val = evalExpr(s.value);
          if (s.target.kind === 'var'){
            const had = s.target.name in env;
            env[s.target.name] = Array.isArray(val) ? val.slice() : val;
            record(s, (had ? 'update' : 'create') + ' ' + s.target.name, [s.target.name]);
          } else {
            const arr = env[s.target.name];
            if (!Array.isArray(arr)) throw new Error(s.target.name + ' is not a list');
            const i = evalExpr(s.target.idx);
            if (!Number.isInteger(i) || i < 0 || i >= arr.length) throw new Error('Position ' + fmt(i) + ' is outside ' + s.target.name);
            arr[i] = val;
            record(s, 'set ' + s.target.name + '[' + fmt(i) + ']', [s.target.name]);
          }
          break;
        }
        case 'print': {
          const v = evalExpr(s.expr);
          output.push(typeof v === 'string' ? v : fmt(v));
          record(s, 'print', []);
          break;
        }
        case 'if': {
          const c = truthy(evalExpr(s.cond));
          record(s, c ? 'condition true' : 'condition false', []);
          exec(c ? s.then : (s.else || []));
          break;
        }
        case 'while': {
          let n = 0;
          while (truthy(evalExpr(s.cond))){
            if (++n > maxSteps) throw new Error('This while loop has run ' + maxSteps + ' times — it may never end');
            record(s, 'loop again', []);
            exec(s.body);
            guard++;
            if (guard > maxSteps) throw new Error('Stopped after ' + maxSteps + ' steps');
          }
          record(s, 'loop finished', []);
          break;
        }
        case 'for': {
          const it = evalExpr(s.iter);
          if (!it || it.kind !== 'range') throw new Error('for ... in needs range(a, b)');
          for (let i = it.from; (it.step > 0 ? i < it.to : i > it.to); i += it.step){
            env[s.name] = i;
            record(s, 'loop ' + s.name + ' = ' + i, [s.name]);
            exec(s.body);
            guard++;
            if (guard > maxSteps) throw new Error('Stopped after ' + maxSteps + ' steps');
          }
          record(s, 'loop finished', []);
          break;
        }
      }
    }
  }

  try {
    ast = parseProgram(src);
    exec(ast);
    steps.push({ line: null, action: 'done', env: cloneEnv(env), output: output.slice(), changed: [] });
    return { steps, error: null };
  } catch (err){
    return { steps, error: err.message };
  }
}

if (typeof module !== 'undefined') module.exports = { run, fmt };
