// Changement de page d'une liste d'Explorer : la page (#main) remonte en haut de la liste (sous la
// barre du haut), en douceur.
export const scrollMainTo = (element: HTMLElement | null) => {
  const main = document.getElementById('main')
  if (!main || !element) return
  const top = element.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop - 24
  main.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
}
