/** Riesgo vital de un reclamo en salud (de un adulto o de un menor de edad). */
export function isVitalRisk(level: string | null | undefined): boolean {
    return level === 'vital' || level === 'vital_menor';
}
