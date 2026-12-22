/* Runs before the page is drawn, so the plain version never flashes up first */
(function () {
    const root = document.documentElement;
    root.classList.add('js');
    try { if (document.createElement('canvas').getContext('webgl2')) root.classList.add('gl'); } catch { /* plain page */ }
    // If the 3D never arrives, show the plain page instead of an empty space
    setTimeout(() => { if (!root.classList.contains('ready')) root.classList.remove('gl'); }, 8000);
})();
