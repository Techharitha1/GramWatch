import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import publicWorksPhoto from './assets/public-works-andhra-pradesh.png'
import './PortalPages.css'

const complaintCategories = [
  'Roads',
  'Drainage',
  'Drinking Water',
  'Streetlights',
  'Public Facilities',
  'Other',
] as const

const projectStatuses = [
  'planned',
  'in_progress',
  'completed',
  'on_hold',
  'cancelled',
] as const
type ProjectStatus = (typeof projectStatuses)[number]

const citizenSectionIds = [
  'citizen-home',
  'public-works',
  'report-a-problem',
  'track-complaint',
] as const

type PublicWorksProjectSummary = {
  public_reference: string
  project_name: string
  category: string
  location_details: string
  start_date: string
  expected_completion_date: string
  status: ProjectStatus
  is_demo: boolean
  created_at: string
  village_names: string[]
  sanctioned_budget_inr: string
  total_reported_expenditure_inr: string
  latest_progress_percentage: string | null
}

type PublicWorksProjectDetail = PublicWorksProjectSummary & {
  description: string
  contractor_name: string | null
  progress_history: Array<{
    update_date: string
    completion_percentage: number
    work_completed_description: string
    remaining_work_description: string
    created_at: string
  }>
  milestones: Array<{
    title: string
    description: string
    planned_completion_date: string
    actual_completion_date: string | null
    status: string
    created_at: string
    updated_at: string
  }>
}

type AccountabilityProjectDetail = Pick<
  PublicWorksProjectSummary,
  | 'public_reference'
  | 'project_name'
  | 'status'
  | 'sanctioned_budget_inr'
  | 'total_reported_expenditure_inr'
  | 'latest_progress_percentage'
> &
  Pick<PublicWorksProjectDetail, 'progress_history'> & {
    activity_events: Array<{
      event_type: string
      event_description: string
      created_at: string
    }>
  }

type SpeechRecognitionAlternativeLike = {
  transcript: string
}

type SpeechRecognitionResultLike =
  ArrayLike<SpeechRecognitionAlternativeLike>

type SpeechRecognitionEventLike = {
  resultIndex: number
  results: ArrayLike<SpeechRecognitionResultLike>
}

type SpeechRecognitionErrorLike = {
  error: string
}

type SpeechRecognitionLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike

type WindowWithSpeechRecognition = Window & {
  SpeechRecognition?: SpeechRecognitionConstructor
  webkitSpeechRecognition?: SpeechRecognitionConstructor
}

const backendBaseUrl =
  import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '') ||
  'http://localhost:5000'
const officerTokenKey = 'gramwatch_officer_access_token'
const officerComplaintStatuses = [
  'submitted',
  'under_review',
  'in_progress',
  'resolved',
  'rejected',
] as const
const officerComplaintDisplayStatuses = [
  ...officerComplaintStatuses,
  'closed',
] as const
type OfficerComplaintStatus =
  (typeof officerComplaintDisplayStatuses)[number]
type OfficerActionStatus = (typeof officerComplaintStatuses)[number]
type ComplaintLanguage = 'en' | 'hi' | 'te'

const officerComplaintStatusLabels: Record<OfficerComplaintStatus, string> = {
  submitted: 'Submitted',
  under_review: 'Under Review',
  in_progress: 'In Progress',
  resolved: 'Resolved',
  rejected: 'Rejected',
  closed: 'Closed',
}

function getOfficerComplaintStatusLabel(status: OfficerComplaintStatus) {
  return officerComplaintStatusLabels[status]
}

type OfficerComplaint = {
  public_reference: string
  category: string
  description: string
  location_details: string
  status: OfficerComplaintStatus
  created_at: string
  project_reference: string | null
  project_name: string | null
  original_language: ComplaintLanguage
  photo_url: string | null
}

type OfficerInspection = {
  inspection_reference: string
  inspection_date: string
  field_observations: string
  discrepancy_found: boolean
  discrepancy_details: string | null
  recommended_corrective_action: string
  follow_up_required: boolean
  created_at: string
  project: {
    public_reference: string
    project_name: string
  }
  inspecting_officer: {
    employee_id: string
  }
}

type AssignedOfficerProject = {
  public_reference: string
  project_name: string
  village_names: string[]
}

type OfficerInspectionForm = {
  projectReference: string
  inspectionDate: string
  fieldObservations: string
  discrepancyFound: boolean | null
  discrepancyDetails: string
  recommendedCorrectiveAction: string
  followUpRequired: boolean | null
}

type OfficerDashboardSection =
  | 'overview'
  | 'complaints'
  | 'public-works'
  | 'inspections'
  | 'accountability'

const officerComplaintPageSize = 50
const officerComplaintTablePageSize = 20
const officerInspectionPageSize = 20

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
})

type ComplaintForm = {
  category: string
  description: string
  originalLanguage: string
  citizenMobileNumber: string
  locationDetails: string
}

type ComplaintField = keyof ComplaintForm
type ComplaintFieldErrors = Partial<Record<ComplaintField, string>>

type ComplaintReceipt = {
  public_reference: string
  status: string
}

type TrackedComplaint = {
  public_reference: string
  category: string
  description: string
  location_details: string
  status: string
  status_history: Array<{
    status: string
    timestamp: string
  }>
  project?: {
    public_reference: string
    project_name: string
  }
}

type ComplaintTrackingField = 'publicReference' | 'citizenMobileNumber'
type ComplaintTrackingErrors = Partial<
  Record<ComplaintTrackingField, string>
>

const complaintTextRequirements = {
  description: {
    minimumMeaningfulCharacters: 6,
    minimumLetters: 3,
    maximumCharacters: 5000,
  },
  locationDetails: {
    minimumMeaningfulCharacters: 4,
    minimumLetters: 2,
    maximumCharacters: 1000,
  },
} as const

const keyboardRows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm']

function createEmptyComplaintForm(): ComplaintForm {
  return {
    category: '',
    description: '',
    originalLanguage: 'te',
    citizenMobileNumber: '',
    locationDetails: '',
  }
}

function validateComplaintForm(form: ComplaintForm): ComplaintFieldErrors {
  const errors: ComplaintFieldErrors = {}

  if (!complaintCategories.some((category) => category === form.category)) {
    errors.category = 'Choose a complaint category.'
  }

  const descriptionError = validateComplaintText(
    form.description,
    'description',
  )
  if (descriptionError) {
    errors.description = descriptionError
  }

  if (
    form.originalLanguage !== 'en' &&
    form.originalLanguage !== 'te' &&
    form.originalLanguage !== 'hi'
  ) {
    errors.originalLanguage = 'Choose Telugu, Hindi, or English.'
  }

  if (!/^\+?[1-9][0-9]{6,14}$/.test(form.citizenMobileNumber.trim())) {
    errors.citizenMobileNumber =
      'Enter a valid international number, such as +919876543210.'
  }

  const locationError = validateComplaintText(
    form.locationDetails,
    'locationDetails',
  )
  if (locationError) {
    errors.locationDetails = locationError
  }

  return errors
}

function validateComplaintText(
  value: string,
  field: 'description' | 'locationDetails',
): string | null {
  const requirements = complaintTextRequirements[field]
  const trimmedValue = value.trim()
  const normalizedValue = trimmedValue.normalize('NFKC')
  const meaningfulCharacters =
    normalizedValue.match(/[\p{L}\p{N}]/gu)?.length ?? 0
  const letterCount = normalizedValue.match(/\p{L}/gu)?.length ?? 0
  const fieldLabel =
    field === 'description' ? 'Description' : 'Location details'

  if ([...trimmedValue].length > requirements.maximumCharacters) {
    return `${fieldLabel} must be ${requirements.maximumCharacters.toLocaleString('en-IN')} characters or fewer.`
  }

  if (
    meaningfulCharacters < requirements.minimumMeaningfulCharacters ||
    letterCount < requirements.minimumLetters
  ) {
    return field === 'description'
      ? 'Describe the issue with at least 6 letters or numbers in Telugu, Hindi, English, or mixed text; punctuation alone is not enough.'
      : 'Enter a location with at least 4 letters or numbers in Telugu, Hindi, English, or mixed text; punctuation alone is not enough.'
  }

  if (
    hasRepeatedCharacterSpam(normalizedValue) ||
    hasKeyboardMash(normalizedValue)
  ) {
    return field === 'description'
      ? 'Replace repeated characters or keyboard-mash text with a clear description.'
      : 'Replace repeated characters or keyboard-mash text with a clear location.'
  }

  return null
}

function hasRepeatedCharacterSpam(value: string): boolean {
  const compactValue = value.replace(/[^\p{L}\p{N}]/gu, '')
  return /([\p{L}\p{N}])\1{5,}/u.test(compactValue)
}

function hasKeyboardMash(value: string): boolean {
  const tokens = value.toLowerCase().match(/[a-z]+/g) ?? []
  const rows = keyboardRows.flatMap((row) => [
    row,
    Array.from(row).reverse().join(''),
  ])

  return tokens.some((token) =>
    rows.some((row) => {
      for (let start = 0; start <= row.length - 5; start += 1) {
        if (token.includes(row.slice(start, start + 5))) {
          return true
        }
      }
      return false
    }),
  )
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isOfficerComplaintStatus(
  value: unknown,
): value is OfficerComplaintStatus {
  return (
    typeof value === 'string' &&
    officerComplaintDisplayStatuses.some((status) => status === value)
  )
}

function isOfficerActionStatus(value: string): value is OfficerActionStatus {
  return officerComplaintStatuses.some((status) => status === value)
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

function getComplaintLanguageLabel(language: string): string {
  switch (language) {
    case 'en':
      return 'English'
    case 'hi':
      return 'Hindi'
    case 'te':
      return 'Telugu'
    default:
      return 'Not available'
  }
}

function isComplaintLanguage(value: unknown): value is ComplaintLanguage {
  return value === 'en' || value === 'hi' || value === 'te'
}

function isOfficerComplaint(value: unknown): value is OfficerComplaint {
  return (
    isRecord(value) &&
    typeof value.public_reference === 'string' &&
    typeof value.category === 'string' &&
    typeof value.description === 'string' &&
    typeof value.location_details === 'string' &&
    isOfficerComplaintStatus(value.status) &&
    typeof value.created_at === 'string' &&
    (value.project_reference === null ||
      typeof value.project_reference === 'string') &&
    (value.project_name === null || typeof value.project_name === 'string') &&
    isComplaintLanguage(value.original_language) &&
    (value.photo_url === null ||
      (typeof value.photo_url === 'string' && isHttpUrl(value.photo_url)))
  )
}

function isOfficerInspection(value: unknown): value is OfficerInspection {
  return (
    isRecord(value) &&
    typeof value.inspection_reference === 'string' &&
    typeof value.inspection_date === 'string' &&
    typeof value.field_observations === 'string' &&
    typeof value.discrepancy_found === 'boolean' &&
    (value.discrepancy_details === null ||
      typeof value.discrepancy_details === 'string') &&
    typeof value.recommended_corrective_action === 'string' &&
    typeof value.follow_up_required === 'boolean' &&
    typeof value.created_at === 'string' &&
    isRecord(value.project) &&
    typeof value.project.public_reference === 'string' &&
    typeof value.project.project_name === 'string' &&
    isRecord(value.inspecting_officer) &&
    typeof value.inspecting_officer.employee_id === 'string'
  )
}

function isAssignedOfficerProject(
  value: unknown,
): value is AssignedOfficerProject {
  return (
    isRecord(value) &&
    typeof value.public_reference === 'string' &&
    typeof value.project_name === 'string' &&
    Array.isArray(value.village_names) &&
    value.village_names.every((name) => typeof name === 'string')
  )
}

function readApiError(value: unknown): string | null {
  return isRecord(value) && typeof value.error === 'string' ? value.error : null
}

function readInspectionSubmissionError(value: unknown): string | null {
  const apiError = readApiError(value)
  if (
    apiError !== 'Validation failed' ||
    !isRecord(value) ||
    !isRecord(value.details)
  ) {
    return apiError
  }

  const details = Object.entries(value.details)
    .filter((entry): entry is [string, string] => typeof entry[1] === 'string')
    .map(([field, message]) => `${field.replace(/_/g, ' ')}: ${message}`)

  return details.length > 0 ? details.join(' ') : apiError
}

function isValidInspectionDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 1900) {
    return false
  }

  const parsedDate = new Date(`${value}T00:00:00.000Z`)
  return (
    !Number.isNaN(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === value &&
    value <= new Date().toISOString().slice(0, 10)
  )
}

function createInitialOfficerInspectionForm(): OfficerInspectionForm {
  return {
    projectReference: '',
    inspectionDate: new Date().toISOString().slice(0, 10),
    fieldObservations: '',
    discrepancyFound: null,
    discrepancyDetails: '',
    recommendedCorrectiveAction: '',
    followUpRequired: null,
  }
}

function isProjectStatus(value: unknown): value is ProjectStatus {
  return (
    typeof value === 'string' &&
    projectStatuses.some((status) => status === value)
  )
}

function isPublicWorksProjectSummary(
  value: unknown,
): value is PublicWorksProjectSummary {
  return (
    isRecord(value) &&
    typeof value.public_reference === 'string' &&
    typeof value.project_name === 'string' &&
    typeof value.category === 'string' &&
    typeof value.location_details === 'string' &&
    typeof value.start_date === 'string' &&
    typeof value.expected_completion_date === 'string' &&
    isProjectStatus(value.status) &&
    typeof value.is_demo === 'boolean' &&
    typeof value.created_at === 'string' &&
    Array.isArray(value.village_names) &&
    value.village_names.every((name) => typeof name === 'string') &&
    typeof value.sanctioned_budget_inr === 'string' &&
    typeof value.total_reported_expenditure_inr === 'string' &&
    (value.latest_progress_percentage === null ||
      typeof value.latest_progress_percentage === 'string')
  )
}

function isPublicWorksProjectSummaryList(
  value: unknown,
): value is PublicWorksProjectSummary[] {
  return (
    Array.isArray(value) && value.every(isPublicWorksProjectSummary)
  )
}

function isPublicWorksProjectDetail(
  value: unknown,
): value is PublicWorksProjectDetail {
  return (
    isRecord(value) &&
    typeof value.description === 'string' &&
    (value.contractor_name === null ||
      typeof value.contractor_name === 'string') &&
    Array.isArray(value.progress_history) &&
    value.progress_history.every(
      (update: unknown) =>
        isRecord(update) &&
        typeof update.update_date === 'string' &&
        typeof update.completion_percentage === 'number' &&
        typeof update.work_completed_description === 'string' &&
        typeof update.remaining_work_description === 'string' &&
        typeof update.created_at === 'string',
    ) &&
    Array.isArray(value.milestones) &&
    value.milestones.every(
      (milestone: unknown) =>
        isRecord(milestone) &&
        typeof milestone.title === 'string' &&
        typeof milestone.description === 'string' &&
        typeof milestone.planned_completion_date === 'string' &&
        (milestone.actual_completion_date === null ||
          typeof milestone.actual_completion_date === 'string') &&
        typeof milestone.status === 'string' &&
        typeof milestone.created_at === 'string' &&
        typeof milestone.updated_at === 'string',
    ) &&
    isPublicWorksProjectSummary(value)
  )
}

function isAccountabilityProjectDetail(
  value: unknown,
): value is AccountabilityProjectDetail {
  if (!isRecord(value)) {
    return false
  }

  const activityEvents = value.activity_events
  return (
    isPublicWorksProjectDetail(value) &&
    Array.isArray(activityEvents) &&
    activityEvents.every(
      (event: unknown) =>
        isRecord(event) &&
        typeof event.event_type === 'string' &&
        typeof event.event_description === 'string' &&
        typeof event.created_at === 'string',
    )
  )
}

function formatInrAmount(amount: string): string {
  const numericAmount = Number(amount)
  return Number.isFinite(numericAmount)
    ? inrFormatter.format(numericAmount)
    : `₹${amount}`
}

function formatProjectDate(value: string): string {
  const dateValue = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? `${value}T12:00:00Z`
    : value
  const date = new Date(dateValue)
  if (Number.isNaN(date.getTime())) {
    return 'Not available'
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(date)
}

function formatProgressPercentage(value: string | null): string {
  if (value === null) {
    return 'Not reported'
  }

  const percentage = Number(value)
  return Number.isFinite(percentage)
    ? `${new Intl.NumberFormat('en-IN', {
        maximumFractionDigits: 2,
      }).format(percentage)}%`
    : 'Not reported'
}

function isComplaintReceipt(value: unknown): value is ComplaintReceipt {
  return (
    isRecord(value) &&
    typeof value.public_reference === 'string' &&
    typeof value.status === 'string'
  )
}

function isTrackedComplaint(value: unknown): value is TrackedComplaint {
  return (
    isRecord(value) &&
    typeof value.public_reference === 'string' &&
    typeof value.category === 'string' &&
    typeof value.description === 'string' &&
    typeof value.location_details === 'string' &&
    typeof value.status === 'string' &&
    Array.isArray(value.status_history) &&
    value.status_history.every(
      (item: unknown) =>
        isRecord(item) &&
        typeof item.status === 'string' &&
        typeof item.timestamp === 'string',
    ) &&
    (value.project === undefined ||
      (isRecord(value.project) &&
        typeof value.project.public_reference === 'string' &&
        typeof value.project.project_name === 'string'))
  )
}

function getCitizenStatusLabel(status: string): string {
  const knownLabels: Record<string, string> = {
    submitted: 'Submitted',
    under_review: 'Under review',
    in_progress: 'In progress',
    resolved: 'Resolved',
    rejected: 'Rejected',
  }
  return (
    knownLabels[status] ??
    status
      .replace(/_/g, ' ')
      .replace(/(^\w|\s\w)/g, (letter) => letter.toLocaleUpperCase())
  )
}

function getCitizenStatusMeaning(status: string): string {
  switch (status) {
    case 'submitted':
      return 'GramWatch has recorded your complaint. No later status update is listed.'
    case 'under_review':
      return 'An officer has marked your complaint for review.'
    case 'in_progress':
      return 'The complaint is recorded as in progress.'
    case 'resolved':
      return 'The complaint is recorded as resolved.'
    case 'rejected':
      return 'The complaint is recorded as rejected.'
    default:
      return 'This is the status currently recorded for your complaint.'
  }
}

function getApiFieldErrors(payload: unknown): ComplaintFieldErrors {
  if (!isRecord(payload) || !isRecord(payload.details)) {
    return {}
  }

  const fieldMapping: Record<string, ComplaintField> = {
    category: 'category',
    description: 'description',
    original_language: 'originalLanguage',
    citizen_mobile_number: 'citizenMobileNumber',
    location_details: 'locationDetails',
  }
  const errors: ComplaintFieldErrors = {}

  for (const [apiField, message] of Object.entries(payload.details)) {
    const formField = fieldMapping[apiField]
    if (formField && typeof message === 'string') {
      errors[formField] = message
    }
  }

  return errors
}

function getSpeechRecognitionConstructor():
  | SpeechRecognitionConstructor
  | undefined {
  const speechWindow = window as WindowWithSpeechRecognition
  return speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
}

function getSpeechRecognitionErrorMessage(error: string): string {
  switch (error) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone access was denied. Allow access in your browser, or type your complaint.'
    case 'audio-capture':
      return 'No microphone was found. Check your device, or type your complaint.'
    case 'no-speech':
      return 'No speech was detected. Try again, or type your complaint.'
    case 'network':
      return 'Voice recognition could not connect. Try again, or type your complaint.'
    case 'language-not-supported':
      return 'Voice recognition does not support this language in your browser. You can type your complaint.'
    default:
      return 'Voice recognition stopped unexpectedly. You can continue by typing.'
  }
}

function appendRecognizedSpeech(currentText: string, transcript: string): string {
  const recognizedText = transcript.trim()
  if (!recognizedText) {
    return currentText
  }

  const separator =
    currentText.length > 0 && !/\s$/.test(currentText) ? ' ' : ''
  return `${currentText}${separator}${recognizedText}`
}

type PortalPageLayoutProps = {
  eyebrow: string
  title: string
  description: string
  children: ReactNode
  className?: string
  heroVisual?: ReactNode
  headerAction?: ReactNode
  heroId?: string
  hideHero?: boolean
}

function PortalPageLayout({
  eyebrow,
  title,
  description,
  children,
  className = '',
  heroVisual,
  headerAction,
  heroId,
  hideHero = false,
}: PortalPageLayoutProps) {
  return (
    <div className={`landing-page portal-page ${className}`}>
      <header className="site-header portal-page__header">
        <Link className="brand" to="/" aria-label="GramWatch home">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 40 40" fill="none" focusable="false">
              <path
                d="M20 35s10-10.1 10-19.2a10 10 0 1 0-20 0C10 24.9 20 35 20 35Z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M14.4 15.3c1.4-2.1 3.3-3.2 5.6-3.2s4.2 1.1 5.6 3.2c-1.4 2.1-3.3 3.2-5.6 3.2s-4.2-1.1-5.6-3.2Z"
                fill="currentColor"
              />
              <circle cx="20" cy="15.3" r="1.5" fill="#176b58" />
              <path
                d="m16.8 23 2.2 2.2 4.4-4.4"
                stroke="#a9d8b7"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="brand-name">GramWatch</span>
        </Link>
        {headerAction ?? (
          <Link className="nav-cta" to="/">
            Back to Home
          </Link>
        )}
      </header>

      <main className="portal-page__main">
        {!hideHero && (
          <section
            className="portal-page__hero"
            id={heroId}
            aria-labelledby="portal-title"
          >
            <div className="portal-page__hero-copy">
              <p className="portal-page__eyebrow">{eyebrow}</p>
              <h1 id="portal-title">{title}</h1>
              <p className="portal-page__intro">{description}</p>
            </div>
            {heroVisual}
          </section>
        )}
        {children}
      </main>

      <footer className="portal-page__footer">
        <p>Track Public Works. Verify Progress. Raise Your Voice.</p>
        <Link to="/">Return to the GramWatch homepage</Link>
      </footer>
    </div>
  )
}

type ProjectDetailPanelProps = {
  isLoading: boolean
  project?: PublicWorksProjectDetail
  error: string
  citizenView?: boolean
  onBack: () => void
  onRetry: () => void
  onReportDiscrepancy?: (
    project: Pick<PublicWorksProjectDetail, 'public_reference' | 'project_name'>,
  ) => void
}

function ProjectDetailPanel({
  isLoading,
  project,
  error,
  citizenView = false,
  onBack,
  onRetry,
  onReportDiscrepancy,
}: ProjectDetailPanelProps) {
  return (
    <section className="citizen-project-detail" aria-labelledby="project-detail-title">
      <button
        className="citizen-project-detail__back"
        type="button"
        onClick={onBack}
      >
        Back to project list
      </button>

      {isLoading && (
        <p className="citizen-projects__message" role="status">
          Loading project details…
        </p>
      )}

      {!isLoading && error && (
        <div
          className="citizen-projects__message citizen-projects__message--error"
          role="alert"
        >
          <p>{error}</p>
          <div className="citizen-project-detail__error-actions">
            <button
              className="citizen-projects__retry"
              type="button"
              onClick={onRetry}
            >
              Try again
            </button>
            <button
              className="citizen-projects__retry"
              type="button"
              onClick={onBack}
            >
              Back to project list
            </button>
          </div>
        </div>
      )}

      {!isLoading && !error && project && (
        <>
          <header className="citizen-project-detail__header">
            <div>
              <p className="citizen-project-card__category">
                {project.category}
              </p>
              <h3 id="project-detail-title">{project.project_name}</h3>
              <p className="citizen-project-card__reference">
                Reference: {project.public_reference}
              </p>
            </div>
            <span
              className={`citizen-project-card__status citizen-project-card__status--${project.status}`}
            >
              {project.status.replace(/_/g, ' ')}
            </span>
          </header>

          {project.is_demo && (
            <p className="citizen-project-detail__demo" role="note">
              Simulated Demo Data · This project record is for demonstration
              purposes.
            </p>
          )}

          <dl className="citizen-project-detail__grid">
            <div>
              <dt>Village{project.village_names.length === 1 ? '' : 's'}</dt>
              <dd>
                {project.village_names.length > 0
                  ? project.village_names.join(', ')
                  : 'Not listed'}
              </dd>
            </div>
            <div>
              <dt>Location</dt>
              <dd>{project.location_details}</dd>
            </div>
            <div>
              <dt>Sanctioned budget</dt>
              <dd>{formatInrAmount(project.sanctioned_budget_inr)}</dd>
            </div>
            <div>
              <dt>Total reported expenditure</dt>
              <dd>
                {formatInrAmount(project.total_reported_expenditure_inr)}
              </dd>
            </div>
            <div>
              <dt>Contractor</dt>
              <dd>{project.contractor_name || 'Not listed'}</dd>
            </div>
            <div>
              <dt>Start date</dt>
              <dd>{formatProjectDate(project.start_date)}</dd>
            </div>
            <div>
              <dt>Expected completion</dt>
              <dd>{formatProjectDate(project.expected_completion_date)}</dd>
            </div>
          </dl>

          <section className="citizen-project-detail__progress">
            <div>
              <h4>
                {citizenView
                  ? 'Latest reported physical progress'
                  : 'Latest physical progress'}
              </h4>
              <strong>
                {formatProgressPercentage(project.latest_progress_percentage)}
              </strong>
            </div>
            {project.latest_progress_percentage !== null &&
              Number.isFinite(Number(project.latest_progress_percentage)) && (
                <progress
                  value={Math.min(
                    100,
                    Math.max(0, Number(project.latest_progress_percentage)),
                  )}
                  max={100}
                  aria-label={`${citizenView ? 'Reported physical progress' : 'Physical progress'}: ${formatProgressPercentage(project.latest_progress_percentage)}`}
                />
              )}
          </section>
          {citizenView && (
            <p className="citizen-project-detail__progress-note">
              Progress is reported in the project record and is not
              independently verified by GramWatch.
            </p>
          )}

          <section className="citizen-project-detail__description">
            <h4>Project description</h4>
            <p>{project.description || 'No description provided.'}</p>
          </section>

          <section className="citizen-project-detail__history">
            <h4>Progress history</h4>
            {project.progress_history.length > 0 ? (
              <ol>
                {project.progress_history.map((update, index) => (
                  <li key={`${update.update_date}-${index}`}>
                    <div className="citizen-project-detail__history-heading">
                      <time dateTime={update.update_date}>
                        {formatProjectDate(update.update_date)}
                      </time>
                      <strong>
                        {formatProgressPercentage(
                          String(update.completion_percentage),
                        )}
                      </strong>
                    </div>
                    {update.work_completed_description && (
                      <p>
                        <strong>Completed:</strong>{' '}
                        {update.work_completed_description}
                      </p>
                    )}
                    {update.remaining_work_description && (
                      <p>
                        <strong>Remaining:</strong>{' '}
                        {update.remaining_work_description}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            ) : (
              <p>No progress updates have been reported.</p>
            )}
          </section>

          <section className="citizen-project-detail__milestones">
            <h4>Milestones</h4>
            {project.milestones.length > 0 ? (
              <ol>
                {project.milestones.map((milestone) => (
                  <li
                    key={`${milestone.title}-${milestone.planned_completion_date}`}
                  >
                    <div className="citizen-project-detail__history-heading">
                      <strong>{milestone.title}</strong>
                      <span>{milestone.status.replace(/_/g, ' ')}</span>
                    </div>
                    {milestone.description && <p>{milestone.description}</p>}
                    <p>
                      Planned: {formatProjectDate(milestone.planned_completion_date)}
                      {milestone.actual_completion_date
                        ? ` · Completed: ${formatProjectDate(milestone.actual_completion_date)}`
                        : ''}
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <p>No milestones have been listed.</p>
            )}
          </section>

          {onReportDiscrepancy && (
            <button
              className="citizen-project-detail__report"
              type="button"
              onClick={() => onReportDiscrepancy(project)}
            >
              Report a Discrepancy
            </button>
          )}
        </>
      )}
    </section>
  )
}

export function CitizenPage() {
  const { hash, pathname } = useLocation()
  const [form, setForm] = useState(createEmptyComplaintForm)
  const [fieldErrors, setFieldErrors] = useState<ComplaintFieldErrors>({})
  const [submissionError, setSubmissionError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [receipt, setReceipt] = useState<ComplaintReceipt | null>(null)
  const [copyMessage, setCopyMessage] = useState('')
  const [activeCitizenSection, setActiveCitizenSection] = useState('citizen-home')
  const [reportStep, setReportStep] = useState<'voice' | 'details' | 'review'>(
    'voice',
  )
  const [isTyping, setIsTyping] = useState(false)
  const submissionInProgress = useRef(false)
  const descriptionRef = useRef<HTMLTextAreaElement>(null)
  const reportSectionRef = useRef<HTMLElement>(null)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const [isListening, setIsListening] = useState(false)
  const [voiceMessage, setVoiceMessage] = useState('')
  const [trackingReference, setTrackingReference] = useState('')
  const [trackingMobileNumber, setTrackingMobileNumber] = useState('')
  const [trackingFieldErrors, setTrackingFieldErrors] =
    useState<ComplaintTrackingErrors>({})
  const [trackingError, setTrackingError] = useState('')
  const [isTracking, setIsTracking] = useState(false)
  const [trackedComplaint, setTrackedComplaint] =
    useState<TrackedComplaint | null>(null)
  const trackingInProgress = useRef(false)
  const [projects, setProjects] = useState<PublicWorksProjectSummary[]>([])
  const [projectCategories, setProjectCategories] = useState<string[]>([])
  const [projectSearch, setProjectSearch] = useState('')
  const [projectCategory, setProjectCategory] = useState('')
  const [projectStatus, setProjectStatus] = useState('')
  const [projectLoadState, setProjectLoadState] = useState<{
    requestKey: string
    error: string
  } | null>(null)
  const [projectRetryKey, setProjectRetryKey] = useState(0)
  const [selectedProjectReference, setSelectedProjectReference] = useState('')
  const [complaintProject, setComplaintProject] = useState<
    Pick<PublicWorksProjectDetail, 'public_reference' | 'project_name'> | null
  >(null)
  const [projectDetailRetryKey, setProjectDetailRetryKey] = useState(0)
  const [projectDetailLoadState, setProjectDetailLoadState] = useState<{
    requestKey: string
    project?: PublicWorksProjectDetail
    error: string
  } | null>(null)
  const complaintCategoryRef = useRef<HTMLSelectElement>(null)
  const projectRequestKey = JSON.stringify([
    projectSearch.trim(),
    projectCategory,
    projectStatus,
    projectRetryKey,
  ])
  const currentProjectLoadState =
    projectLoadState?.requestKey === projectRequestKey ? projectLoadState : null
  const isLoadingProjects = currentProjectLoadState === null
  const projectError = currentProjectLoadState?.error ?? ''
  const projectDetailRequestKey = JSON.stringify([
    selectedProjectReference,
    projectDetailRetryKey,
  ])
  const currentProjectDetailLoadState =
    projectDetailLoadState?.requestKey === projectDetailRequestKey
      ? projectDetailLoadState
      : null

  useLayoutEffect(() => {
    const targetId = hash.slice(1)
    const targetSectionId = citizenSectionIds.find(
      (sectionId) => sectionId === targetId,
    )
    const targetSection = targetSectionId
      ? document.getElementById(targetSectionId)
      : null

    if (targetSection) {
      targetSection.scrollIntoView({ behavior: 'auto', block: 'start' })
      return
    }

    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [hash, pathname])

  useEffect(() => {
    const sections = citizenSectionIds
      .map((id) => document.getElementById(id))
      .filter((section): section is HTMLElement => section !== null)
    if (sections.length === 0 || !('IntersectionObserver' in window)) {
      return
    }

    const observer = new IntersectionObserver(
      () => {
        const activationLine = window.innerHeight * 0.35
        const passedSections = sections.filter(
          (section) => section.getBoundingClientRect().top <= activationLine,
        )
        const currentSection =
          passedSections[passedSections.length - 1] ??
          sections.find((section) => section.getBoundingClientRect().bottom > 0)
        if (currentSection) {
          setActiveCitizenSection(currentSection.id)
        }
      },
      { rootMargin: '0px 0px -65% 0px', threshold: 0 },
    )

    sections.forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!selectedProjectReference) {
      return
    }

    const controller = new AbortController()
    const loadProjectDetail = async () => {
      try {
        const response = await fetch(
          `${backendBaseUrl}/api/projects/${encodeURIComponent(selectedProjectReference)}`,
          { signal: controller.signal },
        )
        if (!response.ok) {
          throw new Error('Project detail request failed.')
        }

        const payload: unknown = await response.json()
        if (!isPublicWorksProjectDetail(payload)) {
          throw new Error('Project detail response was invalid.')
        }
        if (controller.signal.aborted) {
          return
        }

        setProjectDetailLoadState({
          requestKey: projectDetailRequestKey,
          project: payload,
          error: '',
        })
      } catch {
        if (!controller.signal.aborted) {
          setProjectDetailLoadState({
            requestKey: projectDetailRequestKey,
            error:
              'Project details could not be loaded. Please try again.',
          })
        }
      }
    }

    void loadProjectDetail()
    return () => controller.abort()
  }, [
    selectedProjectReference,
    projectDetailRetryKey,
    projectDetailRequestKey,
  ])

  useEffect(() => {
    const textarea = descriptionRef.current
    if (!textarea) {
      return
    }

    textarea.style.height = 'auto'
    textarea.style.height = `${textarea.scrollHeight}px`
  }, [form.description])

  useEffect(() => {
    const controller = new AbortController()
    const parameters = new URLSearchParams({ limit: '50' })
    const trimmedSearch = projectSearch.trim()

    if (trimmedSearch) {
      parameters.set('q', trimmedSearch)
    }
    if (projectCategory) {
      parameters.set('category', projectCategory)
    }
    if (projectStatus) {
      parameters.set('status', projectStatus)
    }

    const loadProjects = async () => {
      try {
        const response = await fetch(
          `${backendBaseUrl}/api/projects?${parameters.toString()}`,
          { signal: controller.signal },
        )

        if (!response.ok) {
          throw new Error('Project request failed.')
        }

        const payload: unknown = await response.json()
        if (!isPublicWorksProjectSummaryList(payload)) {
          throw new Error('Project response was invalid.')
        }

        if (controller.signal.aborted) {
          return
        }

        const loadedProjects = payload
        setProjects(loadedProjects)
        setProjectLoadState({
          requestKey: projectRequestKey,
          error: '',
        })
        setProjectCategories((currentCategories) =>
          Array.from(
            new Set([
              ...currentCategories,
              ...loadedProjects.map((project) => project.category),
            ]),
          ).sort((first, second) => first.localeCompare(second)),
        )
      } catch {
        if (!controller.signal.aborted) {
          setProjectLoadState({
            requestKey: projectRequestKey,
            error: 'Public works projects could not be loaded. Please try again.',
          })
        }
      }
    }

    void loadProjects()

    return () => controller.abort()
  }, [
    projectSearch,
    projectCategory,
    projectStatus,
    projectRetryKey,
    projectRequestKey,
  ])

  useEffect(
    () => () => {
      recognitionRef.current?.abort()
      recognitionRef.current = null
    },
    [],
  )

  const updateField = (field: ComplaintField, value: string) => {
    setForm((currentForm) => ({ ...currentForm, [field]: value }))
    setFieldErrors((currentErrors) => {
      const nextErrors = { ...currentErrors, [field]: undefined }
      if (field === 'category') {
        nextErrors.description = undefined
      }
      return nextErrors
    })
    setSubmissionError('')
    setReceipt(null)
    setCopyMessage('')
  }

  const handleVoiceControl = () => {
    const activeRecognition = recognitionRef.current
    if (activeRecognition) {
      setVoiceMessage('Stopping listening. Your transcript will remain editable.')
      try {
        activeRecognition.stop()
      } catch {
        try {
          activeRecognition.abort()
        } catch {
          setVoiceMessage(
            'Voice input could not stop. Try Stop Listening again, or close this page.',
          )
          return
        }

        if (recognitionRef.current === activeRecognition) {
          recognitionRef.current = null
          setIsListening(false)
        }
        setVoiceMessage('Voice recognition stopped. You can continue typing.')
      }
      return
    }

    if (
      form.originalLanguage !== 'te' &&
      form.originalLanguage !== 'hi' &&
      form.originalLanguage !== 'en'
    ) {
      setVoiceMessage(
        'Choose Telugu, Hindi, or English before starting voice input.',
      )
      return
    }

    const SpeechRecognition = getSpeechRecognitionConstructor()
    if (!SpeechRecognition) {
      setVoiceMessage(
        'Voice input is not supported in this browser. You can type your complaint instead.',
      )
      return
    }

    const recognition = new SpeechRecognition()
    recognition.lang =
      form.originalLanguage === 'te'
        ? 'te-IN'
        : form.originalLanguage === 'hi'
          ? 'hi-IN'
          : 'en-IN'
    recognition.continuous = true
    recognition.interimResults = false
    recognition.onresult = (event) => {
      const transcripts: string[] = []
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const transcript = event.results[index]?.[0]?.transcript
        if (transcript) {
          transcripts.push(transcript)
        }
      }

      if (transcripts.length > 0) {
        setForm((currentForm) => ({
          ...currentForm,
          description: appendRecognizedSpeech(
            currentForm.description,
            transcripts.join(' '),
          ),
        }))
        setFieldErrors((currentErrors) => ({
          ...currentErrors,
          description: undefined,
        }))
        setSubmissionError('')
      }
    }
    recognition.onerror = (event) => {
      if (recognitionRef.current !== recognition) {
        return
      }

      recognitionRef.current = null
      setIsListening(false)
      setVoiceMessage(getSpeechRecognitionErrorMessage(event.error))
    }
    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null
        setIsListening(false)
        setVoiceMessage(
          'Listening stopped. Review or edit your transcript before submitting.',
        )
      }
    }

    recognitionRef.current = recognition
    setIsListening(true)
    setVoiceMessage(
      `Listening in ${form.originalLanguage === 'te' ? 'Telugu' : form.originalLanguage === 'hi' ? 'Hindi' : 'English'} (${recognition.lang}). Speak clearly; you can edit the transcript.`,
    )

    try {
      recognition.start()
    } catch {
      recognitionRef.current = null
      setIsListening(false)
      setVoiceMessage(
        'Voice input could not start. Check microphone permission, or type your complaint.',
      )
    }
  }

  const handleTranscriptContinue = () => {
    const descriptionError = validateComplaintText(
      form.description,
      'description',
    )
    const languageError =
      form.originalLanguage === 'en' ||
      form.originalLanguage === 'te' ||
      form.originalLanguage === 'hi'
        ? undefined
        : 'Choose Telugu, Hindi, or English.'
    setFieldErrors({
      description: descriptionError ?? undefined,
      originalLanguage: languageError,
    })
    setSubmissionError('')

    if (descriptionError || languageError) {
      return
    }

    setReportStep('details')
  }

  const handleDetailsContinue = () => {
    const validationErrors = validateComplaintForm(form)
    setFieldErrors(validationErrors)
    setSubmissionError('')

    if (Object.keys(validationErrors).length > 0) {
      return
    }

    setReportStep('review')
  }

  const handleRecordAgain = () => {
    setForm((currentForm) => ({ ...currentForm, description: '' }))
    setFieldErrors((currentErrors) => ({
      ...currentErrors,
      description: undefined,
    }))
    setSubmissionError('')
    setReceipt(null)
    setVoiceMessage('')
    setIsTyping(false)
    handleVoiceControl()
  }

  const handleComplaintSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()

    if (submissionInProgress.current || reportStep !== 'review') {
      return
    }

    const validationErrors = validateComplaintForm(form)
    setFieldErrors(validationErrors)
    setSubmissionError('')
    setReceipt(null)
    setCopyMessage('')

    if (Object.keys(validationErrors).length > 0) {
      setSubmissionError('Please correct the highlighted fields and try again.')
      setReportStep(
        validationErrors.description || validationErrors.originalLanguage
          ? 'voice'
          : 'details',
      )
      return
    }

    submissionInProgress.current = true
    setIsSubmitting(true)

    try {
      let response: Response
      try {
        response = await fetch(`${backendBaseUrl}/api/complaints`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category: form.category,
            description: form.description.trim(),
            original_language: form.originalLanguage,
            citizen_mobile_number: form.citizenMobileNumber.trim(),
            location_details: form.locationDetails.trim(),
            ...(complaintProject
              ? { project_reference: complaintProject.public_reference }
              : {}),
          }),
        })
      } catch {
        setSubmissionError(
          "Couldn't connect to GramWatch. Check your connection and try again.",
        )
        return
      }

      let payload: unknown
      try {
        payload = await response.json()
      } catch {
        setSubmissionError(
          response.status === 201
            ? 'Your complaint was accepted, but its reference could not be read. Please do not submit it again; contact support for help.'
            : 'The server returned an unreadable response. Please try again later.',
        )
        return
      }

      if (response.status === 201) {
        if (!isComplaintReceipt(payload)) {
          setSubmissionError(
            'Your complaint was accepted, but its reference could not be read. Please do not submit it again; contact support for help.',
          )
          return
        }

        setReceipt(payload)
        setForm(createEmptyComplaintForm())
        setFieldErrors({})
        setComplaintProject(null)
        setReportStep('voice')
        setIsTyping(false)
        setVoiceMessage('')
        return
      }

      if (response.status === 400) {
        const apiErrors = getApiFieldErrors(payload)
        setFieldErrors(apiErrors)
        setReportStep(
          apiErrors.description || apiErrors.originalLanguage
            ? 'voice'
            : 'details',
        )
        setSubmissionError(
          Object.keys(apiErrors).length > 0
            ? 'Please review the highlighted fields and try again.'
            : 'Please review your complaint details and try again.',
        )
        return
      }

      setSubmissionError(
        response.status >= 500
          ? 'The complaint service is temporarily unavailable. Please try again shortly.'
          : 'We could not submit your complaint. Please review your details and try again.',
      )
    } finally {
      submissionInProgress.current = false
      setIsSubmitting(false)
    }
  }

  const copyComplaintReference = async () => {
    if (!receipt) {
      return
    }

    try {
      await navigator.clipboard.writeText(receipt.public_reference)
      setCopyMessage('Reference number copied.')
    } catch {
      setCopyMessage(
        'Copy was unavailable. Select the reference number to copy it.',
      )
    }
  }

  const handleTrackComplaint = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault()
    if (trackingInProgress.current) {
      return
    }

    const publicReference = trackingReference.trim()
    const citizenMobileNumber = trackingMobileNumber.trim()
    const errors: ComplaintTrackingErrors = {}
    if (publicReference.length < 8 || publicReference.length > 64) {
      errors.publicReference =
        'Enter the complaint reference shown after submission.'
    }
    if (!/^\+?[1-9][0-9]{6,14}$/.test(citizenMobileNumber)) {
      errors.citizenMobileNumber =
        'Enter the same valid mobile number used when reporting.'
    }

    setTrackingFieldErrors(errors)
    setTrackingError('')
    setTrackedComplaint(null)
    if (Object.keys(errors).length > 0) {
      return
    }

    trackingInProgress.current = true
    setIsTracking(true)
    try {
      let response: Response
      try {
        response = await fetch(`${backendBaseUrl}/api/complaints/track`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            public_reference: publicReference,
            citizen_mobile_number: citizenMobileNumber,
          }),
        })
      } catch {
        setTrackingError(
          "Couldn't connect to GramWatch. Check your connection and try again.",
        )
        return
      }

      const payload: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        if (
          response.status === 400 &&
          isRecord(payload) &&
          isRecord(payload.details)
        ) {
          setTrackingFieldErrors({
            publicReference:
              typeof payload.details.public_reference === 'string'
                ? payload.details.public_reference
                : undefined,
            citizenMobileNumber:
              typeof payload.details.citizen_mobile_number === 'string'
                ? payload.details.citizen_mobile_number
                : undefined,
          })
        }
        setTrackingError(
          response.status === 400
            ? 'Check the highlighted details and try again.'
            : readApiError(payload) ??
                'We could not find this complaint. Check the reference and mobile number.',
        )
        return
      }

      if (!isTrackedComplaint(payload)) {
        setTrackingError(
          'The tracking service returned an unreadable response. Please try again later.',
        )
        return
      }

      setTrackedComplaint(payload)
    } finally {
      trackingInProgress.current = false
      setIsTracking(false)
    }
  }

  return (
    <PortalPageLayout
      className="portal-page--citizen"
      eyebrow="CITIZEN PORTAL · తెలుగు, हिन्दी & ENGLISH"
      title="Your Village Public Works"
      description="Learn about local projects, share a concern in Telugu, Hindi, or English, and follow what happens next. Citizen access is designed to be open to everyone, without an account."
      heroId="citizen-home"
      headerAction={
        <nav
          className="citizen-portal__navigation"
          aria-label="Citizen Portal navigation"
        >
          {[
            { id: 'citizen-home', label: 'Home' },
            { id: 'public-works', label: 'Public Works' },
            { id: 'report-a-problem', label: 'Report a Problem' },
            { id: 'track-complaint', label: 'Track Complaint' },
          ].map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className={
                activeCitizenSection === section.id
                  ? 'citizen-portal__navigation-link citizen-portal__navigation-link--active'
                  : 'citizen-portal__navigation-link'
              }
              aria-current={
                activeCitizenSection === section.id ? 'location' : undefined
              }
              onClick={() => setActiveCitizenSection(section.id)}
            >
              {section.label}
            </a>
          ))}
          <Link className="citizen-portal__home-link" to="/">
            Back to Home
          </Link>
        </nav>
      }
      heroVisual={
        <figure className="citizen-portal__hero-visual">
          <img
            src={publicWorksPhoto}
            alt="Workers and a crane at a public infrastructure project in Andhra Pradesh"
          />
        </figure>
      }
    >
      <section
        className="portal-page__content citizen-portal__content"
        aria-labelledby="citizen-actions"
      >
        <section
          className="citizen-portal__language"
          aria-labelledby="citizen-language-heading"
        >
          <div className="citizen-portal__language-copy">
            <p className="citizen-portal__language-eyebrow">LANGUAGE ACCESS</p>
            <h2
              className="citizen-portal__language-title"
              id="citizen-language-heading"
            >
              Use GramWatch in your preferred language
            </h2>
            <p>
              Speak or type in Telugu, Hindi, or English. Voice recognition
              depends on your browser; you can always type your complaint.
            </p>
          </div>
          <div
            className="citizen-portal__language-labels"
            aria-label="Available languages"
          >
            <span lang="te">తెలుగు</span>
            <span lang="hi">हिन्दी</span>
            <span>English</span>
          </div>
        </section>

        <div className="portal-page__section-heading">
          <p className="portal-page__eyebrow">MADE FOR EVERYDAY CITIZENS</p>
          <h2 id="citizen-actions">Citizen services</h2>
          <p className="citizen-portal__section-description">
            Explore local projects, share a concern, or follow a complaint’s
            progress—all in one place.
          </p>
        </div>

        <p className="citizen-portal__availability" role="note">
          Voice input requires a supported browser and microphone permission.
          You can also type your complaint at any time.
        </p>

        <div className="citizen-portal__actions">
          <article
            className="citizen-action citizen-action--discover"
            id="public-works"
          >
            <div className="citizen-action__topline">
              <span className="citizen-action__icon" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
                  <circle cx="12" cy="10" r="2.5" />
                </svg>
              </span>
              <span className="citizen-action__number">01</span>
            </div>
            <p className="citizen-action__eyebrow">FIND LOCAL PROJECTS</p>
            <h3>Discover Public Works</h3>
            <p>
              Explore project details, sanctioned amounts, spending, and
              reported progress in your village. Expenditure and physical
              progress are separate records; reported progress is not
              independently verified by GramWatch.
            </p>
            <div className="citizen-projects">
              <div className="citizen-projects__filters">
                <div className="citizen-projects__field">
                  <label htmlFor="project-search">
                    Search by project name or reference
                  </label>
                  <input
                    id="project-search"
                    type="search"
                    value={projectSearch}
                    onChange={(event) => setProjectSearch(event.target.value)}
                    placeholder="Search public works"
                  />
                </div>
                <div className="citizen-projects__filter-row">
                  <div className="citizen-projects__field">
                    <label htmlFor="project-category">Category</label>
                    <select
                      id="project-category"
                      value={projectCategory}
                      onChange={(event) =>
                        setProjectCategory(event.target.value)
                      }
                    >
                      <option value="">All categories</option>
                      {projectCategories.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="citizen-projects__field">
                    <label htmlFor="project-status">Status</label>
                    <select
                      id="project-status"
                      value={projectStatus}
                      onChange={(event) => setProjectStatus(event.target.value)}
                    >
                      <option value="">All statuses</option>
                      {projectStatuses.map((status) => (
                        <option key={status} value={status}>
                          {status.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div
                className="citizen-projects__results"
                aria-live="polite"
                aria-busy={
                  selectedProjectReference
                    ? currentProjectDetailLoadState === null
                    : isLoadingProjects
                }
              >
                {selectedProjectReference ? (
                  <ProjectDetailPanel
                    isLoading={currentProjectDetailLoadState === null}
                    project={currentProjectDetailLoadState?.project}
                    error={currentProjectDetailLoadState?.error ?? ''}
                    citizenView
                    onBack={() => setSelectedProjectReference('')}
                    onRetry={() =>
                      setProjectDetailRetryKey((currentKey) => currentKey + 1)
                    }
                    onReportDiscrepancy={(project) => {
                      setComplaintProject(project)
                      setReportStep('voice')
                      setIsTyping(false)
                      setSubmissionError('')
                      reportSectionRef.current?.focus({
                        preventScroll: true,
                      })
                      reportSectionRef.current?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'center',
                      })
                    }}
                  />
                ) : (
                  <>
                {isLoadingProjects && (
                  <p className="citizen-projects__message" role="status">
                    Loading public works projects…
                  </p>
                )}

                {!isLoadingProjects && projectError && (
                  <div className="citizen-projects__message citizen-projects__message--error" role="alert">
                    <p>{projectError}</p>
                    <button
                      className="citizen-projects__retry"
                      type="button"
                      onClick={() =>
                        setProjectRetryKey((currentKey) => currentKey + 1)
                      }
                    >
                      Try again
                    </button>
                  </div>
                )}

                {!isLoadingProjects &&
                  !projectError &&
                  projects.length === 0 && (
                    <p className="citizen-projects__message" role="status">
                      {projectSearch.trim() || projectCategory || projectStatus
                        ? 'No projects match your search or filters.'
                        : 'No public works projects are listed yet.'}
                    </p>
                  )}

                {!isLoadingProjects && !projectError && projects.length > 0 && (
                  <ul className="citizen-projects__list">
                    {projects.map((project) => {
                      const progress =
                        project.latest_progress_percentage === null
                          ? null
                          : Number(project.latest_progress_percentage)

                      return (
                        <li key={project.public_reference}>
                          <article className="citizen-project-card">
                            <div className="citizen-project-card__heading">
                              <div className="citizen-project-card__title">
                                <h4>{project.project_name}</h4>
                                <p className="citizen-project-card__reference">
                                  {project.public_reference}
                                </p>
                              </div>
                              <span
                                className={`citizen-project-card__status citizen-project-card__status--${project.status}`}
                              >
                                {project.status.replace(/_/g, ' ')}
                              </span>
                            </div>
                            <div className="citizen-project-card__meta">
                              <p className="citizen-project-card__category">
                                {project.category}
                              </p>
                              {project.is_demo && (
                                <span className="citizen-project-card__demo">
                                  Simulated Demo Data
                                </span>
                              )}
                            </div>
                            <dl className="citizen-project-card__details">
                              <div>
                                <dt>Village{project.village_names.length === 1 ? '' : 's'}</dt>
                                <dd>
                                  {project.village_names.length > 0
                                    ? project.village_names.join(', ')
                                    : 'Not listed'}
                                </dd>
                              </div>
                              <div>
                                <dt>Location</dt>
                                <dd>{project.location_details}</dd>
                              </div>
                            </dl>
                            <dl className="citizen-project-card__metrics">
                              <div>
                                <dt>Sanctioned budget</dt>
                                <dd>{formatInrAmount(project.sanctioned_budget_inr)}</dd>
                              </div>
                              <div>
                                <dt>Reported expenditure</dt>
                                <dd>
                                  {formatInrAmount(
                                    project.total_reported_expenditure_inr,
                                  )}
                                </dd>
                              </div>
                              <div className="citizen-project-card__progress">
                                <dt>Reported physical progress</dt>
                                <dd>
                                  {formatProgressPercentage(
                                    project.latest_progress_percentage,
                                  )}
                                </dd>
                                {progress !== null &&
                                  Number.isFinite(progress) && (
                                    <progress
                                      value={progress}
                                      max={100}
                                      aria-label={`Reported physical progress: ${formatProgressPercentage(project.latest_progress_percentage)}`}
                                    />
                                  )}
                              </div>
                            </dl>
                            <button
                              className="citizen-project-card__open"
                              type="button"
                              onClick={() => {
                                setComplaintProject(null)
                                setProjectDetailLoadState(null)
                                setSelectedProjectReference(
                                  project.public_reference,
                                )
                              }}
                            >
                              View project details
                            </button>
                          </article>
                        </li>
                      )
                    })}
                  </ul>
                )}
                  </>
                )}
              </div>
            </div>
          </article>

          <article
            className="citizen-action citizen-action--report"
            id="report-a-problem"
            ref={reportSectionRef}
            tabIndex={-1}
            aria-labelledby="citizen-report-heading"
          >
            <div className="citizen-action__topline">
              <span className="citizen-action__icon" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="9" y="2" width="6" height="12" rx="3" />
                  <path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-4 0h8" />
                </svg>
              </span>
              <span className="citizen-action__number">02</span>
            </div>
            <p className="citizen-action__eyebrow">SHARE A CONCERN</p>
            <h3 id="citizen-report-heading">Report a Problem</h3>
            <p>
              Speak in your language. We will turn your words into text.
            </p>
            {complaintProject && (
              <p className="portal-page__notice" role="status">
                This report will be linked to{' '}
                <strong>{complaintProject.project_name}</strong> (
                {complaintProject.public_reference}).
              </p>
            )}
            <form
              className="citizen-report__form"
              onSubmit={handleComplaintSubmit}
              noValidate
              aria-busy={isSubmitting}
            >
              <p className="citizen-report__step-label" aria-live="polite">
                {reportStep === 'voice'
                  ? 'Step 1 of 3 · Speak or type your complaint'
                  : reportStep === 'details'
                    ? 'Step 2 of 3 · Add a few details'
                    : 'Step 3 of 3 · Review before submitting'}
              </p>

              {reportStep === 'voice' && (
                <div className="citizen-report__voice-flow">
                  {isListening ? (
                    <div className="citizen-report__listening-panel">
                      <p
                        className="citizen-report__voice-message citizen-report__voice-message--listening"
                        role="status"
                        aria-live="polite"
                      >
                        <span
                          className="citizen-report__listening-dot"
                          aria-hidden="true"
                        />
                        Listening in{' '}
                        {getComplaintLanguageLabel(form.originalLanguage)}.
                        Speak clearly.
                      </p>
                      <button
                        className="citizen-report__voice-stop"
                        type="button"
                        onClick={handleVoiceControl}
                        disabled={isSubmitting}
                      >
                        Stop listening
                      </button>
                    </div>
                  ) : (
                    <div className="citizen-report__voice-control">
                      <button
                        className="citizen-report__voice-button"
                        type="button"
                        onClick={handleVoiceControl}
                        disabled={isSubmitting}
                        aria-label="Speak your complaint"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <rect x="9" y="2" width="6" height="12" rx="3" />
                          <path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-4 0h8" />
                        </svg>
                      </button>
                      <span className="citizen-report__voice-label">
                        Speak Your Complaint
                      </span>
                    </div>
                  )}

                  {!isListening && voiceMessage && (
                    <p
                      className="citizen-report__voice-message"
                      role="status"
                      aria-live="polite"
                    >
                      {voiceMessage}
                    </p>
                  )}

                  <div className="citizen-report__voice-options">
                    <div className="citizen-report__field">
                      <label htmlFor="complaint-language">
                        Voice language
                      </label>
                      <select
                        id="complaint-language"
                        value={form.originalLanguage}
                        disabled={isListening || isSubmitting}
                        onChange={(event) =>
                          updateField('originalLanguage', event.target.value)
                        }
                        required
                        aria-invalid={Boolean(fieldErrors.originalLanguage)}
                        aria-describedby={
                          fieldErrors.originalLanguage
                            ? 'complaint-language-error'
                            : 'complaint-language-hint'
                        }
                      >
                        <option value="te">Telugu (తెలుగు)</option>
                        <option value="hi">Hindi (हिन्दी)</option>
                        <option value="en">English</option>
                      </select>
                      <span
                        className="citizen-report__hint"
                        id="complaint-language-hint"
                      >
                        Telugu is selected by default. Change it if needed;
                        your words remain in the language you speak.
                      </span>
                      {fieldErrors.originalLanguage && (
                        <span
                          className="citizen-report__field-error"
                          id="complaint-language-error"
                        >
                          {fieldErrors.originalLanguage}
                        </span>
                      )}
                    </div>
                  </div>

                  {!form.description && !isTyping && !isListening && (
                    <button
                      className="citizen-report__type-link"
                      type="button"
                      onClick={() => setIsTyping(true)}
                    >
                      Type your complaint instead
                    </button>
                  )}

                  {(isTyping || Boolean(form.description)) && (
                    <div className="citizen-report__field citizen-report__description">
                      <label htmlFor="complaint-description">
                        Review and edit your complaint{' '}
                        <span aria-hidden="true">*</span>
                      </label>
                      <textarea
                        id="complaint-description"
                        ref={descriptionRef}
                        className="citizen-report__description-input"
                        value={form.description}
                        onChange={(event) =>
                          updateField('description', event.target.value)
                        }
                        rows={5}
                        maxLength={5000}
                        required
                        disabled={isListening || isSubmitting}
                        aria-invalid={Boolean(fieldErrors.description)}
                        aria-describedby={
                          fieldErrors.description
                            ? 'complaint-description-error'
                            : 'complaint-description-hint'
                        }
                      />
                      <span
                        className="citizen-report__hint"
                        id="complaint-description-hint"
                      >
                        Use at least 6 meaningful letters or numbers. Telugu,
                        Hindi, English, or mixed text is welcome.
                      </span>
                      {fieldErrors.description && (
                        <span
                          className="citizen-report__field-error"
                          id="complaint-description-error"
                        >
                          {fieldErrors.description}
                        </span>
                      )}
                      {!isListening && (
                        <div className="citizen-report__step-actions">
                          <button
                            className="citizen-report__secondary"
                            type="button"
                            onClick={handleRecordAgain}
                            disabled={isSubmitting}
                          >
                            Record again
                          </button>
                          <button
                            className="citizen-report__submit"
                            type="button"
                            onClick={handleTranscriptContinue}
                            disabled={isSubmitting}
                          >
                            Continue
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {reportStep === 'details' && (
                <div className="citizen-report__details-step">
                  <p className="citizen-report__hint">
                    Original language: {getComplaintLanguageLabel(form.originalLanguage)}
                  </p>
                  <div className="citizen-report__fields">
                    <div className="citizen-report__field">
                      <label htmlFor="complaint-category">
                        Complaint category <span aria-hidden="true">*</span>
                      </label>
                      <select
                        id="complaint-category"
                        ref={complaintCategoryRef}
                        value={form.category}
                        onChange={(event) =>
                          updateField('category', event.target.value)
                        }
                        required
                        aria-invalid={Boolean(fieldErrors.category)}
                        aria-describedby={
                          fieldErrors.category
                            ? 'complaint-category-error'
                            : undefined
                        }
                      >
                        <option value="">Choose a category</option>
                        {complaintCategories.map((category) => (
                          <option key={category} value={category}>
                            {category}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.category && (
                        <span
                          className="citizen-report__field-error"
                          id="complaint-category-error"
                        >
                          {fieldErrors.category}
                        </span>
                      )}
                    </div>

                    <div className="citizen-report__field">
                      <label htmlFor="complaint-location">
                        Village or location <span aria-hidden="true">*</span>
                      </label>
                      <textarea
                        id="complaint-location"
                        value={form.locationDetails}
                        onChange={(event) =>
                          updateField('locationDetails', event.target.value)
                        }
                        rows={3}
                        maxLength={1000}
                        required
                        aria-invalid={Boolean(fieldErrors.locationDetails)}
                        aria-describedby={
                          fieldErrors.locationDetails
                            ? 'complaint-location-error'
                            : 'complaint-location-hint'
                        }
                      />
                      <span
                        className="citizen-report__hint"
                        id="complaint-location-hint"
                      >
                        Add a village, street, landmark, or ward.
                      </span>
                      {fieldErrors.locationDetails && (
                        <span
                          className="citizen-report__field-error"
                          id="complaint-location-error"
                        >
                          {fieldErrors.locationDetails}
                        </span>
                      )}
                    </div>

                    <div className="citizen-report__field">
                      <label htmlFor="complaint-project">
                        Related public-works project (optional)
                      </label>
                      <select
                        id="complaint-project"
                        value={complaintProject?.public_reference ?? ''}
                        aria-describedby="complaint-project-hint"
                        onChange={(event) => {
                          const project = projects.find(
                            (item) =>
                              item.public_reference === event.target.value,
                          )
                          setComplaintProject(
                            project
                              ? {
                                  public_reference: project.public_reference,
                                  project_name: project.project_name,
                                }
                              : null,
                          )
                          setSubmissionError('')
                          setReceipt(null)
                        }}
                      >
                        <option value="">No project selected</option>
                        {projects.map((project) => (
                          <option
                            key={project.public_reference}
                            value={project.public_reference}
                          >
                            {project.project_name} ({project.public_reference})
                          </option>
                        ))}
                        {complaintProject &&
                          !projects.some(
                            (project) =>
                              project.public_reference ===
                              complaintProject.public_reference,
                          ) && (
                            <option value={complaintProject.public_reference}>
                              {complaintProject.project_name} (
                              {complaintProject.public_reference})
                            </option>
                          )}
                      </select>
                      <span
                        className="citizen-report__hint"
                        id="complaint-project-hint"
                      >
                        Choose a listed project if it is related. You can also
                        open a project and report directly from its details.
                      </span>
                    </div>

                    <div className="citizen-report__field">
                      <label htmlFor="complaint-mobile">
                        Mobile number <span aria-hidden="true">*</span>
                      </label>
                      <input
                        id="complaint-mobile"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        value={form.citizenMobileNumber}
                        onChange={(event) =>
                          updateField(
                            'citizenMobileNumber',
                            event.target.value,
                          )
                        }
                        maxLength={16}
                        required
                        aria-invalid={Boolean(
                          fieldErrors.citizenMobileNumber,
                        )}
                        aria-describedby={
                          fieldErrors.citizenMobileNumber
                            ? 'complaint-mobile-error'
                            : 'complaint-mobile-hint'
                        }
                      />
                      <span
                        className="citizen-report__hint"
                        id="complaint-mobile-hint"
                      >
                        Use the same number later to track your complaint.
                      </span>
                      {fieldErrors.citizenMobileNumber && (
                        <span
                          className="citizen-report__field-error"
                          id="complaint-mobile-error"
                        >
                          {fieldErrors.citizenMobileNumber}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="citizen-report__step-actions">
                    <button
                      className="citizen-report__secondary"
                      type="button"
                      onClick={() => setReportStep('voice')}
                    >
                      Back to transcript
                    </button>
                    <button
                      className="citizen-report__submit"
                      type="button"
                      onClick={handleDetailsContinue}
                    >
                      Review complaint
                    </button>
                  </div>
                </div>
              )}

              {reportStep === 'review' && (
                <div className="citizen-report__review">
                  <h4>Check your complaint before sending</h4>
                  <dl>
                    <div>
                      <dt>Original language</dt>
                      <dd lang={form.originalLanguage}>
                        {getComplaintLanguageLabel(form.originalLanguage)}
                      </dd>
                    </div>
                    <div>
                      <dt>Category</dt>
                      <dd>{form.category}</dd>
                    </div>
                    <div>
                      <dt>Complaint</dt>
                      <dd lang={form.originalLanguage}>{form.description}</dd>
                    </div>
                    <div>
                      <dt>Village or location</dt>
                      <dd>{form.locationDetails}</dd>
                    </div>
                    <div>
                      <dt>Related project</dt>
                      <dd>
                        {complaintProject
                          ? `${complaintProject.project_name} (${complaintProject.public_reference})`
                          : 'No project linked'}
                      </dd>
                    </div>
                    <div>
                      <dt>Mobile number</dt>
                      <dd>{form.citizenMobileNumber}</dd>
                    </div>
                  </dl>
                  <div className="citizen-report__step-actions">
                    <button
                      className="citizen-report__secondary"
                      type="button"
                      onClick={() => setReportStep('voice')}
                    >
                      Edit complaint text
                    </button>
                    <button
                      className="citizen-report__secondary"
                      type="button"
                      onClick={() => setReportStep('details')}
                    >
                      Edit other details
                    </button>
                  </div>
                </div>
              )}

              {submissionError && (
                <p className="citizen-report__error" role="alert">
                  {submissionError}
                </p>
              )}

              {reportStep === 'review' && (
                <button
                  className="citizen-report__submit citizen-report__submit--primary"
                  type="submit"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Submitting…' : 'Submit complaint'}
                </button>
              )}
            </form>

            {receipt && (
              <div
                className="citizen-report__receipt"
                role="status"
                aria-live="polite"
              >
                <h4>Complaint submitted</h4>
                <p>
                  Status:{' '}
                  <strong className="citizen-report__status">
                    {receipt.status.replace(/_/g, ' ')}
                  </strong>
                </p>
                <div className="citizen-report__reference-row">
                  <span>Reference number</span>
                  <strong className="citizen-report__reference">
                    {receipt.public_reference}
                  </strong>
                  <button
                    className="citizen-report__copy"
                    type="button"
                    onClick={copyComplaintReference}
                  >
                    Copy reference
                  </button>
                </div>
                {copyMessage && (
                  <p className="citizen-report__copy-message" aria-live="polite">
                    {copyMessage}
                  </p>
                )}
              </div>
            )}
          </article>

          <article
            className="citizen-action citizen-action--track"
            id="track-complaint"
          >
            <div className="citizen-action__topline">
              <span className="citizen-action__icon" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="5" y="4" width="14" height="17" rx="2" />
                  <path d="M9 4V3h6v1m-6 6h6m-6 4h3" />
                  <path d="m15 17 1.5 1.5L20 15" />
                </svg>
              </span>
              <span className="citizen-action__number">03</span>
            </div>
            <div className="citizen-tracking__intro">
              <p className="citizen-action__eyebrow">SEE WHAT HAPPENS NEXT</p>
              <h3>Track a Complaint</h3>
              <p>
                Enter your complaint reference and the registered mobile number
                used when reporting to view the latest recorded status.
              </p>
            </div>
            <form
              className="citizen-tracking__form"
              onSubmit={handleTrackComplaint}
              noValidate
              aria-busy={isTracking}
            >
              <div className="citizen-tracking__field">
                <label htmlFor="tracking-reference">
                  Complaint Reference Number <span aria-hidden="true">*</span>
                </label>
                <input
                  id="tracking-reference"
                  type="text"
                  autoComplete="off"
                  value={trackingReference}
                  onChange={(event) => {
                    setTrackingReference(event.target.value)
                    setTrackingFieldErrors((currentErrors) => ({
                      ...currentErrors,
                      publicReference: undefined,
                    }))
                    setTrackingError('')
                    setTrackedComplaint(null)
                  }}
                  maxLength={64}
                  required
                  aria-invalid={Boolean(trackingFieldErrors.publicReference)}
                  aria-describedby={
                    trackingFieldErrors.publicReference
                      ? 'tracking-reference-error'
                      : 'tracking-reference-hint'
                  }
                />
                <span
                  className="citizen-tracking__hint"
                  id="tracking-reference-hint"
                >
                  Find it in the confirmation shown after you submitted.
                </span>
                {trackingFieldErrors.publicReference && (
                  <span
                    className="citizen-tracking__field-error"
                    id="tracking-reference-error"
                  >
                    {trackingFieldErrors.publicReference}
                  </span>
                )}
              </div>
              <div className="citizen-tracking__field">
                <label htmlFor="tracking-mobile">
                  Registered Mobile Number <span aria-hidden="true">*</span>
                </label>
                <input
                  id="tracking-mobile"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={trackingMobileNumber}
                  onChange={(event) => {
                    setTrackingMobileNumber(event.target.value)
                    setTrackingFieldErrors((currentErrors) => ({
                      ...currentErrors,
                      citizenMobileNumber: undefined,
                    }))
                    setTrackingError('')
                    setTrackedComplaint(null)
                  }}
                  maxLength={16}
                  required
                  aria-invalid={Boolean(
                    trackingFieldErrors.citizenMobileNumber,
                  )}
                  aria-describedby={
                    trackingFieldErrors.citizenMobileNumber
                      ? 'tracking-mobile-error'
                      : 'tracking-mobile-hint'
                  }
                />
                <span
                  className="citizen-tracking__hint"
                  id="tracking-mobile-hint"
                >
                  Include the country code, for example +919876543210. It is
                  used only to verify your lookup.
                </span>
                {trackingFieldErrors.citizenMobileNumber && (
                  <span
                    className="citizen-tracking__field-error"
                    id="tracking-mobile-error"
                  >
                    {trackingFieldErrors.citizenMobileNumber}
                  </span>
                )}
              </div>
              {trackingError && (
                <p className="citizen-tracking__error" role="alert">
                  {trackingError}
                </p>
              )}
              <button
                className="citizen-tracking__submit"
                type="submit"
                disabled={isTracking}
              >
                {isTracking ? 'Checking complaint…' : 'Check status'}
              </button>
            </form>

            {trackedComplaint && (
              <section
                className="citizen-tracking__result"
                aria-labelledby="tracking-result-heading"
                aria-live="polite"
              >
                <h4 id="tracking-result-heading">Complaint status</h4>
                <p className="citizen-tracking__reference">
                  Reference: <strong>{trackedComplaint.public_reference}</strong>
                </p>
                <div className="citizen-tracking__current-status">
                  <span>Current recorded status</span>
                  <strong className="citizen-tracking__status">
                    {getCitizenStatusLabel(trackedComplaint.status)}
                  </strong>
                </div>
                <p className="citizen-tracking__meaning">
                  {getCitizenStatusMeaning(trackedComplaint.status)}
                </p>
                {trackedComplaint.project && (
                  <p className="citizen-tracking__project">
                    Related project:{' '}
                    <strong>
                      {trackedComplaint.project.project_name} (
                      {trackedComplaint.project.public_reference})
                    </strong>
                  </p>
                )}
                <h5>Status history</h5>
                {trackedComplaint.status_history.length > 0 ? (
                  <ol className="citizen-tracking__history">
                    {trackedComplaint.status_history.map((item, index) => (
                      <li key={`${item.timestamp}-${item.status}-${index}`}>
                        <span className="citizen-tracking__history-dot" aria-hidden="true" />
                        <strong>{getCitizenStatusLabel(item.status)}</strong>
                        <time dateTime={item.timestamp}>
                          {formatProjectDate(item.timestamp)}
                        </time>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="citizen-tracking__empty">
                    No status history is available for this complaint yet.
                  </p>
                )}
                <p className="citizen-tracking__privacy">
                  Only the status information returned by the tracking service
                  is shown here.
                </p>
              </section>
            )}
          </article>
        </div>
      </section>
    </PortalPageLayout>
  )
}

export function OfficerLandingPage() {
  return (
    <PortalPageLayout
      className="portal-page--officer-landing"
      eyebrow="OFFICIAL PORTAL / OFFICER ACCESS"
      title="Officer Access Portal"
      description="Sign in to the GramWatch officer portal."
      hideHero
      headerAction={
        <Link className="nav-cta" to="/">
          Back to Home
        </Link>
      }
    >
      <OfficerLoginPanel splitLayout showPasswordToggle />
    </PortalPageLayout>
  )
}

function OfficerLoginPanel({
  splitLayout = false,
  showPasswordToggle = false,
}: {
  splitLayout?: boolean
  showPasswordToggle?: boolean
}) {
  const navigate = useNavigate()
  const [employeeId, setEmployeeId] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isPasswordVisible, setIsPasswordVisible] = useState(false)

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoginError('')
    setIsSubmitting(true)

    try {
      const response = await fetch(`${backendBaseUrl}/api/officers/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employee_id: employeeId.trim(),
          password,
        }),
      })
      const result: unknown = await response.json().catch(() => null)

      if (!response.ok) {
        const errorMessage =
          typeof result === 'object' &&
          result !== null &&
          'error' in result &&
          typeof result.error === 'string'
            ? result.error
            : 'Unable to sign in. Please try again.'
        setLoginError(
          response.status === 401
            ? 'Invalid employee ID or password.'
            : errorMessage,
        )
        return
      }

      if (
        typeof result !== 'object' ||
        result === null ||
        !('access_token' in result) ||
        typeof result.access_token !== 'string' ||
        !result.access_token
      ) {
        setLoginError('The sign-in response was invalid. Please try again.')
        return
      }

      try {
        localStorage.setItem(officerTokenKey, result.access_token)
      } catch {
        setLoginError('Unable to save your sign-in on this device.')
        return
      }
      navigate('/officer/dashboard', { replace: true })
    } catch {
      setLoginError(
        'Unable to connect to the sign-in service. Check your connection and try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section
      className={`portal-page__login${splitLayout ? ' officer-landing__login-layout' : ''}`}
      id="officer-login"
    >
      {splitLayout && (
        <aside className="officer-landing__login-context">
          <div className="officer-landing__login-brand">
            <span className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 40 40" fill="none" focusable="false">
                <path
                  d="M20 35s10-10.1 10-19.2a10 10 0 1 0-20 0C10 24.9 20 35 20 35Z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path
                  d="M14.4 15.3c1.4-2.1 3.3-3.2 5.6-3.2s4.2 1.1 5.6 3.2c-1.4 2.1-3.3 3.2-5.6 3.2s-4.2-1.1-5.6-3.2Z"
                  fill="currentColor"
                />
                <circle cx="20" cy="15.3" r="1.5" fill="#176b58" />
                <path
                  d="m16.8 23 2.2 2.2 4.4-4.4"
                  stroke="#a9d8b7"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="brand-name">GramWatch</span>
          </div>
          <div className="officer-landing__login-context-copy">
            <p className="officer-landing__login-eyebrow">OFFICIAL WORKSPACE</p>
            <h2>Officer Access Portal</h2>
            <p>
              Review public-works records, examine citizen concerns, and record
              complaint actions in one secure workspace.
            </p>
          </div>
          <img
            className="officer-landing__login-image"
            src={publicWorksPhoto}
            alt=""
            aria-hidden="true"
          />
          <p className="officer-landing__login-image-caption">
            Public works, in view.
          </p>
        </aside>
      )}
      <div
        className={
          splitLayout ? 'officer-landing__login-form-panel' : undefined
        }
      >
        <div className={splitLayout ? 'officer-landing__login-heading' : undefined}>
          <h2>{splitLayout ? 'Welcome, Officer' : 'Officer Login'}</h2>
          <p>Sign in with your assigned employee ID and password.</p>
        </div>
        <form
          className={`officer-login${splitLayout ? ' officer-login--split' : ''}`}
          onSubmit={submitLogin}
        >
          <div className="officer-login__field">
            <label htmlFor="officer-employee-id">Employee ID</label>
            <input
              id="officer-employee-id"
              name="employee_id"
              type="text"
              autoComplete="username"
              maxLength={64}
              required
              value={employeeId}
              onChange={(event) => setEmployeeId(event.target.value)}
            />
          </div>
          <div className="officer-login__field">
            <label htmlFor="officer-password">Password</label>
            <div className="officer-login__password">
              <input
                id="officer-password"
                name="password"
                type={isPasswordVisible ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              {showPasswordToggle && (
                <button
                  className="officer-login__password-toggle"
                  type="button"
                  aria-label={isPasswordVisible ? 'Hide password' : 'Show password'}
                  aria-pressed={isPasswordVisible}
                  onClick={() =>
                    setIsPasswordVisible((visible) => !visible)
                  }
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    focusable="false"
                  >
                    {isPasswordVisible ? (
                      <>
                        <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Z" />
                        <circle cx="12" cy="12" r="2.5" />
                      </>
                    ) : (
                      <>
                        <path d="M3 3l18 18" />
                        <path d="M10.6 6.2A10.7 10.7 0 0 1 12 6c6.4 0 10 6 10 6a15 15 0 0 1-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 6 10 6c1.4 0 2.7-.3 3.8-.8" />
                        <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
                      </>
                    )}
                  </svg>
                </button>
              )}
            </div>
          </div>
          {loginError && (
            <p className="officer-login__error" role="alert">
              {loginError}
            </p>
          )}
          <button
            className={`officer-login__submit${splitLayout ? ' officer-login__submit--split' : ''}`}
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Signing in…' : splitLayout ? 'Sign In' : 'Sign in'}
          </button>
        </form>
      </div>
    </section>
  )
}

export function OfficerPage() {
  const { hash } = useLocation()

  useEffect(() => {
    if (hash === '#officer-login') {
      document
        .getElementById('officer-login')
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    }
  }, [hash])

  return (
    <PortalPageLayout
      eyebrow="FOR PUBLIC SERVANTS"
      title="Review concerns. Make follow-through visible."
      description="GramWatch is designed to help officers review public-work complaints, examine the evidence provided, record inspection findings, and track official actions."
    >
      <section className="portal-page__content" aria-labelledby="officer-actions">
        <div className="portal-page__section-heading">
          <p className="portal-page__eyebrow">OFFICER PORTAL</p>
          <h2 id="officer-actions">A clear record from review to action.</h2>
        </div>
        <div className="portal-page__steps portal-page__steps--officer">
          <article className="portal-page__step">
            <span>01</span>
            <h3>Review complaints</h3>
            <p>See reported public-work concerns and the details submitted.</p>
          </article>
          <article className="portal-page__step">
            <span>02</span>
            <h3>Examine evidence</h3>
            <p>Review supporting photographs, locations, and complaint context.</p>
          </article>
          <article className="portal-page__step">
            <span>03</span>
            <h3>Record inspection findings</h3>
            <p>Document observations and findings from an inspection.</p>
          </article>
          <article className="portal-page__step">
            <span>04</span>
            <h3>Track official actions</h3>
            <p>Keep recorded actions and progress visible to the community.</p>
          </article>
        </div>
        <OfficerLoginPanel />
        <p className="portal-page__notice">
          The officer dashboard is being developed. Complaint review and action
          tracking are not available yet.
        </p>
      </section>
    </PortalPageLayout>
  )
}

function OfficerProjectsSection() {
  const [projects, setProjects] = useState<PublicWorksProjectSummary[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(0)
  const [hasNextPage, setHasNextPage] = useState(false)
  const [retryKey, setRetryKey] = useState(0)
  const [selectedProjectReference, setSelectedProjectReference] = useState('')
  const [projectDetail, setProjectDetail] =
    useState<PublicWorksProjectDetail | null>(null)
  const [isLoadingDetail, setIsLoadingDetail] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [detailRetryKey, setDetailRetryKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let isActive = true

    async function loadProjects() {
      setIsLoading(true)
      setError('')

      try {
        const parameters = new URLSearchParams({
          limit: '50',
          offset: String(page * 50),
        })
        const response = await fetch(
          `${backendBaseUrl}/api/projects?${parameters.toString()}`,
          { signal: controller.signal },
        )
        const result: unknown = await response.json().catch(() => null)

        if (!response.ok) {
          throw new Error(
            readApiError(result) ?? 'Unable to load public works projects.',
          )
        }
        if (!isPublicWorksProjectSummaryList(result)) {
          throw new Error('The projects service returned an invalid response.')
        }

        if (isActive) {
          setProjects(result)
          setHasNextPage(result.length === 50)
        }
      } catch (requestError) {
        if (controller.signal.aborted) {
          return
        }
        setError(
          requestError instanceof TypeError
            ? 'Unable to connect to the projects service. Check your connection and try again.'
            : requestError instanceof Error
              ? requestError.message
              : 'Unable to load public works projects.',
        )
      } finally {
        if (isActive) {
          setIsLoading(false)
        }
      }
    }

    void loadProjects()

    return () => {
      isActive = false
      controller.abort()
    }
  }, [page, retryKey])

  useEffect(() => {
    if (!selectedProjectReference) {
      return
    }

    const controller = new AbortController()
    let isActive = true

    async function loadProjectDetail() {
      setDetailError('')

      try {
        const response = await fetch(
          `${backendBaseUrl}/api/projects/${encodeURIComponent(selectedProjectReference)}`,
          { signal: controller.signal },
        )
        const result: unknown = await response.json().catch(() => null)

        if (!response.ok) {
          throw new Error(
            readApiError(result) ?? 'Unable to load project details.',
          )
        }
        if (!isPublicWorksProjectDetail(result)) {
          throw new Error('The project detail service returned an invalid response.')
        }

        if (isActive) {
          setProjectDetail(result)
        }
      } catch (requestError) {
        if (controller.signal.aborted) {
          return
        }
        setDetailError(
          requestError instanceof TypeError
            ? 'Unable to connect to the projects service. Check your connection and try again.'
            : requestError instanceof Error
              ? requestError.message
              : 'Unable to load project details.',
        )
      } finally {
        if (isActive) {
          setIsLoadingDetail(false)
        }
      }
    }

    void loadProjectDetail()

    return () => {
      isActive = false
      controller.abort()
    }
  }, [selectedProjectReference, detailRetryKey])

  function openProject(reference: string) {
    setProjectDetail(null)
    setDetailError('')
    setIsLoadingDetail(true)
    setSelectedProjectReference(reference)
  }

  function retryProjects() {
    setRetryKey((currentKey) => currentKey + 1)
  }

  return (
    <section
      className="officer-dashboard__panel officer-dashboard__projects"
      id="public-works"
      aria-labelledby="officer-projects-heading"
    >
      <div className="officer-dashboard__panel-heading">
        <div>
          <p className="officer-dashboard__eyebrow">PROJECT MONITORING</p>
          <h2 id="officer-projects-heading">Project records</h2>
          <p>Read-only project records and reported progress.</p>
        </div>
        {!selectedProjectReference && (
          <button
            className="officer-dashboard__refresh"
            type="button"
            onClick={retryProjects}
            disabled={isLoading}
          >
            <span aria-hidden="true">↻</span>
            Refresh
          </button>
        )}
      </div>

      {selectedProjectReference ? (
        <ProjectDetailPanel
          isLoading={isLoadingDetail}
          project={projectDetail ?? undefined}
          error={detailError}
          onBack={() => {
            setSelectedProjectReference('')
            setProjectDetail(null)
            setDetailError('')
            setIsLoadingDetail(false)
          }}
          onRetry={() => {
            setIsLoadingDetail(true)
            setDetailRetryKey((currentKey) => currentKey + 1)
          }}
        />
      ) : (
        <>
          {isLoading && (
            <p className="officer-dashboard__state" role="status">
              Loading public works projects…
            </p>
          )}

          {!isLoading && error && (
            <div className="officer-dashboard__error" role="alert">
              <p>{error}</p>
              <button type="button" onClick={retryProjects}>
                Try again
              </button>
            </div>
          )}

          {!isLoading && !error && projects.length === 0 && (
            <p className="officer-dashboard__state" role="status">
              No public works projects are listed.
            </p>
          )}

          {!isLoading && !error && projects.length > 0 && (
            <>
              <ul className="officer-projects__list">
                {projects.map((project) => {
                  const progress =
                    project.latest_progress_percentage === null
                      ? null
                      : Number(project.latest_progress_percentage)
                  const sanctionedBudget = Number(
                    project.sanctioned_budget_inr,
                  )
                  const reportedExpenditure = Number(
                    project.total_reported_expenditure_inr,
                  )
                  const expenditurePercentage =
                    Number.isFinite(sanctionedBudget) &&
                    sanctionedBudget > 0 &&
                    Number.isFinite(reportedExpenditure)
                      ? (reportedExpenditure / sanctionedBudget) * 100
                      : null

                  return (
                    <li key={project.public_reference}>
                      <article className="officer-projects__row">
                        <div className="officer-projects__content">
                          <div className="officer-projects__heading">
                            <h3>{project.project_name}</h3>
                            {project.is_demo && (
                              <span className="citizen-project-card__demo">
                                Simulated Demo Data
                              </span>
                            )}
                          </div>
                          <p className="officer-projects__metadata">
                            <span>{project.public_reference}</span>
                            <span aria-hidden="true">·</span>
                            <span>{project.category}</span>
                          </p>
                          <div className="officer-projects__context">
                            <span>
                              <span className="officer-projects__label">
                                Village
                                {project.village_names.length === 1
                                  ? ''
                                  : 's'}
                                :
                              </span>{' '}
                              {project.village_names.length > 0
                                ? project.village_names.join(', ')
                                : 'Not listed'}
                            </span>
                            <span className="officer-projects__status">
                              <span className="officer-projects__label">
                                Status:
                              </span>{' '}
                              <span
                                className={`citizen-project-card__status citizen-project-card__status--${project.status}`}
                              >
                                {project.status.replace(/_/g, ' ')}
                              </span>
                            </span>
                          </div>
                          <p className="officer-projects__additional">
                            Location: {project.location_details}
                            {' · Expected completion: '}
                            {formatProjectDate(
                              project.expected_completion_date,
                            )}
                          </p>
                          <div className="officer-projects__summary">
                            <span>
                              <span className="officer-projects__label">
                                Sanctioned budget:
                              </span>{' '}
                              <strong>
                                {formatInrAmount(
                                  project.sanctioned_budget_inr,
                                )}
                              </strong>
                            </span>
                            <span>
                              <span className="officer-projects__label">
                                Reported expenditure:
                              </span>{' '}
                              <strong>
                                {formatInrAmount(
                                  project.total_reported_expenditure_inr,
                                )}
                              </strong>
                              {expenditurePercentage !== null && (
                                <small>
                                  {' '}
                                  ({expenditurePercentage.toFixed(1)}% of
                                  budget)
                                </small>
                              )}
                            </span>
                            <span className="officer-projects__physical">
                              <span className="officer-projects__label">
                                Reported progress:
                              </span>{' '}
                              <strong>
                                {formatProgressPercentage(
                                  project.latest_progress_percentage,
                                )}
                              </strong>
                              {progress !== null &&
                                Number.isFinite(progress) && (
                                  <progress
                                    value={Math.min(
                                      100,
                                      Math.max(0, progress),
                                    )}
                                    max={100}
                                    aria-label={`Latest reported physical progress: ${formatProgressPercentage(project.latest_progress_percentage)}`}
                                  />
                                )}
                            </span>
                          </div>
                        </div>
                        <button
                          className="citizen-project-card__open officer-projects__open"
                          type="button"
                          onClick={() =>
                            openProject(project.public_reference)
                          }
                        >
                          View project details
                        </button>
                      </article>
                    </li>
                  )
                })}
              </ul>
              {(page > 0 || hasNextPage) && (
                <div className="officer-dashboard__pagination">
                  <span>Page {page + 1}</span>
                  <div>
                    <button
                      type="button"
                      disabled={page === 0}
                      onClick={() => setPage((currentPage) => currentPage - 1)}
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={!hasNextPage}
                      onClick={() => setPage((currentPage) => currentPage + 1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </section>
  )
}

function resizeInspectionTextarea(textarea: HTMLTextAreaElement) {
  textarea.style.height = 'auto'
  textarea.style.height = `${textarea.scrollHeight}px`
}

function OfficerInspectionsSection() {
  const navigate = useNavigate()
  const [assignedProjects, setAssignedProjects] = useState<
    AssignedOfficerProject[]
  >([])
  const [isLoadingProjects, setIsLoadingProjects] = useState(true)
  const [projectLoadError, setProjectLoadError] = useState('')
  const [projectsRetryKey, setProjectsRetryKey] = useState(0)
  const [inspections, setInspections] = useState<OfficerInspection[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [hasLoaded, setHasLoaded] = useState(false)
  const [loadedPage, setLoadedPage] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [page, setPage] = useState(0)
  const [hasNextPage, setHasNextPage] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [selectedInspectionReference, setSelectedInspectionReference] =
    useState('')
  const [inspectionForm, setInspectionForm] = useState(
    createInitialOfficerInspectionForm,
  )
  const fieldObservationsRef = useRef<HTMLTextAreaElement>(null)
  const correctiveActionRef = useRef<HTMLTextAreaElement>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submissionError, setSubmissionError] = useState('')
  const [submissionSuccess, setSubmissionSuccess] = useState('')

  useLayoutEffect(() => {
    if (fieldObservationsRef.current) {
      resizeInspectionTextarea(fieldObservationsRef.current)
    }
    if (correctiveActionRef.current) {
      resizeInspectionTextarea(correctiveActionRef.current)
    }
  }, [
    inspectionForm.fieldObservations,
    inspectionForm.recommendedCorrectiveAction,
  ])

  useEffect(() => {
    const controller = new AbortController()
    let isActive = true

    async function loadAssignedProjects() {
      setIsLoadingProjects(true)
      setAssignedProjects([])
      setProjectLoadError('')
      setInspectionForm((currentForm) => ({
        ...currentForm,
        projectReference: '',
      }))

      try {
        const token = localStorage.getItem(officerTokenKey)
        if (!token) {
          navigate('/officer', { replace: true })
          return
        }

        const response = await fetch(
          `${backendBaseUrl}/api/officers/projects`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          },
        )

        if (response.status === 401) {
          localStorage.removeItem(officerTokenKey)
          navigate('/officer', { replace: true })
          return
        }

        const result: unknown = await response.json().catch(() => null)
        if (!response.ok) {
          throw new Error(
            readApiError(result) ??
              'Unable to load your assigned projects. Please try again.',
          )
        }
        if (!Array.isArray(result) || !result.every(isAssignedOfficerProject)) {
          throw new Error(
            'The assigned projects service returned an invalid response.',
          )
        }

        if (isActive) {
          setAssignedProjects(result)
        }
      } catch (requestError) {
        if (controller.signal.aborted) {
          return
        }
        setProjectLoadError(
          requestError instanceof TypeError
            ? 'Unable to connect to the assigned projects service. Check your connection and try again.'
            : requestError instanceof Error
              ? requestError.message
              : 'Unable to load your assigned projects. Please try again.',
        )
      } finally {
        if (isActive) {
          setIsLoadingProjects(false)
        }
      }
    }

    void loadAssignedProjects()

    return () => {
      isActive = false
      controller.abort()
    }
  }, [navigate, projectsRetryKey])

  useEffect(() => {
    const controller = new AbortController()
    let isActive = true

    async function loadInspections() {
      setIsLoading(true)
      setError('')

      try {
        const token = localStorage.getItem(officerTokenKey)
        if (!token) {
          navigate('/officer', { replace: true })
          return
        }

        const parameters = new URLSearchParams({
          limit: String(officerInspectionPageSize),
          offset: String(page * officerInspectionPageSize),
        })
        const response = await fetch(
          `${backendBaseUrl}/api/officers/inspections?${parameters.toString()}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          },
        )

        if (response.status === 401) {
          localStorage.removeItem(officerTokenKey)
          navigate('/officer', { replace: true })
          return
        }

        const result: unknown = await response.json().catch(() => null)
        if (!response.ok) {
          throw new Error(
            readApiError(result) ??
              'Unable to load inspections. Please try again.',
          )
        }
        if (!Array.isArray(result) || !result.every(isOfficerInspection)) {
          throw new Error('The inspections service returned an invalid response.')
        }

        if (isActive) {
          setInspections(result)
          setLoadedPage(page)
          setHasNextPage(result.length === officerInspectionPageSize)
          setHasLoaded(true)
        }
      } catch (requestError) {
        if (controller.signal.aborted) {
          return
        }
        setError(
          requestError instanceof TypeError
            ? 'Unable to connect to the inspections service. Check your connection and try again.'
            : requestError instanceof Error
              ? requestError.message
              : 'Unable to load inspections. Please try again.',
        )
      } finally {
        if (isActive) {
          setIsLoading(false)
        }
      }
    }

    void loadInspections()

    return () => {
      isActive = false
      controller.abort()
    }
  }, [navigate, page, refreshKey])

  const selectedInspection = inspections.find(
    (inspection) =>
      inspection.inspection_reference === selectedInspectionReference,
  )
  const hasCurrentPageHistory =
    hasLoaded &&
    loadedPage === page &&
    inspections.length > 0

  function refreshInspections() {
    setSelectedInspectionReference('')
    setRefreshKey((currentKey) => currentKey + 1)
  }

  function changePage(nextPage: number) {
    setSelectedInspectionReference('')
    setPage(nextPage)
  }

  async function submitInspection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmissionError('')
    setSubmissionSuccess('')

    if (isSubmitting) {
      return
    }

    const project = assignedProjects.find(
      (item) => item.public_reference === inspectionForm.projectReference,
    )
    if (!project) {
      setSubmissionError('Select a project assigned to your officer account.')
      return
    }

    if (!isValidInspectionDate(inspectionForm.inspectionDate)) {
      setSubmissionError(
        'Inspection date must be valid, on or after 1900-01-01, and not in the future.',
      )
      return
    }

    const fieldObservations = inspectionForm.fieldObservations.trim()
    if (fieldObservations.length < 1 || fieldObservations.length > 5000) {
      setSubmissionError('Field observations must be 1 to 5000 characters.')
      return
    }

    if (inspectionForm.discrepancyFound === null) {
      setSubmissionError('Select whether a discrepancy was found.')
      return
    }

    const discrepancyDetails = inspectionForm.discrepancyDetails.trim()
    if (
      inspectionForm.discrepancyFound &&
      (discrepancyDetails.length < 1 || discrepancyDetails.length > 2000)
    ) {
      setSubmissionError(
        'Discrepancy details are required and must be 1 to 2000 characters.',
      )
      return
    }

    const recommendedCorrectiveAction =
      inspectionForm.recommendedCorrectiveAction.trim()
    if (
      recommendedCorrectiveAction.length < 1 ||
      recommendedCorrectiveAction.length > 2000
    ) {
      setSubmissionError(
        'Recommended corrective action must be 1 to 2000 characters.',
      )
      return
    }

    if (inspectionForm.followUpRequired === null) {
      setSubmissionError('Select whether follow-up is required.')
      return
    }

    setIsSubmitting(true)
    try {
      const token = localStorage.getItem(officerTokenKey)
      if (!token) {
        navigate('/officer', { replace: true })
        return
      }

      const payload = {
        project_reference: project.public_reference,
        inspection_date: inspectionForm.inspectionDate,
        field_observations: fieldObservations,
        discrepancy_found: inspectionForm.discrepancyFound,
        ...(inspectionForm.discrepancyFound
          ? { discrepancy_details: discrepancyDetails }
          : {}),
        recommended_corrective_action: recommendedCorrectiveAction,
        follow_up_required: inspectionForm.followUpRequired,
      }
      const response = await fetch(
        `${backendBaseUrl}/api/officers/inspections`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        },
      )

      if (response.status === 401) {
        localStorage.removeItem(officerTokenKey)
        navigate('/officer', { replace: true })
        return
      }

      const result: unknown = await response.json().catch(() => null)
      if (!response.ok) {
        throw new Error(
          readInspectionSubmissionError(result) ??
            'Unable to record the inspection. Please try again.',
        )
      }
      if (!isOfficerInspection(result)) {
        throw new Error(
          'The inspections service returned an invalid creation response.',
        )
      }

      setSubmissionSuccess(
        `Inspection ${result.inspection_reference} was recorded successfully.`,
      )
      setInspectionForm(createInitialOfficerInspectionForm())
      setSelectedInspectionReference('')
      setPage(0)
      setRefreshKey((currentKey) => currentKey + 1)
    } catch (requestError) {
      setSubmissionError(
        requestError instanceof TypeError
          ? 'Unable to connect to the inspections service. Check your connection and try again.'
          : requestError instanceof Error
            ? requestError.message
            : 'Unable to record the inspection. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const hasAssignedProjects =
    !isLoadingProjects &&
    !projectLoadError &&
    assignedProjects.length > 0

  return (
    <>
      <section
        className="officer-dashboard__panel officer-dashboard__inspections"
        id="inspections"
        aria-labelledby="officer-inspections-heading"
      >
        <div className="officer-dashboard__panel-heading">
          <div>
            <p className="officer-dashboard__eyebrow">OFFICIAL FIELD RECORDS</p>
            <h2 id="officer-inspections-heading">Inspection history</h2>
            <p>Review immutable officer inspection findings for assigned projects.</p>
          </div>
          <button
            className="officer-dashboard__refresh"
            type="button"
            onClick={refreshInspections}
            disabled={isLoading}
          >
            <span aria-hidden="true">↻</span>
            Refresh
          </button>
        </div>

        {hasLoaded && loadedPage === page && !isLoading && !error && (
          <>
            <div className="officer-dashboard__metrics officer-dashboard__inspection-metrics">
              {[
                ['Records on this page', inspections.length],
                [
                  'Discrepancies reported',
                  inspections.filter((inspection) => inspection.discrepancy_found)
                    .length,
                ],
                [
                  'Follow-ups required',
                  inspections.filter((inspection) => inspection.follow_up_required)
                    .length,
                ],
              ].map(([label, count]) => (
                <article className="officer-dashboard__metric" key={label}>
                  <p>{label}</p>
                  <strong>{count}</strong>
                </article>
              ))}
            </div>
            <p className="officer-dashboard__inspection-stats-note">
              Counts cover only the current page ({officerInspectionPageSize} records per
              page); the API does not provide database-wide totals.
            </p>
          </>
        )}

        {isLoading && (
          <p className="officer-dashboard__state" role="status">
            Loading inspection history…
          </p>
        )}

        {!isLoading && error && (
          <div className="officer-dashboard__error" role="alert">
            <p>{error}</p>
            <button type="button" onClick={refreshInspections}>
              Try again
            </button>
          </div>
        )}

        {!isLoading &&
          !error &&
          hasLoaded &&
          loadedPage === page &&
          inspections.length === 0 && (
          <p className="officer-dashboard__state" role="status">
            No inspections are recorded on this page.
          </p>
        )}

        {hasCurrentPageHistory && (
          <>
            <div className="officer-dashboard__table-wrap">
              <table className="officer-dashboard__table officer-dashboard__inspection-table">
                <thead>
                  <tr>
                    <th scope="col">Inspection reference</th>
                    <th scope="col">Project</th>
                    <th scope="col">Inspection date</th>
                    <th scope="col">Finding</th>
                    <th scope="col">Follow-up</th>
                    <th scope="col" aria-label="Details" />
                  </tr>
                </thead>
                <tbody>
                  {inspections.map((inspection) => (
                    <tr key={inspection.inspection_reference}>
                      <td className="officer-dashboard__reference">
                        {inspection.inspection_reference}
                      </td>
                      <td>
                        <span className="officer-dashboard__project">
                          <strong>{inspection.project.project_name}</strong>
                          <small>{inspection.project.public_reference}</small>
                        </span>
                      </td>
                      <td>
                        <time dateTime={inspection.inspection_date}>
                          {formatProjectDate(inspection.inspection_date)}
                        </time>
                      </td>
                      <td>
                        <strong>
                          {inspection.discrepancy_found
                            ? 'Discrepancy reported'
                            : 'No discrepancy reported'}
                        </strong>
                        <span className="officer-dashboard__description-preview">
                          {inspection.field_observations}
                        </span>
                      </td>
                      <td>
                        {inspection.follow_up_required
                          ? 'Required'
                          : 'Not required'}
                      </td>
                      <td>
                        <button
                          className="officer-dashboard__view-button"
                          type="button"
                          aria-controls={
                            selectedInspectionReference ===
                            inspection.inspection_reference
                              ? 'inspection-detail-panel'
                              : undefined
                          }
                          aria-expanded={
                            selectedInspectionReference ===
                            inspection.inspection_reference
                          }
                          onClick={() =>
                            setSelectedInspectionReference((currentReference) =>
                              currentReference ===
                              inspection.inspection_reference
                                ? ''
                                : inspection.inspection_reference,
                            )
                          }
                        >
                          {selectedInspectionReference ===
                          inspection.inspection_reference
                            ? 'Close'
                            : 'View details'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {(page > 0 || hasNextPage) && (
              <div className="officer-dashboard__pagination">
                <span>Page {page + 1}</span>
                <div>
                  <button
                    type="button"
                    disabled={page === 0 || isLoading}
                    onClick={() => changePage(page - 1)}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={!hasNextPage || isLoading}
                    onClick={() => changePage(page + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}

            {selectedInspection && (
              <section
                className="officer-dashboard__detail officer-dashboard__inspection-detail"
                id="inspection-detail-panel"
                aria-labelledby="inspection-detail-heading"
              >
                <div className="officer-dashboard__panel-heading">
                  <div>
                    <p className="officer-dashboard__eyebrow">
                      OFFICIAL INSPECTION FINDING
                    </p>
                    <h3 id="inspection-detail-heading">
                      {selectedInspection.inspection_reference}
                    </h3>
                  </div>
                  <button
                    className="officer-dashboard__view-button"
                    type="button"
                    onClick={() => setSelectedInspectionReference('')}
                  >
                    Close details
                  </button>
                </div>
                <p className="officer-dashboard__inspection-official-note">
                  This is an officer-recorded inspection. Citizen-submitted
                  complaints remain separate reports and are not verified
                  inspection findings.
                </p>
                <dl>
                  <div>
                    <dt>Project</dt>
                    <dd>
                      {selectedInspection.project.project_name} (
                      {selectedInspection.project.public_reference})
                    </dd>
                  </div>
                  <div>
                    <dt>Inspection date</dt>
                    <dd>
                      {formatProjectDate(selectedInspection.inspection_date)}
                    </dd>
                  </div>
                  <div>
                    <dt>Inspecting officer</dt>
                    <dd>
                      {selectedInspection.inspecting_officer.employee_id}
                    </dd>
                  </div>
                  <div>
                    <dt>Recorded</dt>
                    <dd>{formatProjectDate(selectedInspection.created_at)}</dd>
                  </div>
                  <div>
                    <dt>Field observations</dt>
                    <dd>{selectedInspection.field_observations}</dd>
                  </div>
                  <div>
                    <dt>Discrepancy found</dt>
                    <dd>
                      {selectedInspection.discrepancy_found ? 'Yes' : 'No'}
                    </dd>
                  </div>
                  {selectedInspection.discrepancy_details !== null && (
                    <div>
                      <dt>Discrepancy details</dt>
                      <dd>{selectedInspection.discrepancy_details}</dd>
                    </div>
                  )}
                  <div>
                    <dt>Recommended corrective action</dt>
                    <dd>
                      {selectedInspection.recommended_corrective_action}
                    </dd>
                  </div>
                  <div>
                    <dt>Follow-up required</dt>
                    <dd>
                      {selectedInspection.follow_up_required ? 'Yes' : 'No'}
                    </dd>
                  </div>
                </dl>
              </section>
            )}
          </>
        )}
      </section>

      <section
        className="officer-dashboard__panel officer-dashboard__inspection-entry"
        aria-labelledby="officer-inspection-entry-heading"
      >
        <div className="officer-dashboard__panel-heading">
          <div>
            <p className="officer-dashboard__eyebrow">NEW INSPECTION</p>
            <h2 id="officer-inspection-entry-heading">Record an inspection</h2>
          </div>
        </div>

        {isLoadingProjects && (
          <p className="officer-dashboard__state" role="status">
            Loading your assigned projects…
          </p>
        )}

        {!isLoadingProjects && projectLoadError && (
          <div className="officer-dashboard__error" role="alert">
            <p>{projectLoadError}</p>
            <button
              type="button"
              onClick={() =>
                setProjectsRetryKey((currentKey) => currentKey + 1)
              }
            >
              Try loading assigned projects again
            </button>
          </div>
        )}

        {!isLoadingProjects &&
          !projectLoadError &&
          assignedProjects.length === 0 && (
            <p className="officer-dashboard__state" role="status">
              No projects are assigned to your officer account. Inspection
              creation is disabled until an assigned project is available.
            </p>
          )}

        {submissionSuccess && (
          <p className="officer-dashboard__action-success" role="status">
            {submissionSuccess}
          </p>
        )}
        {submissionError && (
          <p className="officer-dashboard__action-error" role="alert">
            {submissionError}
          </p>
        )}

        <form
          className="officer-dashboard__inspection-form"
          onSubmit={submitInspection}
        >
          <fieldset disabled={!hasAssignedProjects || isSubmitting}>
            <label>
              <span>Assigned public works project</span>
              <select
                required
                value={inspectionForm.projectReference}
                onChange={(event) => {
                  setInspectionForm((currentForm) => ({
                    ...currentForm,
                    projectReference: event.target.value,
                  }))
                  setSubmissionError('')
                  setSubmissionSuccess('')
                }}
              >
                <option value="">Select an assigned project</option>
                {assignedProjects.map((project) => (
                  <option
                    key={project.public_reference}
                    value={project.public_reference}
                  >
                    {project.project_name} —{' '}
                    {project.village_names.length > 0
                      ? project.village_names.join(', ')
                      : 'Village information unavailable'}{' '}
                    ({project.public_reference})
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>Inspection date</span>
              <input
                required
                type="date"
                min="1900-01-01"
                max={new Date().toISOString().slice(0, 10)}
                value={inspectionForm.inspectionDate}
                onChange={(event) => {
                  setInspectionForm((currentForm) => ({
                    ...currentForm,
                    inspectionDate: event.target.value,
                  }))
                  setSubmissionError('')
                  setSubmissionSuccess('')
                }}
              />
            </label>

            <label className="officer-dashboard__inspection-form-field--wide">
              <span>Field observations</span>
              <textarea
                className="officer-dashboard__inspection-autogrow"
                ref={fieldObservationsRef}
                required
                minLength={1}
                maxLength={5000}
                rows={4}
                value={inspectionForm.fieldObservations}
                onChange={(event) => {
                  setInspectionForm((currentForm) => ({
                    ...currentForm,
                    fieldObservations: event.target.value,
                  }))
                  setSubmissionError('')
                  setSubmissionSuccess('')
                }}
              />
              <small>
                {inspectionForm.fieldObservations.length}/5000 characters
              </small>
            </label>

            <label>
              <span>Was a discrepancy found?</span>
              <select
                required
                value={
                  inspectionForm.discrepancyFound === null
                    ? ''
                    : String(inspectionForm.discrepancyFound)
                }
                onChange={(event) => {
                  const value = event.target.value
                  setInspectionForm((currentForm) => ({
                    ...currentForm,
                    discrepancyFound:
                      value === '' ? null : value === 'true',
                    discrepancyDetails:
                      value === 'true' ? currentForm.discrepancyDetails : '',
                  }))
                  setSubmissionError('')
                  setSubmissionSuccess('')
                }}
              >
                <option value="">Select yes or no</option>
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            </label>

            {inspectionForm.discrepancyFound && (
              <label className="officer-dashboard__inspection-form-field--wide">
                <span>Discrepancy details</span>
                <textarea
                  required
                  minLength={1}
                  maxLength={2000}
                  rows={3}
                  value={inspectionForm.discrepancyDetails}
                  onChange={(event) => {
                    setInspectionForm((currentForm) => ({
                      ...currentForm,
                      discrepancyDetails: event.target.value,
                    }))
                    setSubmissionError('')
                    setSubmissionSuccess('')
                  }}
                />
                <small>
                  {inspectionForm.discrepancyDetails.length}/2000 characters
                </small>
              </label>
            )}

            <label className="officer-dashboard__inspection-form-field--wide">
              <span>Recommended corrective action</span>
              <textarea
                className="officer-dashboard__inspection-autogrow"
                ref={correctiveActionRef}
                required
                minLength={1}
                maxLength={2000}
                rows={3}
                value={inspectionForm.recommendedCorrectiveAction}
                onChange={(event) => {
                  setInspectionForm((currentForm) => ({
                    ...currentForm,
                    recommendedCorrectiveAction: event.target.value,
                  }))
                  setSubmissionError('')
                  setSubmissionSuccess('')
                }}
              />
              <small>
                {inspectionForm.recommendedCorrectiveAction.length}/2000
                characters
              </small>
            </label>

            <label>
              <span>Is follow-up required?</span>
              <select
                required
                value={
                  inspectionForm.followUpRequired === null
                    ? ''
                    : String(inspectionForm.followUpRequired)
                }
                onChange={(event) => {
                  const value = event.target.value
                  setInspectionForm((currentForm) => ({
                    ...currentForm,
                    followUpRequired:
                      value === '' ? null : value === 'true',
                  }))
                  setSubmissionError('')
                  setSubmissionSuccess('')
                }}
              >
                <option value="">Select yes or no</option>
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            </label>
          </fieldset>

          <button
            className="officer-dashboard__action-submit"
            type="submit"
            disabled={!hasAssignedProjects || isSubmitting}
          >
            {isSubmitting ? 'Recording inspection…' : 'Record inspection'}
          </button>
        </form>
      </section>
    </>
  )
}

type OfficerAccountabilitySectionProps = {
  complaints: OfficerComplaint[]
  isLoadingComplaints: boolean
  complaintsError: string
}

function OfficerAccountabilitySection({
  complaints,
  isLoadingComplaints,
  complaintsError,
}: OfficerAccountabilitySectionProps) {
  const navigate = useNavigate()
  const [assignedProjects, setAssignedProjects] = useState<
    AssignedOfficerProject[]
  >([])
  const [isLoadingProjects, setIsLoadingProjects] = useState(true)
  const [projectsError, setProjectsError] = useState('')
  const [projectsRetryKey, setProjectsRetryKey] = useState(0)
  const [selectedProjectReference, setSelectedProjectReference] = useState('')
  const [projectDetail, setProjectDetail] =
    useState<AccountabilityProjectDetail | null>(null)
  const [isLoadingProjectDetail, setIsLoadingProjectDetail] = useState(false)
  const [projectDetailError, setProjectDetailError] = useState('')
  const [projectDetailRetryKey, setProjectDetailRetryKey] = useState(0)
  const [inspections, setInspections] = useState<OfficerInspection[]>([])
  const [isLoadingInspections, setIsLoadingInspections] = useState(false)
  const [inspectionsError, setInspectionsError] = useState('')
  const [inspectionsRetryKey, setInspectionsRetryKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let isActive = true

    async function loadAssignedProjects() {
      setIsLoadingProjects(true)
      setProjectsError('')

      try {
        const token = localStorage.getItem(officerTokenKey)
        if (!token) {
          navigate('/officer', { replace: true })
          return
        }

        const response = await fetch(
          `${backendBaseUrl}/api/officers/projects`,
          {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          },
        )
        if (response.status === 401) {
          localStorage.removeItem(officerTokenKey)
          navigate('/officer', { replace: true })
          return
        }

        const result: unknown = await response.json().catch(() => null)
        if (!response.ok) {
          throw new Error(
            readApiError(result) ?? 'Unable to load assigned projects.',
          )
        }
        if (!Array.isArray(result) || !result.every(isAssignedOfficerProject)) {
          throw new Error(
            'The assigned projects service returned an invalid response.',
          )
        }

        if (isActive) {
          setAssignedProjects(result)
        }
      } catch (requestError) {
        if (controller.signal.aborted) {
          return
        }
        setProjectsError(
          requestError instanceof TypeError
            ? 'Unable to connect to the assigned projects service. Check your connection and try again.'
            : requestError instanceof Error
              ? requestError.message
              : 'Unable to load assigned projects.',
        )
      } finally {
        if (isActive) {
          setIsLoadingProjects(false)
        }
      }
    }

    void loadAssignedProjects()

    return () => {
      isActive = false
      controller.abort()
    }
  }, [navigate, projectsRetryKey])

  useEffect(() => {
    if (
      !selectedProjectReference ||
      !assignedProjects.some(
        (project) => project.public_reference === selectedProjectReference,
      )
    ) {
      return
    }

    const controller = new AbortController()
    let isActive = true

    async function loadProjectDetail() {
      setIsLoadingProjectDetail(true)
      setProjectDetailError('')

      try {
        const response = await fetch(
          `${backendBaseUrl}/api/projects/${encodeURIComponent(selectedProjectReference)}`,
          { signal: controller.signal },
        )
        const result: unknown = await response.json().catch(() => null)
        if (!response.ok) {
          throw new Error(
            readApiError(result) ?? 'Unable to load project details.',
          )
        }
        if (
          !isAccountabilityProjectDetail(result) ||
          result.public_reference !== selectedProjectReference
        ) {
          throw new Error(
            'The project detail service returned an invalid response.',
          )
        }

        if (isActive) {
          setProjectDetail(result)
        }
      } catch (requestError) {
        if (controller.signal.aborted) {
          return
        }
        setProjectDetailError(
          requestError instanceof TypeError
            ? 'Unable to connect to the project detail service. Check your connection and try again.'
            : requestError instanceof Error
              ? requestError.message
              : 'Unable to load project details.',
        )
      } finally {
        if (isActive) {
          setIsLoadingProjectDetail(false)
        }
      }
    }

    void loadProjectDetail()

    return () => {
      isActive = false
      controller.abort()
    }
  }, [
    assignedProjects,
    projectDetailRetryKey,
    selectedProjectReference,
  ])

  useEffect(() => {
    if (
      !selectedProjectReference ||
      !assignedProjects.some(
        (project) => project.public_reference === selectedProjectReference,
      )
    ) {
      return
    }

    const controller = new AbortController()
    let isActive = true

    async function loadProjectInspections() {
      setIsLoadingInspections(true)
      setInspectionsError('')

      try {
        const token = localStorage.getItem(officerTokenKey)
        if (!token) {
          navigate('/officer', { replace: true })
          return
        }

        const loadedInspections: OfficerInspection[] = []
        const pageSize = 50
        for (let offset = 0; ; offset += pageSize) {
          const parameters = new URLSearchParams({
            limit: String(pageSize),
            offset: String(offset),
            project_reference: selectedProjectReference,
          })
          const response = await fetch(
            `${backendBaseUrl}/api/officers/inspections?${parameters.toString()}`,
            {
              headers: { Authorization: `Bearer ${token}` },
              signal: controller.signal,
            },
          )
          if (response.status === 401) {
            localStorage.removeItem(officerTokenKey)
            navigate('/officer', { replace: true })
            return
          }

          const result: unknown = await response.json().catch(() => null)
          if (!response.ok) {
            throw new Error(
              readApiError(result) ?? 'Unable to load project inspections.',
            )
          }
          if (!Array.isArray(result) || !result.every(isOfficerInspection)) {
            throw new Error(
              'The inspections service returned an invalid response.',
            )
          }

          loadedInspections.push(...result)
          if (result.length < pageSize) {
            break
          }
        }

        if (isActive) {
          setInspections(loadedInspections)
        }
      } catch (requestError) {
        if (controller.signal.aborted) {
          return
        }
        setInspectionsError(
          requestError instanceof TypeError
            ? 'Unable to connect to the inspections service. Check your connection and try again.'
            : requestError instanceof Error
              ? requestError.message
              : 'Unable to load project inspections.',
        )
      } finally {
        if (isActive) {
          setIsLoadingInspections(false)
        }
      }
    }

    void loadProjectInspections()

    return () => {
      isActive = false
      controller.abort()
    }
  }, [
    assignedProjects,
    inspectionsRetryKey,
    navigate,
    selectedProjectReference,
  ])

  const selectedProject = assignedProjects.find(
    (project) => project.public_reference === selectedProjectReference,
  )
  const selectedProjectDetail =
    projectDetail?.public_reference === selectedProjectReference
      ? projectDetail
      : null
  const linkedComplaints = complaints
    .filter(
      (complaint) =>
        complaint.project_reference === selectedProjectReference,
    )
    .sort((first, second) =>
      second.created_at.localeCompare(first.created_at),
    )
  const activityTimeline = selectedProjectDetail
    ? [
        ...selectedProjectDetail.progress_history.map((update, index) => ({
          type: 'progress' as const,
          key: `progress-${update.created_at}-${index}`,
          date: update.update_date,
          update,
        })),
        ...selectedProjectDetail.activity_events.map((event, index) => ({
          type: 'event' as const,
          key: `event-${event.created_at}-${index}`,
          date: event.created_at,
          event,
        })),
      ].sort((first, second) => {
        const firstDate = Date.parse(first.date)
        const secondDate = Date.parse(second.date)
        return (
          (Number.isNaN(firstDate) ? 0 : firstDate) -
          (Number.isNaN(secondDate) ? 0 : secondDate)
        )
      })
    : []

  function handleProjectChange(reference: string) {
    setSelectedProjectReference(reference)
    setProjectDetail(null)
    setProjectDetailError('')
    setInspections([])
    setInspectionsError('')
    setIsLoadingProjectDetail(Boolean(reference))
    setIsLoadingInspections(Boolean(reference))
  }

  return (
    <section
      className="officer-dashboard__panel officer-dashboard__accountability"
      aria-label="Accountability project records"
    >
      <label className="officer-dashboard__accountability-selector">
        <span>Project selector</span>
        <select
          value={selectedProjectReference}
          disabled={isLoadingProjects || Boolean(projectsError)}
          onChange={(event) => handleProjectChange(event.target.value)}
        >
          <option value="">
            {isLoadingProjects ? 'Loading assigned projects…' : 'Select a project'}
          </option>
          {assignedProjects.map((project) => (
            <option
              key={project.public_reference}
              value={project.public_reference}
            >
              {project.project_name} — {project.village_names.join(', ') || 'Village information unavailable'} ({project.public_reference})
            </option>
          ))}
        </select>
      </label>

      {isLoadingProjects && (
        <p className="officer-dashboard__state" role="status">
          Loading assigned projects…
        </p>
      )}
      {!isLoadingProjects && projectsError && (
        <div className="officer-dashboard__error" role="alert">
          <p>{projectsError}</p>
          <button
            type="button"
            onClick={() =>
              setProjectsRetryKey((currentKey) => currentKey + 1)
            }
          >
            Try loading assigned projects again
          </button>
        </div>
      )}
      {!isLoadingProjects &&
        !projectsError &&
        assignedProjects.length === 0 && (
          <p className="officer-dashboard__state" role="status">
            No projects are assigned to your officer account.
          </p>
        )}
      {!isLoadingProjects &&
        !projectsError &&
        assignedProjects.length > 0 &&
        !selectedProjectReference && (
          <p className="officer-dashboard__state" role="status">
            Select an assigned project to review its accountability records.
          </p>
        )}

      {selectedProject && (
        <>
          <section
            className="officer-dashboard__accountability-summary"
            aria-label="Project summary"
          >
            {isLoadingProjectDetail && (
              <p className="officer-dashboard__state" role="status">
                Loading project summary…
              </p>
            )}
            {!isLoadingProjectDetail && projectDetailError && (
              <div className="officer-dashboard__error" role="alert">
                <p>{projectDetailError}</p>
                <button
                  type="button"
                  onClick={() => {
                    setIsLoadingProjectDetail(true)
                    setProjectDetailRetryKey((currentKey) => currentKey + 1)
                  }}
                >
                  Try loading project summary again
                </button>
              </div>
            )}
            {selectedProjectDetail && (
              <>
                <div className="officer-dashboard__accountability-summary-heading">
                  <div>
                    <h3>{selectedProjectDetail.project_name}</h3>
                    <p>{selectedProjectDetail.public_reference}</p>
                  </div>
                  <span
                    className={`citizen-project-card__status citizen-project-card__status--${selectedProjectDetail.status}`}
                  >
                    {selectedProjectDetail.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <dl className="officer-dashboard__accountability-summary-data">
                  <div>
                    <dt>Reported physical progress</dt>
                    <dd>
                      {formatProgressPercentage(
                        selectedProjectDetail.latest_progress_percentage,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Recorded expenditure</dt>
                    <dd>
                      {formatInrAmount(
                        selectedProjectDetail.total_reported_expenditure_inr,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Sanctioned budget</dt>
                    <dd>
                      {formatInrAmount(
                        selectedProjectDetail.sanctioned_budget_inr,
                      )}
                    </dd>
                  </div>
                </dl>
              </>
            )}
          </section>

          <div className="officer-dashboard__accountability-sections">
            <section
              className="officer-dashboard__accountability-section"
              aria-labelledby="officer-accountability-reports-heading"
            >
              <div className="officer-dashboard__accountability-section-heading">
                <h3 id="officer-accountability-reports-heading">
                  Citizen Reports
                </h3>
                <p>
                  Citizen-submitted reports are allegations, not verified
                  inspection findings.
                </p>
              </div>
              {isLoadingComplaints && (
                <p className="officer-dashboard__state" role="status">
                  Loading citizen reports…
                </p>
              )}
              {!isLoadingComplaints && complaintsError && (
                <p className="officer-dashboard__action-error" role="alert">
                  Citizen reports are unavailable: {complaintsError}
                </p>
              )}
              {!isLoadingComplaints &&
                !complaintsError &&
                linkedComplaints.length === 0 && (
                  <p className="officer-dashboard__state" role="status">
                    No linked citizen reports are available for this project.
                  </p>
                )}
              {!isLoadingComplaints &&
                !complaintsError &&
                linkedComplaints.length > 0 && (
                  <ul className="officer-dashboard__accountability-list">
                    {linkedComplaints.map((complaint) => (
                      <li
                        className="officer-dashboard__accountability-entry"
                        key={complaint.public_reference}
                      >
                        <div className="officer-dashboard__accountability-entry-heading">
                          <h4>{complaint.category}</h4>
                          <span
                            className={`officer-dashboard__status officer-dashboard__status--${complaint.status}`}
                          >
                            {getOfficerComplaintStatusLabel(complaint.status)}
                          </span>
                        </div>
                        <p>{complaint.description}</p>
                        <p className="officer-dashboard__accountability-muted">
                          Reported location: {complaint.location_details}
                        </p>
                        <time dateTime={complaint.created_at}>
                          Submitted {formatProjectDate(complaint.created_at)}
                        </time>
                      </li>
                    ))}
                  </ul>
                )}
            </section>

            <section
              className="officer-dashboard__accountability-section"
              aria-labelledby="officer-accountability-inspections-heading"
            >
              <div className="officer-dashboard__accountability-section-heading">
                <h3 id="officer-accountability-inspections-heading">
                  Officer Inspections
                </h3>
                <p>
                  Official findings recorded by officers; these remain distinct
                  from citizen reports.
                </p>
              </div>
              {isLoadingInspections && (
                <p className="officer-dashboard__state" role="status">
                  Loading project inspections…
                </p>
              )}
              {!isLoadingInspections && inspectionsError && (
                <div className="officer-dashboard__error" role="alert">
                  <p>{inspectionsError}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setIsLoadingInspections(true)
                      setInspectionsRetryKey((currentKey) => currentKey + 1)
                    }}
                  >
                    Try loading project inspections again
                  </button>
                </div>
              )}
              {!isLoadingInspections &&
                !inspectionsError &&
                inspections.length === 0 && (
                  <p className="officer-dashboard__state" role="status">
                    No officer inspections are available for this project.
                  </p>
                )}
              {!isLoadingInspections &&
                !inspectionsError &&
                inspections.length > 0 && (
                  <ul className="officer-dashboard__accountability-list">
                    {inspections.map((inspection) => (
                      <li
                        className="officer-dashboard__accountability-entry officer-dashboard__accountability-entry--inspection"
                        key={inspection.inspection_reference}
                      >
                        <div className="officer-dashboard__accountability-entry-heading">
                          <h4>
                            {inspection.discrepancy_found
                              ? 'Discrepancy found'
                              : 'No discrepancy reported'}
                          </h4>
                          <time dateTime={inspection.inspection_date}>
                            {formatProjectDate(inspection.inspection_date)}
                          </time>
                        </div>
                        <p>{inspection.field_observations}</p>
                        {inspection.discrepancy_details && (
                          <p>
                            <strong>Discrepancy details:</strong>{' '}
                            {inspection.discrepancy_details}
                          </p>
                        )}
                        <p className="officer-dashboard__accountability-correction">
                          <strong>Recommended corrective action:</strong>{' '}
                          {inspection.recommended_corrective_action}
                        </p>
                        <p className="officer-dashboard__accountability-muted officer-dashboard__accountability-follow-up">
                          Follow-up{' '}
                          {inspection.follow_up_required
                            ? 'required'
                            : 'not required'}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
            </section>

            <section
              className="officer-dashboard__accountability-section officer-dashboard__accountability-section--activity"
              aria-labelledby="officer-accountability-activity-heading"
            >
              <div className="officer-dashboard__accountability-section-heading">
                <h3 id="officer-accountability-activity-heading">
                  Project Activity
                </h3>
                <p>
                  Recorded progress updates and up to 20 recent project
                  activity events, shown chronologically.
                </p>
              </div>
              {isLoadingProjectDetail && (
                <p className="officer-dashboard__state" role="status">
                  Loading project activity…
                </p>
              )}
              {!isLoadingProjectDetail && projectDetailError && (
                <p className="officer-dashboard__action-error" role="alert">
                  Project activity is unavailable: {projectDetailError}
                </p>
              )}
              {!isLoadingProjectDetail &&
                !projectDetailError &&
                activityTimeline.length === 0 && (
                  <p className="officer-dashboard__state" role="status">
                    No project activity has been recorded.
                  </p>
                )}
              {!isLoadingProjectDetail &&
                !projectDetailError &&
                activityTimeline.length > 0 && (
                  <ol className="officer-dashboard__accountability-timeline">
                    {activityTimeline.map((item) => (
                      <li
                        className="officer-dashboard__accountability-timeline-item"
                        key={item.key}
                      >
                        <div className="officer-dashboard__accountability-entry-heading">
                          <h4>
                            {item.type === 'progress'
                              ? `Physical progress update · ${formatProgressPercentage(String(item.update.completion_percentage))}`
                              : item.event.event_type.replace(/_/g, ' ')}
                          </h4>
                          <time dateTime={item.date}>
                            {formatProjectDate(item.date)}
                          </time>
                        </div>
                        {item.type === 'progress' ? (
                          <>
                            {item.update.work_completed_description.trim() && (
                              <p>
                                <strong>Work completed:</strong>{' '}
                                {item.update.work_completed_description}
                              </p>
                            )}
                            {item.update.remaining_work_description.trim() && (
                              <p>
                                <strong>Remaining work:</strong>{' '}
                                {item.update.remaining_work_description}
                              </p>
                            )}
                          </>
                        ) : (
                          <p>{item.event.event_description}</p>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
            </section>
          </div>
        </>
      )}
    </section>
  )
}

export function OfficerDashboardPage() {
  const navigate = useNavigate()
  const [complaints, setComplaints] = useState<OfficerComplaint[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [hasLoaded, setHasLoaded] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [activeSection, setActiveSection] =
    useState<OfficerDashboardSection>('overview')
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  const [tablePage, setTablePage] = useState(1)
  const [selectedComplaint, setSelectedComplaint] =
    useState<OfficerComplaint | null>(null)
  const [nextStatus, setNextStatus] = useState<OfficerActionStatus | ''>('')
  const [actionNote, setActionNote] = useState('')
  const [actionError, setActionError] = useState('')
  const [actionSuccess, setActionSuccess] = useState('')
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)
  const mobileNavButtonRef = useRef<HTMLButtonElement>(null)
  const complaintDetailRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const controller = new AbortController()
    let isActive = true

    async function loadComplaints() {
      setIsLoading(true)
      setLoadError('')

      try {
        const token = localStorage.getItem(officerTokenKey)
        if (!token) {
          navigate('/officer', { replace: true })
          return
        }

        const loadedComplaints: OfficerComplaint[] = []
        for (
          let offset = 0;
          ;
          offset += officerComplaintPageSize
        ) {
          const response = await fetch(
            `${backendBaseUrl}/api/officers/complaints?limit=${officerComplaintPageSize}&offset=${offset}`,
            {
              headers: { Authorization: `Bearer ${token}` },
              signal: controller.signal,
            },
          )

          if (response.status === 401) {
            localStorage.removeItem(officerTokenKey)
            navigate('/officer', { replace: true })
            return
          }

          const result: unknown = await response.json().catch(() => null)
          if (!response.ok) {
            throw new Error(
              readApiError(result) ??
                'Unable to load complaints. Please try again.',
            )
          }
          if (
            !Array.isArray(result) ||
            !result.every(isOfficerComplaint)
          ) {
            throw new Error('The complaints service returned an invalid response.')
          }

          const page = result.filter(isOfficerComplaint)
          loadedComplaints.push(...page)
          if (page.length < officerComplaintPageSize) {
            break
          }
        }

        if (isActive) {
          setComplaints(loadedComplaints)
          setSelectedComplaint((currentComplaint) => {
            if (!currentComplaint) {
              return currentComplaint
            }

            const latestComplaint = loadedComplaints.find(
              (complaint) =>
                complaint.public_reference ===
                currentComplaint.public_reference,
            )

            return latestComplaint
              ? { ...currentComplaint, status: latestComplaint.status }
              : currentComplaint
          })
          setHasLoaded(true)
        }
      } catch (requestError) {
        if (controller.signal.aborted) {
          return
        }
        setLoadError(
          requestError instanceof TypeError
            ? 'Unable to connect to the officer service. Check your connection and try again.'
            : requestError instanceof Error
              ? requestError.message
              : 'Unable to load complaints. Please try again.',
        )
      } finally {
        if (isActive) {
          setIsLoading(false)
        }
      }
    }

    void loadComplaints()

    return () => {
      isActive = false
      controller.abort()
    }
  }, [navigate, refreshKey])

  useEffect(() => {
    if (!isMobileNavOpen) return

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsMobileNavOpen(false)
        mobileNavButtonRef.current?.focus()
      }
    }

    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [isMobileNavOpen])

  useLayoutEffect(() => {
    const detail = complaintDetailRef.current
    if (!detail || activeSection !== 'complaints') {
      return
    }

    detail.scrollIntoView({ behavior: 'auto', block: 'start' })
    detail.focus({ preventScroll: true })
  }, [activeSection, selectedComplaint?.public_reference])

  function signOut() {
    localStorage.removeItem(officerTokenKey)
    navigate('/officer', { replace: true })
  }

  function navigateToSection(section: OfficerDashboardSection) {
    setActiveSection(section)
    setIsMobileNavOpen(false)
    mobileNavButtonRef.current?.focus()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const matchingComplaints = complaints.filter((complaint) => {
    const matchesStatus = !statusFilter || complaint.status === statusFilter
    const searchText = search.trim().toLocaleLowerCase()
    const matchesSearch =
      !searchText ||
      [
        complaint.public_reference,
        complaint.category,
        complaint.description,
        complaint.location_details,
        complaint.project_name ?? '',
        complaint.project_reference ?? '',
      ].some((value) => value.toLocaleLowerCase().includes(searchText))

    return matchesStatus && matchesSearch
  })
  const tablePageCount = Math.max(
    1,
    Math.ceil(matchingComplaints.length / officerComplaintTablePageSize),
  )
  const visibleComplaints = matchingComplaints.slice(
    (tablePage - 1) * officerComplaintTablePageSize,
    tablePage * officerComplaintTablePageSize,
  )
  const recentComplaints = complaints.slice(0, 5)
  const complaintCounts = {
    total: complaints.length,
    pending: complaints.filter((complaint) => complaint.status === 'submitted')
      .length,
    underReview: complaints.filter(
      (complaint) => complaint.status === 'under_review',
    ).length,
    resolved: complaints.filter((complaint) => complaint.status === 'resolved')
      .length,
  }

  function showComplaint(complaint: OfficerComplaint) {
    setSelectedComplaint(complaint)
    setActiveSection('complaints')
    setIsMobileNavOpen(false)
    setNextStatus('')
    setActionNote('')
    setActionError('')
    setActionSuccess('')
  }

  function toggleComplaint(complaint: OfficerComplaint) {
    const isOpen =
      selectedComplaint?.public_reference === complaint.public_reference
    setSelectedComplaint(isOpen ? null : complaint)
    setNextStatus('')
    setActionNote('')
    setActionError('')
    setActionSuccess('')
  }

  function refreshComplaints() {
    setSelectedComplaint(null)
    setNextStatus('')
    setActionNote('')
    setActionError('')
    setActionSuccess('')
    setRefreshKey((currentKey) => currentKey + 1)
  }

  async function submitOfficerAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setActionError('')
    setActionSuccess('')

    if (!selectedComplaint) {
      setActionError('Open a complaint before submitting an action.')
      return
    }

    if (!nextStatus || !isOfficerActionStatus(nextStatus)) {
      setActionError('Select a valid status for this complaint.')
      return
    }

    const note = actionNote.trim()
    if (note.length < 1 || note.length > 2000) {
      setActionError('The official action note must be 1 to 2000 characters.')
      return
    }

    const confirmed = window.confirm(
      `Confirm official action for ${selectedComplaint.public_reference}?\n\nChange status from "${getOfficerComplaintStatusLabel(selectedComplaint.status)}" to "${getOfficerComplaintStatusLabel(nextStatus)}" and record this note:\n\n${note}`,
    )
    if (!confirmed) {
      return
    }

    setIsUpdatingStatus(true)
    try {
      const token = localStorage.getItem(officerTokenKey)
      if (!token) {
        navigate('/officer', { replace: true })
        return
      }

      const response = await fetch(
        `${backendBaseUrl}/api/officers/complaints/${encodeURIComponent(selectedComplaint.public_reference)}/status`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            status: nextStatus,
            update_note: note,
          }),
        },
      )
      const result: unknown = await response.json().catch(() => null)

      if (response.status === 401) {
        localStorage.removeItem(officerTokenKey)
        navigate('/officer', { replace: true })
        return
      }
      if (!response.ok) {
        throw new Error(
          readApiError(result) ??
            'Unable to save the official action. Please try again.',
        )
      }
      if (
        !isRecord(result) ||
        result.public_reference !== selectedComplaint.public_reference ||
        typeof result.status !== 'string' ||
        !isOfficerActionStatus(result.status)
      ) {
        throw new Error('The status update service returned an invalid response.')
      }

      const updatedComplaint = {
        ...selectedComplaint,
        status: result.status,
      }
      setComplaints((currentComplaints) =>
        currentComplaints.map((complaint) =>
          complaint.public_reference === updatedComplaint.public_reference
            ? updatedComplaint
            : complaint,
        ),
      )
      setSelectedComplaint(updatedComplaint)
      setActionSuccess(
        `Official action recorded. Status changed to ${getOfficerComplaintStatusLabel(updatedComplaint.status)}.`,
      )
      setActionNote('')
      setNextStatus('')
      setRefreshKey((currentKey) => currentKey + 1)
    } catch (requestError) {
      setActionError(
        requestError instanceof TypeError
          ? 'Unable to connect to the officer service. Check your connection and try again.'
          : requestError instanceof Error
            ? requestError.message
            : 'Unable to save the official action. Please try again.',
      )
    } finally {
      setIsUpdatingStatus(false)
    }
  }

  return (
    <div className="officer-dashboard">
      <header className="officer-dashboard__header">
        <Link className="officer-dashboard__brand" to="/" aria-label="GramWatch home">
          <span className="officer-dashboard__brand-mark" aria-hidden="true">
            <svg
              viewBox="0 0 40 40"
              fill="none"
              focusable="false"
              aria-hidden="true"
            >
              <path
                d="M20 35s10-10.1 10-19.2a10 10 0 1 0-20 0C10 24.9 20 35 20 35Z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M14.4 15.3c1.4-2.1 3.3-3.2 5.6-3.2s4.2 1.1 5.6 3.2c-1.4 2.1-3.3 3.2-5.6 3.2s-4.2-1.1-5.6-3.2Z"
                fill="currentColor"
              />
              <circle cx="20" cy="15.3" r="1.5" fill="#176b58" />
              <path
                d="m16.8 23 2.2 2.2 4.4-4.4"
                stroke="#a9d8b7"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span>GramWatch</span>
          <span className="officer-dashboard__brand-label">Officer Portal</span>
        </Link>
        <span className="officer-dashboard__header-label">
          GOVERNMENT ADMINISTRATION
        </span>
        <button
          ref={mobileNavButtonRef}
          className="officer-dashboard__menu-button"
          type="button"
          aria-label={isMobileNavOpen ? 'Close navigation' : 'Open navigation'}
          aria-expanded={isMobileNavOpen}
          aria-controls="officer-dashboard-navigation"
          onClick={() => setIsMobileNavOpen((isOpen) => !isOpen)}
        >
          <span aria-hidden="true">{isMobileNavOpen ? '×' : '☰'}</span>
        </button>
      </header>

      <div
        className={`officer-dashboard__layout${isSidebarCollapsed ? ' is-collapsed' : ''}`}
      >
        {isMobileNavOpen && (
          <button
            className="officer-dashboard__drawer-backdrop"
            type="button"
            aria-label="Close navigation"
            onClick={() => {
              setIsMobileNavOpen(false)
              mobileNavButtonRef.current?.focus()
            }}
          />
        )}
        <aside
          id="officer-dashboard-navigation"
          className={`officer-dashboard__sidebar${isMobileNavOpen ? ' is-open' : ''}`}
          aria-label="Officer navigation"
        >
          <button
            className="officer-dashboard__collapse-button"
            type="button"
            aria-label={
              isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'
            }
            aria-expanded={!isSidebarCollapsed}
            aria-controls="officer-dashboard-navigation"
            title={isSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setIsSidebarCollapsed((collapsed) => !collapsed)}
          >
            <span
              className="officer-dashboard__collapse-icon"
              aria-hidden="true"
            >
              <span />
              <span />
              <span />
            </span>
          </button>
          <p className="officer-dashboard__nav-label">WORKSPACE</p>
          <nav aria-label="Officer dashboard">
            <button
              className={
                activeSection === 'overview'
                  ? 'officer-dashboard__nav-link is-active'
                  : 'officer-dashboard__nav-link'
              }
              type="button"
              aria-label="Overview"
              title="Overview"
              aria-current={activeSection === 'overview' ? 'page' : undefined}
              onClick={() => navigateToSection('overview')}
            >
              <span aria-hidden="true">▦</span>
              <span className="officer-dashboard__nav-text">Overview</span>
            </button>
            <button
              className={
                activeSection === 'complaints'
                  ? 'officer-dashboard__nav-link is-active'
                  : 'officer-dashboard__nav-link'
              }
              type="button"
              aria-label="Complaint Management"
              title="Complaint Management"
              aria-current={activeSection === 'complaints' ? 'page' : undefined}
              onClick={() => navigateToSection('complaints')}
            >
              <span aria-hidden="true">▤</span>
              <span className="officer-dashboard__nav-text">
                Complaint Management
              </span>
            </button>
            <button
              className={
                activeSection === 'public-works'
                  ? 'officer-dashboard__nav-link is-active'
                  : 'officer-dashboard__nav-link'
              }
              type="button"
              aria-label="Public Works"
              title="Public Works"
              aria-current={
                activeSection === 'public-works' ? 'page' : undefined
              }
              onClick={() => navigateToSection('public-works')}
            >
              <span aria-hidden="true">⌂</span>
              <span className="officer-dashboard__nav-text">Public Works</span>
            </button>
            <button
              className={
                activeSection === 'inspections'
                  ? 'officer-dashboard__nav-link is-active'
                  : 'officer-dashboard__nav-link'
              }
              type="button"
              aria-label="Inspections"
              title="Inspections"
              aria-current={
                activeSection === 'inspections' ? 'page' : undefined
              }
              onClick={() => navigateToSection('inspections')}
            >
              <span aria-hidden="true">◷</span>
              <span className="officer-dashboard__nav-text">Inspections</span>
            </button>
            <button
              className={
                activeSection === 'accountability'
                  ? 'officer-dashboard__nav-link is-active'
                  : 'officer-dashboard__nav-link'
              }
              type="button"
              aria-label="Accountability"
              title="Accountability"
              aria-current={
                activeSection === 'accountability' ? 'page' : undefined
              }
              onClick={() => navigateToSection('accountability')}
            >
              <span aria-hidden="true">◎</span>
              <span className="officer-dashboard__nav-text">
                Accountability
              </span>
            </button>
          </nav>
          <button
            className="officer-dashboard__logout"
            type="button"
            aria-label="Logout"
            title="Logout"
            onClick={signOut}
          >
            <span aria-hidden="true">↪</span>
            <span className="officer-dashboard__nav-text">Logout</span>
          </button>
        </aside>

        <main
          className="officer-dashboard__main"
          aria-busy={
            isLoading &&
            (activeSection === 'overview' || activeSection === 'complaints')
          }
        >
          <div
            className="officer-dashboard__page-heading"
            key={activeSection}
          >
            <div>
              <p className="officer-dashboard__eyebrow">OFFICER WORKSPACE</p>
              <h1>
                {activeSection === 'overview'
                  ? 'Dashboard overview'
                  : activeSection === 'complaints'
                    ? 'Complaint Management'
                    : activeSection === 'public-works'
                      ? 'Public Works'
                      : activeSection === 'inspections'
                        ? 'Inspections'
                        : 'Accountability'}
              </h1>
              <p>
                {activeSection === 'overview'
                  ? 'A current view of citizen complaints and their recorded progress.'
                  : activeSection === 'complaints'
                    ? 'Search, review, and record official actions on complaints.'
                    : activeSection === 'public-works'
                      ? 'Monitor public works project records and reported progress.'
                      : activeSection === 'inspections'
                        ? 'Review official field inspections for assigned projects.'
                        : 'Review citizen reports, officer inspections and project records in one place.'}
              </p>
            </div>
            {(activeSection === 'overview' ||
              activeSection === 'complaints') && (
              <button
                className="officer-dashboard__refresh"
                type="button"
                onClick={refreshComplaints}
                disabled={isLoading || isUpdatingStatus}
              >
                <span aria-hidden="true">↻</span>
                Refresh
              </button>
            )}
          </div>

          {(activeSection === 'overview' ||
            activeSection === 'complaints') &&
            loadError && (
              <div className="officer-dashboard__error" role="alert">
                <p>{loadError}</p>
                <button
                  type="button"
                  onClick={refreshComplaints}
                  disabled={isUpdatingStatus}
                >
                  Try again
                </button>
              </div>
            )}

          {activeSection === 'overview' && (
            <>
              <section className="officer-dashboard__overview">
                <div className="officer-dashboard__metrics" aria-live="polite">
                  {[
                    ['Total complaints', complaintCounts.total],
                    ['Pending (submitted)', complaintCounts.pending],
                    ['Under review', complaintCounts.underReview],
                    ['Resolved', complaintCounts.resolved],
                  ].map(([label, count]) => (
                    <article
                      className="officer-dashboard__metric"
                      key={label}
                    >
                      <p>{label}</p>
                      <strong>{hasLoaded ? count : '—'}</strong>
                    </article>
                  ))}
                </div>
              </section>

              <section
                className="officer-dashboard__panel officer-dashboard__recent"
                aria-labelledby="recent-complaints-heading"
              >
                <div className="officer-dashboard__panel-heading">
                  <div>
                    <p className="officer-dashboard__eyebrow">
                      LATEST ACTIVITY
                    </p>
                    <h2 id="recent-complaints-heading">
                      Recently submitted complaints
                    </h2>
                  </div>
                  <button
                    className="officer-dashboard__text-link"
                    type="button"
                    onClick={() => navigateToSection('complaints')}
                  >
                    View all complaints
                  </button>
                </div>
                {isLoading && !hasLoaded ? (
                  <p className="officer-dashboard__state" role="status">
                    Loading complaints…
                  </p>
                ) : !hasLoaded && loadError ? (
                  <p className="officer-dashboard__state">
                    Recent complaints are unavailable until the service
                    responds.
                  </p>
                ) : hasLoaded && recentComplaints.length === 0 ? (
                  <p className="officer-dashboard__state">
                    No complaints have been submitted yet.
                  </p>
                ) : (
                  <ul className="officer-dashboard__recent-list">
                    {recentComplaints.map((complaint) => (
                      <li key={complaint.public_reference}>
                        <button
                          type="button"
                          disabled={isUpdatingStatus}
                          onClick={() => showComplaint(complaint)}
                        >
                          <span>
                            <strong>{complaint.category}</strong>
                            <small>
                              {complaint.public_reference} ·{' '}
                              {complaint.location_details}
                            </small>
                          </span>
                          <time dateTime={complaint.created_at}>
                            {formatProjectDate(complaint.created_at)}
                          </time>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}

          {activeSection === 'complaints' && (
            <section
            className="officer-dashboard__panel officer-dashboard__complaints"
            id="complaints"
            aria-labelledby="complaints-heading"
          >
            <div className="officer-dashboard__panel-heading">
              <div>
                <p className="officer-dashboard__eyebrow">CASE MANAGEMENT</p>
                <h2 id="complaints-heading">Complaint Management</h2>
                <p>Search and review submitted complaint records.</p>
              </div>
              {hasLoaded && (
                <span className="officer-dashboard__result-count">
                  {matchingComplaints.length} records
                </span>
              )}
            </div>

            <div className="officer-dashboard__filters">
              <label>
                <span>Search complaints</span>
                <input
                  type="search"
                  value={search}
                  placeholder="Reference, category, location, project…"
                  disabled={isUpdatingStatus}
                  onChange={(event) => {
                    setSearch(event.target.value)
                    setTablePage(1)
                    setSelectedComplaint(null)
                    setNextStatus('')
                    setActionNote('')
                    setActionError('')
                    setActionSuccess('')
                  }}
                />
              </label>
              <label>
                <span>Filter by status</span>
                <select
                  value={statusFilter}
                  disabled={isUpdatingStatus}
                  onChange={(event) => {
                    setStatusFilter(event.target.value)
                    setTablePage(1)
                    setSelectedComplaint(null)
                    setNextStatus('')
                    setActionNote('')
                    setActionError('')
                    setActionSuccess('')
                  }}
                >
                  <option value="">All statuses</option>
                  {officerComplaintDisplayStatuses.map((status) => (
                    <option key={status} value={status}>
                      {getOfficerComplaintStatusLabel(status)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {isLoading && !hasLoaded ? (
              <p className="officer-dashboard__state" role="status">
                Loading complaint records…
              </p>
            ) : !hasLoaded && loadError ? (
              <p className="officer-dashboard__state">
                Complaint records are unavailable until the service responds.
              </p>
            ) : complaints.length === 0 ? (
              <p className="officer-dashboard__state">
                No complaints have been submitted yet.
              </p>
            ) : matchingComplaints.length === 0 ? (
              <p className="officer-dashboard__state">
                No complaints match this search or status filter.
              </p>
            ) : (
              <>
                <div className="officer-dashboard__table-wrap">
                  <table className="officer-dashboard__table">
                    <thead>
                      <tr>
                        <th scope="col">Reference</th>
                        <th scope="col">Category / description</th>
                        <th scope="col">Village / location</th>
                        <th scope="col">Linked public work</th>
                        <th scope="col">Submitted</th>
                        <th scope="col">Status</th>
                        <th scope="col" aria-label="Actions" />
                      </tr>
                    </thead>
                    <tbody>
                      {visibleComplaints.map((complaint) => (
                        <tr key={complaint.public_reference}>
                          <td className="officer-dashboard__reference">
                            {complaint.public_reference}
                          </td>
                          <td>
                            <strong>{complaint.category}</strong>
                            <span className="officer-dashboard__description-preview">
                              {complaint.description}
                            </span>
                          </td>
                          <td>{complaint.location_details}</td>
                          <td>
                            {complaint.project_name ? (
                              <span className="officer-dashboard__project">
                                <strong>{complaint.project_name}</strong>
                                {complaint.project_reference && (
                                  <small>{complaint.project_reference}</small>
                                )}
                              </span>
                            ) : (
                              <span className="officer-dashboard__not-linked">
                                Not linked
                              </span>
                            )}
                          </td>
                          <td>
                            <time dateTime={complaint.created_at}>
                              {formatProjectDate(complaint.created_at)}
                            </time>
                          </td>
                          <td className="officer-dashboard__complaint-status-cell">
                            <span
                              className={`officer-dashboard__status officer-dashboard__status--${complaint.status}`}
                            >
                              {getOfficerComplaintStatusLabel(complaint.status)}
                            </span>
                          </td>
                          <td>
                            <button
                              className="officer-dashboard__view-button officer-dashboard__complaint-view-button"
                              type="button"
                              disabled={isUpdatingStatus}
                              aria-controls={
                                selectedComplaint?.public_reference ===
                                complaint.public_reference
                                  ? 'complaint-detail-panel'
                                  : undefined
                              }
                              aria-expanded={
                                selectedComplaint?.public_reference ===
                                complaint.public_reference
                              }
                              onClick={() => toggleComplaint(complaint)}
                            >
                              {selectedComplaint?.public_reference ===
                              complaint.public_reference
                                ? 'Close'
                                : 'View details'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {matchingComplaints.length > officerComplaintTablePageSize && (
                  <div className="officer-dashboard__pagination">
                    <span>
                      Page {tablePage} of {tablePageCount}
                    </span>
                    <div>
                      <button
                        type="button"
                        disabled={tablePage === 1}
                        onClick={() => setTablePage((page) => page - 1)}
                      >
                        Previous
                      </button>
                      <button
                        type="button"
                        disabled={tablePage === tablePageCount}
                        onClick={() => setTablePage((page) => page + 1)}
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {selectedComplaint && (
              <section
                className="officer-dashboard__detail"
                id="complaint-detail-panel"
                aria-labelledby="complaint-detail-heading"
                ref={complaintDetailRef}
                tabIndex={-1}
              >
                <div className="officer-dashboard__panel-heading">
                  <div>
                    <p className="officer-dashboard__eyebrow">
                      COMPLAINT REFERENCE
                    </p>
                    <h3 id="complaint-detail-heading">
                      {selectedComplaint.public_reference}
                    </h3>
                  </div>
                  <button
                    className="officer-dashboard__view-button"
                    type="button"
                    disabled={isUpdatingStatus}
                    onClick={() => toggleComplaint(selectedComplaint)}
                  >
                    Close details
                  </button>
                </div>
                <p className="officer-dashboard__allegation-note" role="note">
                  Citizen-submitted information is an allegation and has not
                  been independently verified by this record.
                </p>
                <section
                  className="officer-dashboard__complaint-information"
                  aria-labelledby="complaint-information-heading"
                >
                  <h4 id="complaint-information-heading">
                    Complaint information
                  </h4>
                  <dl>
                    <div>
                      <dt>Category</dt>
                      <dd>{selectedComplaint.category}</dd>
                    </div>
                    <div className="officer-dashboard__complaint-description">
                      <dt>Complaint description</dt>
                      <dd>{selectedComplaint.description}</dd>
                    </div>
                    <div>
                      <dt>Original language</dt>
                      <dd>
                        {getComplaintLanguageLabel(
                          selectedComplaint.original_language,
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>Reported location</dt>
                      <dd>{selectedComplaint.location_details}</dd>
                    </div>
                    <div>
                      <dt>Submitted</dt>
                      <dd>{formatProjectDate(selectedComplaint.created_at)}</dd>
                    </div>
                    <div>
                      <dt>Current status</dt>
                      <dd>
                        {getOfficerComplaintStatusLabel(selectedComplaint.status)}
                      </dd>
                    </div>
                    {selectedComplaint.project_name && (
                      <div>
                        <dt>Linked public works project</dt>
                        <dd>
                          {selectedComplaint.project_name}
                          {selectedComplaint.project_reference &&
                            ` (${selectedComplaint.project_reference})`}
                        </dd>
                      </div>
                    )}
                    <div className="officer-dashboard__detail-photo">
                      <dt>Photograph</dt>
                      <dd>
                        {selectedComplaint.photo_url ? (
                          <a
                            className="officer-dashboard__detail-photo-link"
                            href={selectedComplaint.photo_url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            View Photograph
                          </a>
                        ) : (
                          <span>No photograph submitted</span>
                        )}
                      </dd>
                    </div>
                  </dl>
                </section>
                <section
                  className="officer-dashboard__action"
                  aria-labelledby="officer-action-heading"
                >
                  <div>
                    <p className="officer-dashboard__eyebrow">
                      OFFICIAL OFFICER ACTION
                    </p>
                    <h4 id="officer-action-heading">Review and update status</h4>
                    <p>
                      Record an official status and action note. This is
                      separate from the citizen-submitted report.
                    </p>
                  </div>
                  {actionSuccess && (
                    <p
                      className="officer-dashboard__action-success"
                      role="status"
                    >
                      {actionSuccess}
                    </p>
                  )}
                  {actionError && (
                    <p className="officer-dashboard__action-error" role="alert">
                      {actionError}
                    </p>
                  )}
                  <form onSubmit={submitOfficerAction}>
                    <label>
                      <span>New status</span>
                      <select
                        required
                        disabled={isUpdatingStatus}
                        value={nextStatus}
                        onChange={(event) => {
                          const value = event.target.value
                          setNextStatus(
                            isOfficerActionStatus(value) ? value : '',
                          )
                          setActionError('')
                          setActionSuccess('')
                        }}
                      >
                        <option value="">Select a status</option>
                        {officerComplaintStatuses.map((status) => (
                          <option
                            key={status}
                            value={status}
                            disabled={status === selectedComplaint.status}
                          >
                            {getOfficerComplaintStatusLabel(status)}
                            {status === selectedComplaint.status
                              ? ' (current)'
                              : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span>Official action note</span>
                      <textarea
                        required
                        disabled={isUpdatingStatus}
                        minLength={1}
                        maxLength={2000}
                        rows={4}
                        value={actionNote}
                        onChange={(event) => {
                          setActionNote(event.target.value)
                          setActionError('')
                          setActionSuccess('')
                        }}
                        placeholder="Describe the official action taken or review step."
                      />
                      <small>{actionNote.length}/2000 characters</small>
                    </label>
                    <button
                      className="officer-dashboard__action-submit"
                      type="submit"
                      disabled={isUpdatingStatus || !nextStatus || !actionNote.trim()}
                    >
                      {isUpdatingStatus
                        ? 'Saving action…'
                        : 'Confirm and record action'}
                    </button>
                  </form>
                </section>
                <section
                  className="officer-dashboard__history"
                  aria-labelledby="complaint-history-heading"
                >
                  <h4 id="complaint-history-heading">Accountability history</h4>
                  <p>
                    Additional accountability history is not available in this
                    panel.
                  </p>
                </section>
              </section>
            )}
          </section>
          )}

          {activeSection === 'public-works' && <OfficerProjectsSection />}

          {activeSection === 'inspections' && <OfficerInspectionsSection />}

          {activeSection === 'accountability' && (
            <OfficerAccountabilitySection
              complaints={complaints}
              isLoadingComplaints={isLoading}
              complaintsError={loadError}
            />
          )}

          {activeSection === 'complaints' && (
            <p className="officer-dashboard__footnote">
              Citizen statements are shown as submitted and are not represented
              as verified findings.
            </p>
          )}
        </main>
      </div>
    </div>
  )
}
