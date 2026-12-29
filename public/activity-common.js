/*
 * Shared rules and UI helpers for the four cybersecurity activities.
 * Loaded as a classic script so the existing inline activity scripts can use it.
 */
(function (root) {
  'use strict';

  const SCORING = Object.freeze({
    video_completion: 50,
    quiz_correct: 20,
    question_count: 5,
    max_score: 150,
  });

  // One palette and one threshold table for every activity.
  const SECURITY_LEVELS = Object.freeze([
    { name: 'Beginner', threshold: 0, color: '#4ecdc4', icon: '🔓', bgColor: 'rgba(78, 205, 196, 0.2)' },
    { name: 'Aware', threshold: 30, color: '#ffd93d', icon: '⚠️', bgColor: 'rgba(255, 217, 61, 0.2)' },
    { name: 'Cautious', threshold: 60, color: '#6bcf7f', icon: '🛡️', bgColor: 'rgba(107, 207, 127, 0.2)' },
    { name: 'Secure', threshold: 90, color: '#00ffff', icon: '🔐', bgColor: 'rgba(0, 255, 255, 0.2)' },
    { name: 'Expert', threshold: 120, color: '#45b7d1', icon: '👑', bgColor: 'rgba(69, 183, 209, 0.2)' },
    { name: 'Guardian', threshold: 150, color: '#ff00ff', icon: '🚀', bgColor: 'rgba(255, 0, 255, 0.2)' },
  ].map((level) => Object.freeze(level)));

  const QUESTION_COUNT = SCORING.question_count;
  const MAX_SCORE = SCORING.max_score;

  function clampScore(score) {
    const numericScore = Number(score);
    if (!Number.isFinite(numericScore)) return 0;
    return Math.max(0, Math.min(MAX_SCORE, numericScore));
  }

  function getLevelForScore(score) {
    const normalizedScore = clampScore(score);
    for (let index = SECURITY_LEVELS.length - 1; index >= 0; index -= 1) {
      if (normalizedScore >= SECURITY_LEVELS[index].threshold) {
        return SECURITY_LEVELS[index];
      }
    }
    return SECURITY_LEVELS[0];
  }

  function getScorePercentage(score) {
    return (clampScore(score) / MAX_SCORE) * 100;
  }

  function isValidQuestion(question) {
    return Boolean(
      question &&
      typeof question.question === 'string' &&
      question.question.trim() &&
      Array.isArray(question.options) &&
      question.options.length >= 2
    );
  }

  function questionKey(question) {
    return JSON.stringify([
      question.question,
      question.options,
      Number(question.correct) || 0,
    ]);
  }

  function uniqueQuestions(pool) {
    if (!Array.isArray(pool)) return [];
    const seen = new Set();
    return pool.filter((question) => {
      if (!isValidQuestion(question)) return false;
      const key = questionKey(question);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function shuffle(items, random = Math.random) {
    const result = items.slice();
    for (let index = result.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(random() * (index + 1));
      [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
    }
    return result;
  }

  function attemptSignature(questions) {
    return JSON.stringify(questions.map(questionKey));
  }

  /*
   * Build exactly five unique questions for an attempt.
   * Admin pools with five or more questions are sampled without replacement.
   * Smaller pools are topped up from the activity's built-in fallback pool.
   * The previous signature is used to avoid repeating the same attempt order.
   */
  function selectQuizQuestions(adminPool, fallbackPool, previousSignature = '') {
    const adminQuestions = uniqueQuestions(adminPool);
    const fallbackQuestions = uniqueQuestions(fallbackPool);
    let requiredQuestions = [];
    let source;

    if (adminQuestions.length >= QUESTION_COUNT) {
      source = adminQuestions;
    } else {
      // Keep every valid admin question when topping up a short pool.
      requiredQuestions = adminQuestions;
      source = adminQuestions.slice();
      const sourceKeys = new Set(source.map(questionKey));
      fallbackQuestions.forEach((question) => {
        const key = questionKey(question);
        if (!sourceKeys.has(key)) {
          source.push(question);
          sourceKeys.add(key);
        }
      });
    }

    if (source.length < QUESTION_COUNT) return [];

    let selected;
    if (requiredQuestions.length > 0) {
      const requiredKeys = new Set(requiredQuestions.map(questionKey));
      const remaining = source.filter((question) => !requiredKeys.has(questionKey(question)));
      selected = requiredQuestions.concat(
        shuffle(remaining).slice(0, QUESTION_COUNT - requiredQuestions.length)
      );
      selected = shuffle(selected);
    } else {
      selected = shuffle(source).slice(0, QUESTION_COUNT);
    }

    // Randomness can occasionally repeat an attempt. Retry, then rotate as a
    // deterministic final safeguard so consecutive attempts are not identical.
    if (previousSignature && attemptSignature(selected) === previousSignature) {
      for (let attempt = 0; attempt < 12; attempt += 1) {
        let candidate;
        if (requiredQuestions.length > 0) {
          const requiredKeys = new Set(requiredQuestions.map(questionKey));
          const remaining = source.filter((question) => !requiredKeys.has(questionKey(question)));
          candidate = shuffle(
            requiredQuestions.concat(
              shuffle(remaining).slice(0, QUESTION_COUNT - requiredQuestions.length)
            )
          );
        } else {
          candidate = shuffle(source).slice(0, QUESTION_COUNT);
        }
        if (attemptSignature(candidate) !== previousSignature) {
          selected = candidate;
          break;
        }
      }
    }

    if (previousSignature && attemptSignature(selected) === previousSignature && selected.length > 1) {
      selected = selected.slice(1).concat(selected[0]);
    }

    return selected;
  }

  function readPreviousAttempt(storageKey) {
    try {
      return root.sessionStorage ? root.sessionStorage.getItem(storageKey) || '' : '';
    } catch (error) {
      return '';
    }
  }

  function writePreviousAttempt(storageKey, signature) {
    try {
      if (root.sessionStorage) root.sessionStorage.setItem(storageKey, signature);
    } catch (error) {
      // Storage can be disabled; in-memory randomization still works.
    }
  }

  function createQuizManager(fallbackQuestions, activityId) {
    const fallback = uniqueQuestions(fallbackQuestions);
    const storageKey = `ogdcl_quiz_attempt_${activityId || 'activity'}`;
    let adminPool = [];
    let previousSignature = readPreviousAttempt(storageKey);

    return {
      setPool(pool) {
        adminPool = uniqueQuestions(pool);
      },
      nextAttempt() {
        const selected = selectQuizQuestions(adminPool, fallback, previousSignature);
        if (selected.length === QUESTION_COUNT) {
          previousSignature = attemptSignature(selected);
          writePreviousAttempt(storageKey, previousSignature);
        }
        return selected;
      },
      getPool() {
        return adminPool.length >= QUESTION_COUNT ? adminPool.slice() : fallback.slice();
      },
    };
  }

  /*
   * Self-paced "Next" control shown after answering a question. Replaces
   * fixed auto-advance timers: the learner reads the explanation (and, on a
   * wrong answer, which option was correct) for as long as needed, then
   * clicks to move on. Double-click safe: first click disables the button.
   */
  function createQuizNextButton({ isLast = false, onAdvance } = {}) {
    if (typeof document === 'undefined') return null;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quiz-next-button';
    button.textContent = isLast ? 'See Results →' : 'Next Question →';
    button.style.cssText =
      'display:block;margin:22px auto 0;padding:14px 30px;font-size:1.05rem;font-weight:700;' +
      'color:#06202b;background:linear-gradient(135deg,#4ecdc4,#00b4d8);border:none;' +
      'border-radius:999px;cursor:pointer;box-shadow:0 6px 18px rgba(0,180,216,0.35);';
    button.addEventListener('mouseenter', () => { button.style.opacity = '0.9'; });
    button.addEventListener('mouseleave', () => { button.style.opacity = '1'; });
    button.addEventListener('click', () => {
      if (button.disabled) return;
      button.disabled = true;
      button.style.opacity = '0.6';
      if (typeof onAdvance === 'function') onAdvance();
    });
    return button;
  }

  function getElement(id) {
    return typeof document === 'undefined' ? null : document.getElementById(id);
  }

  function updateScoreVisual(score) {
    const level = getLevelForScore(score);
    const scoreElement = getElement('userScore');
    const levelIcon = getElement('levelIcon');
    const levelName = getElement('levelName');
    const scoreDisplay = typeof document === 'undefined' ? null : document.querySelector('.score-display');

    if (scoreElement) {
      scoreElement.textContent = clampScore(score);
      scoreElement.style.color = level.color;
      scoreElement.style.textShadow = `0 0 10px ${level.color}`;
    }
    if (levelIcon) levelIcon.textContent = level.icon;
    if (levelName) {
      levelName.textContent = level.name;
      levelName.style.color = level.color;
    }
    if (scoreDisplay) {
      scoreDisplay.style.background = level.bgColor;
      scoreDisplay.style.borderColor = level.color;
    }
    return level;
  }

  function updateProgressBar(score) {
    const progressBar = getElement('progressBar') || getElement('scoreProgressBar');
    if (progressBar) progressBar.style.width = `${getScorePercentage(score)}%`;
  }

  function animateScoreIncrease() {
    const scoreElement = getElement('userScore');
    if (!scoreElement) return;
    scoreElement.style.transform = 'scale(1.3)';
    scoreElement.style.transition = 'transform 0.4s ease';
    setTimeout(() => {
      scoreElement.style.transform = 'scale(1)';
    }, 400);
  }

  function setQuizAvailability(videoWatched) {
    const startButton = getElement('startQuizBtn');
    if (startButton) {
      startButton.disabled = !videoWatched;
      startButton.textContent = videoWatched
        ? 'Start Quiz'
        : '🔒 Watch the video to start quiz';
    }

    const claimButton = getElement('claimVideoBtn');
    if (claimButton) {
      claimButton.disabled = true;
      claimButton.classList.toggle('completed', Boolean(videoWatched));
      claimButton.textContent = videoWatched
        ? '✅ 50 Video Marks Awarded!'
        : '⏳ Watch the Video to Unlock the Quiz';
      if (videoWatched) {
        claimButton.style.background = 'linear-gradient(45deg, #2ec4b6, #20bf6b)';
        claimButton.style.borderColor = '#2ec4b6';
        claimButton.style.color = '#ffffff';
        claimButton.style.cursor = 'default';
      }
    }
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function showModal({ id, icon, title, marks = '', subtitle = '', message, buttonText, color, duration }) {
    if (typeof document === 'undefined') return null;

    // Only one centered activity modal should be visible at a time.
    document.querySelectorAll('.cyber-activity-modal').forEach((modal) => modal.remove());

    const modal = document.createElement('div');
    modal.id = id;
    modal.className = 'cyber-activity-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', `${id}-title`);
    modal.style.cssText = `
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      background: linear-gradient(45deg, ${color}, ${color}aa);
      color: white;
      padding: 40px 50px;
      border-radius: 25px;
      z-index: 20000;
      text-align: center;
      box-shadow: 0 25px 80px rgba(0,0,0,0.7);
      backdrop-filter: blur(20px);
      border: 3px solid ${color};
      animation: modalAppear 0.5s ease-out;
      max-width: 450px;
      width: calc(100% - 32px);
      box-sizing: border-box;
    `;
    modal.innerHTML = `
      <div style="font-size: 5rem; margin-bottom: 20px;">${escapeHtml(icon)}</div>
      <h2 id="${id}-title" style="margin-bottom: 15px; font-size: 2rem;">${escapeHtml(title)}</h2>
      ${marks ? `<div style="background: rgba(255,255,255,0.2); padding: 15px; border-radius: 15px; margin: 20px 0;"><p style="font-size: 1.8rem; font-weight: bold; margin: 0;">${escapeHtml(marks)}</p></div>` : ''}
      ${subtitle ? `<p style="margin-bottom: 20px; font-size: 1.8rem; font-weight: bold;">${escapeHtml(subtitle)}</p>` : ''}
      <p style="font-size: 0.95rem; opacity: 0.9;">${escapeHtml(message)}</p>
      <button type="button" style="background: rgba(255,255,255,0.2); border: 2px solid rgba(255,255,255,0.4); color: white; padding: 12px 25px; border-radius: 25px; cursor: pointer; font-weight: 600; margin-top: 15px;">${escapeHtml(buttonText)}</button>
    `;
    document.body.appendChild(modal);

    const close = () => modal.remove();
    modal.querySelector('button').addEventListener('click', close);
    setTimeout(() => {
      if (document.body.contains(modal)) modal.remove();
    }, duration);
    return modal;
  }

  function showVideoCompletion(score) {
    const level = getLevelForScore(score);
    return showModal({
      id: 'videoCompletionModal',
      icon: '🎓',
      title: 'Training Complete!',
      marks: `+${SCORING.video_completion} Marks`,
      message: `You are now ${level.name} Level. Take the quiz to earn ${SCORING.quiz_correct * QUESTION_COUNT} more marks!`,
      buttonText: 'Continue',
      color: '#00b4d8',
      duration: 8000,
    });
  }

  function showLevelUpNotification(level, score) {
    if (!level) return null;
    if (typeof root.gtag === 'function') {
      root.gtag('event', 'level_up', {
        event_category: 'achievement',
        event_label: level.name,
        value: clampScore(score),
      });
    }
    return showModal({
      id: 'levelUpModal',
      icon: level.icon,
      title: 'LEVEL UP!',
      subtitle: `You've reached ${level.name} Level`,
      message: `Total Score: ${clampScore(score)}/${MAX_SCORE} marks`,
      buttonText: 'Continue Learning',
      color: level.color,
      duration: 10000,
    });
  }

  function showNotification(message, type = 'info') {
    if (typeof document === 'undefined') return;
    const colors = {
      info: 'linear-gradient(45deg, #4ecdc4, #45b7d1)',
      success: 'linear-gradient(45deg, #96ceb4, #4ecdc4)',
      warning: 'linear-gradient(45deg, #ffeaa7, #fab1a0)',
      error: 'linear-gradient(45deg, #ff6b6b, #ee5a52)',
    };
    const notification = document.createElement('div');
    notification.className = 'cyber-activity-notification';
    notification.style.cssText = `
      position: fixed;
      top: 140px;
      right: 30px;
      background: ${colors[type] || colors.info};
      color: white;
      padding: 20px 30px;
      border-radius: 20px;
      z-index: 15000;
      animation: slideInNotification 0.7s ease-out;
      box-shadow: 0 10px 30px rgba(0,0,0,0.4);
      max-width: 380px;
      font-weight: 500;
      backdrop-filter: blur(15px);
      border: 2px solid rgba(255,255,255,0.3);
      font-size: 0.95rem;
    `;
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:flex-start;gap:12px;';
    const text = document.createElement('span');
    text.style.flex = '1';
    text.textContent = message;
    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.textContent = '×';
    closeButton.setAttribute('aria-label', 'Close notification');
    closeButton.style.cssText = 'background:none;border:none;color:white;font-size:20px;cursor:pointer;opacity:0.7;padding:0;';
    closeButton.addEventListener('click', () => notification.remove());
    row.append(text, closeButton);
    notification.appendChild(row);
    document.body.appendChild(notification);
    setTimeout(() => notification.remove(), 5000);
  }

  // ---- Shared MP4 / YouTube completion binding ----
  let videoObserver = null;
  let youtubeReadyHandlerInstalled = false;

  function notifyVideoEnded(source) {
    if (typeof root.awardVideoMarks === 'function') root.awardVideoMarks(source);
  }

  function bindNativeVideo(video) {
    if (!video || video.dataset.cyberVideoBound === 'true') return;
    video.dataset.cyberVideoBound = 'true';
    video.addEventListener('ended', () => notifyVideoEnded('mp4'));
  }

  function bindYoutubeIframe(iframe) {
    if (
      !iframe ||
      iframe.dataset.cyberYoutubeBound === 'true' ||
      !iframe.getAttribute('src') ||
      !root.YT ||
      typeof root.YT.Player !== 'function'
    ) return;

    iframe.dataset.cyberYoutubeBound = 'true';
    try {
      // The player is intentionally retained by the YouTube API/iframe.
      new root.YT.Player(iframe, {
        events: {
          onStateChange(event) {
            if (event.data === 0) notifyVideoEnded('youtube');
          },
        },
      });
    } catch (error) {
      delete iframe.dataset.cyberYoutubeBound;
      console.warn('Unable to initialize the training YouTube player.', error);
    }
  }

  function installYoutubeReadyHandler() {
    if (youtubeReadyHandlerInstalled) return;
    youtubeReadyHandlerInstalled = true;
    const previousHandler = root.onYouTubeIframeAPIReady;
    root.onYouTubeIframeAPIReady = function () {
      if (typeof previousHandler === 'function') previousHandler();
      initializeVideoPlayer();
    };
  }

  function requestYoutubeApi() {
    if (root.YT && typeof root.YT.Player === 'function') return;
    installYoutubeReadyHandler();
    if (typeof document === 'undefined') return;
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      document.head.appendChild(script);
    }
  }

  function initializeVideoPlayer() {
    if (typeof document === 'undefined') return;
    const container = document.querySelector('.video-container');
    if (!container) return;

    const nativeVideo = container.querySelector('video#trainingVideo');
    if (nativeVideo) bindNativeVideo(nativeVideo);

    const iframe = container.querySelector('iframe#trainingVideoIframe');
    if (iframe && iframe.getAttribute('src')) {
      if (root.YT && typeof root.YT.Player === 'function') {
        bindYoutubeIframe(iframe);
      } else {
        requestYoutubeApi();
      }
    }

    if (!videoObserver && typeof root.MutationObserver === 'function') {
      videoObserver = new root.MutationObserver(initializeVideoPlayer);
      videoObserver.observe(container, { childList: true, subtree: true });
    }
  }

  if (typeof document !== 'undefined') {
    installYoutubeReadyHandler();
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initializeVideoPlayer);
    } else {
      initializeVideoPlayer();
    }
  }

  root.CyberActivity = Object.freeze({
    SCORING,
    SECURITY_LEVELS,
    clampScore,
    getLevelForScore,
    getScorePercentage,
    selectQuizQuestions,
    createQuizManager,
    createQuizNextButton,
    updateScoreVisual,
    updateProgressBar,
    animateScoreIncrease,
    setQuizAvailability,
    showVideoCompletion,
    showLevelUpNotification,
    showNotification,
    initializeVideoPlayer,
  });
})(typeof window !== 'undefined' ? window : globalThis);
