const T = {
  en:{
    tagline:"See your code think, one step at a time",
    run:"Run and trace", clear:"Clear", hint:"Ctrl+Enter runs",
    empty:"Nothing yet. Press Run and trace.",
    created:"Line {l}: created {name}. It now holds {v}.",
    updated:"Line {l}: {name} became {v}.",
    setted:"Line {l}: position {i} of {name} became {v}.",
    printed:"Line {l}: printed {v}.",
    condTrue:"Line {l}: the condition is true, so the indented block runs.",
    condFalse:"Line {l}: the condition is false, so its block is skipped.",
    loopAgain:"Line {l}: the loop condition still holds, so it goes round again.",
    loopDone:"Line {l}: the loop finished.",
    forStep:"Line {l}: {name} takes the value {i} for this round.",
    done:"Finished. {n} steps, and nothing crashed.",
    step:"step {a} / {b}",
    noSteps:"Nothing to show yet."
  },
  hi:{
    tagline:"अपने कोड को सोचते हुए देखिए, एक-एक कदम",
    run:"चलाइए और देखिए", clear:"साफ़ करें", hint:"Ctrl+Enter से चलेगा",
    empty:"अभी कुछ नहीं। चलाइए और देखिए।",
    created:"पंक्ति {l}: {name} बना, अब इसमें {v} है।",
    updated:"पंक्ति {l}: {name} अब {v} हो गया।",
    setted:"पंक्ति {l}: {name} की जगह {i} पर अब {v} है।",
    printed:"पंक्ति {l}: छपा {v}।",
    condTrue:"पंक्ति {l}: शर्त सच है, इसलिए अंदर का हिस्सा चलेगा।",
    condFalse:"पंक्ति {l}: शर्त झूठ है, इसलिए अंदर का हिस्सा छूट जाएगा।",
    loopAgain:"पंक्ति {l}: शर्त अभी भी सच है, इसलिए चक्र फिर चलेगा।",
    loopDone:"पंक्ति {l}: चक्र पूरा हुआ।",
    forStep:"पंक्ति {l}: इस चक्र में {name} की कीमत {i} है।",
    done:"पूरा हुआ। {n} कदम, कोई गड़बड़ नहीं।",
    step:"कदम {a} / {b}",
    noSteps:"अभी दिखाने को कुछ नहीं।"
  }
};
let lang = localStorage.getItem('traceit.lang') || 'en';
function t(key, vars){
  let s = (T[lang][key] || T.en[key] || key);
  for (const k in (vars||{})) s = s.split('{' + k + '}').join(vars[k]);
  return s;
}

const SAMPLES = [
  { name:"Add up 1 to 5", code:"total = 0\nfor k in range(1, 6):\n    total = total + k\n    print(total)\n" },
  { name:"Swap two values", code:"a = 7\nb = 3\ntemp = a\na = b\nb = temp\nprint(a)\nprint(b)\n" },
  { name:"Bubble sort", code:"arr = [5, 2, 9, 1]\nfor i in range(0, len(arr)):\n    for j in range(0, len(arr) - 1 - i):\n        if arr[j] > arr[j + 1]:\n            temp = arr[j]\n            arr[j] = arr[j + 1]\n            arr[j + 1] = temp\nprint(arr)\n" },
  { name:"Fibonacci", code:"a = 0\nb = 1\nfor i in range(0, 8):\n    print(a)\n    t2 = a + b\n    a = b\n    b = t2\n" },
  { name:"Count vowels", code:"word = \"computer\"\ncount = 0\nfor i in range(0, len(word)):\n    if word[i] == \"o\":\n        count = count + 1\nprint(count)\n" }
];

const $ = id => document.getElementById(id);
const codeEl = $('code'), gutter = $('gutter'), errBox = $('err');

let steps = [], at = 0;

function applyLang(){
  document.body.className = lang;
  $('tagline').textContent = t('tagline');
  $('run').textContent = t('run');
  $('clear').textContent = t('clear');
  document.querySelector('.controls .hint').textContent = t('hint');
  document.querySelector('h2').firstChild.textContent = lang === 'hi' ? 'आपका प्रोग्राम ' : 'Your program ';
  const varsCard = document.querySelectorAll('h2')[1];
  varsCard.firstChild.textContent = lang === 'hi' ? 'कंप्यूटर के पास क्या है ' : 'What the computer is holding ';
  document.querySelectorAll('h2')[2].firstChild.textContent = lang === 'hi' ? 'जो छपा ' : 'What it printed ';
  document.querySelector('footer').textContent = lang === 'hi'
    ? 'नए सीखने वालों के लिए छोटा अभ्यास: स्यूडोकोड लिखिए और हर चर बदलते देखिए। कोई खाता नहीं, कोई इंटरनेट नहीं, कोई इंस्टॉल नहीं।'
    : 'A tiny trainer for beginners: type pseudocode, watch every variable change. No account, no internet, no install.';
  document.querySelectorAll('#samples button').forEach((b,i)=>{ b.textContent = SAMPLES[i].name; });
  localStorage.setItem('traceit.lang', lang);
  if (steps.length) show(at); else $('vars').innerHTML = '<span style="color:var(--muted);font-size:13px">' + t('empty') + '</span>';
}

function buildSamples(){
  const bar = $('samples');
  SAMPLES.forEach((s, i) => {
    const b = document.createElement('button');
    b.textContent = s.name;
    b.onclick = () => { codeEl.value = s.code; save(); drawGutter(); runNow(); };
    bar.appendChild(b);
  });
}

function drawGutter(){
  const n = codeEl.value.split('\n').length;
  let html = '';
  for (let i = 1; i <= n; i++) html += '<div data-line="' + i + '">' + i + '</div>';
  gutter.innerHTML = html;
}

function save(){ localStorage.setItem('traceit.code', codeEl.value); }

function runNow(){
  errBox.className = 'err';
  errBox.textContent = '';
  const res = run(codeEl.value, { maxSteps: 1200 });
  steps = res.steps; at = 0;
  $('slider').min = 0;
  $('slider').max = Math.max(0, steps.length - 1);
  $('slider').value = 0;
  if (res.error){
    errBox.textContent = res.error;
    errBox.className = 'err show';
  }
  show(0);
}

function show(i){
  if (!steps.length){
    at = 0;
    $('slider').min = 0;
    $('slider').max = 0;
    $('slider').value = 0;
    $('stepno').textContent = t('step', { a: 0, b: 0 });
    $('vars').innerHTML = '<span style="color:var(--muted);font-size:13px">' + t('empty') + '</span>';
    $('narration').textContent = t('noSteps');
    $('out').textContent = '';
    gutter.querySelectorAll('div').forEach(d => d.classList.remove('hit'));
    return;
  }
  at = Math.max(0, Math.min(i, steps.length - 1));
  const s = steps[at];
  $('slider').value = at;
  $('stepno').textContent = t('step', { a: at + 1, b: steps.length });

  // variables
  const keys = Object.keys(s.env);
  if (!keys.length){
    $('vars').innerHTML = '<span style="color:var(--muted);font-size:13px">' + (lang==='hi'?'कोई चर नहीं':'No variables yet') + '</span>';
  } else {
    const varsEl = $('vars');
    varsEl.textContent = '';
    keys.forEach(k => {
      const changed = (s.changed || []).indexOf(k) !== -1;
      const chip = document.createElement('span');
      chip.className = 'chip' + (changed ? ' changed' : '');
      const nameEl = document.createElement('b');
      nameEl.textContent = k;
      chip.appendChild(nameEl);
      chip.appendChild(document.createTextNode(' = ' + fmt(s.env[k])));
      varsEl.appendChild(chip);
    });
  }

  // narration
  let text = '';
  const before = steps[at - 1] ? steps[at - 1].env : {};
  const a = s.action || '';
  if (a === 'done'){
    text = t('done', { n: steps.length - 1 });
  } else if (a.startsWith('create ')){
    const name = a.slice(7);
    text = t('created', { l: s.line, name, v: fmt(s.env[name]) });
  } else if (a.startsWith('update ')){
    const name = a.slice(7);
    text = t('updated', { l: s.line, name, v: fmt(s.env[name]) });
  } else if (a.startsWith('set ')){
    const name = a.slice(4);
    text = t('setted', { l: s.line, i: '?', name: name.split('[')[0], v: '' }) ;
    const m = name.match(/^(\w+)\[(.+)\]$/);
    if (m) text = t('setted', { l: s.line, name: m[1], i: m[2], v: fmt(s.env[m[1]]) });
  } else if (a === 'print'){
    text = t('printed', { l: s.line, v: s.output[s.output.length - 1] });
  } else if (a === 'condition true'){
    text = t('condTrue', { l: s.line });
  } else if (a === 'condition false'){
    text = t('condFalse', { l: s.line });
  } else if (a === 'loop again'){
    text = t('loopAgain', { l: s.line });
  } else if (a === 'loop finished'){
    text = t('loopDone', { l: s.line });
  } else if (a.startsWith('loop ')){
    const m = a.match(/^loop (\w+) = (.+)$/);
    if (m) text = t('forStep', { l: s.line, name: m[1], i: m[2] });
  }
  $('narration').textContent = text;
  $('out').textContent = s.output.join('\n');

  // highlight line
  gutter.querySelectorAll('div').forEach(d => d.classList.toggle('hit', Number(d.dataset.line) === s.line));
  document.querySelectorAll('h2')[1].querySelector('.stepno');
}

$('run').onclick = runNow;
$('prev').onclick = () => { show(at - 1); };
$('next').onclick = () => { show(at + 1); };
$('slider').oninput = e => show(Number(e.target.value));
$('clear').onclick = () => { codeEl.value = ''; drawGutter(); save(); steps = []; show(0); errBox.textContent = ''; errBox.className = 'err'; };
codeEl.addEventListener('input', () => { save(); drawGutter(); });
codeEl.addEventListener('keydown', e => {
  if (e.key === 'Tab'){ e.preventDefault(); const s = codeEl.selectionStart; codeEl.setRangeText('    ', s, codeEl.selectionEnd, 'end'); save(); drawGutter(); }
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter'){ e.preventDefault(); runNow(); }
});
$('lang').onchange = e => { lang = e.target.value; applyLang(); if (steps.length) show(at); };

// boot
buildSamples();
codeEl.value = localStorage.getItem('traceit.code') || SAMPLES[2].code;
$('lang').value = lang;
drawGutter();
applyLang();
