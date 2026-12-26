// File: public/activity-lock.js
// Enforces global and per-activity locking & synchronizes dynamic videos and MCQs from Admin Portal

(function() {
    const ACTIVITY_CONFIG = {
        'mfa-week': {
            id: 'activity_1',
            name: 'Activity 1: Generative AI Awareness'
        },
        'social-engineering-week': {
            id: 'activity_2',
            name: 'Activity 2: Digital Security Essentials'
        },
        'phishing-week': {
            id: 'activity_3',
            name: 'Activity 3: Cyber Threat Awareness'
        },
        'privacy-week': {
            id: 'activity_4',
            name: "Activity 4: Protecting OGDCL's Digital Assets"
        },
        'index': {
            id: 'index',
            name: 'Index: Overview'
        }
    };

    const path = window.location.pathname.toLowerCase();
    let currentActivity = null;

    for (const [key, cfg] of Object.entries(ACTIVITY_CONFIG)) {
        if (path.includes(key)) {
            currentActivity = cfg;
            break;
        }
    }

    if (!currentActivity && (path === '' || path === '/' || path.endsWith('/index.html') || path.endsWith('index'))) {
        currentActivity = ACTIVITY_CONFIG['index'];
    }

    if (!currentActivity) return;

    function injectLockStyles() {
        const id = 'ogdcl-activity-lock-styles';
        if (document.getElementById(id)) return;

        const style = document.createElement('style');
        style.id = id;
        style.textContent = `
            #adminSiteLockBanner {
                position: fixed;
                top: 0; left: 0; right: 0;
                z-index: 99999;
                background: linear-gradient(90deg, #1c0000 0%, #3b0000 50%, #1c0000 100%);
                border-bottom: 2px solid #ef4444;
                box-shadow: 0 4px 24px rgba(239,68,68,0.4);
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 14px;
                padding: 14px 24px;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                animation: lockSlideDown 0.4s cubic-bezier(0.16,1,0.3,1) both;
            }
            @keyframes lockSlideDown {
                from { transform: translateY(-100%); opacity: 0; }
                to   { transform: translateY(0);     opacity: 1; }
            }
            #adminSiteLockBanner .lock-icon {
                font-size: 20px;
                animation: lockPulse 2s ease-in-out infinite;
            }
            @keyframes lockPulse {
                0%, 100% { opacity: 1; transform: scale(1); }
                50%      { opacity: 0.6; transform: scale(0.92); }
            }
            #adminSiteLockBanner .lock-badge {
                background: rgba(239,68,68,0.2);
                border: 1px solid rgba(239,68,68,0.5);
                border-radius: 100px;
                padding: 4px 12px;
                font-size: 0.72rem;
                font-weight: 700;
                text-transform: uppercase;
                letter-spacing: 1.2px;
                color: #fca5a5;
                white-space: nowrap;
            }
            #adminSiteLockBanner .lock-msg {
                color: #fecaca;
                font-size: 0.9rem;
                font-weight: 500;
                text-align: center;
            }
            body.activity-locked {
                padding-top: 58px !important;
            }
            body.activity-locked .weeks-buttons a,
            body.activity-locked button[onclick*="showRandomTip"],
            body.activity-locked .start-button,
            body.activity-locked .quiz-button,
            body.activity-locked .option-btn,
            body.activity-locked .quiz-option,
            body.activity-locked .name-input-section button,
            body.activity-locked .name-input-section input,
            body.activity-locked .video-container video,
            body.activity-locked .video-container,
            body.activity-locked button[onclick*="startQuiz"],
            body.activity-locked button[onclick*="submitAnswer"],
            body.activity-locked button[onclick*="handleAnswer"],
            body.activity-locked button[onclick*="resetQuiz"],
            body.activity-locked button[onclick*="downloadCertificate"],
            body.activity-locked button[onclick*="generateCertificate"],
            body.activity-locked .quiz-section,
            body.activity-locked #name-input-section,
            body.activity-locked #quiz-content {
                pointer-events: none !important;
                opacity: 0.45 !important;
                filter: grayscale(0.7) !important;
                cursor: not-allowed !important;
            }
            .activity-locked-overlay {
                position: fixed;
                inset: 0;
                background: rgba(10,5,15,0.5);
                z-index: 9000;
                pointer-events: none;
                backdrop-filter: blur(1.5px);
                animation: overlayFade 0.5s ease both;
            }
            @keyframes overlayFade {
                from { opacity: 0; }
                to   { opacity: 1; }
            }
            .nav-item-locked {
                opacity: 0.45 !important;
                filter: grayscale(0.7) !important;
                cursor: not-allowed !important;
            }
        `;
        document.head.appendChild(style);
    }

    function showLockBanner(isGlobal) {
        injectLockStyles();
        document.body.classList.add('activity-locked');

        // Stop video playback if running
        const vid = document.getElementById('trainingVideo') || document.querySelector('video');
        if (vid) {
            try { vid.pause(); } catch(e) {}
        }

        let banner = document.getElementById('adminSiteLockBanner');
        const lockMessage = isGlobal
            ? 'All platform activities have been temporarily locked by the administrator.'
            : `${currentActivity.name} has been temporarily locked by the administrator.`;

        if (banner) {
            const msgEl = banner.querySelector('.lock-msg');
            if (msgEl) msgEl.textContent = lockMessage;
            return;
        }

        banner = document.createElement('div');
        banner.id = 'adminSiteLockBanner';
        banner.innerHTML = `
            <span class="lock-icon">🔒</span>
            <span class="lock-badge">Module Locked</span>
            <span class="lock-msg">${lockMessage}</span>
        `;
        document.body.insertBefore(banner, document.body.firstChild);

        if (!document.querySelector('.activity-locked-overlay')) {
            const overlay = document.createElement('div');
            overlay.className = 'activity-locked-overlay';
            document.body.appendChild(overlay);
        }
    }

    function removeLockBanner() {
        document.body.classList.remove('activity-locked');
        const banner = document.getElementById('adminSiteLockBanner');
        if (banner) banner.remove();
        const overlay = document.querySelector('.activity-locked-overlay');
        if (overlay) overlay.remove();
    }

    function lockClickHandler(e) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof showNotification === 'function') {
            showNotification('🔒 This activity is currently locked by the administrator.', 'error');
        } else {
            alert('🔒 This activity is currently locked by the administrator.');
        }
    }

    function updateNavLocks(activityLocks) {
        const pageLookup = {
            activity_1: { page: 'mfa-week.html', label: 'Activity 1: Generative AI Awareness' },
            activity_2: { page: 'social-engineering-week.html', label: 'Activity 2: Digital Security Essentials' },
            activity_3: { page: 'phishing-week.html', label: 'Activity 3: Cyber Threat Awareness' },
            activity_4: { page: 'privacy-week.html', label: "Activity 4: Protecting OGDCL's Digital Assets" }
        };

        Object.entries(activityLocks).forEach(([actId, isLocked]) => {
            const target = pageLookup[actId];
            if (!target) return;

            document.querySelectorAll(`a[href*="${target.page}"], .dropdown-item[onclick*="${target.page}"]`).forEach(el => {
                const textEl = el.querySelector('.week-num') || el;
                const existingTag = el.querySelector('.lock-tag');
                if (isLocked) {
                    el.classList.add('nav-item-locked');
                    el.title = `${target.label} is locked by the administrator`;
                    if (!existingTag && el.classList.contains('week-button')) {
                        const lockTag = document.createElement('span');
                        lockTag.className = 'lock-tag';
                        lockTag.textContent = ' 🔒';
                        textEl.appendChild(lockTag);
                    }
                    el.removeEventListener('click', lockClickHandler, true);
                    el.addEventListener('click', lockClickHandler, true);
                } else {
                    el.classList.remove('nav-item-locked');
                    el.title = '';
                    if (existingTag) existingTag.remove();
                    el.removeEventListener('click', lockClickHandler, true);
                }
            });
        });
    }

    // ── Dynamic Video Sync ──
    let currentLoadedVideoUrl = null;
    let currentLoadedVideoType = null;

    function ensureYoutubeApiUrl(url) {
        try {
            const parsed = new URL(url, window.location.href);
            parsed.searchParams.set('enablejsapi', '1');
            return parsed.toString();
        } catch (error) {
            return url;
        }
    }

    function syncDynamicVideo(vidCfg) {
        // Handle landing page (index) dynamic visibility, headings & video
        const landingSec = document.getElementById('landingVideoSection');
        if (landingSec) {
            const isShown = vidCfg && !(vidCfg.enabled === false || vidCfg.enabled === 'false' || vidCfg.enabled === 0 || vidCfg.enabled === '0');
            landingSec.style.display = isShown ? 'block' : 'none';
            if (!isShown) {
                const hiddenContainer = document.getElementById('landingVideoContainer');
                if (hiddenContainer && hiddenContainer.hasAttribute('data-loaded-src')) {
                    hiddenContainer.innerHTML = '';
                    hiddenContainer.removeAttribute('data-loaded-src');
                }
                return;
            }

            const titleEl = document.getElementById('landingVideoTitle');
            if (titleEl && vidCfg.title) titleEl.textContent = vidCfg.title;
            const subEl = document.getElementById('landingVideoSubtitle');
            if (subEl) {
                subEl.textContent = vidCfg.desc || '';
                subEl.style.display = vidCfg.desc ? 'block' : 'none';
            }
            const container = document.getElementById('landingVideoContainer');
            if (!container) return;

            if (!vidCfg.url || !vidCfg.url.trim()) {
                container.removeAttribute('data-loaded-src');
                container.innerHTML = `
                    <div style="padding: 60px 24px; text-align: center; background: radial-gradient(circle at center, rgba(0, 255, 255, 0.08) 0%, rgba(10, 15, 30, 0.95) 100%);">
                        <div style="font-size: 3.5rem; margin-bottom: 12px; filter: drop-shadow(0 0 16px rgba(0,255,255,0.4));">🎬</div>
                        <h3 style="font-size: 1.35rem; color: #00ffff; margin-bottom: 8px; font-weight: 600;">Featured Awareness Video</h3>
                        <p style="color: rgba(255, 255, 255, 0.75); font-size: 0.95rem; max-width: 480px; margin: 0 auto; line-height: 1.5;">This video briefing is currently being updated by the administrator. Check back shortly or explore the activities below!</p>
                    </div>
                `;
                return;
            }

            const targetUrl = vidCfg.url.trim();
            const currentSrc = container.getAttribute('data-loaded-src');
            if (currentSrc !== targetUrl) {
                container.setAttribute('data-loaded-src', targetUrl);
                const isYt = vidCfg.sourceType === 'youtube' || targetUrl.includes('youtube.com') || targetUrl.includes('youtu.be');
                if (isYt) {
                    container.innerHTML = `
                        <iframe src="${targetUrl}" title="${vidCfg.title || 'Awareness Video'}" 
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                                allowfullscreen style="width:100%;aspect-ratio:16/9;border:none;display:block;">
                        </iframe>
                    `;
                } else {
                    const posterAttr = vidCfg.poster ? `poster="${vidCfg.poster}"` : '';
                    container.innerHTML = `
                        <video id="trainingVideo" src="${targetUrl}" controls controlsList="nodownload" preload="metadata" playsinline ${posterAttr} style="width:100%;aspect-ratio:16/9;display:block;">
                            <source src="${targetUrl}" type="video/mp4">
                            Your browser does not support the video tag.
                        </video>
                    `;
                    const landingVid = container.querySelector('video');
                    if (landingVid) {
                        landingVid.addEventListener('ended', () => {
                            if (typeof window.awardVideoMarks === 'function') window.awardVideoMarks();
                        });
                    }
                }
            }
            return; // Finished handling index page, do not fall through to activity video
        }

        if (!vidCfg || !vidCfg.url) return;
        const container = document.querySelector('.video-container');
        if (!container) return;

        const targetUrl = vidCfg.url.trim();
        const targetType = vidCfg.sourceType === 'youtube' || targetUrl.includes('youtube.com') || targetUrl.includes('youtu.be')
            ? 'youtube'
            : 'mp4';

        if (currentLoadedVideoUrl === targetUrl && currentLoadedVideoType === targetType) {
            return;
        }

        currentLoadedVideoUrl = targetUrl;
        currentLoadedVideoType = targetType;

        if (targetType === 'youtube') {
            container.innerHTML = `
                <iframe id="trainingVideoIframe"
                        src="${ensureYoutubeApiUrl(targetUrl)}"
                        title="${vidCfg.title || 'Training Video'}"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowfullscreen style="width:100%;height:100%;border:none;border-radius:15px;aspect-ratio:16/9;">
                </iframe>
            `;
        } else {
            container.innerHTML = `
                <video id="trainingVideo" controls controlsList="nodownload" preload="none" playsinline poster="${vidCfg.poster || ''}" style="width:100%;border-radius:15px;display:block;">
                    <source src="${targetUrl}" type="video/mp4">
                    Your browser does not support HTML5 video streaming.
                </video>
            `;
        }

        // Rebind after every admin-driven player replacement.
        if (window.CyberActivity) {
            window.CyberActivity.initializeVideoPlayer();
        } else {
            const vid = document.getElementById('trainingVideo');
            if (vid) {
                vid.addEventListener('ended', function() {
                    if (typeof awardVideoMarks === 'function') {
                        awardVideoMarks('mp4');
                    } else if (typeof window.claimVideoDefault === 'function') {
                        window.claimVideoDefault();
                    }
                });
            }
        }
    }

    function syncSharedActivityVideo(videoCfg) {
        const section = document.getElementById('sharedActivityVideoSection');
        const container = document.getElementById('sharedActivityVideoContainer');
        if (!section || !container) return;

        const url = (videoCfg?.url || '').trim();
        const posterUrl = (videoCfg?.poster || '').trim();
        const isVisible = Boolean(videoCfg) &&
                          !(videoCfg.enabled === false || videoCfg.enabled === 'false' || videoCfg.enabled === 0 || videoCfg.enabled === '0') &&
                          Boolean(url);

        section.style.display = isVisible ? 'block' : 'none';
        const nextHero = section.nextElementSibling;
        if (nextHero && nextHero.classList.contains('hero')) {
            nextHero.style.marginTop = isVisible ? '25px' : '';
        }
        if (!isVisible) {
            container.innerHTML = '';
            container.removeAttribute('data-loaded-src');
            return;
        }

        const title = document.getElementById('sharedActivityVideoTitle');
        const paragraph = document.getElementById('sharedActivityVideoSubtitle');
        if (title) {
            title.textContent = videoCfg.title || 'Activity Video Briefing';
            title.style.display = 'block';
        }
        if (paragraph) {
            paragraph.textContent = videoCfg.desc || '';
            paragraph.style.display = videoCfg.desc ? 'block' : 'none';
        }

        if (container.getAttribute('data-loaded-src') === url) return;
        container.setAttribute('data-loaded-src', url);

        const isYt = (videoCfg.sourceType === 'youtube') || url.includes('youtube.com') || url.includes('youtu.be');
        if (isYt) {
            container.innerHTML = `
                <iframe src="${url}" title="${videoCfg.title || 'Activity Video'}" 
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                        allowfullscreen style="width:100%;aspect-ratio:16/9;border:none;display:block;">
                </iframe>
            `;
        } else {
            const posterAttr = posterUrl ? `poster="${posterUrl}"` : '';
            container.innerHTML = `
                <video controls controlsList="nodownload" preload="metadata" playsinline ${posterAttr} style="width:100%;aspect-ratio:16/9;display:block;border-radius:15px;">
                    <source src="${url}" type="video/mp4">
                    Your browser does not support HTML5 video streaming.
                </video>
            `;
        }
    }

    // ── Dynamic MCQs Sync ─-
    let lastLoadedMcqHash = null;

    function syncDynamicMcqs(mcqs) {
        if (!Array.isArray(mcqs) || mcqs.length === 0) return;

        // Keep the complete admin pool for future attempts. Do not replace an
        // array that is currently being answered by the participant.
        window.allModuleMcqsPool = mcqs;
        const hash = JSON.stringify(mcqs);
        if (hash === lastLoadedMcqHash) return;
        lastLoadedMcqHash = hash;

        if (typeof window.applyDynamicQuizQuestions === 'function') {
            window.applyDynamicQuizQuestions(mcqs, mcqs);
        }
        // Never replace window.quizQuestions here: it may be the array for an
        // attempt currently being answered. Each page selects its next attempt
        // through its quiz manager when the participant starts or retakes.
    }

    window.claimVideoDefault = function() {
        const alreadyWatched = typeof videoWatched !== 'undefined' ? videoWatched : window.videoWatched;
        if (alreadyWatched) {
            if (typeof showNotification === 'function') showNotification('Video marks already awarded!', 'info');
            return;
        }

        if (typeof videoWatched !== 'undefined') videoWatched = true;
        else window.videoWatched = true;
        if (typeof updateScore === 'function') updateScore(50, { silentLevelUp: true });
        if (typeof setQuizAvailability === 'function') setQuizAvailability();
        if (typeof showNotification === 'function') showNotification('Video Complete! You earned 50 marks!', 'success');
        if (typeof celebrateVideoCompletion === 'function') celebrateVideoCompletion();
        const btn = document.getElementById('claimVideoBtn');
        if (btn) {
            btn.disabled = true;
            btn.textContent = '✅ 50 Video Marks Awarded!';
        }
        const userName = typeof currentUserName !== 'undefined' ? currentUserName : window.currentUserName;
        if (typeof saveToDatabase === 'function' && userName) saveToDatabase();
    };

    let lastKnownLock = null;
    let isCheckingLock = false;

    async function checkLock() {
        if (isCheckingLock) return;
        isCheckingLock = true;
        try {
            const res = await fetch('/api/admin-settings', { cache: 'no-store' });
            const data = await res.json();
            if (!data.success) return;

            const isCurrentLocked = !!(data.locked || (currentActivity.id !== 'index' && data.activityLocks && data.activityLocks[currentActivity.id]));

            if (isCurrentLocked) {
                showLockBanner(data.locked);
                if (lastKnownLock === false) {
                    if (typeof showNotification === 'function') {
                        showNotification('🔒 This activity has been locked by the administrator.', 'warning');
                    }
                }
            } else {
                removeLockBanner();
                if (lastKnownLock === true) {
                    if (typeof showNotification === 'function') {
                        showNotification('🔓 This activity is now unlocked!', 'success');
                    }
                }
            }

            lastKnownLock = isCurrentLocked;

            if (data.activityLocks) {
                updateNavLocks(data.activityLocks);
            }

            // Sync dynamic module video & MCQs
            if (currentActivity && currentActivity.id !== 'index') {
                const bannerVideo = data.moduleVideos && data.moduleVideos[`${currentActivity.id}_banner`];
                if (bannerVideo) syncSharedActivityVideo(bannerVideo);
            }
            if (currentActivity && currentActivity.id) {
                if (data.moduleVideos && data.moduleVideos[currentActivity.id]) {
                    syncDynamicVideo(data.moduleVideos[currentActivity.id]);
                }
                if (data.moduleMcqs && data.moduleMcqs[currentActivity.id]) {
                    syncDynamicMcqs(data.moduleMcqs[currentActivity.id]);
                }
            }
        } catch(e) {
            console.warn('Failed to verify activity settings status:', e);
        } finally {
            isCheckingLock = false;
        }
    }

    // Initial check
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', checkLock);
    } else {
        checkLock();
    }

    // Background polling every 10 seconds only while tab is visible (tab focus checks immediately)
    setInterval(() => {
        if (document.visibilityState === 'visible') checkLock();
    }, 10000);

    // Instant check when switching tabs or window focus
    window.addEventListener('focus', checkLock);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkLock();
    });
})();
