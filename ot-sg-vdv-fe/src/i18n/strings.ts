import type { ErrorCode, FieldErrorCode } from '@/types/api'

/**
 * Every user-facing string in the app (Serbian Cyrillic). Components import from here only;
 * no UI copy lives anywhere else.
 */
export const strings = {
  common: {
    close: 'Затвори',
    notifications: 'Обавештења',
    closeNotification: 'Затвори обавештење',
    save: 'Сачувај',
    cancel: 'Откажи',
    retry: 'Покушај поново',
    loadError: 'Подаци се не могу учитати. Покушајте поново.',
    staleError: 'Освежавање није успело. Приказани подаци можда нису ажурни.',
  },
  app: {
    name: 'Од врата до врата',
    org: 'Општински тим Стари град',
    logoAlt: 'Студенти Старог града',
    underConstruction: 'Ова страница је у изради.',
  },
  nav: {
    label: 'Главна навигација',
    activists: 'Активисти',
    actions: 'Акције',
    users: 'Корисници',
    pendingCount: (n: number) => `На чекању: ${n}`,
  },
  auth: {
    logout: 'Одјави се',
    pendingBadge: 'Чека одобрење',
    pendingText: 'Ваш налог чека одобрење администратора.',
    checkAgain: 'Провери поново',
    googleUnavailable: 'Пријава преко Google-а тренутно није доступна. Покушајте поново касније.',
  },
  users: {
    title: 'Корисници',
    filterLabel: 'Филтер по статусу',
    filters: { ALL: 'Сви', PENDING: 'На чекању', ACTIVE: 'Активни', SUSPENDED: 'Суспендовани' },
    roles: { COORDINATOR: 'Координатор', ADMINISTRATOR: 'Администратор' },
    pendingBadge: 'Чека одобрење',
    suspendedBadge: 'Суспендован',
    empty: 'Нема корисника за изабрани филтер.',
    approve: 'Одобри',
    reject: 'Одбиј',
    promote: 'Унапреди у администратора',
    suspend: 'Суспендуј',
    reactivate: 'Врати приступ',
    confirmSuspendTitle: 'Суспендовати корисника?',
    confirmSuspendText: (name: string) => `${name} више неће моћи да користи апликацију док му не вратите приступ.`,
    done: {
      approve: 'Корисник је одобрен.',
      reject: 'Захтев је одбијен.',
      promote: 'Корисник је унапређен у администратора.',
      suspend: 'Корисник је суспендован.',
      reactivate: 'Приступ је враћен.',
    },
  },
  /** One message per backend ErrorCode (contract §C2), plus the UNKNOWN fallback. */
  errors: {
    INTERNAL: 'Дошло је до грешке на серверу. Покушајте поново.',
    VALIDATION_FAILED: 'Проверите унете податке.',
    NOT_FOUND: 'Тражени податак не постоји или је обрисан.',
    UNAUTHENTICATED: 'Пријавите се поново.',
    ACCOUNT_SUSPENDED: 'Ваш налог је суспендован.',
    FORBIDDEN: 'Немате дозволу за ову радњу.',
    GOOGLE_TOKEN_INVALID: 'Пријава преко Google налога није успела. Покушајте поново.',
    PHONE_TAKEN: 'Активиста са овим бројем телефона већ постоји.',
    EMAIL_TAKEN: 'Активиста са овим имејлом већ постоји.',
    ACTION_FINISHED: 'Акција је завршена и више се не може мењати.',
    TEAM_NOT_EMPTY: 'Тим није празан. Прво преместите чланове.',
    NOT_SIGNED_UP: 'Активиста није пријављен за ову смену.',
    TEAM_NOT_IN_SHIFT: 'Тим не припада овој смени.',
    ACTIVIST_NOT_FOUND: 'Неки од изабраних активиста више не постоје.',
    INVALID_USER_TRANSITION: 'Ова промена није могућа за тренутни статус корисника.',
    CANNOT_SUSPEND_ADMIN: 'Администратор не може бити суспендован.',
    UNKNOWN: 'Дошло је до грешке. Покушајте поново.',
  } satisfies Record<ErrorCode | 'UNKNOWN', string>,
  /** One message per backend FieldErrorCode (contract §C2). */
  fieldErrors: {
    REQUIRED: 'Обавезно поље.',
    TOO_LONG: 'Унос је предугачак.',
    EMAIL_INVALID: 'Неисправна имејл адреса.',
    PHONE_INVALID: 'Неисправан број телефона.',
    OUT_OF_RANGE: 'Вредност није дозвољена.',
  } satisfies Record<FieldErrorCode, string>,
} as const
