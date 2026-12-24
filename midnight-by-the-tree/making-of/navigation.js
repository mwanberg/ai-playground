/* The section menu, and the picture rows that scroll sideways on a phone. */
{
  const { byId, all } = window.makingOf;

  // The menu marks the section being read, and scrolls itself to keep that link in view on a narrow screen
  const menu = document.querySelector('.menu');
  const linkFor = new Map(all('a', menu).map((link) => [byId(link.hash.slice(1)), link]));
  const reading = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const link = linkFor.get(target);
        if (isIntersecting) {
          link.setAttribute('aria-current', 'true');
          menu.scrollLeft = link.offsetLeft - (menu.clientWidth - link.offsetWidth) / 2;
        } else link.removeAttribute('aria-current');
      }
    },
    { rootMargin: '-30% 0px -69% 0px' }, // Leaves a thin band near the top of the screen, which one section crosses at a time
  );
  for (const section of linkFor.keys()) reading.observe(section);

  // A row that scrolls has to take focus, or the keyboard can't scroll it. One that fits would be an empty Tab stop
  const updateRow = (row) => {
    if (row.scrollWidth > row.clientWidth) {
      row.tabIndex = 0;
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', row.dataset.label);
    } else for (const name of ['tabindex', 'role', 'aria-label']) row.removeAttribute(name);
  };
  const rowSizes = new ResizeObserver((entries) => entries.forEach(({ target }) => updateRow(target)));
  for (const row of all('.trio')) rowSizes.observe(row);
}
