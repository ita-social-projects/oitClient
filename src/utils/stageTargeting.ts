export const TARGETING_SCOPES = ['CITY', 'DISTRICT'] as const;
export const GRADE_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;

export interface GradeRangeLabels {
  exact: (grade: number) => string;
  range: (min: number, max: number) => string;
  from: (min: number) => string;
  to: (max: number) => string;
  all: string;
}

export const isTargetingScope = (scope: string): boolean =>
  scope === 'CITY' || scope === 'DISTRICT';

export const formatGradeRange = (
  minGrade: number | null | undefined,
  maxGrade: number | null | undefined,
  labels: GradeRangeLabels
): string => {
  const hasMin = minGrade !== null && minGrade !== undefined;
  const hasMax = maxGrade !== null && maxGrade !== undefined;

  if (hasMin && hasMax) {
    return minGrade === maxGrade ? labels.exact(minGrade) : labels.range(minGrade, maxGrade);
  }
  if (hasMin) {
    return labels.from(minGrade);
  }
  if (hasMax) {
    return labels.to(maxGrade);
  }
  return labels.all;
};
