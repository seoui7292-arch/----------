// 자주 쓰는 HTML 요소를 짧게 찾는 함수입니다.
const $ = (s) => document.querySelector(s);
const modes = { easy: 20, normal: 15, hard: 11 };
const ghosts = {
  normal: { name: '일반 유령', move: 1 }, red: { name: '빨간 유령', move: 2 }, blue: { name: '파란 유령', move: 3 },
  time: { name: '시간 유령', move: 1 }, confuse: { name: '혼란 유령', move: 1 }, boss: { name: '보스 유령', move: 1 }
};
const themes = ['school', 'graveyard', 'mansion', 'lab', 'forest'];
const themeNames = { school: '버려진 학교', graveyard: '공동묘지', mansion: '오래된 저택', lab: '지하 연구실', forest: '안개 낀 숲' };

// 모든 기록은 localStorage에 JSON으로 저장합니다.
function load(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
function save(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
let profile = load('darkQuizProfile', { coins: 0, bestScore: 0, bestStage: 1, plays: 0, correct: [], wrong: [], owned: [], equippedTheme: 'night', equippedGhost: 'normal', equippedHero: 'hero', supplies: { hourglass: 0, hint: 0, potion: 0 } });
profile.supplies ||= { hourglass: 0, hint: 0, potion: 0 };
let settings = load('darkQuizSettings', { bgm: 25, sfx: 55 });
let state = {};

// 브라우저 내장 Web Audio API로 짧은 효과음과 간단한 배경음을 만듭니다.
let audio; let bgmTimer;
function ctx() { if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); return audio; }
function tone(freq, duration = .12, type = 'sine', volume = 1) { if (!settings.sfx) return; const c = ctx(), o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = freq; g.gain.setValueAtTime(settings.sfx / 100 * .12 * volume, c.currentTime); g.gain.exponentialRampToValueAtTime(.001, c.currentTime + duration); o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + duration); }
function sound(kind) { if (kind === 'correct') { tone(523,.1,'sine'); setTimeout(() => tone(784,.16,'sine'), 90); } if (kind === 'wrong') tone(130,.28,'sawtooth'); if (kind === 'move') tone(220,.16,'triangle'); if (kind === 'warning') tone(740,.07,'square'); if (kind === 'item') { tone(660,.08); setTimeout(() => tone(990,.17), 70); } }
function startBgm() { clearInterval(bgmTimer); if (!settings.bgm) return; const notes = [196,247,294,247,220,277,330,277]; let n = 0; bgmTimer = setInterval(() => { if (!settings.bgm || !$('#play').classList.contains('active')) return; const c = ctx(), o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = notes[n++ % notes.length]; g.gain.setValueAtTime(settings.bgm / 100 * .025, c.currentTime); g.gain.exponentialRampToValueAtTime(.001,c.currentTime+.42); o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime+.42); }, 480); }

// 페이지 전환과 프로필 화면 갱신 함수입니다.
function go(id) { document.querySelectorAll('.page').forEach((p) => p.classList.remove('active')); $(`#${id}`).classList.add('active'); if (id === 'shop') renderShop(); if (id === 'stats') renderStats(); if (id === 'home') { clearInterval(state.timerId); clearInterval(bgmTimer); } renderProfile(); }
function renderProfile() { $('#home-coins').textContent = profile.coins; $('#best-score').textContent = profile.bestScore; $('#best-stage').textContent = profile.bestStage; $('#player-name').value = load('darkQuizName', ''); }
function applyTheme() { $('#app').className = `theme-${profile.equippedTheme || 'night'}`; }

// 상점 상품: 외형과 아이템은 한번 구매하면 보유 처리됩니다.
const goods = [
  { id:'hourglass', icon:'⌛', name:'모래시계', desc:'제한 시간 +8초', price:12, kind:'item' }, { id:'hint', icon:'💡', name:'힌트', desc:'정답 일부 공개', price:10, kind:'item' }, { id:'potion', icon:'🧪', name:'회복약', desc:'HP 1 회복', price:15, kind:'item' },
  { id:'ghost-red', icon:'👻', name:'빨간 유령 스킨', desc:'유령 외형 장착', price:35, kind:'skin' }, { id:'hero-green', icon:'🧑‍🚀', name:'초록 탐험가', desc:'캐릭터 외형 장착', price:35, kind:'hero' },
  { id:'school', icon:'🏫', name:'버려진 학교 테마', desc:'배경 테마 장착', price:45, kind:'theme' }, { id:'graveyard', icon:'🪦', name:'공동묘지 테마', desc:'배경 테마 장착', price:45, kind:'theme' }, { id:'mansion', icon:'🏚️', name:'오래된 저택 테마', desc:'배경 테마 장착', price:45, kind:'theme' }, { id:'lab', icon:'🧪', name:'지하 연구실 테마', desc:'배경 테마 장착', price:45, kind:'theme' }, { id:'forest', icon:'🌲', name:'안개 낀 숲 테마', desc:'배경 테마 장착', price:45, kind:'theme' }
];
function renderShop() { $('#shop-coins').textContent = profile.coins; $('#shop-list').innerHTML = goods.map((g) => { const owned = profile.owned.includes(g.id); const equip = (g.kind === 'theme' && profile.equippedTheme === g.id) || (g.kind === 'skin' && profile.equippedGhost === g.id) || (g.kind === 'hero' && profile.equippedHero === g.id); return `<article class="shop-item"><b>${g.icon} ${g.name}</b><small>${g.desc}</small><small>${g.price} 🪙</small><button data-buy="${g.id}" ${(!owned && profile.coins < g.price) ? 'disabled' : ''}>${equip ? '장착 중' : owned && g.kind !== 'item' ? '장착하기' : '구매하기'}</button></article>`; }).join(''); document.querySelectorAll('[data-buy]').forEach((b) => b.onclick = () => buy(b.dataset.buy)); }
function buy(id) { const good = goods.find((g) => g.id === id), owned = profile.owned.includes(id); if (!owned) { if (profile.coins < good.price) return; profile.coins -= good.price; if (good.kind !== 'item') profile.owned.push(id); }
  if (good.kind === 'item') profile.supplies[id] = (profile.supplies[id] || 0) + 1;
  if (good.kind === 'theme') profile.equippedTheme = id; if (good.kind === 'skin') profile.equippedGhost = id; if (good.kind === 'hero') profile.equippedHero = id;
  save('darkQuizProfile', profile); applyTheme(); renderShop(); renderProfile(); }

// 통계에는 최근 30개의 정답/오답 문제를 보관합니다.
function renderStats() { const total = profile.correct.length + profile.wrong.length; $('#plays').textContent = `${profile.plays}회`; $('#accuracy').textContent = total ? `${Math.round(profile.correct.length / total * 100)}%` : '0%'; $('#correct-count').textContent = profile.correct.length; $('#wrong-count').textContent = profile.wrong.length; $('#correct-list').innerHTML = profile.correct.slice(-12).reverse().map((q) => `<li>${q}</li>`).join('') || '<li>아직 기록이 없어요.</li>'; $('#wrong-list').innerHTML = profile.wrong.slice(-12).reverse().map((q) => `<li>${q}</li>`).join('') || '<li>아직 기록이 없어요.</li>'; }
function remember(kind) { const list = kind === 'correct' ? profile.correct : profile.wrong; list.push(`${state.questionText} → ${state.answer}`); if (list.length > 30) list.shift(); save('darkQuizProfile', profile); }

// 시작값을 만들고 첫 스테이지를 준비합니다.
function startGame() { const name = $('#player-name').value.trim() || '용감한 플레이어'; save('darkQuizName', name); profile.plays++; save('darkQuizProfile', profile); state = { mode: document.querySelector('#mode-choices .selected').dataset.mode, field: document.querySelector('#field-choices .selected').dataset.field, stage:1, score:0, combo:0, hp:5, distance:4, ghost:'normal', bossHits:0, answer:'', questionText:'', timerId:null, time:0, locked:false, inventory:{...profile.supplies, flashlight:0}, warning:false, completed:false }; go('play'); applyTheme(); $('.hero').className = `hero ${profile.equippedHero}`; spawnGhost(); nextQuestion(); startBgm(); }
function stageField() { return state.field; }
function spawnGhost() { if (state.stage % 10 === 0) state.ghost = 'boss'; else { const r = Math.random(); state.ghost = state.stage >= 15 && r < .12 ? 'time' : state.stage >= 8 && r < .25 ? 'confuse' : state.stage >= 6 && r < .45 ? 'blue' : state.stage >= 3 && r < .7 ? 'red' : 'normal'; } state.distance = 4; state.bossHits = 0; $('#ghost').className = `ghost ${state.ghost} ${profile.equippedGhost === 'ghost-red' ? 'skin-red' : ''}`; moveGhost(); update(); }

// 스테이지와 분야에 맞춰 객관식, 철자 배열, 그림 문제를 만듭니다.
const words = [ ['planet','행성','🪐'],['library','도서관','📚'],['mountain','산','⛰️'],['umbrella','우산','☂️'],['hospital','병원','🏥'],['dangerous','위험한','⚠️'],['science','과학','🔬'],['beautiful','아름다운','🌸'],['conversation','대화','💬'],['environment','환경','🌍'] ];
function shuffle(a) { return [...a].sort(() => Math.random() - .5); }
function makeQuestion() {
  const hard = state.stage % 10 === 0 || state.stage > 20;
  const useMath = stageField() === 'math' || (stageField() === 'mixed' && Math.random() < .5);
  const roll = Math.random(); let q, ans, type, options = null, picture = '';
  if (useMath) {
    // 중학교 수학: 정수·분수·일차방정식·비례식과 식의 계산 문제입니다.
    const a = Math.floor(Math.random() * 12) + 2, b = Math.floor(Math.random() * 9) + 2;
    type = 'MIDDLE SCHOOL MATH';
    if (hard || roll < .25) {
      const x = Math.floor(Math.random() * 12) + 2, c = Math.floor(Math.random() * 12) + 1;
      const plus = Math.random() > .5;
      q = `${a}x ${plus ? '+' : '-'} ${c} = ${a * x + (plus ? c : -c)} 일 때, x = ?`; ans = String(x);
    } else if (roll < .5) { const d = a * b; q = `${a}/${d} = x/${b} 일 때, x = ?`; ans = '1'; }
    else if (roll < .75) { const x = Math.floor(Math.random() * 10) + 2; q = `3(x + ${a}) = ${3 * (x + a)} 일 때, x = ?`; ans = String(x); }
    else { q = `${a * b} ÷ ${a} + ${b} × 2 = ?`; ans = String(b + b * 2); }
    if (roll < .28) { const n = Number(ans); options = shuffle([ans, String(n + 1), String(n - 1), String(n + 2)]); }
  } else {
    // 중학교 영어: 어휘, 현재완료, 비교급, 조동사, 문장 완성 문제입니다.
    const grammar = [
      ['I _____ to Seoul twice.', 'have been'], ['She _____ homework every day.', 'does'], ['You _____ wear a helmet.', 'must'],
      ['This book is _____ than that one.', 'more interesting'], ['They _____ playing soccer now.', 'are'], ['He has lived here _____ 2020.', 'since']
    ];
    const w = words[Math.floor(Math.random() * words.length)]; type = 'MIDDLE SCHOOL ENGLISH';
    if (hard || roll < .3) { const g = grammar[Math.floor(Math.random() * grammar.length)]; q = `빈칸에 알맞은 말을 쓰세요: ${g[0]}`; ans = g[1]; options = shuffle([g[1], 'is', 'was', 'will']); }
    else if (roll < .55) { q = `섞인 철자 “${shuffle(w[0].split('')).join(' ')}”를 바르게 배열하세요.`; ans = w[0]; }
    else if (roll < .75) { q = '그림을 보고 영어 단어를 맞혀 보세요.'; ans = w[0]; picture = w[2]; }
    else { q = `“${w[1]}”를 영어로 쓰세요.`; ans = w[0]; options = shuffle([w[0], ...shuffle(words.filter((x) => x[0] !== w[0]).slice(0, 3)).map((x) => x[0])]); }
  }
  state.answer = ans.toLowerCase(); state.questionText = q;
  $('#quiz-tag').textContent = type + (state.stage % 10 === 0 ? ' · BOSS STAGE' : ''); $('#question').textContent = q; $('#picture').textContent = picture; $('#picture').classList.toggle('hidden', !picture); $('#hint-text').textContent = '';
  $('#choices').innerHTML = options ? options.map((o) => `<button data-choice="${o}">${o}</button>`).join('') : ''; $('#choices').classList.toggle('hidden', !options); $('#answer-form').classList.toggle('hidden', !!options); document.querySelectorAll('[data-choice]').forEach((b) => b.onclick = () => answer(b.dataset.choice));
}

// 상단 정보 및 소지 아이템 버튼을 새 값으로 표시합니다.
function multiplier() { return state.combo >= 20 ? 2 : state.combo >= 10 ? 1.5 : state.combo >= 5 ? 1.2 : 1; }
function update() { $('#score').textContent = state.score; $('#stage').textContent = `${state.stage} / 30`; $('#combo').textContent = `${state.combo} ×${multiplier()}`; $('#hp').textContent = '♥'.repeat(state.hp) + '♡'.repeat(5-state.hp); $('#time').textContent = Math.max(0,Math.ceil(state.time)); $('#time-bar').style.width = `${Math.max(0,Math.min(100,state.time/state.baseTime*100))}%`; $('#distance').textContent = `${Math.max(0,state.distance)}칸 남음`; const g = ghosts[state.ghost]; $('#ghost-title').textContent = g.name; $('#boss-progress').textContent = state.ghost === 'boss' ? `봉인 ${state.bossHits} / 4` : ''; ['hourglass','hint','potion'].forEach((id) => $(`#${id}`).textContent = `${id==='hourglass'?'⌛':id==='hint'?'💡':'🧪'} ${state.inventory[id]}`); $('#flashlight').textContent = state.inventory.flashlight ? '🔦 유령 퇴치' : '🔦 없음'; $('#flashlight').disabled = !state.inventory.flashlight || state.locked; }
function moveGhost() { const start = innerWidth <= 600 ? 8 : 12, end = innerWidth <= 600 ? 92 : 88; const p = start + ((4-Math.max(0,state.distance))/4)*(end-start); $('#ghost').style.left = `calc(${p}% - 42px)`; }

// 타이머: 시간 유령은 기본 시간에서 10초 적고 1.2배 빠르게 감소합니다.
function startTimer() { clearInterval(state.timerId); state.baseTime = modes[state.mode] + (state.ghost === 'time' ? -10 : 0); state.baseTime = Math.max(5,state.baseTime); state.time = state.baseTime; state.warning = false; state.timerId = setInterval(() => { state.time -= .1 * (state.ghost === 'time' ? 1.2 : 1); if (state.time <= 5 && !state.warning) { state.warning=true; const alert = setInterval(() => { if (state.time > 0 && !state.locked) sound('warning'); else clearInterval(alert); }, 650); } update(); if (state.time <= 0) wrong('시간이 다 됐어요!'); },100); }
function nextQuestion() { state.locked=false; $('#answer').value=''; makeQuestion(); update(); startTimer(); if (state.ghost === 'confuse' && Math.random() < .6) { $('#question').style.visibility='hidden'; $('#picture').style.visibility='hidden'; $('#choices').style.visibility='hidden'; $('#answer-form').style.visibility='hidden'; setTimeout(() => { $('#question').style.visibility='visible'; $('#picture').style.visibility='visible'; $('#choices').style.visibility='visible'; $('#answer-form').style.visibility='visible'; },3000); } setTimeout(() => $('#answer').focus(), 50); }

// 정답 처리: 콤보와 배율을 적용하고, 35% 확률로 무작위 아이템을 얻습니다.
function answer(value) { if (state.locked) return; const typed = String(value).trim().toLowerCase().replace(/\s/g,''); if (!typed) return; if (typed === state.answer) correct(); else wrong(`“${value}”는 정답이 아니에요!`); }
function correct() { state.locked=true; clearInterval(state.timerId); sound('correct'); state.combo++; state.hp=Math.min(5,state.hp+1); const gained=Math.round((100+state.stage*20)*multiplier()); state.score+=gained; remember('correct');
  if (Math.random()<.35) { const item=['hourglass','hint','potion','flashlight'][Math.floor(Math.random()*4)]; state.inventory[item]++; sound('item'); $('#message').textContent=`정답! ${gained}점 · HP 회복 · ${item==='hourglass'?'모래시계':item==='hint'?'힌트':item==='potion'?'회복약':'손전등'} 획득!`; } else $('#message').textContent=`정답! ${gained}점 · HP가 1 회복됐어요.`;
  if (state.ghost === 'boss') { state.bossHits++; if (state.bossHits < 4) { update(); setTimeout(nextQuestion,650); return; } }
  vanishAndAdvance(); }
function flash() { if (!state.inventory.flashlight || state.locked) return; state.inventory.flashlight--; state.locked=true; clearInterval(state.timerId); sound('item'); $('#message').textContent='손전등 빛! 유령이 사라졌습니다!'; vanishAndAdvance(false); }
function vanishAndAdvance(increaseStage=true) { const ghost=$('#ghost'), p=ghost.getBoundingClientRect(), v=$('#vanish'); v.style.left=`${p.left+p.width/2-46}px`;v.style.top=`${p.top+p.height/2-46}px`; v.classList.remove('show'); void v.offsetWidth;v.classList.add('show');ghost.classList.add('vanish'); setTimeout(()=>{ if(increaseStage) state.stage++; if (state.stage>30) finish(); else { if ((state.stage-1)%10===0) { const theme=themes[Math.floor(Math.random()*themes.length)]; profile.equippedTheme=theme; save('darkQuizProfile',profile); applyTheme(); $('#message').textContent=`보스 격파! ${themeNames[theme]} 테마로 이동합니다.`; } spawnGhost(); nextQuestion(); } },780); }

// 오답 시 유령이 움직이며, 플레이어까지 오면 HP가 한 칸 감소합니다.
function wrong(message) { if(state.locked)return;state.locked=true;clearInterval(state.timerId);state.combo=0;remember('wrong');sound('wrong');const g=ghosts[state.ghost];state.distance-=g.move;$('#message').textContent=`${message} ${g.name}이 ${g.move}칸 다가옵니다!`;update();moveGhost();sound('move');if(state.distance<=0)setTimeout(hit,950);else setTimeout(nextQuestion,1000); }
function hit(){state.hp--;if(state.hp<=0){finish(false);return;}$('#message').textContent=`유령에게 닿았어요! HP가 줄었습니다. (${state.hp} 남음)`;spawnGhost();update();setTimeout(nextQuestion,700);}

// 도움 아이템: 모래시계, 힌트, 회복약과 손전등입니다.
function useItem(id){if(state.locked||!state.inventory[id])return;state.inventory[id]--;profile.supplies[id]=Math.max(0,(profile.supplies[id]||0)-1);save('darkQuizProfile',profile);if(id==='hourglass'){state.time+=8;state.baseTime+=8;$('#message').textContent='모래시계 사용! 시간이 8초 늘었어요.';}if(id==='hint'){const n=Math.max(1,Math.ceil(state.answer.length/2));$('#hint-text').textContent=`힌트: ${state.answer.slice(0,n)}${' ·'.repeat(state.answer.length-n)}`;}if(id==='potion'){state.hp=Math.min(5,state.hp+1);$('#message').textContent='회복약 사용! HP가 1 회복됐어요.';}sound('item');update();}

// 게임 종료와 30단계 완주 결과를 저장합니다.
function finish(clear=true){clearInterval(state.timerId);clearInterval(bgmTimer);state.completed=clear;const coin=clear?80:Math.floor(state.stage/3);profile.coins+=coin;profile.bestScore=Math.max(profile.bestScore,state.score);profile.bestStage=Math.max(profile.bestStage,Math.min(30,state.stage));save('darkQuizProfile',profile);$('#result-icon').textContent=clear?'🏆':'👻';$('#result-tag').textContent=clear?'30 STAGES CLEARED':'GAME OVER';$('#result-title').textContent=clear?'밤의 탈출 성공!':'유령에게 붙잡혔어요!';$('#result-text').innerHTML=`${clear?'30단계를 모두 통과했습니다!':'HP가 모두 없어졌습니다.'}<br>점수 <b>${state.score}</b>점 · 코인 <b>+${coin}</b> 🪙`;$('#record-name').value=load('darkQuizName','');$('#save-record').disabled=false;go('result');}
function saveRecord(){const name=$('#record-name').value.trim()||'이름 없는 용사';const board=load('darkQuizBoard',[]);board.push({name,score:state.score,stage:Math.min(30,state.stage),date:new Date().toLocaleDateString('ko-KR')});board.sort((a,b)=>b.score-a.score);save('darkQuizBoard',board.slice(0,20));save('darkQuizName',name);$('#save-record').textContent='기록 완료!';$('#save-record').disabled=true;renderProfile();}

// 버튼 이벤트를 연결합니다.
$('#start-btn').onclick=()=>go('prepare');$('#begin-btn').onclick=startGame;document.querySelectorAll('[data-go]').forEach((b)=>b.onclick=()=>go(b.dataset.go));document.querySelectorAll('#mode-choices button').forEach((b)=>b.onclick=()=>{document.querySelectorAll('#mode-choices button').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');});document.querySelectorAll('#field-choices button').forEach((b)=>b.onclick=()=>{document.querySelectorAll('#field-choices button').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');});document.querySelectorAll('.field-picker button').forEach((b)=>b.onclick=()=>{state.field=b.dataset.field;$('#message').textContent=`다음 문제 분야를 ${b.textContent}(으)로 바꿨어요.`;});
$('#answer-form').onsubmit=(e)=>{e.preventDefault();answer($('#answer').value);};$('#hourglass').onclick=()=>useItem('hourglass');$('#hint').onclick=()=>useItem('hint');$('#potion').onclick=()=>useItem('potion');$('#flashlight').onclick=flash;$('#retry').onclick=()=>go('prepare');$('#save-record').onclick=saveRecord;$('#bgm-volume').value=settings.bgm;$('#sfx-volume').value=settings.sfx;$('#bgm-volume').oninput=(e)=>{settings.bgm=Number(e.target.value);save('darkQuizSettings',settings);startBgm();};$('#sfx-volume').oninput=(e)=>{settings.sfx=Number(e.target.value);save('darkQuizSettings',settings);tone(440);};window.onresize=moveGhost;applyTheme();renderProfile();
