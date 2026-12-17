import { formatGradeRange, isTargetingScope } from '@utils/stageTargeting';
import { GraduationCap, MapPin } from 'lucide-react';
import React from 'react';
import { useTranslation } from 'react-i18next';

export interface StageTargetingBadgesProps {
  readonly scope: string;
  readonly targetRegionName?: string | null;
  readonly targetDistrictName?: string | null;
  readonly minGrade?: number | null;
  readonly maxGrade?: number | null;
  readonly namespace?: 'admin' | 'profile';
  readonly className?: string;
}

export const StageTargetingBadges: React.FC<StageTargetingBadgesProps> = ({
  scope,
  targetRegionName,
  targetDistrictName,
  minGrade,
  maxGrade,
  namespace = 'admin',
  className = '',
}) => {
  const { t } = useTranslation(namespace);

  if (!isTargetingScope(scope)) {
    return null;
  }

  const keyPrefix = namespace === 'admin' ? 'stages.targeting' : 'studentEnrollment.targeting';
  const locationText = [targetRegionName, targetDistrictName].filter(Boolean).join(', ');
  const gradeText = formatGradeRange(minGrade, maxGrade, {
    exact: (grade) => t(`${keyPrefix}.gradeExact`, { grade }),
    range: (min, max) => t(`${keyPrefix}.gradeRange`, { min, max }),
    from: (min) => t(`${keyPrefix}.gradeFrom`, { min }),
    to: (max) => t(`${keyPrefix}.gradeTo`, { max }),
    all: t(`${keyPrefix}.gradeAll`),
  });

  return (
    <div className={`inline-flex flex-wrap items-center gap-1.5 ${className}`.trim()}>
      {locationText && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-sky-50 text-sky-700 border border-sky-200">
          <MapPin className="w-3 h-3 shrink-0" />
          <span>{locationText}</span>
        </span>
      )}
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-violet-50 text-violet-700 border border-violet-200">
        <GraduationCap className="w-3 h-3 shrink-0" />
        <span>{gradeText}</span>
      </span>
    </div>
  );
};

export default StageTargetingBadges;
