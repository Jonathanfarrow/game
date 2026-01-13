export interface AppearanceChoice {
  name: string
  hair: number
  hairColor: number
}

let current: AppearanceChoice = { name: '', hair: 0, hairColor: 0 }
const listeners: Array<(a: AppearanceChoice) => void> = []

export function setAppearance(a: AppearanceChoice): void {
  current = a
  for (const l of listeners) l(current)
}

export function getAppearance(): AppearanceChoice {
  return current
}

export function onAppearanceChange(cb: (a: AppearanceChoice) => void): () => void {
  listeners.push(cb)
  return () => {
    const i = listeners.indexOf(cb)
    if (i >= 0) listeners.splice(i, 1)
  }
}


