import { ref, computed } from 'vue'

const STORAGE_KEY = 'app-theme'

const readStored = () => {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return v === 'dark' || v === 'light' ? v : null
  } catch (e) {
    return null
  }
}

const systemPrefersDark = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-color-scheme: dark)').matches

// Saved choice, else system preference, else light
const currentTheme = ref(readStored() || (systemPrefersDark() ? 'dark' : 'light'))

const applyTheme = (theme) => {
  if (theme === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark')
  } else {
    document.documentElement.removeAttribute('data-theme')
  }
}

applyTheme(currentTheme.value)

export function useTheme() {
  const isDark = computed(() => currentTheme.value === 'dark')

  const setTheme = (theme) => {
    if (theme !== 'dark' && theme !== 'light') return
    currentTheme.value = theme
    applyTheme(theme)
    try {
      localStorage.setItem(STORAGE_KEY, theme)
    } catch (e) {
      // storage unavailable; theme still applies for this session
    }
  }

  const toggleTheme = () => setTheme(isDark.value ? 'light' : 'dark')

  return {
    currentTheme: computed(() => currentTheme.value),
    isDark,
    setTheme,
    toggleTheme
  }
}
