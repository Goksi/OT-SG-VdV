/**
 * Every user-facing string in the app (Serbian Cyrillic). Components import from here only;
 * no UI copy lives anywhere else.
 */
export const strings = {
  common: {
    close: 'Затвори',
    save: 'Сачувај',
    retry: 'Покушај поново',
    loadError: 'Подаци се не могу учитати. Покушајте поново.',
    staleError: 'Освежавање није успело. Приказани подаци можда нису ажурни.',
  },
  errors: {
    UNKNOWN: 'Дошло је до грешке. Покушајте поново.',
  },
} as const
