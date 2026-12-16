import { ConfirmModal } from '@components/ConfirmModal';
import Input from '@components/Input';
import { INVITATIONS_CHANGED_EVENT } from '@shared/hooks/usePendingInvitationsCount';
import type { OpenCompetitionEnrollmentResponse } from '@shared/models/enrollment';
import { enrollmentService } from '@shared/services/enrollmentService';
import { userService } from '@shared/services/userService';
import { AlertCircle, Info, Search, X } from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';

import { StudentCompetitionCard } from './components/StudentCompetitionCard';
import { StudentCompetitionEmptyState } from './components/StudentCompetitionEmptyState';

export const StudentCompetitionEnrollmentTab: React.FC = () => {
  const { t } = useTranslation(['profile', 'common']);

  const [competitions, setCompetitions] = useState<OpenCompetitionEnrollmentResponse[]>([]);
  const [isProfileCompleted, setIsProfileCompleted] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const [applyTarget, setApplyTarget] = useState<OpenCompetitionEnrollmentResponse | null>(null);
  const [cancelTarget, setCancelTarget] = useState<OpenCompetitionEnrollmentResponse | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const latestRequestRef = useRef(0);

  const fetchCompetitions = useCallback(async () => {
    const requestId = ++latestRequestRef.current;
    setLoading(true);
    setError(null);
    try {
      const [competitionsRes, profileRes] = await Promise.allSettled([
        enrollmentService.getOpenCompetitions(),
        userService.getStudentProfile(),
      ]);
      if (requestId !== latestRequestRef.current) return;

      if (profileRes.status === 'fulfilled') {
        setIsProfileCompleted(Boolean(profileRes.value?.isCompleted));
      } else {
        setIsProfileCompleted(null);
      }

      if (competitionsRes.status === 'fulfilled') {
        setCompetitions(Array.isArray(competitionsRes.value) ? competitionsRes.value : []);
      } else {
        setError(t('studentEnrollment.toast.errorDefault'));
      }
    } finally {
      if (requestId === latestRequestRef.current) {
        setLoading(false);
      }
    }
  }, [t]);

  useEffect(() => {
    fetchCompetitions();

    const handleInvitationsChanged = () => {
      fetchCompetitions();
    };

    window.addEventListener(INVITATIONS_CHANGED_EVENT, handleInvitationsChanged);
    return () => {
      latestRequestRef.current += 1;
      window.removeEventListener(INVITATIONS_CHANGED_EVENT, handleInvitationsChanged);
    };
  }, [fetchCompetitions]);

  const filteredCompetitions = useMemo(() => {
    const list = competitions || [];
    if (!searchTerm.trim()) return list;
    const term = searchTerm.toLowerCase().trim();
    return list.filter((comp) =>
      comp.competition.title.toLowerCase().includes(term)
    );
  }, [competitions, searchTerm]);

  const handleConfirmApply = async () => {
    if (!applyTarget) return;
    setIsSubmitting(true);
    try {
      const res = await enrollmentService.applyToCompetition(
        applyTarget.competition.id,
        applyTarget.stage.id
      );
      toast.success(t('studentEnrollment.toast.applySuccess'));

      latestRequestRef.current += 1;
      setLoading(false);

      setCompetitions((prev) =>
        prev.map((c) =>
          c.competition.id === applyTarget.competition.id &&
          c.stage.id === applyTarget.stage.id
            ? {
                ...c,
                userApplication: {
                  id: res.id,
                  status: res.status,
                },
              }
            : c
        )
      );
      setApplyTarget(null);
    } catch (err: any) {
      const backendMessage = err?.response?.data?.message;
      toast.error(backendMessage || t('studentEnrollment.toast.errorDefault'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget?.userApplication) return;
    setIsSubmitting(true);
    try {
      await enrollmentService.cancelUserApplication(cancelTarget.userApplication.id);
      toast.success(t('studentEnrollment.toast.cancelSuccess'));

      latestRequestRef.current += 1;
      setLoading(false);

      setCompetitions((prev) =>
        prev.map((c) =>
          c.competition.id === cancelTarget.competition.id &&
          c.stage.id === cancelTarget.stage.id
            ? {
                ...c,
                userApplication: {
                  ...c.userApplication!,
                  status: 'CANCELLED',
                },
              }
            : c
        )
      );
      setCancelTarget(null);
    } catch {
      toast.error(t('studentEnrollment.toast.errorDefault'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderContent = () => {
    if (isProfileCompleted === false) {
      return (
        <div className="p-6 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-4">
          <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <Info className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-amber-950">
              {t('studentEnrollment.incompleteProfile.title')}
            </h3>
            <p className="text-sm text-amber-800 leading-relaxed">
              {t('studentEnrollment.incompleteProfile.description')}
            </p>
          </div>
        </div>
      );
    }

    if ((competitions || []).length === 0) {
      return <StudentCompetitionEmptyState isSearch={false} />;
    }

    if (filteredCompetitions.length === 0) {
      return (
        <StudentCompetitionEmptyState
          isSearch={true}
          onResetSearch={() => setSearchTerm('')}
        />
      );
    }

    return (
      <div className="flex flex-col gap-4">
        {filteredCompetitions.map((comp) => (
          <StudentCompetitionCard
            key={`${comp.competition.id}-${comp.stage.id}`}
            competition={comp}
            onApply={(target) => setApplyTarget(target)}
            onCancel={(target) => setCancelTarget(target)}
            disabled={isSubmitting}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Search Bar */}
      {isProfileCompleted !== false && (
        <div className="max-w-md">
          <Input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t('studentEnrollment.searchPlaceholder')}
            aria-label={t('studentEnrollment.searchPlaceholder')}
            icon={<Search size={18} />}
            iconEnd={
              searchTerm ? (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="cursor-pointer text-gray-400 hover:text-gray-600 transition flex items-center justify-center"
                  aria-label="Clear search"
                >
                  <X size={16} />
                </button>
              ) : undefined
            }
          />
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span className="text-sm">{error}</span>
          <button
            type="button"
            onClick={fetchCompetitions}
            className="ml-auto text-xs underline font-medium hover:text-red-900 cursor-pointer"
          >
            {t('studentEnrollment.retry')}
          </button>
        </div>
      )}

      {/* Loading Skeletons */}
      {loading && (
        <div className="flex flex-col gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="border border-gray-200 rounded-xl p-5 bg-white animate-pulse flex flex-col md:flex-row md:items-center justify-between gap-5"
            >
              <div className="space-y-3 flex-1">
                <div className="flex gap-2">
                  <div className="h-5 w-20 bg-gray-200 rounded-full" />
                  <div className="h-5 w-24 bg-gray-200 rounded-full" />
                </div>
                <div className="h-6 w-3/4 bg-gray-200 rounded" />
                <div className="h-4 w-1/2 bg-gray-100 rounded" />
              </div>
              <div className="h-9 w-32 bg-gray-200 rounded-lg shrink-0" />
            </div>
          ))}
        </div>
      )}

      {/* Content */}
      {!loading && renderContent()}

      {/* Apply Modal */}
      {applyTarget && (
        <ConfirmModal
          open={Boolean(applyTarget)}
          onClose={() => !isSubmitting && setApplyTarget(null)}
          title={t('studentEnrollment.modal.applyTitle')}
          message={t('studentEnrollment.modal.applyMessage', {
            title: applyTarget.competition.title,
            stageTitle: applyTarget.stage.title,
          })}
          confirmText={t('studentEnrollment.modal.applyConfirm')}
          isLoading={isSubmitting}
          onConfirm={handleConfirmApply}
        />
      )}

      {/* Cancel Modal */}
      {cancelTarget && (
        <ConfirmModal
          open={Boolean(cancelTarget)}
          onClose={() => !isSubmitting && setCancelTarget(null)}
          title={t('studentEnrollment.modal.cancelTitle')}
          message={t('studentEnrollment.modal.cancelMessage', {
            title: cancelTarget.competition.title,
          })}
          confirmText={t('studentEnrollment.modal.cancelConfirm')}
          isLoading={isSubmitting}
          onConfirm={handleConfirmCancel}
        />
      )}
    </div>
  );
};

export default StudentCompetitionEnrollmentTab;
