import type { StudentAcademicSummary } from '@shared/models/enrollment';
import React from 'react';
import { useTranslation } from 'react-i18next';

export interface StudentProfileCellsProps {
  readonly profile: StudentAcademicSummary | null | undefined;
}

export const StudentProfileCells: React.FC<StudentProfileCellsProps> = ({ profile }) => {
  const { t } = useTranslation('admin');

  const schoolDisplay = profile?.schoolName || null;
  const isDifferentGrade =
    profile != null && profile.actualGrade !== profile.participatingGrade;

  return (
    <>
      {/* School & Settlement */}
      <td className="p-3 min-w-[220px] max-w-[380px] align-top">
        {schoolDisplay ? (
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-gray-900 font-medium break-words whitespace-normal leading-snug">
              {schoolDisplay}
            </span>
            {profile?.settlement && (
              <span className="text-xs text-gray-500 break-words whitespace-normal">
                {profile.settlement}
              </span>
            )}
          </div>
        ) : (
          <span className="text-gray-400">—</span>
        )}
      </td>

      {/* Grade */}
      <td className="p-3 whitespace-nowrap align-top">
        {profile ? (
          isDifferentGrade ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">
              {profile.actualGrade} (
              {t('enrollment.studentProfile.competingAs', {
                grade: profile.participatingGrade,
              })}
              )
            </span>
          ) : (
            <span className="text-gray-700 text-sm">
              {t('enrollment.studentProfile.gradeUnit', { grade: profile.actualGrade })}
            </span>
          )
        ) : (
          <span className="text-gray-400">—</span>
        )}
      </td>

      {/* Teacher */}
      <td className="p-3 text-gray-600 min-w-[140px] max-w-[220px] align-top">
        {profile?.teacherName ? (
          <span className="block break-words whitespace-normal leading-snug">
            {profile.teacherName}
          </span>
        ) : (
          <span className="text-gray-400">—</span>
        )}
      </td>
    </>
  );
};

export default StudentProfileCells;
