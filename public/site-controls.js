(() => {
    const MUSIC_TRACK_URL = '/audio/aura-farming-phonk.mp3';
    const THEME_STORAGE_KEY = 'lordfarhan-neon-theme';
    const THEMES = [
        { id: 'pink', label: 'Pink' },
        { id: 'cyan', label: 'Cyan' },
        { id: 'violet', label: 'Violet' },
        { id: 'lime', label: 'Lime' },
        { id: 'blue', label: 'Blue' },
        { id: 'amber', label: 'Amber' },
        { id: 'red', label: 'Red' },
        { id: 'mint', label: 'Mint' },
        { id: 'gold', label: 'Gold' },
    ];

    const controls = document.createElement('div');
    controls.className = 'site-controls';
    controls.innerHTML = `
        <section class="site-controls__player" id="auraPlayer" aria-label="Aura farming phonk music player" hidden>
            <div class="site-controls__player-head">
                <span>AURA FARMING PHONK</span>
                <span class="site-controls__player-links">
                    <a href="${MUSIC_TRACK_URL}" download="aura-farming-phonk.mp3">Download</a>
                    <button class="site-controls__close" id="closeAuraPlayer" type="button" aria-label="Close music player">&times;</button>
                </span>
            </div>
            <audio class="site-controls__audio" id="auraAudio" controls loop preload="auto" autoplay aria-label="Play or pause aura farming phonk">
                <source src="${MUSIC_TRACK_URL}" type="audio/mpeg">
            </audio>
            <p class="site-controls__player-hint" id="auraPlayerHint">Autoplay is attempted. If your browser blocks sound, press Play above.</p>
        </section>
        <div class="site-controls__actions">
            <button class="site-controls__button" id="neonThemeToggle" type="button" title="Cycle neon color palette">
                <i class="fas fa-lightbulb" aria-hidden="true"></i><span id="neonThemeLabel">Neon: Pink</span>
            </button>
            <button class="site-controls__button" id="auraMusicToggle" type="button" aria-expanded="false" aria-controls="auraPlayer">
                <i class="fas fa-music" aria-hidden="true"></i><span id="auraMusicLabel">Play Aura Phonk</span>
            </button>
        </div>
    `;
    document.body.appendChild(controls);

    const themeButton = controls.querySelector('#neonThemeToggle');
    const themeLabel = controls.querySelector('#neonThemeLabel');
    const musicButton = controls.querySelector('#auraMusicToggle');
    const musicLabel = controls.querySelector('#auraMusicLabel');
    const player = controls.querySelector('#auraPlayer');
    const audio = controls.querySelector('#auraAudio');
    const playerHint = controls.querySelector('#auraPlayerHint');
    const closeMusicButton = controls.querySelector('#closeAuraPlayer');

    function getThemeIndex(themeId) {
        const index = THEMES.findIndex((themeItem) => themeItem.id === themeId);
        return index < 0 ? 0 : index;
    }

    let themeIndex = 0;
    try {
        themeIndex = getThemeIndex(localStorage.getItem(THEME_STORAGE_KEY));
    } catch {
        // The color cycle still works on this page if browser storage is unavailable.
    }

    function applyTheme() {
        const theme = THEMES[themeIndex];
        const nextTheme = THEMES[(themeIndex + 1) % THEMES.length];
        document.body.dataset.neonTheme = theme.id;
        themeButton.setAttribute('aria-label', `Current neon color: ${theme.label}. Switch to ${nextTheme.label}.`);
        themeButton.title = `Current: ${theme.label}. Tap to switch to ${nextTheme.label}.`;
        themeLabel.textContent = `Neon: ${theme.label}`;
        const themeColor = getComputedStyle(document.body).getPropertyValue('--pink').trim();
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeColor || '#ff2d95');
        try {
            localStorage.setItem(THEME_STORAGE_KEY, theme.id);
        } catch {
            // Keep the selected palette for the current page.
        }
    }

    function syncMusicLabel() {
        musicLabel.textContent = audio.paused ? 'Play Aura Phonk' : 'Pause Aura Phonk';
        musicButton.setAttribute('aria-label', audio.paused ? 'Play aura farming phonk' : 'Pause aura farming phonk');
    }

    async function startMusic() {
        player.hidden = false;
        musicButton.setAttribute('aria-expanded', 'true');
        try {
            await audio.play();
            playerHint.textContent = 'Now playing — use the controls above to pause or adjust volume.';
        } catch {
            playerHint.textContent = 'Autoplay was blocked by your browser. Press Play in the audio controls above.';
        }
        syncMusicLabel();
    }

    function openMusicPlayer() {
        player.hidden = false;
        musicButton.setAttribute('aria-expanded', 'true');
    }

    function closeMusicPlayer() {
        audio.pause();
        player.hidden = true;
        musicButton.setAttribute('aria-expanded', 'false');
        syncMusicLabel();
    }

    themeButton.addEventListener('click', () => {
        themeIndex = (themeIndex + 1) % THEMES.length;
        applyTheme();
    });

    musicButton.addEventListener('click', () => {
        if (player.hidden) {
            openMusicPlayer();
            void startMusic();
            return;
        }
        if (audio.paused) {
            void startMusic();
            return;
        }
        closeMusicPlayer();
    });

    audio.addEventListener('play', syncMusicLabel);
    audio.addEventListener('pause', syncMusicLabel);
    closeMusicButton.addEventListener('click', closeMusicPlayer);
    applyTheme();
    openMusicPlayer();
    void startMusic();
})();
