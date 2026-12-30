export type PortalLayoutVariant =
    | 'corporate'
    | 'modern'
    | 'minimal'
    | 'salud'
    | 'institucional';

export type PortalTextSize = 'normal' | 'large' | 'xlarge';

export type SocialNetwork =
    | 'facebook'
    | 'instagram'
    | 'tiktok'
    | 'youtube'
    | 'linkedin'
    | 'x';

export type TenantTheme = {
    layout: PortalLayoutVariant;
    primary_color: string;
    accent_color: string;
    /** Panel administrativo de la empresa: menú lateral y botones. */
    panel_color: string;
    panel_accent: string;
    /** Íconos y gráficas del panel; vacío = el de los botones. */
    panel_highlight?: string | null;
    font: string;
    logo_path: string | null;
    logo_url: string | null;
    /** Ícono de la pestaña del navegador; si no hay, se usa el logo. */
    icon_path?: string | null;
    icon_url?: string | null;
    /** Fondo del inicio de sesión del panel; si no hay, el de la plataforma. */
    login_image_path?: string | null;
    login_image_url?: string | null;
    hero_title: string;
    hero_subtitle: string;
    footer_text: string;
    website_url: string;
    font_family?: string;
    font_url?: string | null;
    /** Foto grande del inicio (plantilla «Institucional»). */
    hero_image_path?: string | null;
    hero_image_url?: string | null;
    /** Tamaño de la letra del portal y su porcentaje (100, 112.5, 125). */
    text_size?: PortalTextSize;
    text_scale?: number;
    /** Mostrar «Respuesta en máximo N días» en los tipos de solicitud. */
    show_response_time?: boolean;
    /** Enlaces del pie a redes sociales (vacío = no se muestra). */
    social?: Partial<Record<SocialNetwork, string>>;
};

export type FormFieldType =
    | 'text'
    | 'textarea'
    | 'email'
    | 'tel'
    | 'number'
    | 'date'
    | 'select'
    | 'radio'
    | 'checkbox';

export type FormField = {
    key: string;
    label: string;
    type: FormFieldType;
    required: boolean;
    placeholder: string;
    help: string;
    width: 'full' | 'half';
    options: string[];
};

export type PqrsTypeConfig = {
    key: string;
    label: string;
    description: string;
    enabled: boolean;
    /** Cantidad del plazo (en la unidad de sla_unit). */
    sla_days: number;
    sla_unit: SlaUnit;
};

export type SlaUnit = 'business_days' | 'calendar_days' | 'hours';

export type Sla = { value: number; unit: SlaUnit };

export type SlaUnitOption = { value: SlaUnit; label: string };

export type ClaimReasonGroup = { group: string; items: string[] };

/** Listas para la gestión de PQRSF (editables por empresa). */
export type Catalogs = {
    complaint_areas: string[];
    complaint_reasons: string[];
    claim_reasons: ClaimReasonGroup[];
    quality_attributes: string[];
    eps: string[];
};

export type CatalogTemplate = Catalogs & { services: string[] };

export type RadicadoFormat = 'company' | 'sede';

export type FormSchema = {
    types: PqrsTypeConfig[];
    fields: FormField[];
    require_document: boolean;
    require_phone: boolean;
    allow_attachments: boolean;
    max_attachments: number;
    /** Reclamos en salud: el ciudadano elige el nivel de riesgo. */
    risk_levels: boolean;
    /** Salud: paciente afectado, EPS, régimen, fecha de atención y aviso Supersalud. */
    health_data: boolean;
    /** Servicios que presta la empresa; vacío = no se pregunta. */
    services: string[];
    privacy_policy_url: string;
    privacy_text: string;
    /** Plazo de cada nivel de riesgo (vital de un menor, vital, priorizado, simple). */
    risk_sla: Record<string, Sla>;
    radicado_format: RadicadoFormat;
    /** Cargo con el que se muestra el responsable; vacío = su nombre. */
    assignee_label: string;
    catalogs: Catalogs;
};

export type SharedTenant = {
    id: string;
    name: string;
    /** Idioma del portal público: 'es' | 'pt_BR' | 'en'. */
    locale: string;
    theme: TenantTheme;
};

export type TenantStatus = 'active' | 'suspended';

/** Administrador de una empresa (usuario de la base de la empresa). */
export type CompanyAdmin = {
    id: number;
    name: string;
    email: string;
    is_active: boolean;
};

export type TenantSummary = {
    id: string;
    name: string;
    nit: string | null;
    email: string | null;
    phone: string | null;
    status: TenantStatus;
    plan: string;
    /** Idioma del portal: 'es' | 'pt_BR' | 'en'. */
    locale?: string;
    radicado_prefix: string;
    database: string;
    domains: string[];
    portal_url: string | null;
    logo_url: string | null;
    primary_color: string;
    layout: PortalLayoutVariant;
    created_at: string;
};

export type PqrsStats = {
    total: number;
    open: number;
    overdue: number;
    this_month: number;
};

export type PqrsStatus = 'radicada' | 'en_tramite' | 'respondida' | 'cerrada';

export type Option = { value: string; label: string };

export type PqrsListItem = {
    id: number;
    radicado: string;
    type: string;
    type_label: string;
    status: PqrsStatus;
    status_label: string;
    subject: string;
    requester_name: string;
    requester_email: string | null;
    created_at: string;
    /** Cuándo se recibió (el plazo se cuenta desde aquí). */
    received_at?: string;
    channel?: string;
    /** Medio por el que llegó: «Página web», «Buzón de sugerencias»… */
    channel_label?: string | null;
    due_at: string | null;
    is_overdue: boolean;
    /** Semáforo calculado en el servidor. */
    due_state?: DueState;
    /** Horas desde que se recibió hasta la respuesta (o hasta ahora). */
    hours_open?: number;
    /** ¿Se respondió dentro del plazo? Nulo si sigue abierta. */
    answered_on_time?: boolean | null;
    assignee: { id: number; name: string } | null;
    sede: { id: number; name: string } | null;
    risk_level: RiskLevel | null;
    risk_label: string | null;
};

export type DueState = 'on_time' | 'due_soon' | 'overdue' | 'done';

/** Filtros de la lista de PQRSF (los mismos para descargar en Excel). */
export type PqrsFilterValues = {
    search: string;
    status: string;
    type: string;
    sede: string;
    assigned: string;
    overdue: boolean;
    from: string;
    to: string;
    /** Solo abiertas (radicadas o en trámite). */
    open?: boolean;
    /** Canal de presentación (web, buzon, correo, radicado_escrito). */
    channel?: string;
    /** Nivel de riesgo de los reclamos. */
    risk?: string;
    /** Semáforo: on_time, due_soon u overdue. */
    due?: string;
};

/** PQRSF eliminada por un super administrador (registro). */
export type PqrsDeletionItem = {
    id: number;
    radicado: string;
    reason: string;
    detail: string | null;
    deleted_by: string;
    deleted_at: string;
};

export type RiskLevel = 'simple' | 'priorizado' | 'vital' | 'vital_menor';

/** Nivel de riesgo de un reclamo en salud (Supersalud). */
export type RiskLevelOption = {
    value: RiskLevel;
    label: string;
    title: string;
    description: string;
};

/** Cambio de estado permitido desde el estado actual. */
export type StatusTransition = Option & { requires_reason: boolean };

export type StaffOption = { value: number; label: string };

export type StaffRole = 'admin' | 'agente';

export type StaffUser = {
    id: number;
    name: string;
    email: string;
    role: StaffRole;
    role_label: string;
    is_active: boolean;
    sedes: { id: number; name: string }[];
    open_assigned: number;
    last_login_at: string | null;
    created_at: string;
    is_me: boolean;
    /** Cómo entra: con contraseña, con Microsoft o con ambos. */
    login_method?: LoginMethod;
};

export type LoginMethod = 'both' | 'password' | 'microsoft';

export type LoginMethodOption = {
    value: LoginMethod;
    label: string;
    description: string;
};

export type RoleOption = { value: string; label: string; description: string };

export type SedeOption = { value: number; label: string };

/** Sede con sus contadores (listado de sedes). */
export type SedeRow = {
    id: number;
    name: string;
    /** Ciudad: el portal la pide antes que la sede. */
    city: string | null;
    /** Código para el radicado por sede (p. ej. «33»). */
    code: string | null;
    /** País (ISO): sus festivos no cuentan como días hábiles. */
    country: string;
    is_active: boolean;
    agents_count: number;
    open_pqrs_count: number;
    total_pqrs_count: number;
};

/** Persona con acceso al panel central (todas las empresas). */
export type SuperAdmin = {
    id: number;
    name: string;
    email: string;
    two_factor: boolean;
    /** Contraseña, Microsoft o ambas. */
    login_method?: LoginMethod;
    created_at: string;
    is_me: boolean;
};

export type AttachmentItem = {
    id: number;
    name: string;
    size: number;
    mime_type?: string | null;
};

export type PqrsActivityItem = {
    id: number;
    type:
        | 'created'
        | 'status_changed'
        | 'note'
        | 'response'
        | 'assigned'
        | 'sede_changed'
        | 'type_changed';
    body: string | null;
    is_public?: boolean;
    user?: { id: number; name: string } | null;
    created_at: string;
    /** Fecha real de una respuesta dada por fuera de la plataforma. */
    responded_at?: string | null;
    attachments: AttachmentItem[];
};

export type Paginated<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
    links: { url: string | null; label: string; active: boolean }[];
};

/* Encuesta de satisfacción */

export type SurveyQuestionType = 'rating' | 'nps' | 'yes_no' | 'choice' | 'text';

export type SurveyQuestion = {
    key: string;
    type: SurveyQuestionType;
    label: string;
    help: string;
    required: boolean;
    /**
     * Opciones de una pregunta de lista o, en escalas y recomendación, los
     * textos de la escala (de la mejor a la peor; vacío = caritas o 0 a 10).
     */
    options: string[];
    /** Muestra «No aplica» (escalas y recomendación). */
    allow_na: boolean;
    /** Texto del botón «No aplica» (vacío = «No aplica»), p. ej. «No responde». */
    na_label: string;
    /** Escala con textos lista para mostrar (solo en la encuesta pública). */
    scale?: SurveyScaleLevel[];
};

/** Una opción de una escala con textos y el valor que se guarda. */
export type SurveyScaleLevel = { value: number; label: string };

/** Pregunta tal como la edita el administrador. */
export type SurveyQuestionSetting = SurveyQuestion & {
    enabled: boolean;
    /** Pregunta base (alimenta los indicadores): no se borra ni cambia de tipo. */
    builtin: boolean;
};

export type SurveySettingsData = {
    enabled: boolean;
    title: string;
    intro: string;
    thanks: string;
    questions: SurveyQuestionSetting[];
};

export type SurveyLink = { label: string; url: string };

export type SurveyEditorProps = {
    survey: SurveySettingsData;
    defaults: SurveySettingsData;
    types: SurveyQuestionType[];
    maxCustom: number;
    links: SurveyLink[];
};

export type PublicSurvey = {
    title: string;
    intro: string;
    questions: SurveyQuestion[];
    sedes: { value: number; label: string; city: string | null }[];
    eps: string[];
    programs: string[];
};

export type SurveyKpis = {
    total: number;
    satisfaction: number | null;
    nps: number | null;
    promoters: number | null;
    detractors: number | null;
    /** % que recomendaría la institución (7 o más). */
    would_recommend: number | null;
    rights: number | null;
    experience: number | null;
    humanization: number | null;
    humanization_program: number | null;
    pharmacy: number | null;
};

export type SurveySedeRanking = SurveyKpis & {
    sede_id: number | null;
    name: string;
};

export type SurveyObservation = {
    id: number;
    created_at: string;
    sede: string | null;
    eps: string | null;
    program: string | null;
    experience: number | null;
    text: string;
};

export type SurveyCustomResult = {
    key: string;
    label: string;
    type: SurveyQuestionType;
    count: number;
    average?: number | null;
    satisfaction?: number | null;
    nps?: number | null;
    yes?: number | null;
    options?: { label: string; value: number }[];
    recent?: string[];
};
