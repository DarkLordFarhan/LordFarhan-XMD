(() => {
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
        <div class="site-controls__actions">
            <button class="site-controls__button" id="neonThemeToggle" type="button" title="Cycle neon color palette">
                <i class="fas fa-lightbulb" aria-hidden="true"></i><span id="neonThemeLabel">Neon: Pink</span>
            </button>
        </div>
    `;
    document.body.appendChild(controls);

    const themeButton = controls.querySelector('#neonThemeToggle');
    const themeLabel = controls.querySelector('#neonThemeLabel');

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

    themeButton.addEventListener('click', () => {
        themeIndex = (themeIndex + 1) % THEMES.length;
        applyTheme();
    });

    applyTheme();
})();
