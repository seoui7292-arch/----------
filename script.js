// HTML 요소를 짧게 선택하기 위한 도우미입니다.
const $ = (selector) => document.querySelector(selector);

// 난이도별 제한 시간입니다.
const modes = { easy: { time: 20, bonus: 0 }, normal: { time: 15, bonus: 1 }, hard: { time: 11, bonus: 2 } };

// 유령마다 오답 시 움직이는 칸 수와 보스의 필요 정답 수를 설정합니다.
const ghostTypes = {
  normal: { name: '일반 유령', move: 1, hits: 1 },
  red: { name: '빨간 유령', move: 2, hits: 1 },
  blue: { name: '파란 유령', move: 3, hits: 1 },
  boss: { name: '보스 유령', move: 1, hits: 4 }
};

// 게임 중 계속 바뀌는 값입니다. HP는 최대 5칸입니다.
let game = {};

// 최고 기록과 지난 플레이 점수를 브라우저에 저장하고 읽습니다.
function records() { return { score: Number(localStorage.getItem('ghostQuizBestScore')) || 0, stage: Number(localStorage.getItem('ghostQuizBestStage')) || 1, last: Number(localStorage.getItem('ghostQuizLastScore')) || 0 }; }
function showRecords() { const best = records(); $('#best-score-start').textContent = best.score; $('#best-stage-start').textContent = best.stage; $('#last-score-start').textContent = best.last; $('#best-score-end').textContent = best.score; $('#best-stage-end').textContent = best.stage; $('#last-score-end').textContent = game.score || best.last; }

// 지정한 화면만 보이게 합니다.
function showScreen(id) { document.querySelectorAll('.screen').forEach((screen) => screen.classList.remove('active')); $(id).classList.add('active'); }

// 단계가 올라갈수록 강한 유령과 보스가 나올 확률이 커집니다.
function chooseGhost() {
  const roll = Math.random();
  if (game.stage >= 8 && roll < 0.16) return 'boss';
  if (game.stage >= 5 && roll < 0.43) return 'blue';
  if (game.stage >= 3 && roll < 0.72) return 'red';
  return 'normal';
}

// 문제 문장과 정답을 무작위로 만듭니다.
function makeQuestion() {
  const level = game.stage + modes[game.mode].bonus;
  const words = [['apple','사과'],['moon','달'],['water','물'],['book','책'],['ghost','유령'],['window','창문'],['yellow','노랑'],['school','학교'],['quiet','조용한'],['shadow','그림자']];
  const isMath = Math.random() > 0.5; let text, answer, type;
  if (!isMath) { const word = words[Math.floor(Math.random() * words.length)]; if (level >= 5) { text = `“${word[1]}”를 영어로 쓰세요.`; answer = word[0]; } else { text = `“${word[0]}”의 뜻은 무엇일까요?`; answer = word[1]; } type = 'ENGLISH WORD'; }
  else { const max = level < 4 ? 10 : level < 8 ? 25 : 50; const a = Math.floor(Math.random() * max) + 1; const b = Math.floor(Math.random() * Math.min(a, max)) + 1; if (level >= 8 && Math.random() > .55) { const x = Math.ceil(a / 3), y = Math.ceil(b / 2); text = `${x} × ${y} = ?`; answer = String(x * y); } else if (Math.random() > .45) { text = `${a} + ${b} = ?`; answer = String(a + b); } else { text = `${a} − ${b} = ?`; answer = String(a - b); } type = 'MATH QUIZ'; }
  game.answer = answer; $('#question').textContent = text; $('#question-type').textContent = type;
}

// 화면의 숫자, HP, 손전등 상태를 갱신합니다.
function updateHud() {
  $('#score').textContent = `${game.score}점`; $('#stage').textContent = game.stage; $('#streak').textContent = game.streak; $('#hp').textContent = '♥'.repeat(game.hp) + '♡'.repeat(5 - game.hp);
  $('#timer').textContent = Math.ceil(game.time); $('#timer-fill').style.width = `${Math.max(0, game.time / modes[game.mode].time * 100)}%`; $('#distance').textContent = game.distance > 0 ? `${game.distance}칸 남음` : '유령이 닿았어요!';
  const button = $('#flashlight-button'); button.disabled = !game.flashlight || game.locked; button.textContent = game.flashlight ? '🔦 손전등 사용 (유령 퇴치)' : '🔦 손전등 없음'; button.classList.toggle('ready', game.flashlight && !game.locked);
  const type = ghostTypes[game.ghostType]; $('#ghost-name').textContent = type.name; $('#boss-hits').textContent = game.ghostType === 'boss' ? `봉인까지 정답 ${game.bossHits}/${type.hits}` : '';
}

// 4칸 길 위에서 유령을 부드럽게 이동시킵니다.
function moveGhost() { const start = window.innerWidth <= 600 ? 8 : 13, end = window.innerWidth <= 600 ? 92 : 87; const percent = start + ((4 - Math.max(0, game.distance)) / 4) * (end - start); $('#ghost').style.left = `calc(${percent}% - 40px)`; }

// 제한 시간이 끝나면 유령의 공격을 실행합니다.
function startTimer() { clearInterval(game.timerId); game.time = modes[game.mode].time; game.timerId = setInterval(() => { game.time -= .1; updateHud(); if (game.time <= 0) fail('시간이 다 됐어요!'); }, 100); }
function nextQuestion() { game.locked = false; $('#answer-input').value = ''; makeQuestion(); updateHud(); startTimer(); $('#answer-input').focus(); }

// 유령을 빛 효과와 함께 없애고 새 유령을 생성합니다.
function vanishGhost(message) {
  game.locked = true; clearInterval(game.timerId); $('#message').textContent = message;
  const ghost = $('#ghost'), effect = $('#vanish-effect'), pos = ghost.getBoundingClientRect(); effect.style.left = `${pos.left + pos.width / 2 - 45}px`; effect.style.top = `${pos.top + pos.height / 2 - 45}px`; effect.classList.remove('show'); void effect.offsetWidth; effect.classList.add('show'); ghost.classList.add('vanishing');
  setTimeout(() => { game.distance = 4; game.ghostType = chooseGhost(); game.bossHits = 0; ghost.className = `ghost ${game.ghostType}`; moveGhost(); nextQuestion(); }, 800);
}

// 정답이면 HP를 1 회복하고, 보스는 4번 맞혀야 사라집니다.
function correct() {
  if (game.locked) return; clearInterval(game.timerId); game.locked = true; game.score += 100 + game.stage * 20; game.streak += 1; game.hp = Math.min(5, game.hp + 1);
  if (game.ghostType === 'boss') { game.bossHits += 1; if (game.bossHits < 4) { game.stage += 1; $('#message').textContent = `정답! HP를 회복했어요. 보스 봉인 ${game.bossHits}/4`; setTimeout(nextQuestion, 650); return; } }
  game.stage += 1;
  // 정답을 맞힐 때 35% 확률로 한 번 쓰는 손전등을 얻습니다.
  if (!game.flashlight && Math.random() < .35) { game.flashlight = true; vanishGhost('정답! HP를 회복하고 손전등을 얻었어요!'); }
  else vanishGhost('정답! 빛과 함께 유령이 사라집니다!');
}

// 오답이면 유령 종류에 맞게 1·2·3칸 이동합니다. 닿으면 HP만 1 감소합니다.
function fail(message) {
  if (game.locked) return; game.locked = true; clearInterval(game.timerId); game.streak = 0; const type = ghostTypes[game.ghostType]; game.distance -= type.move; $('#message').textContent = `${message} ${type.name}이(가) ${type.move}칸 다가옵니다!`; updateHud(); moveGhost();
  if (game.distance <= 0) setTimeout(hitPlayer, 1050); else setTimeout(nextQuestion, 1100);
}

// 유령이 플레이어에게 닿아도 바로 게임 오버가 아닌 HP 1칸만 줄어듭니다.
function hitPlayer() {
  game.hp -= 1;
  if (game.hp <= 0) { gameOver(); return; }
  $('#message').textContent = `유령에게 닿았어요! HP가 줄었습니다. 남은 HP: ${game.hp}`;
  game.distance = 4; game.ghostType = chooseGhost(); game.bossHits = 0; $('#ghost').className = `ghost ${game.ghostType}`; moveGhost(); updateHud(); setTimeout(nextQuestion, 900);
}

// 손전등은 가지고 있을 때 한 번만 누를 수 있고, 즉시 유령을 없앱니다.
function useFlashlight() { if (!game.flashlight || game.locked) return; game.flashlight = false; vanishGhost('손전등 빛! 유령이 자동으로 사라졌습니다!'); }

// 게임 종료 시 이번 점수와 최고 기록을 localStorage에 저장합니다.
function gameOver() { clearInterval(game.timerId); const best = records(); localStorage.setItem('ghostQuizLastScore', game.score); if (game.score > best.score) localStorage.setItem('ghostQuizBestScore', game.score); if (game.stage > best.stage) localStorage.setItem('ghostQuizBestStage', game.stage); showRecords(); $('#final-result').innerHTML = `이번 점수 <b>${game.score}</b>점 · 도달 단계 <b>${game.stage}</b><br>유령에게 5번 공격받아 HP가 모두 없어졌어요.`; showScreen('#gameover-screen'); }

// 선택한 난이도로 모든 값을 처음 상태로 되돌리고 게임을 시작합니다.
function startGame(mode) { game = { mode, score: 0, stage: 1, streak: 0, hp: 5, distance: 4, answer: '', time: modes[mode].time, timerId: null, locked: false, flashlight: false, ghostType: 'normal', bossHits: 0 }; showScreen('#play-screen'); $('#ghost').className = 'ghost normal'; moveGhost(); $('#message').textContent = '유령이 다가오기 전에 문제를 푸세요.'; nextQuestion(); }

// 버튼과 정답 입력 폼에 동작을 연결합니다.
$('#show-difficulty').addEventListener('click', () => showScreen('#difficulty-screen')); $('#back-button').addEventListener('click', () => showScreen('#start-screen')); document.querySelectorAll('.difficulty').forEach((button) => button.addEventListener('click', () => startGame(button.dataset.mode)));
$('#answer-form').addEventListener('submit', (event) => { event.preventDefault(); const typed = $('#answer-input').value.trim().toLowerCase().replace(/\s/g, ''), expected = String(game.answer).toLowerCase().replace(/\s/g, ''); if (!typed || game.locked) return; typed === expected ? correct() : fail(`“${$('#answer-input').value}”는 정답이 아니에요!`); });
$('#flashlight-button').addEventListener('click', useFlashlight); $('#restart-button').addEventListener('click', () => startGame(game.mode)); $('#home-button').addEventListener('click', () => { clearInterval(game.timerId); showRecords(); showScreen('#start-screen'); }); window.addEventListener('resize', moveGhost); showRecords();
