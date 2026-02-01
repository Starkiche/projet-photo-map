export const checkLuhnAlgorithm = (value: string): boolean => {
  const SIREN_SIZE = 9
  let bal = 0
  let total = 0
  // https://fr.wikipedia.org/wiki/Syst%C3%A8me_d%27identification_du_r%C3%A9pertoire_des_entreprises#Calcul_et_validit%C3%A9_d'un_num%C3%A9ro_SIREN[3]
  for (let i = SIREN_SIZE - 1; i >= 0; i--) {
    const step = (value.charCodeAt(i) - 48) * (bal + 1)
    total += step > 9 ? step - 9 : step
    bal = 1 - bal
  }
  return total % 10 == 0
}
