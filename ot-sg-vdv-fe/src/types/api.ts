// TypeScript mirrors of the contract's DTOs (§C4.1). Dates are yyyy-MM-dd strings,
// timestamps ISO-8601 UTC strings, ids numbers; null fields arrive as null.

export type ErrorCode =
  | 'INTERNAL'
  | 'VALIDATION_FAILED'
  | 'NOT_FOUND'
  | 'UNAUTHENTICATED'
  | 'ACCOUNT_SUSPENDED'
  | 'FORBIDDEN'
  | 'GOOGLE_TOKEN_INVALID'
  | 'PHONE_TAKEN'
  | 'EMAIL_TAKEN'
  | 'ACTION_FINISHED'
  | 'TEAM_NOT_EMPTY'
  | 'NOT_SIGNED_UP'
  | 'TEAM_NOT_IN_SHIFT'
  | 'ACTIVIST_NOT_FOUND'
  | 'INVALID_USER_TRANSITION'
  | 'CANNOT_SUSPEND_ADMIN'
  | 'ACCREDITATION_NOT_ORDERABLE'

export type FieldErrorCode = 'REQUIRED' | 'TOO_LONG' | 'EMAIL_INVALID' | 'PHONE_INVALID' | 'OUT_OF_RANGE'

export type UserRole = 'COORDINATOR' | 'ADMINISTRATOR'
export type UserStatus = 'PENDING' | 'ACTIVE' | 'SUSPENDED'
export type ActivistType = 'STUDENT' | 'CITIZEN'
export type Gender = 'MALE' | 'FEMALE'
export type ActionStatus = 'ACTIVE' | 'FINISHED'

export interface MeResponse {
  id: number
  email: string
  displayName: string
  role: UserRole
  status: Exclude<UserStatus, 'SUSPENDED'>
}

export interface UserResponse {
  id: number
  email: string
  displayName: string
  role: UserRole
  status: UserStatus
  createdAt: string
}

export type Accreditation = 'NOT_ORDERED' | 'ORDERED' | 'MADE' | 'GIVEN'

export interface ActivistRequest {
  firstName: string
  lastName: string
  email: string | null
  phone: string
  trainingCompleted: boolean
  accreditation: Accreditation
  whatsappJoined: boolean
  type: ActivistType
  facultyOrProfession: string | null
  gender: Gender
}

export interface ActivistSummary {
  id: number
  firstName: string
  lastName: string
  phone: string
  type: ActivistType
  gender: Gender
  facultyOrProfession: string | null
  trainingCompleted: boolean
  accreditation: Accreditation
  whatsappJoined: boolean
  actionCount: number
}

export interface ParticipationView {
  actionId: number
  actionName: string
  actionDate: string
  shiftCount: number
  shifts: { shiftNumber: number; teamNumber: number }[]
}

export interface ActivistDetail extends ActivistSummary {
  email: string | null
  participations: ParticipationView[]
}

export interface PageResponse<T> {
  items: T[]
  page: number
  size: number
  totalElements: number
  hasNext: boolean
}

export interface ActivistRef {
  id: number
  firstName: string
  lastName: string
  phone: string
  type: ActivistType
  gender: Gender
  deleted: boolean
  accreditation: Accreditation
}

export interface ActionRequest {
  name: string
  date: string
  location: string
  shiftCount: 1 | 2
}

export interface ActionSummary {
  id: number
  name: string
  date: string
  location: string
  status: ActionStatus
  shiftCount: number
  signupCount: number
}

export interface TeamView {
  id: number
  number: number
  materialGiven: boolean
  buildingTagGiven: boolean
  members: ActivistRef[]
}

export interface ShiftView {
  id: number
  number: number
  signups: ActivistRef[]
  teams: TeamView[]
}

export interface ActionDetail {
  id: number
  name: string
  date: string
  location: string
  status: ActionStatus
  finishedAt: string | null
  shifts: ShiftView[]
}

export interface ImportMatch {
  line: string
  activist: ActivistRef
  alreadySignedUp: boolean
}

export interface ImportAmbiguous {
  line: string
  candidates: { activist: ActivistRef; alreadySignedUp: boolean }[]
}

export interface ImportNotFound {
  line: string
  kind: 'PHONE' | 'NAME'
  phone?: string | null
  firstName?: string | null
  lastName?: string | null
}

export interface ImportPreview {
  matched: ImportMatch[]
  ambiguous: ImportAmbiguous[]
  notFound: ImportNotFound[]
}

export interface ProblemFieldError {
  field: string
  code: string
}

export interface VersionResponse {
  version: string
}

export interface ExportHistoryEntry {
  id: number
  /** Null when the user who exported has since been deleted. */
  userDisplayName: string | null
  /** ISO-8601 UTC instant. */
  exportedAt: string
  onlyWithActions: boolean
  succeeded: boolean
}

/** One activist in the shared accreditation order draft. */
export interface DraftEntry {
  activistId: number
  firstName: string
  lastName: string
  facultyOrProfession: string | null
  type: ActivistType
}
