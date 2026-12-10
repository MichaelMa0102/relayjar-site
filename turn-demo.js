'use strict';

(() => {
  const demo = document.getElementById('turn-demo');
  if (!demo) return;

  const holdButton = demo.querySelector('#training-hold');
  const lidInput = demo.querySelector('#training-lid');
  const resetButton = demo.querySelector('#training-reset');
  const score = demo.querySelector('#training-score');
  const status = demo.querySelector('#training-status');
  const lidValue = demo.querySelector('#training-cap-value');
  const coreValue = demo.querySelector('#training-core-value');
  const visual = demo.querySelector('#training-visual');
  const assistInputs = demo.querySelectorAll('input[name="assist"]');
  if (!holdButton || !lidInput || !resetButton || !score || !status || !lidValue || !coreValue || !visual) return;

  const target = 60;
  const coreLimit = 8;
  // Illustrative motion only. These ratios are neither measured nor predictions of prototype performance.
  const coreFollow = {
    low: { held: 0.11, free: 0.84 },
    medium: { held: 0.065, free: 0.60 },
    high: { held: 0.025, free: 0.32 }
  };
  const latchedPhases = new Set(['counted', 'followed', 'unheld', 'incomplete']);
  const cues = {
    en: {
      ready: 'Start by selecting Hold with the lid at 0°.',
      held: 'Jar held. Turn the lid toward 60°.',
      turning: 'Keep holding as you turn the lid toward 60°.',
      followed: 'The core followed the lid. Return to 0°, then start with the jar held.',
      unheld: 'Hold the jar at 0° before turning. Return to the start and try again.',
      incomplete: 'The lid returned before the target. Release Hold to try again.',
      counted: count => `Repetition ${count} counted. Return to 0° and release Hold.`,
      angle: value => `${value} degrees`
    },
    zh: {
      ready: '罐盖在 0° 时，先点「稳住罐身」。',
      held: '罐身已稳住。把罐盖拧向 60°。',
      turning: '保持握稳，把罐盖拧向 60°。',
      followed: '罐芯跟着盖转了。先回到 0°，再握稳重试。',
      unheld: '拧盖前先在 0° 握稳罐身。请回到起点再试。',
      incomplete: '还没拧到目标就回位了。请先松手再试。',
      counted: count => `已计入第 ${count} 次动作。请回到 0° 并松手。`,
      angle: value => `${value} 度`
    }
  };

  let held = false;
  let repetitions = 0;
  let phase = 'ready';

  function update() {
    const lid = lidInput.valueAsNumber;
    const selected = demo.querySelector('input[name="assist"]:checked')?.value;
    const factor = coreFollow[selected] || coreFollow.medium;
    const core = Math.round(lid * (held ? factor.held : factor.free));

    if (latchedPhases.has(phase)) {
      if (lid === 0 && !held) phase = 'ready';
    } else if (lid === 0) {
      if (!held) phase = 'ready';
      else phase = phase === 'turning' ? 'incomplete' : 'held';
    } else if (core > coreLimit) {
      phase = 'followed';
    } else if (!held || phase === 'ready') {
      phase = 'unheld';
    } else if (lid >= target) {
      repetitions += 1;
      phase = 'counted';
    } else {
      phase = 'turning';
    }

    const language = document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
    const messages = cues[language];
    holdButton.setAttribute('aria-pressed', String(held));
    lidInput.setAttribute('aria-valuetext', messages.angle(lid));
    lidValue.textContent = `${lid}°`;
    coreValue.textContent = `${core}°`;
    visual.style.setProperty('--lid-angle', `${lid}deg`);
    visual.style.setProperty('--core-angle', `${core}deg`);
    visual.dataset.phase = phase;
    visual.dataset.held = String(held);

    const count = String(repetitions);
    if (score.textContent !== count) score.textContent = count;
    const cue = phase === 'counted' ? messages.counted(repetitions) : messages[phase];
    if (status.textContent !== cue) status.textContent = cue;
  }

  holdButton.addEventListener('click', () => {
    held = !held;
    update();
  });
  lidInput.addEventListener('input', update);
  assistInputs.forEach(input => input.addEventListener('change', update));
  document.addEventListener('relay-language-change', update);
  resetButton.addEventListener('click', () => {
    held = false;
    lidInput.value = '0';
    update();
  });

  score.setAttribute('aria-live', 'off');
  lidInput.value = '0';
  update();
})();
