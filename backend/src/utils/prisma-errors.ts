function hasPrismaErrorCode(error: unknown, code: string): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === code
}

export function isUniqueConstraintError(error: unknown): boolean {
  return hasPrismaErrorCode(error, 'P2002')
}

export function isRecordNotFoundError(error: unknown): boolean {
  return hasPrismaErrorCode(error, 'P2025')
}

export function isForeignKeyConstraintError(error: unknown): boolean {
  return hasPrismaErrorCode(error, 'P2003')
}
