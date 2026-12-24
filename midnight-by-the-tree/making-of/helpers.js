/* Shared by the page's other scripts. All of them are plain scripts, because browsers don't load modules from disk. */
window.makingOf = (() => {
  const byId = (id) => document.getElementById(id);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];

  /**
   * Draws an SVG chart at its real size, and again whenever that changes, so its lettering is never scaled.
   *
   * @param id - The svg element's id
   * @param draw - Called with the element, its width and its height
   */
  function chart(id, draw) {
    const svg = byId(id);
    const redraw = () => {
      const width = svg.clientWidth || 300;
      const height = svg.clientHeight || 100;
      svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
      draw(svg, width, height);
    };
    redraw();
    new ResizeObserver(redraw).observe(svg);
  }

  /** Runs a function once, shortly before an element scrolls into view, so what it loads is ready in time. */
  function whenNear(element, run) {
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        run();
      },
      { rootMargin: '1400px' },
    );
    observer.observe(element);
  }

  return { byId, all, chart, whenNear };
})();
