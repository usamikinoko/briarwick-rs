import { preference, rememberUsage } from './usage.svelte'

export const dashboardPrefs = {
  get auto(): boolean {
    return preference.dashboardAuto
  },
  set auto(next: boolean) {
    rememberUsage({ dashboardAuto: next })
  },
  get cards(): boolean {
    return preference.dashCards
  },
  set cards(next: boolean) {
    rememberUsage({ dashCards: next })
  },
  get recent(): boolean {
    return preference.dashRecent
  },
  set recent(next: boolean) {
    rememberUsage({ dashRecent: next })
  },
  get heat(): boolean {
    return preference.dashHeat
  },
  set heat(next: boolean) {
    rememberUsage({ dashHeat: next })
  },
  get none(): boolean {
    return !preference.dashCards && !preference.dashRecent && !preference.dashHeat
  }
}
